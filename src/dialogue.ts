import { copiedPassage } from './tone.ts'
import { checkedLine, normalize, parts } from './filter.ts'

// Inflect one clause when the model returns flat technical prose. Keep the
// original predicates and objects, including their tense and negation.
type Acting = { key: string; level: number; seed: number; intensity?: number }
function inflect(source: string, draft: string, { level, seed }: Acting) {
  if (
    /\b(?:hmph|obviously|proud|stubborn|pesky|precious|honestly|idiot|fine,|ugh|ridiculous|annoying|of course|as if|sigh)\b/i.test(
      draft,
    )
  )
    return draft
  const pick = (choices: string[]) => choices[Math.abs(seed) % choices.length]
  // Only the model supplies conversational fillers. Local repair varies emphasis,
  // using the speaker and object from the original commitment.
  const future =
    level === 3
      ? 'I’ll take it upon myself to '
      : level === 2
        ? 'I’ll go out of my way to '
        : 'I’ll '
  // Preserve a successful rephrasing. Give a concrete object the emphasis when a plain
  // subject/verb/object sentence can be inverted without changing its meaning.
  const base = draft
    .replace(/\bI['’]m (?:going to|gonna) /g, 'I’ll ')
    .replace(/\bI will /g, 'I’ll ')
    .replace(/\bI am /g, 'I’m ')
  if (draft !== source && /^[\p{L}’']{1,16}(?:,|…|\.{3}|!)/u.test(draft)) return draft
  const shifted = base.replace(
    /^I['’]ll (check|test|review|verify|fix|trace) the ([\w -]{3,46})\.(?= |$)/i,
    (whole, verb, object) => {
      if ((level < 2 && seed % 2) || /\b(and|or|if|to|for|before|after|with)\b/i.test(object))
        return whole
      return (
        'The ' +
        object +
        '? ' +
        future +
        verb.toLowerCase() +
        (/s$/.test(object) ? ' them.' : ' it.')
      )
    },
  )
  if (shifted !== base) return shifted
  return base
    .replace(
      /(^|[.!] )I(?:['’]ll| will) (?=(?:check|test|trace|fix|keep|leave|package|add|make|try|take|run|update|look|change|verify|start|use|adjust|handle|build|compare|review)\b)/,
      '$1' + (level === 1 ? 'I’ll personally ' : future),
    )
    .replace(
      /^I found the (bug|issue|problem|error|cause)\b/i,
      'I found that ' + pick(['pesky', 'stubborn', 'annoying']) + ' $1',
    )
    .replace(/^The ([a-z ]{2,32}) is ready\b/, 'Your precious $1 is ready')
    .replace(/^The ([a-z ]{2,32}) passed\b/, 'Of course the $1 passed')
    .replace(/^The (app|clipboard|model|renderer|engine|browser) /, 'That stubborn $1 ')
}

// Keep Markdown boundaries intact. Never ask the model to reproduce executable text or links.
export async function renderDialogue(
  text: string,
  rewrite: (line: string, correction?: string) => Promise<string | null>,
  progress: (text: string) => void,
  acting?: Acting,
) {
  const output: string[] = []
  let adapted = false
  let fence = '',
    edits = 0,
    rejected = 0
  for (const line of text.split(/\r?\n/)) {
    const marker = line.trimStart().match(/^(`{3,}|~{3,})/)?.[1]
    if (marker) {
      if (!fence) fence = marker
      else if (marker.startsWith(fence)) fence = ''
      output.push(line)
      continue
    }
    if (
      fence ||
      !line.trim() ||
      /^(?:\s*(?:#|>|\||---|\*\*[^*]+\*\*\s*$)|    |\t)/.test(line) ||
      line.includes('|') ||
      !normalize(line)
    ) {
      output.push(line)
      continue
    }
    const prefix = line.match(/^\s*(?:(?:[-+*]|\d+[.)])\s+)?(?:\*\*[^*]+\*\*\s*)?/)![0]
    const body = line.slice(prefix.length)
    const pieces: string[] = []
    const protectedText = /`|https?:|\]\(|[a-z]:[\\/]/i
    const segments =
      body.includes('?') || protectedText.test(body)
        ? parts(body, 1)
        : parts(body, acting ? 320 : 680)
    if (protectedText.test(body) && segments.every((v) => protectedText.test(v))) {
      output.push(line)
      continue
    }
    for (const sentence of segments) {
      const source = sentence.trim()
      if (
        source.length < 12 ||
        protectedText.test(source) ||
        source.includes('?') ||
        source.length > 1200 ||
        !/\p{L}/u.test(source)
      ) {
        pieces.push(source)
        continue
      }
      let result = source
      for (let attempt = 0; attempt < 2; attempt++) {
        const value = await rewrite(
          source,
          attempt
            ? 'Change the opening verb or clause in each sentence. Express your attitude toward one specific detail. Keep the exact same facts, quantities, uncertainty and actions.'
            : '',
        )
        if (!value) break
        const clean = value.trim().replace(/\s+/g, ' ')
        if (/[\[\]*_~#]|^(?:[-+>] |\d+\. )/.test(clean)) continue
        if (copiedPassage(source, clean)) continue
        if (
          acting &&
          /\b(?:until|unless|promise|instead of|by tomorrow|guarantee)\b/i.test(clean) &&
          !/\b(?:until|unless|promise|instead of|by tomorrow|guarantee)\b/i.test(source)
        )
          continue
        result = checkedLine(source, clean)
        if (result !== source) {
          const terms = source.match(/\b(?:[A-Z]{2,}|[A-Z][a-z]+[A-Z]\w*)\b/g) ?? []
          if (terms.some((term) => !result.includes(term))) {
            result = source
            continue
          }
          // A spelling or punctuation change alone isn't character acting.
          const words = (v: string) =>
            v
              .toLowerCase()
              .replace(/i['’]ll/g, 'i will')
              .replace(/[^\p{L}\p{N}]/gu, '')
          if (acting && words(source) === words(result)) {
            result = source
            continue
          }
          break
        }
      }
      if (
        acting?.key === 'Direct' &&
        ((!edits && !rejected) || ((acting.intensity ?? 0) >= 80 && !adapted))
      ) {
        const next = inflect(source, result, acting)
        if (next !== source && next !== result) {
          result = next
          adapted = true
        }
      }
      if (result !== source) edits++
      else rejected++
      pieces.push(result)
      progress([...output, prefix + pieces.join(' ')].join('\n'))
    }
    output.push(prefix + pieces.join(' '))
  }
  return { text: output.join('\n'), edits, rejected, ...(adapted ? { adapted } : {}) }
}

import { copiedPassage } from './tone.ts'
import { checkedLine, normalize, parts } from './filter.ts'

// Inflect one clause when the model returns flat technical prose. Keep the
// original predicates and objects, including their tense and negation.
type Acting = { key: string; level: number; seed: number }
function inflect(source: string, draft: string, { level, seed }: Acting) {
  if (
    /\b(?:hmph|obviously|proud|stubborn|pesky|precious|honestly|idiot|fine,|ugh|ridiculous|annoying|of course|as if|sigh)\b/i.test(
      draft,
    )
  )
    return draft
  const pick = (choices: string[]) => choices[Math.abs(seed) % choices.length]
  const future =
    level >= 3
      ? pick(['F-fine, I’ll personally ', 'Oh, for your sake, I’ll ', 'Yes, yes, I’ll personally '])
      : level === 2
        ? pick(['All right, all right, I’ll ', 'I’ll go out of my way to ', 'Oh, fine, I’ll '])
        : pick([
            'All right, I’ll personally ',
            'Fine, I’ll ',
            'I’ll personally ',
            'Okay, okay, I’ll ',
          ])
  return source
    .replace(
      /(^|[.!] )I(?:['’]ll| will) (?=(?:check|test|trace|fix|keep|leave|package|add|make|try|take|run|update|look|change|verify|start|use|adjust|handle|build|compare|review)\b)/,
      '$1' + future,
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
      /\||`|https?:|\]\(|[a-z]:[\\/]/i.test(line) ||
      !normalize(line)
    ) {
      output.push(line)
      continue
    }
    const prefix = line.match(/^\s*(?:(?:[-+*]|\d+[.)])\s+)?(?:\*\*[^*]+\*\*\s*)?/)![0]
    const body = line.slice(prefix.length)
    const pieces: string[] = []
    const segments = body.includes('?') ? parts(body, 1) : parts(body, 680)
    for (const sentence of segments) {
      const source = sentence.trim()
      if (
        source.length < 12 ||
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
        result = checkedLine(source, clean)
        if (result !== source) break
      }
      if (acting?.key === 'Direct' && !edits && !rejected) {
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

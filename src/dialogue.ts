import { checkedLine, normalize, parts } from './filter.ts'

// Keep Markdown boundaries intact. Never ask the model to reproduce executable text or links.
export async function renderDialogue(
  text: string,
  rewrite: (line: string, correction?: string) => Promise<string | null>,
  progress: (text: string) => void,
  adapt?: (source: string, candidate: string, first: boolean) => string,
) {
  const output: string[] = []
  let fence = '',
    edits = 0,
    styled = 0,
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
            ? 'Try again. Preserve facts, numbers and outcomes exactly, use different expressive phrasing, and avoid adding plans.'
            : '',
        )
        if (!value) break
        const clean = value.trim().replace(/\s+/g, ' ')
        if (/[\[\]*_~#]|^(?:[-+>] |\d+\. )/.test(clean)) continue
        result = checkedLine(source, clean)
        if (result !== source) break
      }
      if (adapt) {
        const rendered = adapt(source, result, edits === 0)
        if (rendered !== result) styled++
        result = rendered
      }
      if (result !== source) edits++
      else rejected++
      pieces.push(result)
      progress([...output, prefix + pieces.join(' ')].join('\n'))
    }
    output.push(prefix + pieces.join(' '))
  }
  return { text: output.join('\n'), edits, rejected, styled }
}

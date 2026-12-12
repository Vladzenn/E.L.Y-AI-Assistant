export function normalize(text: string) {
  let fence = ''
  return text
    .split(/\r?\n/)
    .filter((line) => {
      const prefix = line.trimStart().match(/^(`{3,}|~{3,})/)?.[1]
      if (prefix) {
        if (!fence) fence = prefix
        else if (prefix.startsWith(fence)) fence = ''
        return false
      }
      return (
        !fence &&
        !/^(?: {4}|\t|\s*(?:\||\$ |PS>|[+@-]{2,}|(?:npm|npx|git|cargo|dotnet|python3?|node|pip|powershell|pwsh|cd|curl|mkdir|sudo|Get-\w+)\s|(?:const|let|var|import|export|function)\s+\w+|[{}<>]))/i.test(
          line,
        )
      )
    })
    .join('\n')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
    .replace(/`+[^`\n]*`+/g, ' ')
    .replace(/(?:https?:\/\/|www\.|file:\/\/|mailto:)\S+/gi, ' ')
    .replace(/["'](?:[A-Za-z]:[\\/]|[~./\\])[^"'\n]+["']/g, ' ')
    .replace(/(?:^|\s|\()(?:[a-z]:[\\/]|(?:\.{1,2}|~)?[\\/]|[\w.-]+[\\/])\S+/gi, ' ')
    .replace(
      /\b[\w.-]+\.(?:tsx?|jsx?|json|py|md|cs|html|css|log|txt|exe|dll|com|org|net|io|dev|png|jpg|yml|yaml)\b/gi,
      ' ',
    )
    .replace(/^\s*(?:#{1,6}|[-*>+]|\d+[.)])\s+/gm, '')
    .replace(/[*_#~`|<>\[\]{}]/g, '')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}
export function parts(text: string) {
  const segments = [...new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(text)].map(
    (x) => x.segment,
  )
  const out: string[] = []
  for (const sentence of segments) {
    if (out.length && out.at(-1)!.length + sentence.length < 480) out[out.length - 1] += sentence
    else out.push(sentence)
  }
  return out
}

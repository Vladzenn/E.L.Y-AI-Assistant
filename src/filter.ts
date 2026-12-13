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
    .replace(/\b(?:E\. ?L\. ?Y|ELY)\b/gi, 'Ellie')
    .trim()
}
export function parts(text: string, limit = 480) {
  const segments = [
    ...new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(text),
  ].map((x) => x.segment)
  const out: string[] = []
  for (const sentence of segments) {
    if (out.length && out.at(-1)!.length + sentence.length < limit) out[out.length - 1] += sentence
    else out.push(sentence)
  }
  return out
}

// Reject edits that lose measurements, flip explicit outcomes or request new actions.
export function checkedLine(source: string, line: string) {
  if (
    !line ||
    line.length > source.length * 1.6 + 55 ||
    line.length < source.length * 0.62 ||
    /[<>\n\`]|https?:/.test(line) ||
    /\?/.test(
      line.replace(
        /(?:my deduction|right|huh|see|how inconvenient|guess what|who knew|isn.t it)\?/gi,
        '',
      ),
    )
  )
    return source
  if (
    /\b(?:will|shall|going to)\b|['\u2019]ll/i.test(line) &&
    !/\b(?:will|shall|going to)\b|['\u2019]ll/i.test(source)
  )
    return source
  if (
    /(?:^|[.!] )(?:(?:please|just) )?(?:leave|keep|try|run|fix|delete|make|check|test|deploy) /i.test(
      line,
    ) &&
    !/(?:^|[.!] )(?:(?:please|just) )?(?:leave|keep|try|run|fix|delete|make|check|test|deploy) /i.test(
      source,
    )
  )
    return source
  if (/let me /i.test(line) && !/(?:let me |I will|I['’]ll)/i.test(source)) return source
  if (
    /\b(?:bug|bugs|layout|buttons?)\b/i.test(line) &&
    !/\b(?:bug|bugs|layout|buttons?)\b/i.test(source)
  )
    return source
  if (/\b(?:I['’]ll|I will) make sure\b/i.test(line) && !/make sure/i.test(source)) return source
  const tentative = /\b(?:should|might|probably|maybe|perhaps)\b/i
  if (tentative.test(line) && !tentative.test(source)) return source
  const unchanged = /\b(?:unchanged|untouched|as (?:it is|is)|alone|no (?:edits|changes))\b/i
  if (unchanged.test(source) && !unchanged.test(line)) return source
  // A fluent paraphrase can still drop the feature being discussed.
  const subjects =
    /\b(?:dashboard|build|hud|tts|kokoro|english|japanese|subtitles?|notebook|renderer|transcript|cpu|gpu)\b/gi
  for (const match of source.matchAll(subjects)) {
    const word = match[0].toLowerCase().replace(/subtitles$/, 'subtitle')
    if (!line.toLowerCase().includes(word)) return source
  }
  const actions =
    /\b(?:deploy|publish|delete|push|submit|install|approve|fix|run|retry|edit)\w*\b/gi
  for (const match of line.matchAll(actions)) {
    const stem = match[0].toLowerCase().slice(0, 4)
    if (!source.toLowerCase().includes(stem)) return source
    const negative = (text: string) =>
      new RegExp("(?:not|never|no|cannot|n['’]t) [^.?!]{0,28}" + stem, 'i').test(text)
    if (negative(source) !== negative(line)) return source
  }
  for (const verb of [
    'fixed',
    'published',
    'deleted',
    'installed',
    'deployed',
    'pushed',
    'submitted',
    'approved',
  ]) {
    if (line.toLowerCase().includes(verb) && !source.toLowerCase().includes(verb)) return source
  }
  for (const pattern of [
    /\b(?:tomorrow|tonight|later today|next week|yesterday)\b/i,
    /\b(?:I promise|I plan to|I'll go ahead|I am going to|I'm (?:just )?going to)\b/i,
    /\b(?:as a voice actor|source passage|rewrite the|roleplay)\b/i,
  ]) {
    if (pattern.test(line) && !pattern.test(source)) return source
  }
  // A changed direction can invert a commitment even when almost every word matches.
  for (const pair of [
    [/\bopen\w*\b/i, /\bclos(?:e|ed|ing)\b/i],
    [/\benabl\w*\b/i, /\bdisabl\w*\b/i],
    [/\bbefore\b/i, /\bafter\b/i],
  ]) {
    if (
      pair.some((term) => term.test(source)) &&
      pair.some((term) => term.test(source) !== term.test(line))
    )
      return source
  }
  // A rewrite must carry content from the source, not just a similarly long quip.
  const words = source.toLowerCase().match(/[a-z]{5,}/g) ?? []
  if (
    words.length >= 3 &&
    words.filter((w) => line.toLowerCase().includes(w.slice(0, 5))).length <
      Math.ceil(words.length * 0.4)
  )
    return source
  // Reject missing sections and runaway additions even if the total length matches.
  if (words.length >= 6) {
    const kept = words.filter((w) => line.toLowerCase().includes(w.slice(0, 5))).length
    if (kept < Math.ceil(words.length * 0.77)) return source
    if (line.length > source.length * 1.38 + 24) return source
  }
  const counts = (s: string) => JSON.stringify(s.match(/\d+(?:[.,]\d+)*%?/g)?.sort() ?? [])
  if (counts(source) !== counts(line)) return source
  for (const pattern of [
    /\b(?:fail\w*|error\w*|broken)\b/i,
    /\b(?:pass\w*|succeed\w*|successful\w*)\b/i,
    /\b(?:not|never|no|cannot|unable|without)\b|n['\u2019]t\b/i,
  ]) {
    if (
      pattern.test(source) !==
      pattern.test(
        line.replace(/don['’]t (?:go worrying|worry|get too excited|get the wrong idea)/gi, ''),
      )
    )
      return source
  }
  return line
}

// Only change the text sent to speech engines. eSpeak spells HM(P)H as letters.
export function pronounce(text: string) {
  return text.replace(/\bhm+p(?:h|f)\b/gi, 'humph')
}

export function subtitles(text: string) {
  const lines = parts(text, 1)
  const result: string[] = []
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim()
    if (line.length < 28 && lines[i + 1] && line.length + lines[i + 1].length <= 120)
      line += ' ' + lines[++i].trim()
    if (line) result.push(line)
  }
  return result
}

// Short Japanese name reading for audio only. Leave English words like "likely" alone.
export function japaneseSpeech(text: string) {
  return text.replace(
    /(?<![a-z])(?:e\.?\s?l\.?\s?y|ellie)(?![a-z])|エリー(?![ァ-ヶ])|えりー/gi,
    'エリ',
  )
}

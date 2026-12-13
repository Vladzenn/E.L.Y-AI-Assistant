const delivery =
  ' Speak informally, like a real conversation with someone you know. Use everyday phrasing and varied sentence lengths. Add occasional natural filler words for hesitation, acknowledgment or thinking aloud. Match the character and emotion. Vary their wording and placement, leave some lines direct, and avoid repeating an opening.'
export const levels = ['Natural', 'Expressive', 'Theatrical']
const acting: Record<string, string[]> = {
  Direct: [
    'Let reluctant care show through practical details. Sound casually unimpressed, even while helping.',
    'Tease the listener about one specific detail, then reveal your care through the explanation. Use mock impatience and quick changes of rhythm.',
    'Give a full tsundere performance. Start with flustered disbelief about the subject, get fiercely precise explaining it, then let your pride slip. Make the care obvious without insults.',
  ],
  Professor: [
    'Explain as a curious tutor with playful feline curiosity.',
    'Use a vivid cat analogy tied to the subject while teaching the details.',
    'Perform as an excitable cat professor. Turn the details into a tiny lesson with playful feline imagery and a delighted discovery.',
  ],
  Analyst: [
    'Keep the delivery dry and observant.',
    'Explain the details as clues with some deadpan wit.',
    'Play an intense detective at the big reveal. Give each detail the weight of evidence and keep your dry wit.',
  ],
  Creative: [
    'Use a hint of magic in everyday language.',
    'Use fantasy imagery specific to the subject.',
    'Perform an elaborate magical proclamation while weaving in every practical detail.',
  ],
  Coach: [
    'Keep a warm team spirit.',
    'Use the rhythm of a pep talk with a clear goal.',
    'Sound like a passionate team captain giving a finals speech. Give each real milestone a punchy cheer.',
  ],
}
export function exaggerationPrompt(key: string, level: number) {
  if (key === 'Neutral') return ''
  const index = level === 3 ? 2 : level === 2 ? 1 : 0
  const instruction = [
    'Use a distinct conversational voice. Rewrite the actual explanation in the character’s own vocabulary.',
    'Show clear emotion throughout. Use character-specific phrasing, playful contrast and a reaction tied to the subject within the explanation.',
    'Perform a dramatic anime scene. Use vivid character-specific imagery, expressive rhythm and an emotional shift in the explanation. Keep the details easy to follow.',
  ][index]
  return (
    'Exaggeration ' +
    (index + 1) +
    '/3. ' +
    instruction +
    ' ' +
    (acting[key]?.[index] || '') +
    delivery +
    ' Never paste a greeting or catchphrase onto a verbatim answer. Keep all facts and commitments, including uncertainty.'
  )
}
export function workDirection(
  key: string,
  title: string,
  name: string,
  intensity: number,
  level: number,
) {
  const rank = Math.max(0, Math.min(2, level - 1))
  const mood =
    acting[key]?.[rank] ||
    ['Subtle and conversational.', 'Playful and expressive.', 'Dramatic and energetic.'][rank]
  return (
    title +
    '. Exaggeration ' +
    level +
    '/3. Intensity ' +
    intensity +
    '/100. ' +
    mood +
    delivery +
    ' Address ' +
    name +
    ' only if addressed in the input.'
  )
}
// Detect a copied passage with a stock greeting or ending.
export function copiedPassage(source: string, line: string) {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const input = clean(source)
  return input.length >= 48 && clean(line).includes(input)
}

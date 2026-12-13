// A style cue for generation and a conservative fallback when the small model
// loses a fact or only paraphrases. Never pass earlier answers into a new rewrite.
const cues: Record<string, [RegExp, string, string, string]> = {
  Direct: [
    /hmph|geez|honestly|obviously|worry|pesky|idiot|fluster|annoy|don.t get|you.re lucky|fine,|ridiculous|seriously/i,
    'Hmph. You really do notice everything, @.',
    'Honestly, @, you’re quite the perfectionist.',
    'Fine, fine. You’ve got my attention, @.',
  ],
  Professor: [
    /ears up|nya|paw|whisker|cat |kitten|purr|feline|meow|claw/i,
    'Ears up, @. Little lesson time!',
    'Paws on the keyboard, @!',
    'Nya, let’s take a closer look together.',
  ],
  Analyst: [
    /case|clue|detective|evidence|deduc|verdict|suspect|mystery|culprit/i,
    'Case notes, @.',
    'Let’s follow the evidence.',
    'One for the case file, @.',
  ],
  Coach: [
    /team|captain|senpai|training|let.s go|squad/i,
    'Huddle up, @!',
    'Okay, team!',
    'Let’s go, @!',
  ],
  Creative: [
    /spell|magic|arcane|realm|behold|curse|summon|enchant/i,
    'Behold, @!',
    'A page from my grimoire, @.',
    'Witness the arcane arts at work!',
  ],
  Idol: [
    /stage|show|spotlight|rehears|encore|idol|backstage/i,
    'Backstage with me, @!',
    'Cue the spotlight!',
    'One, two, and… showtime!',
  ],
  Dandere: [/um|uh|shy|…|nervous/i, 'Um… @?', 'I, um… here goes.', 'Oh… a moment, @.'],
  Deredere: [
    /sweet|love|yay|darling|dear/i,
    'Hey, sweetheart!',
    'Oh, dear @!',
    'Come sit with me, @!',
  ],
  'Onee-san': [
    /dear|darling|sweetie|ara/i,
    'Ara, @.',
    'Easy there, dear.',
    'Come here a moment, sweetie.',
  ],
  Imouto: [
    /big sis|big bro|sibling|score|beat you/i,
    'Hey, hey, @!',
    'Watch your little sis, @!',
    'Eyes on me, @!',
  ],
  'Ojou-sama': [
    /my my|elegan|refined|delight|how very/i,
    'My, my, @.',
    'A little decorum, darling.',
    'Do pay attention, @.',
  ],
  Maid: [
    /service|master|guest|serve|order/i,
    'At your service, @.',
    'Right this way, @.',
    'Allow me, @.',
  ],
  Gremlin: [
    /chaos|lol|lmao|gremlin|bruh|yikes|wild|cursed/i,
    'Okay, @. Gremlin report.',
    'Buckle up, @.',
    'Well, well. Chaos o’clock.',
  ],
  Sleepyhead: [
    /yawn|sleep|nap|zzz|mmm|…/i,
    'Mmm… hey, @.',
    'One sleepy update…',
    'Half awake, all ears, @.',
  ],
  Gyaru: [
    /totally|literally|bestie|omg|like,|vibe/i,
    'Okay, bestie!',
    'So, like, @…',
    'Hey, bestie, listen to this.',
  ],
  Himedere: [
    /royal|princess|queen|majesty/i,
    'Your princess speaks, @.',
    'A royal announcement!',
    'Hear me, dear subject.',
  ],
  Gothic: [
    /shadow|night|moon|dark|haunt/i,
    'A whisper from the shadows, @.',
    'By moonlight, @…',
    'A little midnight correspondence.',
  ],
  Gamer: [
    /quest|boss|level|co-op|gg|spawn|speedrun/i,
    'Quest log, @.',
    'Co-op update!',
    'Player two checking in.',
  ],
  Bookworm: [
    /chapter|book|page|margin|footnote/i,
    'A note in the margin, @.',
    'Let’s turn the page.',
    'Bookmark this bit, @.',
  ],
  'Childhood friend': [
    /buddy|pal|old friend|remember when/i,
    'Hey, partner.',
    'Pull up a chair, @.',
    'Between friends, @…',
  ],
  Classic: [
    /hologram|pixel|circuit|holo/i,
    'Your favorite hologram here, @.',
    'A little holographic aside, @.',
    'From my side of the screen…',
  ],
}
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
  return (
    'Your role is ' +
    title +
    '. Listener: ' +
    name +
    '. Character intensity ' +
    intensity +
    '/100. ' +
    exaggerationPrompt(key, level)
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
export function characterLine(
  source: string,
  candidate: string,
  key: string,
  name: string,
  seed: number,
  intensity: number,
  level = 1,
) {
  const cue = cues[key]
  if (!cue || intensity < 30 || !/[a-z]{3,}/i.test(source) || /[^\x00-\x7f]{5}/.test(source))
    return candidate
  const original = copiedPassage(source, candidate)
  const cuesInLine = candidate.match(new RegExp(cue[0].source, 'gi')) || []
  const novel = cuesInLine.filter((word) => !source.toLowerCase().includes(word.toLowerCase()))
  const weakIntro =
    level > 1 &&
    key === 'Direct' &&
    novel.length === 1 &&
    /^(?:hmph|geez|honestly|fine,)[,.! ]/i.test(candidate)
  if (!original && candidate !== source && novel.length && !weakIntro) return candidate
  const opening = String(cue[1 + (Math.abs(seed) % 3)]).replace('@', () => name)
  const lines: Record<string, string[]> = {
    Direct: [
      'All right, @, I’ll',
      'Oh, @, you really are particular. Fine, I’ll',
      'You want every last detail just right, @?! Hmph, of course I’ll',
    ],
    Professor: [
      'Here’s my plan, @. I’ll',
      'Paws ready, @! I’ll',
      'Class is in session, @! Whiskers forward, paws on the keys. I’ll',
    ],
    Analyst: [
      'First step, @. I’ll',
      'My deduction, @? I’ll',
      'The evidence points one way, @. I’ll',
    ],
    Creative: [
      'Very well, @. I shall',
      'By my oath, @, I shall',
      'Witness my grand design, @! I shall',
    ],
    Coach: ['Okay, @! I’ll', 'Game plan, @! I’ll', 'Eyes on the prize, @! For the team, I’ll'],
  }
  const rank = level === 3 ? 2 : level === 2 ? 1 : 0
  const draft =
    original ||
    weakIntro ||
    candidate.toLowerCase().includes(name.toLowerCase() + ', ' + name.toLowerCase())
      ? source
      : candidate
  const first = lines[key]?.[rank]?.replace('@', () => name)
  if (key === 'Direct' && /^I['’]d (?:try|start|suggest|recommend) /i.test(draft)) {
    const intro = [
      'If you ask me, @, I’d',
      'Hold on, @. Before you go overboard, I’d',
      'Whoa, @! You’re getting way ahead of yourself. I’d',
    ][rank].replace('@', () => name)
    return draft
      .replace(/^I['’]d/i, () => intro)
      .replace(/\bI['’]ll check\b/, 'And yes, I’ll check')
  }
  const isPlan = /^I['’]ll /i.test(draft)
  let text = draft
  if (key === 'Direct') {
    text = text
      .replace(/\bI['’]ll also\b/, 'And of course I’ll')
      .replace(/\bThen I['’]ll\b/, rank ? 'And yes, I’ll' : 'Then I’ll')
      .replace(
        /(?<=. )I['’]ll keep\b/,
        rank === 2
          ? 'You had better believe I’ll keep'
          : rank
            ? 'And yes, I’ll keep'
            : 'I’ll make sure to keep',
      )
      .replace(/\bI['’]ll check\b/, 'I’ll take a proper look at')
  } else if (key === 'Professor') {
    text = text
      .replace(/\bThen I['’]ll\b/, 'Next up, I’ll')
      .replace(/\bI['’]ll check\b/, 'I’ll get my whiskers into')
  } else if (key === 'Analyst') text = text.replace(/\bThen I['’]ll\b/, 'My next move? I’ll')
  if (isPlan && first) return text.replace(/^I['’]ll/i, () => first)
  if (text !== draft && isPlan) return text
  if (text !== draft && text.includes(name)) return text
  return opening + ' ' + text
}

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
export function actingCue(key: string, seed: number, name: string) {
  const cue = cues[key]
  return cue
    ? 'For tone, imagine saying “' +
        String(cue[1 + (seed % 3)]).replace('@', () => name) +
        '” in this scene. Use that attitude in the wording of the actual details.'
    : ''
}
export function characterLine(
  source: string,
  candidate: string,
  key: string,
  name: string,
  seed: number,
  intensity: number,
) {
  const cue = cues[key]
  if (!cue || intensity < 30 || !/[a-z]{3,}/i.test(source) || /[^\x00-\x7f]{5}/.test(source))
    return candidate
  if (candidate !== source && cue[0].test(candidate)) return candidate
  const opening = String(cue[1 + (Math.abs(seed) % 3)]).replace('@', () => name)
  const tokens = (s: string) =>
    s
      .toLowerCase()
      .match(/[a-z]+/g)
      ?.slice(0, 3)
      .join(' ')
  if (candidate !== source && tokens(candidate) === tokens(opening)) return candidate
  // Let the character speak through the sentence itself, with the facts intact.
  const changes: Record<string, [string, string]> = {
    Direct: ['I’ll take a proper look at', 'And yes, I’ll'],
    Professor: ['I’ll get my whiskers into', 'Next up, I’ll'],
    Analyst: ['I’ll investigate', 'My next move? I’ll'],
    Creative: ['I shall examine', 'And then I shall'],
    Coach: ['I’ll take point on checking', 'Next round, I’ll'],
  }
  let text = candidate
  const replacements = changes[key]
  if (replacements) {
    text = text
      .replace(/^I'll check\b/i, replacements[0])
      .replace(/^I’ll check\b/i, replacements[0])
      .replace(/\bThen I['’]ll\b/, replacements[1])
    if (key === 'Direct')
      text = text
        .replace(/\bI['’]ll also\b/, 'And of course I’ll')
        .replace(/^Your screenshot shows /, 'There, right in your screenshot. I can see ')
    if (key === 'Professor')
      text = text.replace(/^Your screenshot shows /, 'In your screenshot, my cat eyes spotted ')
  }
  if (text !== candidate && seed % 2 === 0 && key !== 'Direct') return text
  if (seed % 3 === 2 && /[.!]$/.test(text) && !text.endsWith('?')) return text + ' ' + opening
  return opening + ' ' + text
}

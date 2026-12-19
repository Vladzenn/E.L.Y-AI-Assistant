export const dates: Record<string, string> = {
  '01-01': 'New Year',
  '02-14': 'Chocolate day',
  '03-09': 'Music day',
  '04-01': 'Teto’s birthday',
  '08-31': 'Miku’s birthday',
  '09-15': 'E.L.Y’s birthday',
  '10-31': 'Halloween',
  '11-01': 'Neru’s birthday',
  '12-24': 'Christmas Eve',
  '12-25': 'Christmas',
  '12-31': 'Countdown',
}
export function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function calendar(key: string, weather: string) {
  const month = Number(key.slice(5, 7)),
    n = Number(key.slice(-2)) + month * 31
  return {
    event:
      dates[key.slice(5)] ||
      (n % 13 === 0
        ? 'Movie night'
        : n % 17 === 0
          ? 'Garden concert'
          : n % 23 === 0
            ? 'Baking contest'
            : ''),
    weather:
      weather === 'Seasonal'
        ? n % 5 === 0
          ? month === 12 || month < 3
            ? 'Snow'
            : 'Rain'
          : n % 7 === 0
            ? 'Mist'
            : 'Clear'
        : weather,
  }
}
export const estate = {
  floor: 1,
  walls: 0,
  previousFloor: 1,
  roof: 0,
  spread: false,
  below: false,
  clean: false,
  preview: '',
  weather: 'Seasonal',
  sound: 0.32,
  voice: 0.42,
  room: 0.23,
  muted: false,
  journal: [] as string[],
  bonds: {} as Record<string, number>,
  outfits: [0, 0, 0, 0],
  custom: {} as Record<string, string>,
}
export function saveEstate() {
  const {
    journal,
    bonds,
    weather,
    sound,
    voice,
    room,
    muted,
    outfits,
    custom,
    floor,
    walls,
    previousFloor,
    roof,
    spread,
    below,
    clean,
  } = estate
  try {
    localStorage.setItem(
      'ely.estate3',
      JSON.stringify({
        journal,
        bonds,
        weather,
        sound,
        voice,
        room,
        muted,
        outfits,
        custom,
        floor,
        walls,
        previousFloor,
        roof,
        spread,
        below,
        clean,
      }),
    )
  } catch {}
}
try {
  Object.assign(estate, JSON.parse(localStorage.getItem('ely.estate3') || '{}'))
} catch {}
for (const key of ['floor', 'previousFloor', 'walls', 'roof'] as const) {
  if (
    !Number.isInteger(estate[key]) ||
    estate[key] < 0 ||
    estate[key] > (key === 'roof' ? 2 : key === 'walls' ? 3 : 4)
  )
    estate[key] = key === 'floor' || key === 'previousFloor' ? 1 : 0
}
export function today() {
  const key = estate.preview || dayKey(new Date()),
    data = calendar(key, estate.weather)
  return { ...data, key, event: estate.custom[key.slice(5)] || data.event }
}
export function remember(line: string) {
  if (estate.preview) return
  const entry = dayKey(new Date()) + ' · ' + line
  if (!estate.journal.includes(entry)) {
    estate.journal.unshift(entry)
    estate.journal.length = Math.min(estate.journal.length, 90)
    saveEstate()
  }
}
const local: Record<string, string[][]> = {
  Movie: [
    ['Who picked this one?', 'Nano sat on the remote.'],
    ['That key was on the desk before.', 'Wait, are we watching a time loop?'],
    ['I know this song.', 'You played it here last week.'],
    ['Lights down a little?', 'I’ll leave the hall lamp on.'],
    ['Was that the last train?', 'Look at the clock behind her.'],
    ['We should stay for the credits.', 'There’s a scene at the very end.'],
    ['Can you turn on subtitles?', 'Done. Pass the popcorn?'],
    ['Is that the same street?', 'The bakery sign changed.'],
  ],
  SmallTalk: [
    ['What’s in the oven?', 'Cinnamon rolls. Give them ten minutes.'],
    ['Was that thunder?', 'Just the washing machine again.'],
    ['Has anyone seen my pen?', 'Check the piano bench.'],
    ['Coffee or tea?', 'Tea with a little honey, please.'],
    ['How’s that sketch coming along?', 'Almost there. I’m fixing the hands.'],
    ['Did you water the herbs?', 'Just the basil. The mint is fine.'],
    ['Where’s Nano?', 'Asleep under the table.'],
    ['I found our old photos.', 'Let’s frame the one with Nano.'],
    ['Any plans for tomorrow?', 'A walk before breakfast sounds good.'],
    ['The hallway smells amazing.', 'Fresh laundry. I changed the sheets.'],
    ['Do we have lemons?', 'Two left in the fridge.'],
    ['Fancy a game later?', 'Yes, but you’re keeping score.'],
  ],
  Eating: [
    ['Save me the last slice?', 'Only if we split it.'],
    ['Did you make this?', 'Nano supervised.'],
    ['Crumbs on your sleeve.', 'Evidence of a good breakfast.'],
  ],
  Piano: [
    ['Try a higher harmony.', 'From the chorus?'],
    ['One more song?', 'Only if you sing too.'],
  ],
  Library: [
    ['Did you finish it?', 'No spoilers, please!'],
    ['You left a bookmark.', 'Keep it for your next read.'],
  ],
  Garden: [
    ['Look at Nano go!', 'There goes the ball.'],
    ['Tea out here?', 'I’ll bring the cups.'],
  ],
  Birthday: [
    ['Hide the cake!', 'She can see you.'],
    ['Did you sign the card?', 'Even Nano left a paw print.'],
    ['One more photograph?', 'Everybody squeeze in!'],
  ],
  Rain: [
    ['There goes our walk.', 'Hot chocolate instead?'],
    ['Listen to the rain.', 'Let’s stay here a little longer.'],
  ],
  Friends: [
    ['Same time tomorrow?', 'I saved your seat.'],
    ['Another rematch?', 'Best of five this time.'],
  ],
}
// Each invitation branches into a plan and an answer from the initiator.
const invitations = [
  ['bake some bread', 'try the cinnamon swirl', 'save a slice for breakfast'],
  ['record a duet', 'start with the harmony', 'warm up first'],
  ['go for a walk', 'take the long way home', 'bring an umbrella'],
  ['watch a mystery', 'guess the ending halfway through', 'hide the remote from Nano'],
  ['make a playlist', 'pick one song each', 'start with that old demo'],
  ['sketch the garden', 'draw it in ink', 'try a sunset version'],
  ['make pancakes', 'try lemon and sugar', 'flip them this time'],
  ['practice piano', 'play the bridge slowly', 'record a take'],
  ['paint mugs', 'use the blue glaze', 'sign the bottoms'],
  ['build a blanket fort', 'use the big cushions', 'leave room for Nano'],
  ['play cards', 'try a new game', 'keep score on paper'],
  ['have a picnic', 'pack strawberry sandwiches', 'sit under the trees'],
  ['make iced tea', 'add fresh mint', 'freeze some lemon slices'],
  ['try a puzzle', 'sort the corners first', 'leave it out overnight'],
  ['take some photos', 'use the garden as a backdrop', 'set the timer'],
  ['plant some herbs', 'start with basil', 'paint little signs'],
  ['practice that dance', 'slow the music down', 'move the chairs first'],
  ['watch the stars', 'look for Orion', 'take blankets up to the roof'],
  ['write a song', 'start with the chorus', 'use that rhyme from yesterday'],
  ['make dumplings', 'try two fillings', 'fold them by hand'],
  ['swap books', 'use our favorite bookmarks', 'leave notes in the margins'],
  ['learn a magic trick', 'try the disappearing coin', 'practice in the mirror'],
  ['design stickers', 'draw tiny versions of us', 'make a shiny set'],
  ['make a time capsule', 'include a letter each', 'open it next spring'],
  ['try origami', 'fold a whole flock', 'hang them by the window'],
  ['make a new dessert', 'use up the berries', 'taste it before dinner'],
  ['do karaoke', 'pick songs for each other', 'finish with a duet'],
  ['rearrange the shelves', 'sort everything by color', 'leave space for plants'],
  ['write postcards', 'draw the house on them', 'send one to ourselves'],
  ['make soup', 'roast the tomatoes first', 'bake some croutons'],
  ['learn chess', 'play without a timer', 'start with a short game'],
  ['go cloud watching', 'name the weird ones', 'sketch our favorites'],
]
const plans = invitations.map(([idea, a, b]) =>
  [
    'Want to ' + idea + '?',
    'We could ' + idea + ' later.',
    'Still up to ' + idea + ' tonight?',
    'I have an idea. Let?s ' + idea + '.',
    'When can we ' + idea + '?',
    'How about we ' + idea + ' tomorrow?',
  ].flatMap((q) =>
    [a, b].flatMap((first, i) => {
      const next = i ? a : b
      return [
        [q, 'Sure! Can we ' + first + '?', 'Yes! And let?s ' + next + '.'],
        [
          q,
          'Only if we ' + first + '.',
          'Deal. I wanted to ' + next + ', too.',
          'I was hoping you?d say that.',
        ],
        [
          q,
          'I was thinking we could ' + first + '.',
          'Good call. Should we ' + next + '?',
          'Absolutely.',
        ],
      ]
    }),
  ),
)
const cooldown = 3 * 3600000
let used: Record<string, number> = {}
try {
  used = JSON.parse(localStorage.getItem('ely.banter') || '{}') || {}
} catch {}
export function conversation(
  a: number,
  b: number,
  pose: string,
  other: string,
  k: number,
  day: ReturnType<typeof today>,
) {
  const key = Math.min(a, b) + '-' + Math.max(a, b),
    score = estate.bonds[key] || 0
  if (!estate.preview) {
    estate.bonds[key] = Math.min(100, score + 1)
    saveEstate()
  }
  const pool =
    day.event === 'Movie night' && [pose, other].includes('Watching TV')
      ? local.Movie
      : day.event.includes('birthday')
        ? local.Birthday
        : day.weather === 'Rain'
          ? local.Rain
          : local[pose] ||
            local[other] ||
            (/pond|Pergola/.test(pose) ? local.Garden : score >= 4 ? local.Friends : null)
  const now = Date.now()
  const available = (lines: string[]) => !(now - used[lines.join('|')] < cooldown)
  const topics = plans
    .map((_, i) => i)
    .sort((a, b) => (used['topic' + a] || 0) - (used['topic' + b] || 0))
  let options = (pool || []).filter(available)
  if (!options.length) options = local.SmallTalk.filter(available)
  let topic = -1
  if (!options.length) {
    topic = topics.find((i) => plans[i].some(available)) ?? -1
    if (topic < 0) return []
    options = plans[topic].filter(available)
  }
  const lines = options[Math.floor(Math.random() * options.length)]
  if (topic >= 0) used['topic' + topic] = now
  used[lines.join('|')] = now
  for (const key in used) if (now - used[key] >= cooldown) delete used[key]
  try {
    localStorage.setItem('ely.banter', JSON.stringify(used))
  } catch {}
  return lines
}
export const household = { follow: -1 }
export function previousActivity() {
  try {
    const value = JSON.parse(localStorage.getItem('ely.place3') || 'null')
    if (
      value &&
      Array.isArray(value.turns) &&
      value.turns.length === 4 &&
      value.turns.every(Number.isFinite) &&
      Number.isFinite(value.time)
    )
      return value as { time: number; turns: number[] }
  } catch {}
  return null
}
export function checkpoint(turns: number[]) {
  if (!estate.preview)
    try {
      localStorage.setItem('ely.place3', JSON.stringify({ time: Date.now(), turns }))
    } catch {}
}
export function milestone(hour: number, event: string) {
  if (!event) return ''
  if (event === 'Movie night')
    return hour < 17 ? 'Choosing a movie' : hour < 22 ? 'Screening' : 'Credits'
  return hour < 7
    ? 'Gifts wrapped'
    : hour < 12
      ? 'Breakfast'
      : hour < 17
        ? 'Preparations'
        : hour < 22
          ? 'Dinner'
          : 'Afterglow'
}

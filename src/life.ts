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
    ['I found our old photos.', 'Let’s put them in the scrapbook.'],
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
const used: string[] = []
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
  const recent = estate.journal.slice(0, 14)
  const fresh = (lines: string[][]) =>
    lines.filter(([first]) => !recent.some((line) => line.includes(first)) && !used.includes(first))
  const options = fresh(pool || [])
  const choices = options.length ? options : fresh(local.SmallTalk)
  const pair = choices.length
    ? choices[Math.floor(Math.random() * choices.length)]
    : local.SmallTalk[k % local.SmallTalk.length]
  used.unshift(pair[0])
  used.length = Math.min(10, used.length)
  return pair
}
export const household = {
  follow: -1,
  invite: 0,
  capture: false,
  photos: [] as { date: string; title: string; image: string }[],
  greet: false,
}
try {
  household.photos = JSON.parse(localStorage.getItem('ely.photos3') || '[]')
} catch {}
export function savePhoto(source: HTMLCanvasElement, title: string) {
  const c = document.createElement('canvas')
  c.width = 480
  c.height = Math.max(120, Math.min(400, Math.round((480 * source.height) / source.width)))
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height)
  household.photos.unshift({
    date: dayKey(new Date()),
    title,
    image: c.toDataURL('image/jpeg', 0.82),
  })
  household.photos.length = Math.min(12, household.photos.length)
  try {
    localStorage.setItem('ely.photos3', JSON.stringify(household.photos))
  } catch {
    household.photos.pop()
  }
}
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

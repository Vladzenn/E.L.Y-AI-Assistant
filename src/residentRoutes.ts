export type Point = { x: number; y: number; z: number }
export type Station = Point & { pose: string; heading: number; path: Point[] }
const pt = (x: number, z: number, y = 0) => ({ x, z, y })
const station = (pose: string, heading: number, ...path: Point[]): Station => ({
  ...path[path.length - 1],
  pose,
  heading,
  path,
})
// Waypoints in Cascade plan coordinates, common to every resident.
const foyer = [pt(-1, -3.4)]
const level = (floor: number) => (x: number, z: number) =>
  pt(x, z, Number((3.6 * floor).toFixed(2)))
const at = level(1),
  suite = level(2),
  roof = level(3)
function flight(n: number) {
  const start = level(n),
    end = level(n + 1),
    mid = level(n + 0.5)
  return [
    start(-1, -5),
    mid(-1, -8.4),
    mid(-1, -9.1),
    mid(1, -9.1),
    mid(1, -8.4),
    end(1, -5),
    end(1, -4.35),
  ]
}
const living = [...foyer, ...flight(0)]
const suites = [...living, at(-1, -4.35), ...flight(1)]
const terrace = [...suites, suite(-1, -4.35), ...flight(2), roof(0, -4)]
const sign = (i: number) => (i % 2 ? 1 : -1)
const suitePath = (i: number) => {
  const z = i < 2 ? -4.77 : -2.1
  return [...suites, suite(0, -4.35), suite(0, z), suite(sign(i) * 4.47, z)]
}
export const room = (i: number) => station('In room', 0, ...suitePath(i))
export const bed = (i: number) => {
  const z = i < 2 ? -7.12 : 0.23,
    s = sign(i)
  return station(
    'Sleeping',
    (-s * Math.PI) / 2,
    ...suitePath(i),
    suite(s * 6.21, i < 2 ? -4.77 : -2.1),
    suite(s * 6.21, z),
    suite(s * 8.05, z),
  )
}
export const desk = (i: number) => {
  const x = 4.1 + 1.6 * i
  return station('Working', Math.PI, ...foyer, pt(x, -3.4), pt(x, -7.63))
}
export const meeting = (i: number) => {
  const x = i % 2 ? 7.39 : 5.61
  return station(
    'Meeting',
    i < 2 ? 0 : Math.PI,
    ...foyer,
    pt(-1, 1.5),
    pt(3.9, 1.5),
    pt(3.9, i < 2 ? 0.65 : 4.13),
    pt(x, i < 2 ? 0.65 : 4.13),
    pt(x, i < 2 ? 1.25 : 3.55),
  )
}
const meals = [0, 1, 2, 3].map((i) => {
  const s = i < 2 ? -1 : 1,
    x = 3.25 + s * 1.26,
    z = 2.35 + (i % 2 ? 0.8 : -0.8)
  return station(
    'Eating',
    (-s * Math.PI) / 2,
    ...living,
    at(x + s * 0.68, -2),
    at(x + s * 0.68, z),
    at(x, z),
  )
})
const garden = [...foyer, pt(-1, 5.8), pt(-1, 7.28)]
const lawn = [...garden, pt(2.25, 7.28), pt(2.25, 10.6)]
const outdoor = [
  station('Fountain', Math.PI / 2, ...garden, pt(-4.28, 7.28), pt(-4.28, 10.6)),
  station('Garden', Math.PI, ...lawn, pt(12.98, 10.6), pt(12.98, 5)),
  station('Roof garden', Math.PI, ...terrace, roof(-5, -4)),
  station('Pool terrace', Math.PI, ...living, at(6, -3), at(6, 6.45), at(4, 6.45)),
]
const wings = [
  station('Library', Math.PI, ...foyer, pt(-1, 1.5), pt(4.76, 1.5), pt(5.4, 0.36)),
  station('Piano', -Math.PI / 2, ...foyer, pt(-1, 2.65), pt(-3.72, 2.65)),
  station('Gym', Math.PI, ...foyer, pt(-6.6, -3.4), pt(-6.6, -5.42)),
  station('Tea', Math.PI, ...terrace, roof(2.8, -4), roof(4.92, -4.15)),
]
const cinema = (i: number) =>
  station(
    'Watching TV',
    Math.PI,
    ...living,
    at(0, -3),
    at(-6.6 + (i - 1.5) * 1.325, -3),
    at(-6.6 + (i - 1.5) * 1.325, -5.72),
  )
const lounge = [
  cinema(1),
  station(
    'Relaxing',
    Math.PI,
    ...living,
    at(-4, -2),
    at(-3.35, -2),
    at(-3.35, 3.56),
    at(-5.72, 3.56),
  ),
  station('Making tea', Math.PI, ...living, at(4.88, -4.35), at(4.88, -5.48)),
  station('Kitchen', Math.PI, ...living, at(8, -4.35), at(8, -5.48)),
]
export const initial = [desk(0), wings[1], outdoor[0], wings[0]]
export function routine(i: number, n: number) {
  return [wings[i], outdoor[i], lounge[i], meals[i], room(i)][n % 5]
}
export function pathBetween(a: Station, b: Station): Point[] {
  if (a === b) return []
  let common = 0
  while (common < Math.min(a.path.length, b.path.length)) {
    const p = a.path[common],
      q = b.path[common]
    if (p.x !== q.x || p.z !== q.z || p.y !== q.y) break
    common++
  }
  return [...a.path.slice(Math.max(0, common - 1), -1).reverse(), ...b.path.slice(common)]
}
export function facing(heading: number, azimuth: number) {
  const relative = heading - azimuth
  const arc = Math.atan2(Math.sin(relative), Math.cos(relative))
  const sector = Math.floor((Math.abs(arc) * 3) / Math.PI + 0.5 - 1e-8)
  return arc < 0 ? (6 - sector) % 6 : sector
}
export const chatLines = [
  ['Tea break?', 'I’ll bring the cups.'],
  ['Hear that melody?', 'Play it again!'],
  ['The garden looks lovely.', 'Let’s go for a walk.'],
  ['Want the last slice?', 'Half each?'],
  ['Movie later?', 'I’ll save you a seat.'],
  ['The light’s perfect.', 'I should grab my sketchbook.'],
]

export function destination(
  i: number,
  n: number,
  hour: number,
  party: boolean | string,
  wet: boolean,
) {
  if (party === true) return meals[i]
  if (party === 'Movie night' && hour >= 17 && hour < 23) {
    const seats = [0, 1, 2, 3].map(cinema)
    return [seats[i], seats[i], wings[i], seats[i], wet ? wings[i] : outdoor[i], lounge[i]][n % 6]
  }
  if (party && hour >= 17 && hour < 22 && n % 6 === 0) return meals[i]
  if (party && hour >= 10 && hour < 12 && n % 4 === 0) return meeting(i)
  const study = station(['Reading', 'Composing', 'Baking', 'Gaming'][i], Math.PI, ...room(i).path)
  const preferred = [wings[0], wings[1], lounge[2], study]
  if (hour >= 12 && hour < 13 && n % 4 === 0) return meals[i]
  const list = [
    preferred[i],
    wet ? lounge[i] : outdoor[i],
    lounge[i],
    meals[i],
    room(i),
    preferred[i],
    study,
    wings[i],
  ]
  return list[(n + Math.floor(hour / 3)) % list.length]
}
export const petSpots = [
  station('Cushion', 0, ...foyer, pt(-1, 3.7), pt(1.65, 3.7)),
  station('Porch', 0, ...garden),
  station('Garden', Math.PI, ...lawn, pt(8, 10.6), pt(8, 7.22)),
  station('Fountain', Math.PI, ...lawn, pt(2.25, 13.86), pt(-1, 13.86)),
  station('Library', Math.PI, ...foyer, pt(-1, 1.5), pt(4.33, 1.5)),
]

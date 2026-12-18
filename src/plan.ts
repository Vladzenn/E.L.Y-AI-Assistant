type R = Record<string, any>
export type Plan = {
  events: R[]
  tasks: R[]
  entries: R[]
  routines: R[]
  photos: R[]
  done: R[]
  overrides: R[]
  moves: R[]
  prefs: R
}
export const empty = (): Plan => ({
  events: [],
  tasks: [],
  routines: [],
  entries: [],
  photos: [],
  done: [],
  overrides: [],
  moves: [],
  prefs: {},
})
export function agenda(p: Plan, date: string) {
  const day = new Date(date + 'T00:00Z'),
    dow = (day.getUTCDay() + 6) % 7
  return p.events
    .flatMap((e) => {
      const start = new Date(e.startDate + 'T00:00Z'),
        days = (+day - +start) / 86400000
      const freq = e.interval || 1,
        first = (start.getUTCDay() + 6) % 7,
        months =
          (day.getUTCFullYear() - start.getUTCFullYear()) * 12 +
          day.getUTCMonth() -
          start.getUTCMonth()
      if (days < 0 || (e.repeatUntil && date > e.repeatUntil)) return []
      const occurs =
        e.recurrence === 'DAILY'
          ? days % freq === 0
          : e.recurrence === 'WEEKDAYS'
            ? dow < 5
            : e.recurrence === 'WEEKLY'
              ? !!((e.weekdayMask || 1 << first) & (1 << dow)) &&
                Math.floor((days + first) / 7) % freq === 0
              : e.recurrence === 'MONTHLY' || e.recurrence === 'YEARLY'
                ? months % (freq * (e.recurrence === 'YEARLY' ? 12 : 1)) === 0 &&
                  day.getUTCDate() === start.getUTCDate()
                : days === 0
      const change = p.overrides.find((o) => o.scheduleId === e.id && o.occurrenceDate === date)
      if (!occurs || change?.isCancelled) return []
      const item: R = { ...e }
      for (const [k, v] of Object.entries(change || {})) if (v != null && k !== 'place') item[k] = v
      if (change?.replacePlace) item.place = change.place
      return [item]
    })
    .sort((a, b) => a.startMinute - b.startMinute)
}
const enc = new TextEncoder()
const magic = '\u0000\tDayline/1',
  end = '\u0000\u0003end'
async function digest(data: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data))
}
export async function pack(p: Plan, images: Uint8Array<ArrayBuffer>[]) {
  const parts: BlobPart[] = [magic]
  const json = enc.encode(JSON.stringify(p))
  if (json.length > 24 * 1024 * 1024 || images.length !== p.photos.length)
    throw Error('Invalid planner size or missing photos')
  for (const data of [json, ...images]) {
    const size = new DataView(new ArrayBuffer(4))
    size.setUint32(0, data.length)
    parts.push(size, data, await digest(data))
  }
  return new Blob([...parts, end], { type: 'application/octet-stream' })
}
export async function unpack(buffer: ArrayBuffer) {
  const data = new DataView(buffer),
    decode = new TextDecoder('utf-8', { fatal: true })
  let offset = magic.length
  if (decode.decode(buffer.slice(0, offset)) !== magic) throw Error('Expected Dayline/1')
  async function record(limit: number) {
    const size = data.getUint32(offset)
    offset += 4
    if (!size || size > limit || offset + size + 32 > buffer.byteLength)
      throw Error('Damaged Dayline record')
    const bytes = new Uint8Array(buffer.slice(offset, offset + size))
    offset += size
    const check = await digest(bytes)
    if (!check.every((b, i) => b === data.getUint8(offset + i)))
      throw Error('Dayline checksum mismatch')
    offset += 32
    return bytes
  }
  const p: Plan = { ...empty(), ...JSON.parse(decode.decode(await record(24 * 1024 * 1024))) }
  for (const key of Object.keys(empty()) as (keyof Plan)[])
    if (key !== 'prefs' && !Array.isArray(p[key])) throw Error('Invalid ' + key)
  if (
    p.events.some(
      (e) =>
        !Number.isSafeInteger(e.id) ||
        e.id <= 0 ||
        !e.title?.trim() ||
        !e.startDate ||
        (!e.isAllDay &&
          !(e.endMinute > e.startMinute && e.startMinute >= 0 && e.endMinute <= 1440)),
    ) ||
    new Set(p.events.map((e) => e.id)).size !== p.events.length
  )
    throw Error('Invalid event')
  const ids = new Set(p.events.map((e) => e.id))
  if (
    p.done.some((d) => !ids.has(d.id)) ||
    p.overrides.some((o) => !ids.has(o.scheduleId)) ||
    p.events.some(
      (e) =>
        !Number.isInteger(e.interval ?? 1) ||
        (e.interval ?? 1) < 1 ||
        (e.interval ?? 1) > 99 ||
        !Number.isFinite(Date.parse(e.startDate)),
    ) ||
    p.tasks.some(
      (t) =>
        !t.title?.trim() || !(t.minutes === undefined || (t.minutes >= 1 && t.minutes <= 1440)),
    ) ||
    p.routines.some(
      (r) =>
        !r.name?.trim() ||
        !Array.isArray(r.steps) ||
        !r.steps.length ||
        r.steps.length > 100 ||
        r.steps.some(
          (step: R) => !step.title?.trim() || !(step.minutes >= 1 && step.minutes <= 1440),
        ),
    ) ||
    !p.prefs ||
    typeof p.prefs !== 'object'
  )
    throw Error('Invalid Dayline records')
  const images = []
  for (const image of p.photos) images.push(await record(900000))
  if (decode.decode(buffer.slice(offset)) !== end) throw Error('Incomplete backup')
  return { p, images }
}

import { host, type Row } from './client'
import { pref, state as s, save, fail, refresh, run } from './store'
import { normalize, parts } from './filter'
let queue: Row[] = [],
  token = 0,
  last = '',
  audio: HTMLAudioElement | undefined,
  done: (() => void) | undefined
let analyser: AnalyserNode | undefined, ctx: AudioContext | undefined
const bins = new Uint8Array(128)
export function amplitude() {
  if (!analyser || !s.speaking || s.paused) return 0
  analyser.getByteTimeDomainData(bins)
  return Math.min(1, Math.sqrt(bins.reduce((v, x) => v + (x - 128) ** 2, 0) / bins.length) / 18)
}
export function speechStart() {
  run(
    host('voices').then((voices) => {
      s.voices = voices
      if (!voices.some((v: Row) => v.name === pref.voice))
        save({
          voice:
            voices.find((v: Row) => v.gender === 'Female' && v.language?.startsWith('en'))?.name ||
            voices.find((v: Row) => v.gender === 'Female')?.name ||
            voices[0]?.name ||
            '',
        })
      refresh()
    }),
  )
  window.addEventListener('silence', () => {
    stop()
    last = ''
  })
  window.addEventListener('newTurn', () => {
    last = ''
    queue = queue.filter((x) => x.kind !== 'Progress')
  })
  window.addEventListener('dialogue', (e) => {
    const entry = (e as CustomEvent).detail
    if (
      s.talkStage ||
      !pref.auto ||
      pref.mute ||
      !pref.categories[entry.kind as keyof typeof pref.categories]
    )
      return
    const text = normalize(entry.text)
    if (!/[\p{L}\p{N}]/u.test(text) || last === text) return
    last = text
    queue = queue.filter((x) => x.kind !== 'Progress')
    queue.push({ ...entry, clean: text })
    if (!s.current) void next()
    else if (s.current.kind === 'Progress' && entry.kind !== 'Progress') skip()
  })
}
export function replay(entry: Row) {
  const clean = normalize(entry.text)
  if (!clean || pref.mute) return
  stop()
  queue.push({ ...entry, clean })
  void next()
}
export function stop() {
  token++
  queue = []
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    audio = undefined
  }
  done?.()
  done = undefined
  if (s.current && pref.engine === 'Piper') run(host('cancelSpeech'))
  s.current = null
  s.speaking = false
  s.paused = false
  refresh()
}
export function skip() {
  const rest = queue
  stop()
  queue = rest
  void next()
}
export function pause() {
  s.paused = !s.paused
  if (audio) {
    if (s.paused) audio.pause()
    else run(audio.play())
  }
  refresh()
}
export function volume(value: number) {
  save({ volume: value })
  if (audio) audio.volume = value / 100
}
async function next() {
  const id = ++token
  s.current = queue.shift() || null
  s.speaking = !!s.current
  s.paused = false
  refresh()
  if (!s.current) return
  try {
    const { voice, engine, rate, pitch, piper, onnx } = pref
    for (const text of parts(s.current.clean)) {
      const wav = await host('speak', { voice, engine, rate, pitch, piper, onnx, text })
      if (id !== token) return
      if (!wav) throw Error('No local speech audio returned.')
      const a = (audio = new Audio('data:audio/wav;base64,' + wav))
      a.volume = pref.volume / 100
      if (!ctx) ctx = new AudioContext()
      if (ctx.state === 'suspended') void ctx.resume()
      if (ctx.state === 'running') {
        analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        ctx.createMediaElementSource(a).connect(analyser).connect(ctx.destination)
      }
      await new Promise<void>((resolve, reject) => {
        done = resolve
        a.onended = () => resolve()
        a.onerror = () => reject(Error('The local voice produced unreadable audio.'))
        if (!s.paused) a.play().catch(reject)
      })
      if (id !== token) return
      audio = undefined
      done = undefined
    }
  } catch (e) {
    if (id === token) fail(e)
  }
  if (id === token) void next()
}

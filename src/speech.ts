import { persona } from './identity'
import { host, type Row } from './client'
import { pref, state as s, save, fail, refresh, now, run } from './store'
import { normalize, parts, checkedLine } from './filter'
let queue: Row[] = [],
  token = 0,
  last = '',
  audio: HTMLAudioElement | undefined,
  done: (() => void) | undefined
let analyser: AnalyserNode | undefined, ctx: AudioContext | undefined
let lastRemark = 0,
  remark = -1,
  remarkTimer = 0
const clips = new Map<string, string>()
const bins = new Uint8Array(128)
export function amplitude() {
  if (!analyser || !s.speaking || s.paused) return 0
  analyser.getByteTimeDomainData(bins)
  return Math.min(1, Math.sqrt(bins.reduce((v, x) => v + (x - 128) ** 2, 0) / bins.length) / 18)
}
let generation = 0
export function setDialogue(enabled: boolean) {
  const ticket = ++generation
  save({ translateDialogue: enabled })
  s.dialogueStatus = enabled ? 'Starting' : 'Off'
  if (!enabled && s.current) stop()
  now()
  host('dialogueStatus', enabled)
    .then((status) => {
      if (generation === ticket) {
        s.dialogueStatus = status || 'Disabled'
        refresh()
      }
    })
    .catch(() => {
      if (generation === ticket) {
        s.dialogueStatus = 'Unavailable'
        refresh()
      }
    })
}
async function dialogue(entry: Row, clean: string) {
  const key = pref.personality
  const { style, example } = persona(key)
  const ticket = generation
  if (
    !pref.translateDialogue ||
    !style ||
    !['Progress', 'Final'].includes(entry.kind) ||
    !clean ||
    s.dialogueStatus === 'Disabled'
  )
    return clean
  const lines: string[] = []
  try {
    // Preserve questions verbatim, including requests for user decisions.
    for (const part of parts(clean, 520)) {
      const source = part.trim()
      if (source.includes('?') || source.length > 1600) {
        lines.push(source)
        continue
      }
      if (generation !== ticket || !s.history.some((x) => x.key === entry.key)) return clean
      const rewritten = await host('rewrite', { style, example, text: source })
      lines.push(checkedLine(source, rewritten))
    }
    const spoken = lines.join(' ')
    if (ticket !== generation || key !== pref.personality) return clean
    if (spoken !== clean) {
      entry.spoken = spoken
      const original = s.history.find((x) => x.key === entry.key)
      if (original) original.spoken = spoken
      refresh()
    }
    return spoken
  } catch {
    return clean
  }
}
export function speechStart() {
  setDialogue(pref.translateDialogue)
  if (!localStorage.getItem('ely.kokoro.v1')) {
    run(
      host('hasKokoro').then((ready) => {
        if (!ready) return
        localStorage.setItem('ely.kokoro.v1', '1')
        if (pref.engine === 'Windows') save({ engine: 'Kokoro' })
      }),
    )
  }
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
    clearTimeout(remarkTimer)
    stop()
    last = ''
  })
  window.addEventListener('newTurn', () => {
    clearTimeout(remarkTimer)
    remarkTimer = window.setTimeout(() => {
      if (
        !pref.translateDialogue ||
        !pref.reactions ||
        pref.focus ||
        pref.mute ||
        !pref.auto ||
        !s.visible ||
        !s.busy ||
        s.requests.length ||
        s.current ||
        last ||
        s.talkStage ||
        Date.now() - lastRemark < 180000
      )
        return
      lastRemark = Date.now()
      const remarks = persona(pref.personality).lines
      remark = (remark + 1 + Math.floor(Math.random() * (remarks.length - 1))) % remarks.length
      const text = remarks[remark]
      queue.push({ kind: 'Progress', text, clean: text, local: true })
      void next()
    }, 12000)
    last = ''
    queue = queue.filter((x) => x.kind !== 'Progress')
  })
  window.addEventListener('dialogue', (e) => {
    const entry = (e as CustomEvent).detail
    const text = normalize(entry.text)
    const translated = dialogue(entry, text)
    if (
      s.talkStage ||
      !pref.auto ||
      (pref.focus && entry.kind === 'Progress') ||
      pref.mute ||
      !pref.categories[entry.kind as keyof typeof pref.categories]
    )
      return
    if (!/[\p{L}\p{N}]/u.test(text) || last === text) return
    last = text
    queue = queue.filter((x) => x.kind !== 'Progress')
    queue.push({ ...entry, clean: text, translated })
    if (!s.current) void next()
    else if (s.current.kind === 'Progress' && entry.kind !== 'Progress') skip()
  })
}
export function replay(entry: Row, exact = false) {
  const clean = normalize(entry.text)
  if (!clean || pref.mute) return
  stop()
  if (!exact) entry.spoken = undefined
  queue.push({ ...entry, clean, translated: exact ? undefined : dialogue(entry, clean) })
  void next()
}
export function stop() {
  const generating = s.current && !audio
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
  if (generating && pref.engine !== 'Windows') run(host('cancelSpeech'))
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
    const { voice, engine, rate, pitch, piper, onnx, kokoro } = pref
    const local = s.current.local
    const current = s.current
    const line = current.translated ? await current.translated : current.clean
    if (id !== token) return
    if (line !== current.clean) {
      current.spoken = line
      refresh()
    }
    for (const text of parts(line, engine === 'Kokoro' ? 140 : 480)) {
      const options = { voice, engine, rate, pitch, piper, onnx, kokoro, text }
      const key = local ? JSON.stringify(options) : ''
      const wav = clips.get(key) || (await host('speak', options))
      if (id !== token) return
      if (!wav) throw Error('No local speech audio returned.')
      if (local) {
        if (clips.size >= 9) clips.clear()
        clips.set(key, wav)
      }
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

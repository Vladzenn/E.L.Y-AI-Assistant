import { voiceFilter } from './voiceFilters'
import samples from './auditions.json'
import { japaneseAudio, localized } from './language'
import { workDirection } from './tone'
import { useRef, useEffect } from 'react'
import { renderDialogue } from './dialogue'
import { persona } from './identity'
import { host, lastLocal, type Row } from './client'
import { pref, state as s, save, fail, refresh, now, run } from './store'
import { japaneseSpeech, normalize, subtitles, pronounce } from './filter'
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
export function personal(entry?: Row) {
  return (
    !!entry &&
    pref.translateDialogue &&
    pref.intensity > 0 &&
    !!persona(pref.personality).style &&
    ['Progress', 'Final'].includes(entry.kind)
  )
}
export function useVisibleDialogue(entry?: Row) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!entry || !personal(entry) || !ref.current) return
    const observer = new IntersectionObserver(([view]) => {
      if (view.isIntersecting) {
        void prepare(entry)
        observer.disconnect()
      }
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [
    entry,
    pref.translateDialogue,
    pref.personality,
    pref.intensity,
    pref.customStyle,
    pref.name,
    pref.nickname,
    pref.exaggeration,
  ])
  return ref
}
export function displayed(entry: Row, raw = false) {
  if (raw || !personal(entry)) return entry.text
  if (entry.voiceKey !== pref.personality) return 'Personalizing…'
  return entry.spoken || (entry.pending ? 'Personalizing…' : entry.text)
}
export function prepare(entry: Row): Promise<string> {
  if (!personal(entry)) return Promise.resolve(entry.text)
  const key = pref.personality
  const ticket = generation
  const signature = JSON.stringify([
    11,
    pref.exaggeration,
    pref.modelRevision,
    key,
    pref.intensity,
    key === 'Custom' ? pref.customStyle : '',
    pref.nickname || pref.name,
  ])
  if (entry.signature !== signature) {
    entry.job = undefined
    entry.signature = signature
  }
  if (
    entry.voiceKey === key &&
    entry.job &&
    (entry.ticket === ticket || (!entry.pending && !!entry.spoken))
  )
    return entry.job
  const style = key === 'Custom' ? pref.customStyle : persona(key).style
  const history=entry.workplace?s.team.history:s.history
  const cache = 'ely.line.' + JSON.stringify([entry.workplace?entry.session:s.thread, entry.key])
  const saved = JSON.parse(localStorage.getItem(cache) || 'null')
  if (!entry.retry && saved?.text === entry.text && saved.signature === signature) {
    Object.assign(entry, {
      voiceKey: key,
      ticket,
      spoken: saved.spoken,
      job: Promise.resolve(saved.spoken),
      pending: false,
      notice: saved.notice,
    })
    return entry.job
  }
  entry.variation = (entry.variation ?? history.indexOf(entry)) + (entry.retry ? 1 : 0)
  entry.retry = false
  const context = workDirection(
    key,
    persona(key).title,
    pref.nickname || pref.name || 'Anon',
    pref.intensity,
    pref.exaggeration,
  )
  const request = Symbol()
  Object.assign(entry, { request, voiceKey: key, ticket, pending: true, spoken: '', notice: '' })
  const valid = () =>
    entry.request === request &&
    ticket === generation &&
    key === pref.personality &&
    entry.voiceKey === key &&
    (entry.workplace?s.team.history:s.history).includes(entry)
  let section = 0
  const job = renderDialogue(
    entry.text,
    async (source, correction) => {
      if (!valid()) throw Error('Stale dialogue')
      const direction = [
        'Bring the object of the work to the front of the sentence.',
        'Change the sentence rhythm and make the speaker’s attitude audible.',
        'Lead with the key detail and turn formal phrasing into a spoken conversation.',
      ][Math.abs(entry.variation + section) % 3]
      const openings = history
        .slice(Math.max(0, history.indexOf(entry) - 4), history.indexOf(entry))
        .map((e) => e.spoken?.match(/^[\p{L}’']{1,16}(?=[,…!])/u)?.[0]?.toLowerCase())
        .filter(Boolean)
      const result = await host(
        'rewrite',
        {
          style,
          text: source,
          context:
            context +
            ' ' +
            direction +
            ' ' +
            (section === 0
              ? 'Weave the character into the first sentence.'
              : 'Continue in character without another greeting.') +
            ' ' +
            (correction || ''),
        },
        entry === history.at(-1) ? 1 : 2,
        valid,
      )
      if (!result) return null
      const opening = result.match(/^[\p{L}’']{1,16}(?=[,…!])/u)?.[0]?.toLowerCase()
      if (opening && openings.includes(opening)) return source
      s.dialogueStatus = 'Ready'
      return result
    },
    (partial) => {
      section++
      if (valid()) {
        entry.spoken = partial
        refresh()
      }
    },
    { key, level: pref.exaggeration, seed: entry.variation, intensity: pref.intensity },
  )
    .then((result) => {
      if (!valid()) return entry.text
      entry.spoken = result.text
      if (!result.edits)
        entry.notice = result.rejected ? 'Original · no reliable rewrite' : 'Original'
      if (result.edits) {
        if (result.rejected) entry.notice = 'Partial'
        else if (result.adapted) entry.notice = 'Adapted'
        try {
          // Keep room for profiles and chat history in WebView storage.
          const index: string[] = JSON.parse(localStorage.getItem('ely.cacheIndex') || '[]').filter(
            (k: string) => k !== cache,
          )
          index.push(cache)
          while (index.length > 150) {
            const key = index.shift()
            if (key?.startsWith('ely.line.')) localStorage.removeItem(key)
          }
          localStorage.setItem('ely.cacheIndex', JSON.stringify(index))
          if (entry.text.length < 6500)
            localStorage.setItem(
              cache,
              JSON.stringify({
                signature,
                spoken: result.text,
                text: entry.text,
                notice: entry.notice,
              }),
            )
        } catch {
          entry.notice = 'Storage full'
        }
      }
      return result.text
    })
    .catch(() => {
      if (valid()) {
        entry.spoken = ''
        entry.notice = 'Original · local rewrite unavailable'
      }
      return entry.text
    })
    .finally(() => {
      if (entry.request === request) {
        if (!valid()) Object.assign(entry, { spoken: '', job: undefined, voiceKey: '' })
        entry.pending = false
        refresh()
      }
    })
  entry.job = job
  refresh()
  return job
}
export function speechStart() {
  setDialogue(pref.translateDialogue)
  setInterval(() => {
    if (
      pref.idleMinutes &&
      s.dialogueStatus === 'Ready' &&
      !s.localBusy &&
      !s.speaking &&
      !s.history.some((x) => x.pending) &&
      Date.now() - lastLocal > pref.idleMinutes * 60000
    ) {
      s.dialogueStatus = 'Sleeping'
      refresh()
      run(host('dialogueStatus', false))
    }
  }, 30000)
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
    stop()
    last = ''
  })
  window.addEventListener('steered', (event) => {
    const before = (event as CustomEvent).detail
    const cutoff = s.history.indexOf(before)
    if (cutoff < 0) return
    const stale = (line: Row) =>
      line.kind === 'Progress' && s.history.indexOf(line.source) <= cutoff
    queue = queue.filter((line) => !stale(line))
    if (s.current && stale(s.current)) skip()
    last = ''
  })
  window.addEventListener('newTurn', () => {
    last = ''
    queue = queue.filter((x) => x.kind !== 'Progress')
  })
  window.addEventListener('dialogue', (e) => {
    const entry = (e as CustomEvent).detail
    if(pref.workplace !== !!entry.workplace || entry.workplace)return
    const text = normalize(entry.text)
    const translated = prepare(entry)
    if (
      s.chatMode ||
      s.notebook ||
      s.talkStage ||
      pref.codexMuted ||
      !pref.auto ||
      (pref.focus && entry.kind === 'Progress') ||
      pref.mute ||
      !pref.categories[entry.kind as keyof typeof pref.categories]
    )
      return
    if (!/[\p{L}\p{N}]/u.test(text) || last === text) return
    last = text
    queue = queue.filter((x) => x.kind !== 'Progress')
    queue.push({ ...entry, codexDialogue:true, source: entry, clean: text, translated })
    if (!s.current) void next()
    else if (s.current.kind === 'Progress' && entry.kind !== 'Progress') skip()
  })
}
export function muteCodex(muted:boolean){
  save({codexMuted:muted})
  if(!muted)return
  queue=queue.filter(line=>!line.codexDialogue)
  if(s.current?.codexDialogue)skip()
}
export function sayMessenger(text:string, id:string, appearance:Row) {
  const clean = text.trim()
  if (!clean || pref.mute) return
  if (s.current && s.current.messenger !== id) stop()
  queue.push({kind:'Chat',messenger:id,appearance,text,clean,exact:true,source:{text}})
  if (!s.current) void next()
}
export function speakResident(resident:string,text:string,automatic:boolean){
  const config = pref.residentVoices[resident]
  if(automatic && !(resident==='E.L.Y'?pref.chatRead:config?.enabled))return
  replay({resident,kind:'Chat',text,appearance:resident==='E.L.Y'?{}:config?.voice},true)
}
export function replay(entry: Row, exact = false, codexDialogue=false) {
  if(codexDialogue && pref.codexMuted)return
  if (pref.mute || (entry.pending && !exact)) return
  const clean = normalize(displayed(entry, exact))
  if (!clean) return
  stop()
  queue.push({ ...entry, codexDialogue, source: entry, clean, exact })
  void next()
}
let sourceNode: MediaElementAudioSourceNode | undefined
let releaseFilter: (() => void) | undefined
export function updateFilter(settings=s.current?.appearance?{...pref,...s.current.appearance}:pref) {
  releaseFilter?.()
  releaseFilter = undefined
  if (ctx && sourceNode && analyser)
    releaseFilter = voiceFilter(ctx, sourceNode, analyser, settings.voiceFilter, settings.filterStrength)
}
function detachVoice() {
  sourceNode = undefined
  updateFilter()
  analyser?.disconnect()
  analyser = undefined
}
function connectVoice(a: HTMLAudioElement, settings=s.current?.appearance?{...pref,...s.current.appearance}:pref) {
  detachVoice()
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  if (ctx.state !== 'running' && settings.voiceFilter === 'Off') return
  analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  analyser.connect(ctx.destination)
  sourceNode = ctx.createMediaElementSource(a)
  updateFilter(settings)
}
export function audition(settings=pref) {
  if (pref.mute) return
  const clip = samples[settings.kokoro as keyof typeof samples]
  if (!clip) return
  stop()
  const id = token
  const a = (audio = new Audio('data:audio/mpeg;base64,' + clip))
  a.volume = settings.volume / 100
  connectVoice(a,settings)
  a.playbackRate = 1.07 ** settings.rate
  const clear = () => {
    if (audio === a) {
      detachVoice()
      audio = undefined
    }
  }
  a.onended = clear
  a.play().catch(() => {
    clear()
    if (id === token) fail(Error('Voice preview could not play.'))
  })
}
export function stop() {
  const generating = s.current
  token++
  queue = []
  detachVoice()
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    audio = undefined
  }
  done?.()
  done = undefined
  if (generating && (generating.appearance?.engine??pref.engine) !== 'Windows') run(host('cancelSpeech'))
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
  if (s.current) s.voiceNotice = ''
  s.speaking = !!s.current
  s.paused = false
  refresh()
  if (!s.current) return
  try {
    const settings:typeof pref = {...pref,...s.current.appearance}
    const { voice, engine, rate, pitch, piper, onnx, kokoro } = settings
    const current = s.current
    const line = current.translated ? normalize(await current.translated) : current.clean
    if (id !== token) return
    const chunks = subtitles(line)
    const caption = (text: string) =>
      /E\. ?L\. ?Y|\bELY\b/i.test(current.source?.text || '')
        ? text.replace(/\bEllie\b/g, 'E.L.Y')
        : text
    const jp = !current.messenger && japaneseAudio(settings),
      jpText = !current.messenger && settings.dialogueLanguage === 'Japanese'
    const captions = chunks.map(caption)
    if (chunks.length) {
      current.subtitle = jpText ? 'Translating…' : captions[0]
      refresh()
    }
    // Synthesize at most one chunk ahead, while the current one plays.
    const synth = (i: number) =>
      (async () => {
        const text = chunks[i]
        let spoken: string
        try {
          spoken = current.messenger ? text : await localized(current.message || current.source, text, jp)
        } catch (error) {
          throw Error('Translation failed · ' + String(error))
        }
        if (id !== token) return null
        if (current.messenger) captions[i] = spoken
        else if (jpText === jp) captions[i] = jpText ? spoken : caption(spoken)
        else if (jpText || /[ぁ-んァ-ヶ一-龯]/.test(text)) {
          try {
            captions[i] = await localized(current.message || current.source, text, jpText)
          } catch {
            captions[i] = caption(text)
          }
        }
        if (id !== token) return null
        if (i === 0) {
          current.subtitle = captions[i]
          refresh()
        }
        const options = {
          messenger: !!current.messenger,
          voicevox: settings.voicevox,
          voice,
          engine,
          rate,
          pitch,
          piper,
          onnx,
          kokoro,
          text: jp
            ? japaneseSpeech(
                settings.pronunciation
                  .split('\n')
                  .slice(0, 64)
                  .reduce((line, entry) => {
                    const [word, reading] = entry.split('=').map((x) => x.trim())
                    return word && reading && reading.length <= 50
                      ? line.replaceAll(word, () => reading)
                      : line
                  }, spoken),
              )
            : current.messenger ? spoken : pronounce(spoken),
        }
        return host('speak', options)
      })().then(
        (wav) => ({ wav, error: null }),
        (error) => ({ wav: null, error }),
      )
    let pending = chunks.length ? synth(0) : null
    for (let i = 0; pending; i++) {
      const { wav, error } = await pending
      if (id !== token) return
      pending = i + 1 < chunks.length ? synth(i + 1) : null
      if (error || !wav) {
        current.subtitle = captions[i]
        current.lastCue = i === chunks.length - 1
        s.voiceNotice =
          'Speech skipped · ' +
          (error instanceof Error ? error.message : String(error || 'No audio returned'))
        refresh()
        continue
      }
      const a = (audio = new Audio('data:audio/wav;base64,' + wav))
      a.volume = settings.volume / 100
      connectVoice(a)
      await new Promise<void>((resolve, reject) => {
        done = resolve
        a.onplaying = () => {
          if (id !== token || a !== audio) return
          current.lastCue = i === chunks.length - 1
          current.subtitle = captions[i]
          refresh()
        }
        a.onended = () => resolve()
        a.onerror = () => reject(Error('The local voice produced unreadable audio.'))
        if (!s.paused) a.play().catch(reject)
      })
      if (id !== token) return
      detachVoice()
      audio = undefined
      done = undefined
    }
  } catch (e) {
    if (id === token) {
      detachVoice()
      if (s.chatMode) s.voiceNotice = String(e)
      else fail(e)
    }
  }
  if (id === token) void next()
}

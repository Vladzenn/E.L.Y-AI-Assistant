import { estate } from './life'
import { pref } from './store'

export function soundscape(canvas: HTMLCanvasElement) {
  let ac: AudioContext | undefined,
    last = -1,
    track = '',
    active = false
  const bed = new Audio()
  bed.loop = true
  bed.preload = 'none'
  function unlock() {
    if (pref.mute || estate.muted) return
    ac ??= new AudioContext()
    if (ac.state === 'suspended') void ac.resume()
    if (track && bed.paused && !document.hidden && estate.room > 0) {
      active = true
      void bed.play().catch(() => {
        active = false
      })
    }
  }
  let chatter: GainNode | undefined
  function hush() {
    chatter?.disconnect()
    chatter = undefined
  }
  function quiet() {
    hush()
    active = false
    bed.pause()
  }
  const parent = canvas.parentElement!
  parent.addEventListener('pointerdown', unlock)
  document.addEventListener('visibilitychange', quiet)
  function tone(hz: number, d: number, vol: number, pan: number = 0, count = 1) {
    if (
      !ac ||
      pref.mute ||
      estate.muted ||
      document.hidden ||
      ac.currentTime - last < 0.085 ||
      vol < 0.002
    )
      return
    last = ac.currentTime
    for (let k = 0; k < count; k++) {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        p = ac.createStereoPanner(),
        t = ac.currentTime + k * (d + 0.03)
      p.pan.value = Math.max(-1, Math.min(1, pan))
      o.type = count > 1 ? 'triangle' : 'sine'
      const f = hz * (0.93 + Math.random() * 0.21)
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(f * (k % 2 ? 1.25 : 0.69), t + d)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.19 * vol, t + 0.009)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(g).connect(p).connect(ac.destination)
      o.start(t)
      o.stop(t + d + 0.01)
    }
  }
  return {
    tone,
    // Brief synthetic vowel sounds. No speech engine or dialogue audio.
    babble(line: string, pan: number) {
      hush()
      if (!ac || pref.mute || estate.muted || document.hidden || !estate.voice) return
      const bus = (chatter = ac.createGain()),
        pos = ac.createStereoPanner()
      pos.pan.value = pan * 0.7
      bus.gain.value = estate.voice * 0.26
      bus.connect(pos).connect(ac.destination)
      let t = ac.currentTime
      for (const char of Array.from(line.replace(/[^a-z ,?!]/gi, '')).slice(0, 21)) {
        if (char === ' ' || char === ',') {
          t += 0.06
          continue
        }
        const osc = ac.createOscillator(),
          env = ac.createGain()
        const duration = 0.055 + Math.random() * 0.047
        const pitch = 330 + Math.random() * 130
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(pitch, t)
        osc.frequency.exponentialRampToValueAtTime(
          pitch * (char === '?' ? 1.5 : 0.84 + Math.random() * 0.31),
          t + duration,
        )
        for (const freq of [
          [800, 1250],
          [530, 1940],
          [400, 2500],
          [620, 970],
          [420, 1100],
        ][char.charCodeAt(0) % 5]) {
          const vowel = ac.createBiquadFilter()
          vowel.type = 'bandpass'
          vowel.frequency.value = freq
          vowel.Q.value = 3
          osc.connect(vowel).connect(env)
        }
        env.gain.setValueAtTime(0, t)
        env.gain.linearRampToValueAtTime(1, t + 0.012)
        env.gain.linearRampToValueAtTime(0, t + duration)
        env.connect(bus)
        osc.start(t)
        osc.stop(t + duration)
        t += duration + 0.009
      }
    },
    quiet,
    update(zoom: number, rain: boolean) {
      if (zoom < 2 || pref.mute || estate.muted || !estate.voice) hush()
      const next = rain ? 'rain.ogg' : ''
      if (track !== next) {
        quiet()
        track = next
        if(next)bed.src=next
        else bed.removeAttribute('src')
      }
      bed.volume = Math.min(1, estate.room * 0.9 * Math.min(zoom, 1.35))
      if (document.hidden || pref.mute || estate.muted || !estate.room) {
        if (active) quiet()
      } else if (track && ac && !active) unlock()
    },
    dispose() {
      quiet()
      bed.removeAttribute('src')
      bed.load()
      parent.removeEventListener('pointerdown', unlock)
      document.removeEventListener('visibilitychange', quiet)
      void ac?.close()
    },
  }
}

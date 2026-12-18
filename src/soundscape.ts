import { estate } from './life'
import { pref } from './store'
export function soundscape(canvas: HTMLCanvasElement) {
  let ac: AudioContext | undefined,
    bed: GainNode | undefined,
    noise: BiquadFilterNode | undefined,
    last = 0
  function unlock() {
    if (ac || pref.mute || estate.muted) return
    ac = new AudioContext()
    const src = ac.createBufferSource(),
      buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate)
    const v = buf.getChannelData(0)
    for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1
    src.buffer = buf
    src.loop = true
    noise = ac.createBiquadFilter()
    bed = ac.createGain()
    bed.gain.value = 0
    src.connect(noise).connect(bed).connect(ac.destination)
    src.start()
  }
  canvas.parentElement!.addEventListener('pointerdown', unlock)
  function quiet() {
    if (bed && ac) bed.gain.setTargetAtTime(0, ac.currentTime, 0.05)
  }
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
      g.gain.linearRampToValueAtTime(0.09 * vol, t + 0.009)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(g).connect(p).connect(ac.destination)
      o.start(t)
      o.stop(t + d + 0.01)
    }
  }
  return {
    tone,
    quiet,
    update(zoom: number, rain: boolean) {
      if (!ac || !bed || !noise) return
      noise.frequency.value = rain ? 2600 : 520
      bed.gain.setTargetAtTime(
        pref.mute || estate.muted ? 0 : estate.room * (rain ? 0.14 : 0.046) * Math.min(zoom, 2),
        ac.currentTime,
        0.12,
      )
    },
    dispose() {
      canvas.parentElement?.removeEventListener('pointerdown', unlock)
      document.removeEventListener('visibilitychange', quiet)
      void ac?.close()
    },
  }
}

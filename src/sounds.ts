export const cues = [
  'Thinking',
  'Executing',
  'Editing',
  'Completed',
  'Image',
  'Approval',
  'Error',
  'Select',
  'Open',
] as const
type Cue = (typeof cues)[number]
const lastCue = new Map<string, number>()
let context: AudioContext | undefined
let last = -Infinity

export function cue(
  mode: string,
  phase: string,
  volume: number,
  quiet: boolean,
  now = performance.now(),
): phase is Cue {
  if (quiet || volume <= 0 || mode === 'Off') return false
  if (!cues.includes(phase as Cue)) return false
  if (phase === 'Completed') return true
  if (mode === 'Arcade') {
    const gap = phase === 'Select' ? 90 : phase === 'Open' ? 200 : 1200
    if (now - (lastCue.get(phase) ?? -Infinity) < gap) return false
    lastCue.set(phase, now)
    return true
  }
  if (mode !== 'All' || (phase !== 'Thinking' && phase !== 'Executing') || now - last < 8000)
    return false
  last = now
  return true
}

export function stopEffects() {
  const previous = context
  context = undefined
  if (previous) void previous.close().catch(() => {})
}

// Short sine sweeps with soft edges. No samples, polling or persistent oscillator.
export async function chime(phase: Cue, volume: number) {
  try {
    const ctx = (context ??= new AudioContext({ latencyHint: 'playback' }))
    if (ctx.state === 'suspended') await ctx.resume()
    if (ctx !== context) return
    const start = ctx.currentTime
    function ping(delay: number, from: number, to: number, duration: number) {
      const at = start + delay
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      osc.frequency.setValueAtTime(from, at)
      osc.frequency.exponentialRampToValueAtTime(to, at + duration * 0.63)
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(Math.min(100, volume) * 0.0028, at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0002, at + duration)
      gain.gain.linearRampToValueAtTime(0, at + duration + 0.012)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + duration + 0.014)
    }
    if (phase === 'Thinking') ping(0, 392, 587, 0.21)
    else if (phase === 'Executing') ping(0, 698, 349, 0.16)
    else if (phase === 'Editing') {
      ping(0, 523, 784, 0.13)
      ping(0.07, 784, 1046, 0.15)
    } else if (phase === 'Image') {
      ;[523, 659, 784, 1046].forEach((n, i) => ping(i * 0.065, n, n * 1.01, 0.31))
    } else if (phase === 'Approval') {
      ping(0, 784, 784, 0.18)
      ping(0.17, 784, 784, 0.22)
    } else if (phase === 'Error') {
      ping(0, 440, 370, 0.23)
      ping(0.115, 370, 247, 0.35)
    } else if (phase === 'Select') ping(0, 1244, 880, 0.075)
    else if (phase === 'Open') {
      ping(0, 523, 784, 0.14)
      ping(0.048, 784, 988, 0.15)
    } else {
      ping(0, 587, 587, 0.29)
      ping(0.095, 880, 880, 0.39)
    }
  } catch {
    if (context) window.dispatchEvent(new Event('effectsFailed'))
  }
}

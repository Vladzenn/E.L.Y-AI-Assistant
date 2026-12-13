type Cue = 'Thinking' | 'Executing' | 'Completed'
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
  if (phase === 'Completed') return true
  if (mode !== 'All' || (phase !== 'Thinking' && phase !== 'Executing') || now - last < 8000)
    return false
  last = now
  return true
}

// Short sine sweeps with soft edges. No samples, polling or persistent oscillator.
export async function chime(phase: Cue, volume: number) {
  try {
    const ctx = (context ??= new AudioContext({ latencyHint: 'playback' }))
    if (ctx.state === 'suspended') await ctx.resume()
    const start = ctx.currentTime
    function ping(delay: number, from: number, to: number, duration: number) {
      const at = start + delay
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      osc.frequency.setValueAtTime(from, at)
      osc.frequency.exponentialRampToValueAtTime(to, at + duration * 0.63)
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(Math.min(100, volume) * 0.001, at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.00001, at + duration)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + duration)
    }
    if (phase === 'Thinking') ping(0, 392, 587, 0.21)
    else if (phase === 'Executing') ping(0, 698, 349, 0.16)
    else {
      ping(0, 587, 587, 0.29)
      ping(0.095, 880, 880, 0.39)
    }
  } catch {
    /* Audio device availability must never block a turn. */
  }
}

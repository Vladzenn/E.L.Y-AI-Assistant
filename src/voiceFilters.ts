export const filters = ['Off', 'Robot', 'Radio', 'Hologram', 'Warm']

// Parallel dry and processed paths keep the original sentence timing.
export function voiceFilter(
  ctx: BaseAudioContext,
  input: AudioNode,
  output: AudioNode,
  mode: string,
  strength: number,
) {
  const mix = Math.min(1, Math.max(0, strength / 100))
  const nodes: AudioNode[] = [input]
  let oscillator: OscillatorNode | undefined
  function track<T extends AudioNode>(node: T) {
    nodes.push(node)
    return node
  }
  function gain(value: number) {
    const g = track(ctx.createGain())
    g.gain.value = value
    return g
  }
  function eq(type: BiquadFilterType, hz: number, db = 0) {
    const f = track(ctx.createBiquadFilter())
    f.type = type
    f.frequency.value = hz
    f.gain.value = db
    f.Q.value = 0.7
    return f
  }
  function modulate(hz: number, target: AudioParam, depth: number) {
    oscillator = track(ctx.createOscillator())
    oscillator.frequency.value = hz
    oscillator.connect(gain(depth)).connect(target)
    oscillator.start()
  }
  if (!mix || mode === 'Off' || !filters.includes(mode)) input.connect(output)
  else {
    input.connect(gain(1 - mix)).connect(output)
    const wet = gain(mix)
    wet.connect(output)
    switch (mode) {
      case 'Robot': {
        const carrier = gain(0.25)
        modulate(82, carrier.gain, 0.75)
        input.connect(carrier).connect(wet)
        break
      }
      case 'Radio':
        input
          .connect(eq('highpass', 420))
          .connect(eq('lowpass', 3200))
          .connect(eq('peaking', 1550, 4))
          .connect(wet)
        break
      case 'Hologram': {
        const delay = track(ctx.createDelay(0.05))
        delay.delayTime.value = 0.018
        modulate(1.4, delay.delayTime, 0.003)
        input.connect(gain(0.65)).connect(wet)
        input.connect(delay).connect(gain(0.35)).connect(wet)
        break
      }
      case 'Warm':
        input
          .connect(eq('lowshelf', 300, 4))
          .connect(eq('highshelf', 3200, -5))
          .connect(wet)
    }
  }
  return () => {
    oscillator?.stop()
    for (const node of nodes) node.disconnect()
  }
}

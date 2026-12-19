// Each direction has its own cell, so a change in camera angle never
// reflects a hair accessory. Overhead art is rotated by continuous heading.
export const atlasRows = 14
export function spriteFrame(direction: number, over: boolean, step: number, action: number) {
  if (over) {
    if (action === 1) return 101
    if (action === 2 || action === 6) return 102
    if (action === 3) return 103
    if (action === 7) return 97
    if (action === 4) return 98
    if (action === 5) return 99
    return step < 0 ? 100 : 104 + (step % 8)
  }
  if (action === 1) return 96
  if (action === 0) return 54 + direction * 7
  if (action < 0) return step < 0 ? direction : 6 + direction * 8 + (step % 8)
  return 54 + direction * 7 + action - 1
}
export function phase(distance: number) {
  return Math.floor(distance / 0.1075) % 8
}

// Align the painted head to the pillow and rotate the whole sleeping pose
// along the projected bed axis. This keeps the clip and ponytail on one side.
const pillows = [
  [64, 53],
  [64, 50],
  [64, 55],
  [58, 55],
]
export function sleepTransform(actor: number, over: boolean, relative: number, pitch: number) {
  const [x, y] = over ? [64, 48] : pillows[actor]
  const u = Math.sin(relative),
    v = -Math.cos(relative) * Math.sin(pitch)
  return {
    x: x / 128,
    y: 1 - y / 128,
    rotation: Math.atan2(u, -v),
    size: over ? 2.32 : Math.min(2.76, Math.max(2.04, (128 * 1.52 * Math.hypot(u, v)) / (108 - y))),
  }
}

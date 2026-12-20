// Each direction has its own cell, so a change in camera angle never
// reflects a hair accessory. Overhead art is rotated by continuous heading.
export const atlasRows = 15
export function spriteFrame(direction: number, over: boolean, step: number, action: number) {
  if (over) {
    if (action === 1) return 112 + direction
    if (action === 2 || action === 6) return 102
    if (action === 3) return 103
    if (action === 7) return 97
    if (action === 4) return 98
    if (action === 5) return 99
    return step < 0 ? 100 : 104 + (step % 8)
  }
  if (action === 1) return 112 + direction
  if (action === 0) return 54 + direction * 7
  if (action < 0) return step < 0 ? direction : 6 + direction * 8 + (step % 8)
  return 54 + direction * 7 + action - 1
}
export function phase(distance: number) {
  return Math.floor(distance / 0.1075) % 8
}

// Head anchors for the front sleep drawings.
const pillows = [
  [64, 53],
  [64, 50],
  [64, 55],
  [58, 55],
]
export function sleepTransform(
  actor: number,
  over: boolean,
  relative: number,
  pitch: number,
  direction = 0,
) {
  if (direction) {
    const rear = direction === 2 || direction === 4
    return {
      x: direction === 3 ? 0.5 : direction < 3 ? 0.31 : 0.69,
      y: direction === 3 ? 0.35 : rear ? 0.41 : 0.61,
      rotation: 0,
      size: 1.55,
    }
  }
  const [x, y] = pillows[actor]
  return { x: x / 128, y: 1 - y / 128, rotation: 0, size: 1.55 }
}

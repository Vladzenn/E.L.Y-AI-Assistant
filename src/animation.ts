export const atlasRows = 16
export function spriteFrame(direction: number, over: boolean, step: number, action: number) {
  if (over) {
    if (action === 1) return 120 + direction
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

// Compass order starts with the feet toward the camera and proceeds to screen right.
export function sleepDirection(heading: number, camera: number) {
  const sector = Math.round((heading - camera) * 4 / Math.PI)
  return ((sector % 8) + 8) % 8
}

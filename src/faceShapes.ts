export const controls = {
  cheekWidth: 'Cheek width',
  cheekHeight: 'Cheek height',
  jawWidth: 'Jaw width',
  jawAngle: 'Jaw angle',
  chinWidth: 'Chin width',
  chinLength: 'Chin length',
}
export type FaceKey = keyof typeof controls
export type FaceParams = Record<FaceKey, number>
export const faceKeys = Object.keys(controls) as FaceKey[]

export function normalizeFace(value?: unknown): FaceParams {
  const raw = value && typeof value === 'object' ? (value as Partial<FaceParams>) : {}
  const shape = {} as FaceParams
  for (const key of faceKeys) {
    const v = raw[key]
    shape[key] =
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 50
  }
  return shape
}

// All sliders run from 0 to 100. Keep the jaw inside the cheek and the
// chin below the speaking mouth, even with opposing sliders at their limits.
export function faceGeometry(value: FaceParams) {
  const p = normalizeFace(value)
  const cheek = 98 + p.cheekWidth * 0.24
  const y = 270 - p.cheekHeight * 0.34
  const chin = 330 + p.chinLength * 0.33
  const jaw = cheek * (0.65 + p.jawWidth * 0.0033)
  const angle = y + (chin - y) * (0.36 + p.jawAngle * 0.0048)
  const tip = jaw * (0.09 + p.chinWidth * 0.0062)
  const contour = `M123 163 Q127 68 242 67 Q384 70 377 163
    C376 201 ${250 + cheek} ${y - 23} ${250 + cheek} ${y}
    C${250 + cheek} ${y + 18} ${250 + jaw} ${angle} ${250 + (jaw + tip) / 2} ${(angle + chin) / 2}
    Q${250 + tip} ${chin} 250 ${chin}
    Q${250 - tip} ${chin} ${250 - (jaw + tip) / 2} ${(angle + chin) / 2}
    C${250 - jaw} ${angle} ${250 - cheek} ${y + 18} ${250 - cheek} ${y}
    C${250 - cheek} ${y - 23} 124 201 123 163Z`
  const shadow = `M123 163 Q${262 - cheek} 211 ${262 - cheek} ${y}
    C${262 - cheek} ${y + 18} ${263 - jaw} ${angle} ${258 - (jaw + tip) / 2} ${(angle + chin) / 2 - 4}
    Q${250 - tip} ${chin - 3} 250 ${chin} L110 370Z`
  return { contour, shadow }
}

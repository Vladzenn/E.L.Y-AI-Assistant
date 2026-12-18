import * as T from 'three'
// Four seamless monochrome material tiles, sampled by a single merged mesh.
export function finishes() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const p = canvas.getContext('2d')!
  let seed = 191
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const grey = (v: number) => {
    v = Math.round(v)
    return 'rgb(' + [v, v, v] + ')'
  }
  function courses(x: number, y: number, w: number, h: number, seam: number, type: number) {
    p.save()
    p.translate(x, y)
    p.beginPath()
    p.rect(0, 0, 512, 512)
    p.clip()
    p.fillStyle = grey(type === 0 ? 156 : 192)
    p.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 512; j += h)
      for (let k = -w + (((j / h) % 2) * w) / 2; k < 512; k += w) {
        p.fillStyle = grey(226 + rand() * 28)
        p.fillRect(k, j, w - seam, h - seam)
        p.fillStyle = grey(255)
        p.fillRect(k, j, w, 1.5)
        if (type === 0)
          for (let a = 0; a < 16; a++) {
            let t = j + rand() * h
            p.strokeStyle = 'rgba(72,28,11,.105)'
            p.beginPath()
            p.moveTo(k, t)
            p.bezierCurveTo(k + 70, t + rand() * 11 - 5, k + 150, t - 5, k + w, t)
            p.stroke()
          }
        if (type === 2) {
          p.fillStyle = grey(159)
          p.fillRect(k, j + h - 6, w, 6)
        }
      }
    p.restore()
  }
  courses(0, 0, 256, 32, 2, 0)
  courses(512, 0, 128, 64, 4, 1)
  courses(0, 512, 64, 64, 2, 2)
  p.fillStyle = '#eeeeee'
  p.fillRect(512, 512, 512, 512)
  for (let x = 0; x < 512; x += 32)
    for (let y = 0; y < 512; y += 32) {
      p.strokeStyle = '#c4c4c4'
      p.lineWidth = 3
      p.beginPath()
      p.moveTo(512 + x, 528 + y)
      p.lineTo(528 + x, 512 + y)
      p.lineTo(544 + x, 528 + y)
      p.lineTo(528 + x, 544 + y)
      p.closePath()
      p.stroke()
    }
  const data = p.getImageData(0, 0, 1024, 1024)
  for (let i = 0; i < data.data.length; i += 4) {
    const v = rand() * 24 - 12
    for (let k = 0; k < 3; k++) data.data[i + k] += v
  }
  p.putImageData(data, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  return tex
}
export function surface(g: T.BufferGeometry, kind: number) {
  const { position: q, normal: n } = g.attributes
  const uv = new Float32Array(q.count * 2)
  for (let i = 0; i < q.count; i++) {
    const side = Math.abs(n.getX(i)) > 0.65,
      flat = Math.abs(n.getY(i)) > 0.7
    uv[2 * i] = (side ? q.getZ(i) : q.getX(i)) / (kind === 1 ? 3.7 : 2.8)
    uv[2 * i + 1] = (flat ? q.getZ(i) : -q.getY(i)) / (kind === 1 ? 3.7 : 2.8)
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setAttribute('finish', new T.BufferAttribute(new Float32Array(q.count).fill(kind), 1))
}

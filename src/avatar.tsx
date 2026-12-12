import { useEffect, useRef } from 'react'
import { sketch } from './portrait'
import { amplitude } from './speech'
import { pref, state } from './store'
const noise = (x: number, y: number) => ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 100) / 100
export function Avatar({ phase }: { phase: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { motion, zoom, accent, avatar } = pref
  useEffect(() => {
    if (!state.visible || !avatar) return
    const canvas = ref.current!,
      g = canvas.getContext('2d')!
    const map = document.createElement('canvas')
    const c = map.getContext('2d', { willReadFrequently: true })!
    const cols = 160,
      rows = 100
    map.width = cols
    map.height = rows
    c.scale(cols / 500, rows / 500)
    const ink =
      phase === 'Error'
        ? '#f2aa99'
        : phase === 'Awaiting approval'
          ? '#ffcc88'
          : phase === 'Disconnected'
            ? '#91a3b5'
            : accent
    const palette = [
      '',
      ...Array.from({ length: 15 }, (_, i) => {
        const v = i / 14
        return (
          '#' +
          [1, 3, 5]
            .map((k) => {
              const a = parseInt(ink.slice(k, k + 2), 16)
              return Math.round(v < 0.7 ? 20 + ((a - 20) * v) / 0.7 : a + ((255 - a) * (v - 0.7)) / 0.3)
                .toString(16)
                .padStart(2, '0')
            })
            .join('')
        )
      }),
    ]
    const ramp = ['', '.', '·', ':', ';', '+', 'i', 'r', 'x', 'o', 's', 'k', '8', 'M', '#', '@']
    const atlas = document.createElement('canvas')
    atlas.width = 16 * 10
    atlas.height = 16 * 15
    const pen = atlas.getContext('2d')!
    pen.font = 'bold 15px Consolas,monospace'
    for (let j = 1; j < 16; j++)
      for (let i = 1; i < 16; i++) {
        pen.fillStyle = palette[j]
        pen.fillText(ramp[i], i * 10, j * 15 + 12)
      }
    function frame() {
      const t = motion ? performance.now() * 0.001 * (0.35 + motion / 110) : 0
      sketch(c, phase, t, motion ? amplitude() : 0)
      const pixels = c.getImageData(0, 0, cols, rows).data
      const w = canvas.width,
        h = canvas.height
      const size = (Math.min(w, h) * zoom) / 100
      const left = (w - size) / 2,
        top = (h - size) / 2
      g.clearRect(0, 0, w, h)
      const dx = size / cols,
        dy = size / rows
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let v = pixels[(y * cols + x) * 4]
          if (v < 8) continue
          const n = noise(x, y)
          if (y > rows - 12) v *= Math.min(1, (rows - y - 2) / 9)
          if (v < 75 && n < 0.17) continue
          const j = Math.min(
            15,
            Math.round((v / 12 + 1.3) * (1 + 0.12 * Math.sin(t * 1.9 + y * 0.2) + 0.25 * (n - 0.5))),
          )
          const k = Math.min(15, Math.max(1, Math.round(j * 0.87 + n * 3 - 1)))
          if (j > 0)
            g.drawImage(atlas, k * 10, j * 15, 10, 15, left + x * dx, top + y * dy, dx * 1.35, dy * 1.28)
        }
      g.font = '12px Consolas'
      for (let i = 1; i < 65; i++) {
        const x = noise(i, 1) * w,
          y = (((noise(i, 2) * h - t * ((i % 7) + 1)) % h) + h) % h
        if (Math.abs(x - w / 2) < size * 0.38 && Math.abs(y - h / 2) < size * 0.42) continue
        g.fillStyle = palette[Math.round(4 + 3 * Math.sin(i + t))]
        g.fillText(i % 6 === 0 ? '+' : '·', x, y)
      }
    }
    const observer = new ResizeObserver(() => {
      canvas.width = Math.min(2400, Math.ceil(canvas.clientWidth * Math.max(1.5, devicePixelRatio)))
      canvas.height = Math.min(2400, Math.ceil(canvas.clientHeight * Math.max(1.5, devicePixelRatio)))
      frame()
    })
    observer.observe(canvas)
    const id = motion
      ? setInterval(
          frame,
          phase === 'Speaking'
            ? 65
            : phase === 'Idle' || phase === 'Disconnected' || phase === 'Completed'
              ? 180
              : 105,
        )
      : undefined
    return () => {
      clearInterval(id)
      observer.disconnect()
    }
  }, [phase, motion, zoom, accent, avatar, state.visible])
  return (
    <div className="face">
      <canvas ref={ref} aria-label={'E.L.Y · ' + phase} />
    </div>
  )
}

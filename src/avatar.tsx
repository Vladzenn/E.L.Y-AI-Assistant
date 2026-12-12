import { useEffect, useRef } from 'react'
import { sketch } from './portrait'
import { amplitude } from './speech'
import { pref, state } from './store'
const noise = (x: number, y: number) => ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 100) / 100
export function Avatar({ phase }: { phase: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const tilt = useRef(0)
  const {
    renderer,
    motion,
    zoom,
    accent,
    avatar,
    hair,
    glasses,
    outfit,
    pin,
    charm,
    trim,
    earrings,
  } = pref
  useEffect(() => {
    if (!state.visible || !avatar) return
    const canvas = ref.current!,
      g = canvas.getContext('2d')!
    const vector = renderer === 'Vector'
    const tall = !['Blazer', 'Sailor', 'Celestial', 'Hoodie', 'Turtleneck'].includes(outfit)
    const height = tall ? 585 : 500
    const map = document.createElement('canvas')
    const c = map.getContext('2d', { willReadFrequently: true })!
    const cols = 160,
      rows = 100
    map.width = cols
    map.height = rows
    c.scale(cols / height, rows / height)
    c.translate((height - 500) / 2, 0)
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
              return Math.round(
                v < 0.7 ? 20 + ((a - 20) * v) / 0.7 : a + ((255 - a) * (v - 0.7)) / 0.3,
              )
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
    if (!vector)
      for (let j = 1; j < 16; j++)
        for (let i = 1; i < 16; i++) {
          pen.fillStyle = palette[j]
          pen.fillText(ramp[i], i * 10, j * 15 + 12)
        }
    const colors = Array.from({ length: 256 }, (_, v) => {
      const channels = [1, 3, 5].map((k, i) => {
        const a = parseInt(ink.slice(k, k + 2), 16)
        const base = [7, 12, 20][i]
        const u = (v / 218) ** 1.45
        return Math.round(u < 1 ? base + (a - base) * u : a + ((255 - a) * (v - 218)) / 37)
      })
      return 'rgb(' + channels.join(',') + ')'
    })
    const trims: Record<string, string[]> = {
      Sakura: ['#ff99bf', '#923c6c'],
      Mint: ['#72f2ce', '#207464'],
      Lilac: ['#c5a3ff', '#663e98'],
      Honey: ['#ffd580', '#ad5923'],
    }
    colors.push(...(trims[trim] ?? [colors[223], colors[110]]))
    const started = performance.now()
    const from = tilt.current
    const target =
      phase === 'Thinking' ? -0.09 : ['Awaiting approval', 'Listening'].includes(phase) ? 0.075 : 0
    let volume = 0
    const idle = ['Idle', 'Disconnected', 'Completed'].includes(phase)
    const delay = vector ? (idle ? 100 : 1000 / 24) : idle ? 250 : 125
    function frame() {
      const now = performance.now()
      const t = motion ? now * 0.001 * (0.35 + motion / 110) : 0
      const elapsed = motion ? (now - started) * 0.001 : 1
      const u = Math.min(1, elapsed / 0.32)
      tilt.current = from + (target - from) * u * u * (3 - 2 * u)
      volume += ((motion && phase === 'Speaking' ? amplitude() : 0) - volume) * 0.56
      const w = canvas.width,
        h = canvas.height
      if (!w || !h) return
      const size = (Math.min(w, h) * zoom) / 100
      const left = (w - size) / 2,
        top = (h - size) / 2
      g.clearRect(0, 0, w, h)
      const look = { hair, glasses, outfit, pin, charm, trim, earrings }
      if (vector) {
        g.save()
        g.translate(left, top)
        g.scale(size / height, size / height)
        g.translate((height - 500) / 2, 0)
        sketch(g, phase, t, volume, elapsed, look, tilt.current, colors)
        g.globalCompositeOperation = 'destination-out'
        const fade = g.createLinearGradient(0, height - 53, 0, height - 1)
        fade.addColorStop(0, 'transparent')
        fade.addColorStop(1, '#fff')
        g.fillStyle = fade
        g.fillRect(-50, height - 88, 600, 140)
        g.restore()
        return
      }
      c.clearRect(-50, 0, 600, 610)
      sketch(c, phase, t, volume, elapsed, look, tilt.current)
      const pixels = c.getImageData(0, 0, cols, rows).data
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
            Math.round(
              (v / 12 + 1.3) * (1 + 0.12 * Math.sin(t * 1.9 + y * 0.2) + 0.25 * (n - 0.5)),
            ),
          )
          const k = Math.min(15, Math.max(1, Math.round(j * 0.87 + n * 3 - 1)))
          if (j > 0)
            g.drawImage(
              atlas,
              k * 10,
              j * 15,
              10,
              15,
              left + x * dx,
              top + y * dy,
              dx * 1.35,
              dy * 1.28,
            )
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
      const ratio = Math.min(
        Math.max(vector ? 1 : 1.5, devicePixelRatio),
        (vector ? 1440 : 2400) / Math.max(1, canvas.clientWidth, canvas.clientHeight),
      )
      canvas.width = Math.ceil(canvas.clientWidth * ratio)
      canvas.height = Math.ceil(canvas.clientHeight * ratio)
      frame()
    })
    observer.observe(canvas)
    let id = 0,
      last = 0
    function tick(time: number) {
      if (time - last >= delay - 1) {
        last = time - ((time - last) % delay)
        if (time - last > delay - 1) last = time
        frame()
      }
      id = requestAnimationFrame(tick)
    }
    if (motion) id = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(id)
      observer.disconnect()
    }
  }, [
    phase,
    renderer,
    motion,
    zoom,
    accent,
    avatar,
    hair,
    glasses,
    outfit,
    pin,
    charm,
    trim,
    earrings,
    state.visible,
  ])
  return (
    <div className="face">
      <canvas ref={ref} aria-label={'E.L.Y · ' + phase} />
    </div>
  )
}

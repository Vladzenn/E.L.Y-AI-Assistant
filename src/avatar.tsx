import { Dashboard } from './instruments'
import { CodeRain } from './rain'
import { scan } from './hud'
import { stylePalette, texture } from './renderStyles'
import { useEffect, useRef } from 'react'
import { sketch } from './portrait'
import { amplitude } from './speech'
import { pref, state, workTint,hudTint } from './store'
const noise = (x: number, y: number) => ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 100) / 100
export function emotion(text: string) {
  if (/\b(thank|blush|flustered|embarrassed)\w*/i.test(text)) return 'Blush'
  if (/\b(oh no|sorry|failed|error|sad|worried)\b/i.test(text)) return 'Concern'
  if (/\b(hmph|obviously|of course|hehe)\b/i.test(text)) return 'Smug'
  if (/\b(yawn|sleepy|tired)\b/i.test(text)) return 'Sleepy'
  if (text.includes('!')) return 'Joy'
  if (text.includes('?')) return 'Curious'
  return 'Auto'
}
export function Avatar({
  phase,
  mood = 'Auto',
  live = false,
  appearance,
}: {
  appearance?: Record<string,any>
  phase: string
  mood?: string
  live?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const tilt = useRef(0)
  const workPhase = live && pref.workplace ? state.team.phase : live && state.busy && !state.requests.length ? state.phase : phase
  const showHud =
    live && state.editHud ? true : state.mini ? pref.miniHud : !pref.hudHidden && pref.hud !== 'Off'
  const tracking =
    (phase === 'Executing' ||
      phase === 'Editing' ||
      (live && ['Executing', 'Editing'].includes(workPhase))) &&
    !pref.hudHidden &&
    pref.hud !== 'Off' &&
    (pref.resources || pref.hudPanels !== 'None') &&
    pref.hudPanelOpacity > 0 &&
    pref.hudGaze &&
    motionAllowed()
  function motionAllowed() {
    return !!pref.motion && !!pref.fps && !matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  const {
    renderer,
    bodyType,
    motion,
    zoom,
    accent,
    avatar,
    hair,
    ahoge,
    bangs,
    locks,
    fps: targetFps,
    nose,
    faceShape,
    iris,
    expression,
    glasses,
    outfit,
    pin,
    charm,
    trim,
    earrings,
  } = appearance ? {...pref,...appearance,avatar:true} : pref
  const tint=appearance?'':workTint()
  const fps = Math.min(
    pref.performanceMode==='Low5'?8:targetFps,
    pref.performanceMode === 'Gaming' ? 8 : pref.performanceMode === 'Eco' ? 15 : 60,
  )
  useEffect(() => {
    if (!state.visible || (pref.gameSaver && !state.foreground) || !avatar) return
    const canvas = ref.current!,
      g = canvas.getContext('2d')!
    const vector = renderer !== 'ASCII'
    const pixel = renderer === 'Pixel Art'
    const screen = texture(g, renderer)
    const height = (bodyType === 'Chibi' ? 658 : 603) + (ahoge === 'None' ? 0 : 39)
    const map = document.createElement('canvas')
    const c = map.getContext('2d', { willReadFrequently: true })!
    const cols = pixel ? 144 : 160,
      rows = pixel ? 144 : 100
    map.width = cols
    map.height = rows
    c.scale(cols / height, rows / height)
    c.translate((height - 500) / 2, ahoge === 'None' ? 0 : 39)
    const ink =
      phase === 'Error'
        ? '#f2aa99'
        : phase === 'Awaiting approval'
          ? '#ffcc88'
          : phase === 'Disconnected'
            ? '#91a3b5'
            : tint||accent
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
    colors.push(...((tint?undefined:trims[trim]) ?? [colors[223], colors[110]]))
    const inks = stylePalette(renderer, colors,!!tint)
    inks.push('#efab9a', '#ffe3ce', '#f87584')
    const started = performance.now()
    const root = canvas.parentElement!
    delete root.dataset.look
    let direction = ''
    const from = tilt.current
    const target =
      mood === 'Curious'
        ? 0.075
        : mood === 'Blush'
          ? -0.055
          : phase === 'Thinking'
            ? -0.09
            : ['Awaiting approval', 'Listening'].includes(phase)
              ? 0.075
              : 0
    let volume = 0
    const idle = ['Idle', 'Disconnected', 'Completed'].includes(phase)
    const delay = pref.performanceMode==='Low5'?125:fps===5?200:vector ? (idle ? Math.max(66, 1000 / fps) : 1000 / fps) : idle ? 250 : 125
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
      const focus = tracking ? scan(now / 1000, pref.hudSpeed) : null
      const next = focus ? (focus.eyes < -0.45 ? 'west' : focus.eyes > 0.45 ? 'east' : '') : ''
      if (next !== direction) {
        direction = next
        if (next) root.dataset.look = next
        else delete root.dataset.look
      }
      const look = {
        scanX: focus?.eyes ?? (pref.pointerLook && motion && idle ? pointer.current?.x : undefined),
        scanY: focus
          ? pref.resources
            ? 7
            : (pref.hudLift - 40) * 0.25
          : pref.pointerLook && idle
            ? (pointer.current?.y ?? 0)
            : 0,
        scanHead: focus?.head ?? 0,
        renderer,
        bodyType,
        nose,
        faceShape,
        iris,
        expression: expression === 'Auto' ? mood : expression,
        hair,
        ahoge,
        bangs,
        locks,
        glasses,
        outfit,
        pin,
        charm,
        trim,
        earrings,
      }
      if (vector) {
        const target = pixel ? c : g
        target.save()
        if (pixel) c.clearRect(-100, -55, 700, 710)
        else {
          g.translate(left, top)
          g.scale(size / height, size / height)
          g.translate((height - 500) / 2, ahoge === 'None' ? 0 : 39)
        }
        target.save()
        sketch(target, phase, t, volume, elapsed, look, tilt.current, inks)
        target.restore()
        const hem = bodyType === 'Chibi' ? 652 : 600
        target.globalCompositeOperation = 'destination-out'
        const fade = target.createLinearGradient(0, hem - 54, 0, hem)
        fade.addColorStop(0, 'transparent')
        fade.addColorStop(1, '#fff')
        target.fillStyle = fade
        target.fillRect(-1000, hem - 58, 2500, 2500)
        target.restore()
        if (pixel) {
          g.imageSmoothingEnabled = false
          g.drawImage(map, Math.round(left), Math.round(top), Math.round(size), Math.round(size))
        }
        if (screen) {
          g.save()
          g.globalCompositeOperation = 'source-atop'
          g.fillStyle = screen
          g.fillRect(0, 0, w, h)
          if (renderer === 'Hologram') {
            const y = (((t * 0.24) % 1.4) - 0.2) * size + top
            const scan = g.createLinearGradient(0, y - size * 0.16, 0, y + size * 0.13)
            scan.addColorStop(0, 'transparent')
            scan.addColorStop(0.56, '#affaff88')
            scan.addColorStop(0.58, '#caffffcc')
            scan.addColorStop(1, 'transparent')
            g.fillStyle = scan
            g.fillRect(0, 0, w, h)
          }
          g.restore()
        }
        if (renderer === 'Neon') {
          g.save()
          g.globalCompositeOperation = 'lighter'
          g.globalAlpha = 0.58
          g.filter = 'blur(' + Math.max(2, Math.round(size * 0.009)) + 'px)'
          g.drawImage(canvas, 0, 0)
          g.restore()
        }
        return
      }
      c.clearRect(-100, -55, 700, 710)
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
        (fps===5 || pref.performanceMode==='Low5') ? Math.min(1.25,devicePixelRatio) : Math.max(vector && pref.performanceMode!=='Eco' ? 1.65 : 1.5, devicePixelRatio),
        (pixel ? 840 : vector ? 1440 : 2400) / Math.max(1, canvas.clientWidth, canvas.clientHeight),
      )
      canvas.width = Math.ceil(canvas.clientWidth * ratio)
      canvas.height = Math.ceil(canvas.clientHeight * ratio)
      frame()
    })
    observer.observe(canvas)
    let id = 0, timer=0,
      last = 0
    function tick(time: number) {
      if (time - last >= delay - 1) {
        last = time - ((time - last) % delay)
        if (time - last > delay - 1) last = time
        if (canvas.clientWidth) frame()
      }
      if(delay>=65)timer=window.setTimeout(()=>{id=requestAnimationFrame(tick)},Math.max(1,delay-(time-last)-10))
      else id = requestAnimationFrame(tick)
    }
    if (motion && fps) id = requestAnimationFrame(tick)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(id)
      observer.disconnect()
    }
  }, [
    phase,
    tint,
    tracking,
    renderer,
    bodyType,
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
    mood,
    nose,
    faceShape,
    iris,
    expression,
    ahoge,
    bangs,
    locks,
    fps,
    pref.pointerLook,
    pref.resources,
    state.visible,state.foreground,pref.gameSaver,
  ])
  return (
    <div
      onPointerMove={
        pref.pointerLook
          ? (e) => {
              const r = e.currentTarget.getBoundingClientRect()
              pointer.current = {
                x: (2 * (e.clientX - r.left)) / r.width - 1,
                y: 12 * ((e.clientY - r.top) / r.height - 0.5),
              }
            }
          : undefined
      }
      onPointerLeave={() => (pointer.current = null)}
      className={'face'+(motionAllowed()?'':' still')+(pref.gameSaver&&!state.foreground?' paused':'')}
      style={{ '--portrait-size': zoom + 'cqmin' } as React.CSSProperties}
    >
      {showHud && state.visible && <CodeRain phase={workPhase} />}
      {showHud && state.visible && (
        <svg
          viewBox="0 0 500 400"
          aria-hidden="true"
          className="orbitHud"
          style={{
            color: /approval/i.test(workPhase)
              ? '#ffc975'
              : /error/i.test(workPhase)
                ? '#ff8598'
                : hudTint(),
            opacity: pref.hudOpacity / 100,
            animationDuration:
              ((/execut|edit/i.test(workPhase)
                ? 2
                : /think|search/i.test(workPhase)
                  ? 5
                  : /speak|listen/i.test(workPhase)
                    ? 3
                    : 28) *
                100) /
                pref.hudSpeed +
              's',
          }}
        >
          {[0, 1].map((n) => (
            <g key={n} transform={n ? 'translate(500 0) scale(-1 1)' : ''}>
              <path d="M122 47h-22L50 97v28M45 276v22l42 42h43" fill="none" stroke="currentColor" />
              <circle cx="53" cy="147" r="3" fill="currentColor" />
              <circle cx="94" cy="348" r="2" fill="currentColor" />
              {pref.hud !== 'Minimal' && (
                <>
                  <circle
                    className="rotor"
                    cx="250"
                    cy="202"
                    r="188"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="80 8 12 6 3 1072"
                  />
                  <circle
                    className="ticks"
                    cx="250"
                    cy="202"
                    r="200"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={pref.hud === 'Radar' ? 9 : 4}
                    strokeDasharray="1 6"
                  />
                </>
              )}
              <g transform="translate(28 190)">
                {[4, 13, 23, 10, 17].map((h, k) => (
                  <rect
                    className={/speak|listen|think/i.test(workPhase) ? 'signal' : ''}
                    key={k}
                    x={k * 6}
                    y={-h / 2}
                    width="2"
                    height={h}
                    fill="currentColor"
                    style={{ animationDelay: -k * 0.17 + 's' }}
                  />
                ))}
              </g>
            </g>
          ))}
        </svg>
      )}
      {showHud && state.visible && (
        <>
          <Dashboard phase={workPhase} live={live} />
        </>
      )}
      <canvas data-renderer={renderer} ref={ref} aria-label={'E.L.Y · ' + phase} />
    </div>
  )
}

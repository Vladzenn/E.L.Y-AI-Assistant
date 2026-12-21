import { createPortal } from 'react-dom'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Check, RotateCcw, Trash2, Plus, MoveDiagonal2, RotateCw } from 'lucide-react'
import { pref, state as s, save, refresh, hudTint } from './store'
import { host, type Row } from './client'
import { readArtwork } from './artwork'
import { amplitude } from './speech'
import { Flairs } from './hud'

type Kind = 'System' | 'Storage' | 'Clock' | 'Radar' | 'Signal' | 'Reticle' | 'Image' | 'Visualizer'
export type Widget = {
  id: string
  kind: Kind
  x: number
  y: number
  w: number
  h: number
  angle: number
  behind?: boolean
  opacity?: number
  roll: number
}
type Layout = 'hudWide' | 'hudTall'
const kinds: Kind[] = [
  'System',
  'Storage',
  'Clock',
  'Radar',
  'Signal',
  'Reticle',
  'Image',
  'Visualizer',
]
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
function defaults(tall: boolean): Widget[] {
  const width = ((tall ? 36 : 31) * (tall ? pref.portraitScale : pref.hudScale)) / 100
  const x = width / 2 + pref.hudSpacing / 10
  const y = tall ? pref.portraitDepth : pref.hudDepth
  const height = tall ? 20 : 26
  const item = (kind: Kind, x: number, y: number, w: number, h: number, angle = 0): Widget => ({
    id: kind,
    kind,
    x,
    y,
    w,
    h,
    angle,
    roll: 0,
  })
  return [
    item('System', x, y, width, height, -pref.hudAngle),
    item('Storage', 100 - x, y, width, height, pref.hudAngle),
    item('Clock', 50, 6, 33, 12),
    item('Radar', 12, 40, 18, 22, -18),
    item('Signal', 88, 40, 18, 22, 18),
    item('Image', 72, 41, 46, 49),
    item('Visualizer', 50, 92, 41, 8),
  ]
}
function Instrument({ kind }: { kind: Kind }) {
  return (
    <svg className="instrument" viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <circle cx="60" cy="60" r="52" strokeDasharray="1 4" strokeWidth="4" />
      <g className="spinRing">
        <circle cx="60" cy="60" r="46" strokeDasharray="38 6 70 15 14 4" />
        <circle cx="60" cy="60" r="40" strokeDasharray="12 33 2 4" strokeWidth="3" />
      </g>
      <path d="M0 60h30M90 60h30M60 0v30M60 90v30" opacity=".7" />
      {kind === 'Signal' ? (
        <path
          d="M10 60h18l4 -8 6 16 5 -29 6 38 7 -52 7 68 6 -53 6 32 6 -20 4 8h25"
          strokeWidth="2"
        />
      ) : (
        <>
          <circle cx="60" cy="60" r="21" strokeDasharray="3 3" />
          <circle cx="60" cy="60" r="4" fill="currentColor" />
          {kind === 'Radar' && (
            <g className="spinRing sweepHand">
              <path d="M60 60V23A37 37 0 0 1 97 60Z" fill="currentColor" fillOpacity=".18" />
              <path d="M60 60h37" />
            </g>
          )}
        </>
      )}
    </svg>
  )
}

function useArtwork(active: boolean) {
  const [image, set] = useState('')
  useEffect(() => {
    set('')
    if (!active) {
      return
    }
    let seq = 0,
      timer = 0
    function show(e: Event) {
      const id = ++seq
      const row = (e as CustomEvent<Row>).detail
      readArtwork(row)
        .then((url) => {
          if (!url || seq !== id) return
          clearTimeout(timer)
          set(url)
          timer = window.setTimeout(() => set(''), pref.artSeconds * 1000)
        })
        .catch(() => {})
    }
    window.addEventListener('elyArtwork', show)
    return () => {
      seq++
      clearTimeout(timer)
      window.removeEventListener('elyArtwork', show)
    }
  }, [active, s.thread])
  return image
}

export function Dashboard({ phase, live }: { phase: string; live: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const [dim, size] = useState([600, 600])
  const [time, tick] = useState(new Date()),
    [info, set] = useState<Row>({})
  const history = useRef<Record<string, number[]>>({})
  const [picked, pick] = useState('System'),
    [kind, choose] = useState<Kind>('Radar')
  const [draft, change] = useState<Widget[] | null>(null)
  const [grid, setGrid] = useState(pref.hudGrid)
  const edit = live && s.editHud
  const tall = live
    ? pref.layout === 'Portrait' ||
      (pref.layout === 'Auto' && innerHeight >= innerWidth) ||
      innerWidth < 690
    : dim[1] > dim[0]
  const slot: Layout = tall ? 'hudTall' : 'hudWide'
  const items = draft ?? pref[slot] ?? defaults(tall)
  const image = useArtwork(
    live && !pref.workplace && pref.imageHud && items.some((w) => w.kind === 'Image'),
  )
  const selected = items.find((w) => w.id === picked) ?? items[0]
  const running=s.visible && (!pref.gameSaver || s.foreground)
  const active =
    running &&
    !s.notebook &&
    (edit || pref.resources) &&
    items.some((w) => w.kind === 'System' || w.kind === 'Storage')
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => size([e.contentRect.width, e.contentRect.height]))
    ro.observe(root.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    change(null)
    setGrid(pref.hudGrid)
    drag.current = null
  }, [edit, slot])
  useEffect(() => {
    let done = false,
      id = 0,
      n = 0
    if(!running)return
    tick(new Date())
    const clock = window.setInterval(() => tick(new Date()), 10000)
    async function sample() {
      try {
        const value = await host('metrics', n++ % 30 === 0)
        if (!done && value) {
          for (const k of ['cpu', 'gpu', 'ram'])
            if (Number.isFinite(value[k]))
              history.current[k] = [...(history.current[k] || []).slice(-19), value[k]]
          set((old) => ({ ...value, drives: value.drives ?? old.drives }))
        }
      } catch {
        if (!done) set({})
      }
      if (!done) id = window.setTimeout(sample, pref.performanceMode === 'Balanced' ? 2000 : 5000)
    }
    if (active) void sample()
    return () => {
      done = true
      clearTimeout(id)
      clearInterval(clock)
    }
  }, [active,running])
  const [W, H] = dim
  const portraitSpan = Math.min(W, Math.max(315, H * 1.65))
  const drag = useRef<{ widget: Widget; mode: string; x: number; y: number } | null>(null)
  function update(value: Widget) {
    change(items.map((w) => (w.id === value.id ? value : w)))
  }
  function start(e: PointerEvent<HTMLDivElement>, w: Widget) {
    if (!edit || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    pick(w.id)
    drag.current = {
      widget: w,
      mode: (e.target as HTMLElement).dataset.action || 'move',
      x: e.clientX,
      y: e.clientY,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !edit) return
    const { widget: w, x, y, mode } = drag.current,
      dx = e.clientX - x,
      dy = e.clientY - y
    const panel = w.kind === 'System' || w.kind === 'Storage'
    const span = panel ? portraitSpan : W
    const depth = panel ? Math.max(1, (e.currentTarget.offsetHeight * 100) / w.h) : H
    const snap = (v: number) => (grid && !e.altKey ? Math.round(v / grid) * grid : v)
    if (mode === 'resize')
      update({
        ...w,
        w: clamp(snap(w.w + (200 * dx) / span), 10, 88),
        h: clamp(snap(w.h + (200 * dy) / depth), 7, 92),
      })
    else if (mode === 'angle')
      update({
        ...w,
        angle: clamp(w.angle + dx * 0.6, -65, 65),
        roll: clamp(w.roll + dy * 0.4, -45, 45),
      })
    else
      update({
        ...w,
        x: clamp(snap(w.x + (dx * 100) / span), 0, 100),
        y: clamp(snap(w.y + (dy * 100) / H), 0, 100),
      })
  }
  function meter(key: string, n: number, label = key.toUpperCase()) {
    const points = history.current[key]
    return (
      <section key={key}>
        <div>
          {label}
          {points?.length > 1 && (
            <svg className="trend" viewBox="0 0 60 20">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                points={points
                  .map((v, i) => [(i * 60) / (points.length - 1), 19 - v * 0.18].join(','))
                  .join(' ')}
              />
            </svg>
          )}
          <span>{Number.isFinite(n) ? Math.round(n) + '%' : '—'}</span>
        </div>
        <meter min={0} max={100} value={n || 0} />
      </section>
    )
  }
  function finish(commit: boolean) {
    if (commit)
      save({
        [slot]: items,
        hudGrid: grid,
        ...Object.fromEntries(
          items
            .filter((w) => !defaults(tall).some((d) => d.id === w.id))
            .map((w) => [
              w.kind === 'Visualizer'
                ? 'visualizer'
                : w.kind === 'Clock'
                  ? 'clockHud'
                  : w.kind === 'Image'
                    ? 'imageHud'
                    : ['System', 'Storage'].includes(w.kind)
                      ? 'resources'
                      : 'flareHud',
              true,
            ]),
        ),
      })
    change(null)
    s.editHud = false
    refresh()
  }
  const vl = pref.vfx / 100
  return (
    <div
      ref={root}
      className={'monitors instruments' + (edit ? ' designing' : '')}
      style={
        {
          backgroundSize: edit && grid ? grid + '% ' + grid + '%' : undefined,
          backgroundImage: edit && !grid ? 'none' : undefined,
          color: hudTint(),
          '--fx': vl,
          '--glass': pref.hudGlass / 100,
          '--spin':
            ((phase === 'Executing' || phase === 'Editing' ? 4 : 16) * 100) / pref.hudSpeed + 's',
        } as CSSProperties
      }
    >
      {items.map((w) => {
        const panel = w.kind === 'System' || w.kind === 'Storage',
          clock = w.kind === 'Clock',
          art = w.kind === 'Image'
        if (
          !edit &&
          (panel
            ? !pref.resources ||
              (w.kind === 'Storage'
                ? !pref.storageHud
                : !(pref.cpuHud || pref.gpuHud || pref.ramHud))
            : clock
              ? !pref.clockHud
              : art
                ? !image || !pref.imageHud
                : w.kind === 'Visualizer'
                  ? !pref.visualizer
                  : !pref.flareHud)
        )
          return null
        // Bind both axes to the portrait instead of stretching across a wide stage.
        const frame = panel ? portraitSpan : W
        const width = clamp(
          (frame * w.w) / 100,
          Math.min(W * 0.4, clock ? 125 : panel ? 102 : 48),
          panel && w.w === defaults(tall)[0].w ? Math.min(375, W * 0.43) : W * 0.92,
        )
        const height = clamp(
          panel ? (width * 0.69 * w.h) / defaults(tall)[0].h : (H * w.h) / 100,
          Math.min(H * 0.38, clock ? 55 : panel ? 69 : 34),
          panel && w.h === defaults(tall)[0].h ? Math.min(260, H * 0.94) : H * 0.94,
        )
        const x = clamp(W / 2 + ((w.x - 50) * frame) / 100, width / 2 + 4, W - width / 2 - 4),
          y = clamp((w.y * H) / 100, height / 2 + 3, H - height / 2 - 4)
        const style = {
          width,
          height,
          left: x,
          top: y,
          opacity: (w.opacity ?? (art ? 100 : pref.hudPanelOpacity)) / 100,
          zIndex: (w.behind ? 0 : 3) + (edit && w.id === selected?.id ? 1 : 0),
          transform:
            'translate(-50%,-50%) perspective(' +
            Math.max(420, frame * 0.96) +
            'px) rotateY(' +
            w.angle +
            'deg) rotateZ(' +
            w.roll +
            'deg)',
          fontSize: clock
            ? clamp(width / 15, 9, 16)
            : clamp(
                Math.min(
                  width / 11,
                  height /
                    (w.kind === 'Storage'
                      ? Math.max(10, 4 + 2.05 * (info.drives?.length ?? 0))
                      : 10),
                ),
                6,
                18,
              ),
        } as CSSProperties
        return (
          <div
            className={
              'module ' +
              (panel ? 'wing ' : '') +
              w.kind +
              (edit && selected?.id === w.id ? ' picked' : '')
            }
            key={w.id}
            data-widget={w.kind}
            style={style}
            onPointerDown={(e) => start(e, w)}
            onPointerMove={move}
            onLostPointerCapture={() => (drag.current = null)}
          >
            {panel ? (
              <>
                <b>
                  {w.kind}
                  <i />
                </b>
                <div className="meters">
                  {w.kind === 'System'
                    ? (['cpu', 'gpu', 'ram'] as const).map(
                        (k) => pref[(k + 'Hud') as 'cpuHud'] && meter(k, info[k]),
                      )
                    : info.drives
                        ?.filter((d: Row) => d.total > 0)
                        .slice(0, 5)
                        .map((d: Row) => meter(d.name, 100 * (1 - d.free / d.total), d.name))}
                </div>
              </>
            ) : clock ? (
              <time>
                <svg preserveAspectRatio="none" viewBox="0 0 210 36">
                  <path d="M2 34Q105 -26 208 34" stroke="currentColor" fill="none" />
                </svg>
                <strong>
                  {time.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </strong>
                {time
                  .toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })
                  .replace(',', '')}
              </time>
            ) : w.kind === 'Visualizer' ? (
              <Waveform />
            ) : art ? (
              <figure key={image}>
                <figcaption>◇ &nbsp; IMAGING</figcaption>
                {image ? <img alt="HUD image preview" src={image} /> : <span>IMAGE PREVIEW</span>}
              </figure>
            ) : (
              <Instrument kind={w.kind} />
            )}
            {edit && selected?.id === w.id && (
              <>
                <i
                  className="angleGrip"
                  data-action="angle"
                  title="Drag sideways for perspective, up or down to rotate"
                >
                  <RotateCw />
                </i>
                <i className="resizeGrip" data-action="resize" title="Drag to resize">
                  <MoveDiagonal2 />
                </i>
              </>
            )}
          </div>
        )
      })}
      {edit &&
        createPortal(
          <div className="instrumentTools" onClick={(e) => e.stopPropagation()}>
            <strong>{tall ? 'Portrait' : 'Landscape'}</strong>
            <select
              aria-label="Widget type"
              value={kind}
              onChange={(e) => choose(e.target.value as Kind)}
            >
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <button
              title="Add widget"
              onClick={() => {
                const w = {
                  ...(defaults(tall).find((w) => w.kind === kind) ?? defaults(tall)[3]),
                  kind,
                  id: crypto.randomUUID(),
                  x: 50,
                  y: 52,
                }
                change([...items, w])
                pick(w.id)
              }}
            >
              <Plus />
            </button>
            <select
              aria-label="Selected widget"
              value={selected?.id ?? ''}
              onChange={(e) => pick(e.target.value)}
            >
              {items.map((w, i) => (
                <option key={w.id} value={w.id}>
                  {i + 1} · {w.kind}
                </option>
              ))}
            </select>
            <button
              title="Remove widget"
              disabled={!selected}
              onClick={() => {
                const left = items.filter((w) => w.id !== selected?.id)
                change(left)
                pick(left[0]?.id || '')
              }}
            >
              <Trash2 />
            </button>
            <button
              title="Reset layout"
              onClick={() => {
                change(defaults(tall))
                pick('System')
              }}
            >
              <RotateCcw />
            </button>
            <button onClick={() => finish(false)}>Cancel</button>
            <button title="Save HUD" onClick={() => finish(true)}>
              <Check />
              Done
            </button>
            <div className="hudOptions">
              <label title="Snap position and size while dragging. Hold Alt for free movement.">
                Snap
                <select
                  aria-label="Grid snap"
                  value={grid}
                  onChange={(e) => setGrid(Number(e.target.value))}
                >
                  {[0, 1, 2, 5, 10].map((n) => (
                    <option key={n} value={n}>
                      {n ? n + '%' : 'Off'}
                    </option>
                  ))}
                </select>
              </label>
              {selected && (
                <>
                  <label>
                    Layer
                    <select
                      aria-label="Character layer"
                      value={selected.behind ? 'back' : 'front'}
                      onChange={(e) => update({ ...selected, behind: e.target.value === 'back' })}
                    >
                      <option value="front">In front</option>
                      <option value="back">Behind</option>
                    </select>
                  </label>
                  {[false, true].map((copy) => (
                    <button
                      key={String(copy)}
                      title={
                        copy
                          ? 'Duplicate on the opposite side'
                          : 'Reflect position and angles across the center'
                      }
                      onClick={() => {
                        const reflected = {
                          ...selected,
                          x: 100 - selected.x,
                          angle: -selected.angle,
                          roll: -selected.roll,
                        }
                        if (!copy) return update(reflected)
                        const twin = { ...reflected, id: crypto.randomUUID() }
                        change([...items, twin])
                        pick(twin.id)
                      }}
                    >
                      {copy ? 'Mirror copy' : 'Mirror'}
                    </button>
                  ))}
                  <button
                    title="Reset selected widget"
                    onClick={() =>
                      update({
                        ...(defaults(tall).find((d) => d.kind === selected.kind) ??
                          defaults(tall)[3]),
                        kind: selected.kind,
                        id: selected.id,
                      })
                    }
                  >
                    Reset widget
                  </button>
                </>
              )}
            </div>
            {selected && (
              <div className="hudValues">
                {(['x', 'y', 'w', 'h', 'angle', 'roll', 'opacity'] as const).map((key, i) => {
                  const min = [0, 0, 10, 7, -65, -45, 0][i],
                    max = [100, 100, 88, 92, 65, 45, 100][i]
                  const value =
                    Math.round(
                      (selected[key] ?? (selected.kind === 'Image' ? 100 : pref.hudPanelOpacity)) *
                        10,
                    ) / 10
                  const label = ['X', 'Y', 'Width', 'Height', 'Angle', 'Roll', 'Opacity'][i]
                  return (
                    <label key={selected.id + key}>
                      {label}
                      {i === 4 || i === 5 ? '°' : '%'}
                      <input
                        type="number"
                        min={min}
                        max={max}
                        step="any"
                        aria-label={
                          [
                            'Widget horizontal position',
                            'Widget vertical position',
                            'Widget width',
                            'Widget height',
                            'Widget angle',
                            'Widget roll',
                            'Widget opacity',
                          ][i]
                        }
                        defaultValue={value}
                        ref={(node) => {
                          if (node && document.activeElement !== node) node.value = String(value)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur()
                        }}
                        onChange={(e) => {
                          const n = e.target.valueAsNumber
                          if (Number.isFinite(n)) update({ ...selected, [key]: clamp(n, min, max) })
                        }}
                        onBlur={(e) => (e.target.value = String(value))}
                      />
                    </label>
                  )
                })}
              </div>
            )}
          </div>,
          document.getElementById('instrumentDock')!,
        )}
      {!edit && !pref.resources && <Flairs phase={phase} />}
    </div>
  )
}

function Waveform() {
  const ink = hudTint()
  const ref = useRef<HTMLCanvasElement>(null)
  const slow=pref.performanceMode==="Low5"?125:pref.fps===5?200:0
  const playing = s.speaking && !s.paused && s.visible && (!pref.gameSaver || s.foreground) && !s.notebook
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || (pref.gameSaver&&!s.foreground)) return
    const ctx = canvas.getContext('2d')!
    const samples = new Float32Array(42)
    let id = 0,
      last = 0
    function draw(t: number) {
      if (playing) id = slow?window.setTimeout(()=>draw(performance.now()),slow):requestAnimationFrame(draw)
      if (t && t - last < 32) return
      last = t
      samples.copyWithin(1, 0)
      samples[0] = playing ? amplitude() : 0
      ctx.clearRect(0, 0, 600, 52)
      ctx.fillStyle = ink
      for (let k = -41; k <= 41; k++) {
        const j = Math.abs(k),
          v = 1 - j / 42
        const h = 2 + v * (samples[j] * 42 + 3)
        ctx.globalAlpha = 0.38 + 0.62 * v
        ctx.fillRect(299 + k * 7, 26 - h / 2, 2, h)
      }
    }
    draw(0)
    return () => slow?clearTimeout(id):cancelAnimationFrame(id)
  }, [playing, ink, pref.visualizer,slow,s.foreground,pref.gameSaver])
  return (
    <canvas className="voiceTrace" aria-label="Speech waveform" ref={ref} width={600} height={52} />
  )
}

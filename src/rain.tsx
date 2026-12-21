import { useRef, useState, useEffect } from 'react'
import { pref, state, workTint } from './store'
import type { Row } from './client'

const samples: Record<string, string[]> = {
  ts: [
    'const next = frames.map(frame => {',
    '  const y = frame.y + speed',
    '  return { ...frame, y }',
    '})',
    'draw(next)',
    'function fade(t: number) {',
    '  return 1 - t * t',
    '}',
  ],
  py: [
    'def render(scene):',
    '    for layer in scene:',
    '        if layer.visible:',
    '            layer.draw()',
    '    return scene',
    'frames = list(stream)',
    'for frame in frames:',
    '    render(frame)',
  ],
  cs: [
    'foreach (var node in tree) {',
    '    if (!node.Visible)',
    '        continue;',
    '    node.Draw(canvas);',
    '}',
    'using var stream = Open();',
    'var data = Read(stream);',
    'return data;',
  ],
  css: [
    '.panel {',
    '  display: grid;',
    '  gap: 1rem;',
    '  opacity: var(--fade);',
    '}',
    '@media (width > 800px) {',
    '  .panel { gap: 2rem; }',
    '}',
  ],
  ps: [
    '$items = Get-ChildItem',
    'foreach ($item in $items) {',
    '  if ($item.Exists) {',
    '    Write-Output $item.Name',
    '  }',
    '}',
  ],
}
// Render only the newly added source lines of the active turn. Never read files or terminal output.
export function snippet(rows: Row[], live: boolean) {
  const changes = rows.flatMap((r) => r.changes || []).reverse()
  const file = changes.find((f) =>
    /\.(tsx?|jsx?|py|cs|css|ps1|java|go|rs|cpp|html)$/i.test(f.path || ''),
  )
  const hint = file?.path || rows.at(-1)?.command || ''
  const lang = /python|\.py/i.test(hint)
    ? 'py'
    : /dotnet|\.cs\b/i.test(hint)
      ? 'cs'
      : /\.css/i.test(hint)
        ? 'css'
        : /powershell|\.ps1/i.test(hint)
          ? 'ps'
          : 'ts'
  const lines: string[] =
    live && file
      ? String(file.diff || '')
          .slice(0, 14000)
          .split(/\r?\n/)
          .filter(
            (l) =>
              /^\+[^+]/.test(l) &&
              !/(password|secret|token|credential|private|auth|api.?key|https?:|[a-z0-9_-]{28})/i.test(
                l,
              ),
          )
          .map((l) =>
            l
              .slice(1)
              .replace(/(["'`]).*?\1/g, '…')
              .slice(0, 40),
          )
          .filter((l) => l.trim())
      : []
  return lines.length >= 3 ? lines.slice(0, 28) : samples[lang]
}
type Drop = { id: number; text: string }

// Keep a short queue between editing bursts. Updating a snippet must never
// restart the clock or change the text of a block already on screen.
function Waterfall({ text, count, speed }: { text: string; count: number; speed: number }) {
  const [falling, setFalling] = useState<Drop[]>([])
  const queue = useRef<string[]>([])
  const serial = useRef(0)
  const last = useRef(-Infinity)
  const paused=pref.gameSaver&&!state.foreground
  const [tick, advance] = useState(0)
  useEffect(() => {
    if(paused)return
    const pending = queue.current
    pending.splice(count)
    if (text && pending.length === count) pending[count - 1] = text
    while (text && pending.length < count) pending.push(text)
    if (!pending.length) return
    // At normal speed, space three blocks across an eight-second descent.
    // Even at maximum density leave a clear gap between successive starts.
    const gap = (Math.max(2200, 8000 / count) * 100) / speed
    const timer = setTimeout(
      () => {
        const drop = { id: serial.current++, text: pending.shift()! }
        last.current = performance.now()
        setFalling((items) => [...items, drop])
        advance((n) => n + 1)
      },
      Math.max(0, gap - (performance.now() - last.current)),
    )
    return () => clearTimeout(timer)
  }, [text, count, speed, tick, paused])
  return falling.map(({ id: i, text }) => {
    const lines = text.split('\n')
    return (
      <div
        key={i}
        onAnimationEnd={() => setFalling((items) => items.filter((item) => item.id !== i))}
        style={{
          animationTimingFunction:pref.performanceMode==='Low5'||pref.fps===5?'steps('+Math.max(1,Math.round((pref.performanceMode==='Low5'?6400:4000)/speed))+')':undefined,
          animationDuration: 800 / speed + 's',
          left: i % 2 ? 'auto' : 1 + (i % 3) * 3 + '%',
          right: i % 2 ? (i % 3) * 3 + 1 + '%' : 'auto',
        }}
      >
        {Array.from({ length: 10 }, (_, k) => (
          <div
            key={k}
            style={{
              marginLeft: (Math.sin(k * 0.61 + i * 3) + 1) * 9 + '%',
              opacity: Math.min(1, (k + 1) / 4, (10 - k) / 4),
            }}
          >
            {lines[(i * 5 + k) % lines.length]}
          </div>
        ))}
      </div>
    )
  })
}
export function CodeRain({ phase }: { phase: string }) {
  const executing = ['Executing', 'Editing'].includes(phase)
  if (
    pref.waterfall === 'Off' ||
    !pref.motion ||
    !pref.fps ||
    pref.performanceMode === 'Gaming' ||
    state.chatMode ||
    pref.hud === 'Off'
  )
    return null

  const rows = pref.workplace
    ? []
    : state.items.slice(-40).filter((r) => state.turn && r.key?.startsWith(state.turn + ':'))
  const color =
    workTint() ||
    (
      { Sakura: '#ff99bf', Mint: '#72f2ce', Lilac: '#c5a3ff', Honey: '#ffd580' } as Record<
        string,
        string
      >
    )[pref.trim] ||
    pref.accent
  const text = executing ? snippet(rows, pref.waterfall === 'Task').join('\n') : ''
  return (
    <div
      aria-hidden="true"
      className="rain"
      style={{ color, opacity: Math.min(1, (pref.fallOpacity * pref.vfx) / 6000) }}
    >
      <Waterfall
        key={pref.waterfall + ':' + (pref.workplace ? state.team.id : state.thread)}
        count={Math.min(6, Math.max(1, pref.fallDensity))}
        text={text}
        speed={pref.fallSpeed}
      />
    </div>
  )
}

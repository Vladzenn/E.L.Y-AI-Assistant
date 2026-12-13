import { memo, useState, useEffect } from 'react'
import { pref, state } from './store'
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
// A lane keeps the same text until its last line has left the viewport.
const Lane = memo(function Lane({
  i,
  text,
  running,
  speed,
}: {
  i: number
  text: string
  running: boolean
  speed: number
}) {
  const [pass, set] = useState<{ lines: string[]; id: number } | null>(null)
  useEffect(() => {
    if (!running || pass) return
    const launch = () => set({ lines: text.split('\n'), id: 0 })
    if (!i) {
      launch()
      return
    }
    const timer = setTimeout(launch, (i * 70000) / speed)
    return () => clearTimeout(timer)
  }, [running, pass, i, speed, text])
  if (!pass) return null
  return (
    <div
      key={pass.id}
      onAnimationEnd={() => set(running ? { lines: text.split('\n'), id: pass.id + 1 } : null)}
      style={{
        animationDuration: ((8 + i * 0.9) * 100) / speed + 's',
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
          {pass.lines[(i * 5 + k) % pass.lines.length]}
        </div>
      ))}
    </div>
  )
})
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

  const rows = state.items
    .slice(-40)
    .filter((r) => state.turn && r.key?.startsWith(state.turn + ':'))
  const color =
    (
      { Sakura: '#ff99bf', Mint: '#72f2ce', Lilac: '#c5a3ff', Honey: '#ffd580' } as Record<
        string,
        string
      >
    )[pref.trim] || pref.accent
  const text = executing ? snippet(rows, pref.waterfall === 'Task').join('\n') : ''
  return (
    <div
      aria-hidden="true"
      className="rain"
      style={{ color, opacity: Math.min(1, (pref.fallOpacity * pref.vfx) / 6000) }}
    >
      {Array.from({ length: Math.min(6, Math.max(1, pref.fallDensity)) }, (_, i) => (
        <Lane key={i} i={i} text={text} speed={pref.fallSpeed} running={executing} />
      ))}
    </div>
  )
}

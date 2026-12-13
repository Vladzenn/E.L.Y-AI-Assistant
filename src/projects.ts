import type { Row } from './client'
export type Project = { id?: string; key: string; name: string; roots: string[] }
export function canonical(path: string) {
  return path
    .replace(/^\\\\\?\\/, '')
    .replaceAll('/', '\\')
    .replace(/\\+$/, '')
    .toLowerCase()
}
export function projects(native: Row[], local: string[]): Project[] {
  const result: Project[] = []
  const paths = new Set<string>()
  for (const p of native) {
    const roots: string[] = p.roots.map((r: Row) => r.path).filter(Boolean)
    if (!roots.length) continue
    for (const r of roots) paths.add(canonical(r))
    result.push({ id: p.id, key: p.id, name: p.name, roots })
  }
  for (const path of local) {
    const key = canonical(path)
    if (!key || paths.has(key)) continue
    paths.add(key)
    result.push({ key, name: path.split(/[\\/]/).filter(Boolean).pop() || path, roots: [path] })
  }
  return result
}
export function belongs(t: Row, p: Project) {
  if (t.projectId) return t.projectId === p.id
  return !!t.cwd && p.roots.some((root) => canonical(root) === canonical(t.cwd))
}
export function ordered(rows: Row[]) {
  return Array.from(new Map(rows.map((x) => [x.id, x])).values()).sort(
    (a, b) => (b.recencyAt ?? b.updatedAt) - (a.recencyAt ?? a.updatedAt),
  )
}
export function usageWindows(limits: Row | null) {
  return [limits?.primary, limits?.secondary].flatMap((w, i) => {
    if (!Number.isFinite(w?.usedPercent)) return []
    const m = w.windowDurationMins
    const label = !m
      ? i
        ? 'Secondary'
        : 'Primary'
      : m === 10080
        ? 'Weekly'
        : m % 1440 === 0
          ? m / 1440 + 'd'
          : m % 60 === 0
            ? m / 60 + 'h'
            : m + 'm'
    return [
      {
        label,
        left: Math.max(0, Math.min(100, 100 - w.usedPercent)),
        reset: w.resetsAt
          ? new Date(w.resetsAt * 1000).toLocaleString([], {
              ...(m >= 1440 ? { weekday: 'short' as const } : {}),
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : '',
      },
    ]
  })
}

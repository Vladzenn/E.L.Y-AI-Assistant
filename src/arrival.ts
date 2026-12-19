export type Signal = { key: string; source: 'sidebar' | 'row'; incoming: boolean; open: boolean }
export function arrival(before: Signal | undefined, now: Signal) {
  return (
    !!before &&
    before.source === now.source &&
    now.incoming &&
    (before.key !== now.key || !before.incoming)
  )
}

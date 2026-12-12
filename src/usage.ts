type WindowUsage = { usedPercent: number; resetsAt?: number | null }
export function resetTime(
  limits: { primary?: WindowUsage | null; secondary?: WindowUsage | null } | null,
) {
  const windows = [limits?.primary, limits?.secondary].filter((w): w is WindowUsage => !!w)
  if (!windows.length || windows.some((w) => !Number.isFinite(w.usedPercent))) return null
  const blocked = windows.filter((w) => w.usedPercent >= 100)
  if (blocked.some((w) => !w.resetsAt || !Number.isFinite(w.resetsAt))) return null
  return Math.max(0, ...blocked.map((w) => w.resetsAt! * 1000))
}
export function quotaError(error?: { codexErrorInfo?: string; message?: string }) {
  const code = error?.codexErrorInfo
  if (code) return code === 'usageLimitExceeded' || code === 'rateLimitExceeded'
  return /(?:hit|reached|exceeded) (?:your |the )?(?:codex |chatgpt )?usage limit|usage limit (?:exceeded|reached)/i.test(
    error?.message || '',
  )
}

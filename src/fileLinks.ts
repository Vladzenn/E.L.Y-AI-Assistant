// Markdown percent-encodes Windows backslashes. Decode before checking the drive,
// but split off URL suffixes first so an encoded # stays part of the filename.
export function localFileUrl(url: string, cwd: string): string | undefined {
  let path: string
  try {
    path = decodeURIComponent(url.split(/[?#]/, 1)[0]).replaceAll('\\', '/')
  } catch {
    return
  }
  if (!path || /[\x00-\x1f"<>|?*]/.test(path)) return
  path = path.replace(/^(?:file:\/\/(?:localhost)?|sandbox:)?\/(?=[a-z]:\/)/i, '')
  if (!/^[a-z]:\//i.test(path)) {
    if (path.startsWith('/') || path.includes(':') || !cwd) return
    path = cwd.replaceAll('\\', '/').replace(/\/$/, '') + '/' + path
  }
  if (!/^[a-z]:\/[^:]*$/i.test(path)) return
  // Resolve dot segments without letting ".." remove the drive.
  return new URL('file:///' + encodeURI(path).replaceAll('#', '%23')).pathname
}

export function windowsPath(url: string) {
  return decodeURIComponent(url.replace(/^\//, '')).replaceAll('/', '\\')
}

import { rpc, isGeneratedPath, type Row } from './client'
function imageUrl(data: string) {
  const bytes = data.replace(/^data:image\/(?:png|jpeg|webp);base64,/i, '')
  const format = bytes.startsWith('iVBORw0KGgo')
    ? 'png'
    : bytes.startsWith('/9j/')
      ? 'jpeg'
      : bytes.startsWith('UklGR')
        ? 'webp'
        : ''
  return format ? 'data:image/' + format + ';base64,' + bytes : ''
}

const cache = new WeakMap<Row, Promise<string>>()
export function readArtwork(row: Row) {
  const found = cache.get(row)
  if (found) return found
  const request = (async () => {
    const inline = typeof row.result === 'string' && imageUrl(row.result)
    if (inline) return inline
    if (typeof row.savedPath !== 'string' || !isGeneratedPath(row.savedPath)) return ''
    const { dataBase64 } = await rpc('fs/readFile', { path: row.savedPath })
    return imageUrl(dataBase64)
  })()
  cache.set(row, request)
  request.catch(() => cache.delete(row))
  return request
}

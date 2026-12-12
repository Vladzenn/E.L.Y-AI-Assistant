export type Row = Record<string, any>
type Link = {
  postMessage: (x: Row) => void
  addEventListener: (key: string, f: (x: { data: Row }) => void) => void
}
const web = (window as any).chrome?.webview as Link
const pending = new Map<
  string | number,
  { resolve: (v: any) => void; reject: (e: Error) => void }
>()
let serial = 0
export function post(rpc: Row) {
  web.postMessage({ rpc })
}
function call(payload: Row, native: boolean): Promise<any> {
  return new Promise((resolve, reject) => {
    const id = native ? 'h' + ++serial : ++serial
    const timer = setTimeout(
      () => {
        pending.delete(id)
        reject(Error((payload.method || payload.op) + ' timed out'))
      },
      native ? 300000 : 90000,
    )
    pending.set(id, {
      resolve: (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      reject: (e) => {
        clearTimeout(timer)
        reject(e)
      },
    })
    if (native) web.postMessage({ ...payload, host: id })
    else post({ ...payload, id })
  })
}
export let lastLocal = Date.now()
export const host = (op: string, data?: any) => {
  if (['chatLocal', 'rewrite', 'dialogueStatus'].includes(op)) lastLocal = Date.now()
  return call({ op, data }, true)
}
export const rpc = (method: string, params: Row = {}) => call({ method, params }, false)
export function listen(onEvent: (x: Row) => void) {
  web.addEventListener('message', ({ data }) => {
    if (data.offline)
      for (const [id, request] of pending)
        if (typeof id === 'number') {
          request.reject(Error(data.offline))
          pending.delete(id)
        }
    if (data.id != null && !data.method) {
      const request = pending.get(data.id)
      pending.delete(data.id)
      if (data.error) request?.reject(Error(data.error.message))
      else request?.resolve(data.result)
    } else onEvent(data)
  })
}
export async function initialize() {
  await host('connect')
  await rpc('initialize', {
    clientInfo: { name: 'ely_desktop', title: 'E.L.Y', version: '1.0.0' },
    capabilities: {
      experimentalApi: true,
      optOutNotificationMethods: ['item/reasoning/textDelta'],
    },
  })
  post({ method: 'initialized' })
  const { account } = await rpc('account/read')
  if (account?.type !== 'chatgpt')
    throw Error('Use codex login to sign in with ChatGPT, then reconnect.')
  const models: Row[] = []
  let cursor
  do {
    const res = await rpc('model/list', { cursor, limit: 100 })
    models.push(...res.data.filter((m: Row) => !m.hidden))
    cursor = res.nextCursor
  } while (cursor)
  if (!models.length) throw Error('Codex returned no available models.')
  return { account, models }
}
export function inputs(text: string, files: string[], images: boolean) {
  const input: Row[] = []
  const refs = []
  for (const file of files) {
    if (file.startsWith('data:image/')) input.push({ type: 'image', url: file })
    else if (images && /\.(png|jpe?g|webp|gif)$/i.test(file))
      input.push({ type: 'localImage', path: file })
    else refs.push(file)
  }
  const body = [text, refs.length ? 'Local file references:\n' + refs.join('\n') : '']
    .filter(Boolean)
    .join('\n\n')
  if (body) input.unshift({ type: 'text', text: body })
  return input
}

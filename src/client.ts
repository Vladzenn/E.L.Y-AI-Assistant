declare const ELY_VERSION:string
export type Row = Record<string, any>
type Link = {
  postMessage: (x: Row) => void
  postMessageWithAdditionalObjects: (x: Row, items: File[]) => void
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
export const droppedFiles = (files: File[]): Promise<string[]> => call({op:"droppedFiles"}, true, files)
function call(payload: Row, native: boolean, files?: File[]): Promise<any> {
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
    if (files) {
      try { web.postMessageWithAdditionalObjects({ ...payload, host: id }, files) }
      catch (error) { clearTimeout(timer); pending.delete(id); reject(error) }
    } else if (native) web.postMessage({ ...payload, host: id })
    else post({ ...payload, id })
  })
}
export let lastLocal = Date.now()
export const timings: { op: string; ms: number; ok: boolean }[] = []
export const inference: { run: () => void; rank: number }[] = []
let running = false
function drain() {
  if (running || !inference.length) return
  running = true
  inference
    .sort((a, b) => a.rank - b.rank)
    .shift()!
    .run()
}
function measured(op: string, job: () => Promise<any>) {
  const start = performance.now()
  const note = (ok: boolean) => {
    timings.unshift({ op, ok, ms: Math.round(performance.now() - start) })
    timings.length = Math.min(timings.length, 100)
  }
  return job().then(
    (v) => {
      note(true)
      return v
    },
    (e) => {
      note(false)
      throw e
    },
  )
}
export function host(op: string, data?: any, rank = 1, valid?: () => boolean): Promise<any> {
  const send = () => measured(op, () => call({ op, data }, true))
  if (op === 'dialogueStatus') lastLocal = Date.now()
  if (!['chatLocal', 'rewrite', 'translateVoice', 'translateEnglish'].includes(op))
    return op === 'metrics' ? call({ op, data }, true) : send()
  lastLocal = Date.now()
  return new Promise((resolve, reject) => {
    inference.push({
      rank: op === 'rewrite' ? rank : 0,
      run: () => {
        const work = valid && !valid() ? Promise.resolve(null) : send()
        work.then(resolve, reject).finally(() => {
          lastLocal = Date.now()
          running = false
          drain()
        })
      },
    })
    drain()
  })
}
export const rpc = (method: string, params: Row = {}) =>
  measured(method, () => call({ method, params }, false))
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
let imageRoot = ''
export function isGeneratedPath(path: string) {
  const normalized = path.replaceAll('\\', '/').toLowerCase()
  return (
    !!imageRoot &&
    normalized.startsWith(imageRoot) &&
    /^(?:[\w-]+\/)*[\w-]+\.(?:png|webp|jpe?g)$/.test(normalized.slice(imageRoot.length))
  )
}
export async function initialize() {
  await host('connect')
  const init = await rpc('initialize', {
    clientInfo: { name: 'ely_desktop', title: 'E.L.Y', version: typeof ELY_VERSION==='string'?ELY_VERSION:'dev' },
    capabilities: {
      experimentalApi: true,
      optOutNotificationMethods: ['item/reasoning/textDelta'],
    },
  })
  imageRoot = init?.codexHome
    ? init.codexHome.replaceAll('\\', '/').replace(/\/$/, '').toLowerCase() + '/generated_images/'
    : ''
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

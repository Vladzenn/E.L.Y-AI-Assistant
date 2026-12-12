import { publicItem, category, activity, approvalResult, delta, requestText } from './events'
import { useSyncExternalStore } from 'react'
import { initialize, rpc, host, listen, inputs, post, type Row } from './client'
export const defaults = {
  projects: [] as string[],
  cwd: '',
  model: '',
  effort: '',
  speed: '',
  sandbox: '',
  approval: '',
  layout: 'Auto',
  side: false,
  avatar: true,
  motion: 70,
  font: 15,
  split: 39,
  nav: 245,
  zoom: 100,
  accent: '#83dafa',
  auto: true,
  mute: false,
  volume: 80,
  pitch: 0,
  rate: 0,
  voice: '',
  engine: 'Windows',
  piper: '',
  onnx: '',
  categories: { Progress: true, Final: true, Questions: true, Warnings: true },
  sendEnter: true,
}
export type Settings = typeof defaults
export const pref: Settings = { ...defaults, ...JSON.parse(localStorage.getItem('preferences') || '{}') }
const rows = () => [] as Row[]
export const state = {
  online: false,
  connecting: false,
  visible: true,
  plan: '',
  models: rows(),
  threads: rows(),
  cursor: null as any,
  thread: '',
  title: 'New conversation',
  turn: '',
  busy: false,
  loading: false,
  error: '',
  phase: 'Disconnected',
  older: '' as string,
  items: rows(),
  requests: rows(),
  history: rows(),
  limits: null as Row | null,
  usage: null as Row | null,
  policy: '',
  draft: '',
  files: [] as string[],
  settings: false,
  voices: rows(),
  speaking: false,
  paused: false,
  current: null as Row | null,
}
let version = 0,
  queued = false
const subs = new Set<() => void>()
function subscribe(fn: () => void) {
  subs.add(fn)
  return () => {
    subs.delete(fn)
  }
}
export function now() {
  version++
  subs.forEach((fn) => fn())
}
export function refresh() {
  if (!queued) {
    queued = true
    setTimeout(() => {
      queued = false
      now()
    }, 24)
  }
}
export function useStore() {
  useSyncExternalStore(subscribe, () => version)
  return state
}
export function save(p: Partial<Settings>) {
  Object.assign(pref, p)
  localStorage.setItem('preferences', JSON.stringify(pref))
  refresh()
}
export const selected = () => state.models.find((m) => m.model === pref.model)
export function choose(model: string, effort = pref.effort, speed = pref.speed) {
  const m =
    state.models.find((x) => x.model === model) ||
    state.models.find((x) => x.isDefault) ||
    state.models[0]
  save({
    model: m.model,
    effort: m.supportedReasoningEfforts.some((x: Row) => x.reasoningEffort === effort)
      ? effort
      : m.defaultReasoningEffort,
    speed: m.serviceTiers?.some((x: Row) => x.id === speed) ? speed : '',
  })
}
export function fail(e: any) {
  state.error = String(e.message || e)
  refresh()
}
export const run = (p: Promise<any>) => p.catch(fail)
export const locked = () => state.loading || state.busy || state.requests.length > 0
export async function connect() {
  if (state.connecting) return
  state.connecting = true
  state.error = ''
  state.online = false
  refresh()
  try {
    const { account, models } = await initialize()
    state.models = models
    state.plan = account.planType
    state.online = true
    state.phase = 'Idle'
    choose(pref.model)
    run(list())
    rpc('account/rateLimits/read')
      .then((x) => {
        state.limits = x.rateLimits
        refresh()
      })
      .catch(() => {})
    if (state.thread) {
      const { draft, files } = state
      await resume(state.thread)
      state.draft = draft
      state.files = files
    }
  } catch (e) {
    fail(e)
    state.phase = 'Disconnected'
  } finally {
    state.connecting = false
    refresh()
  }
}
let sequence = 0
export async function list(more = false) {
  const seq = ++sequence
  const r = await rpc('thread/list', {
    cwd: pref.cwd || undefined,
    limit: 40,
    sortKey: 'updated_at',
    cursor: more ? state.cursor : undefined,
    sourceKinds: ['cli', 'vscode', 'appServer', 'exec'],
  })
  if (seq !== sequence) return
  state.threads = more ? [...state.threads, ...r.data] : r.data
  state.cursor = r.nextCursor
  refresh()
}
export function fresh(cwd = pref.cwd) {
  if (locked()) return
  reset()
  if (cwd !== pref.cwd) {
    save({ cwd, projects: cwd ? [cwd, ...pref.projects.filter((x) => x !== cwd)] : pref.projects })
    run(list())
  }
}
const indices = new Map<string, number>()
export function reset(next = '') {
  if (state.thread && state.thread !== next && state.online)
    rpc('thread/unsubscribe', { threadId: state.thread }).catch(() => {})
  indices.clear()
  window.dispatchEvent(new Event('silence'))
  Object.assign(state, {
    thread: '',
    turn: '',
    title: 'New conversation',
    phase: state.online ? 'Idle' : 'Disconnected',
    items: [],
    history: [],
    requests: [],
    older: '',
    draft: '',
    files: [],
    error: '',
    usage: null,
    policy: '',
  })
  refresh()
}
export async function folder() {
  const path = await host('folder')
  if (path) fresh(path)
}
function options() {
  return {
    model: pref.model,
    sandbox: pref.sandbox || undefined,
    approvalPolicy: pref.approval || undefined,
  }
}
function opened(r: Row) {
  const t = r.thread
  state.thread = t.id
  state.title = t.name || t.preview?.slice(0, 85) || 'New conversation'
  state.policy = [r.sandbox?.type, typeof r.approvalPolicy === 'string' ? r.approvalPolicy : 'custom']
    .filter(Boolean)
    .join(' · ')
  if (t.cwd && t.cwd !== pref.cwd) {
    save({ cwd: t.cwd, projects: [t.cwd, ...pref.projects.filter((x) => x !== t.cwd)] })
    run(list())
  }
}
export async function resume(id: string) {
  if (locked()) return
  state.loading = true
  refresh()
  try {
    const r = await rpc('thread/resume', { threadId: id, ...options() })
    reset(id)
    opened(r)
    state.older = r.turnsBackwardsCursor || ''
    for (const t of r.thread.turns) {
      for (const item of t.items) record(item, t.id, true, true)
      if (t.status === 'inProgress') {
        state.turn = t.id
        state.busy = true
        state.phase = 'Thinking'
      }
      if (t.error) record({ type: 'warning', text: t.error.message, id: t.id }, t.id, true, true)
    }
  } finally {
    state.loading = false
    refresh()
  }
}
export async function send() {
  if (locked() || !state.online || (!state.draft.trim() && !state.files.length)) return
  if (!pref.cwd) {
    const path = await host('folder')
    if (!path) return
    save({ cwd: path, projects: [path, ...pref.projects.filter((x) => x !== path)] })
  }
  state.loading = true
  state.error = ''
  state.phase = 'Thinking'
  refresh()
  const text = state.draft.trim()
  try {
    if (!state.thread) {
      opened(await rpc('thread/start', { cwd: pref.cwd, ...options() }))
      state.title = text.slice(0, 85) || 'Attachments'
    }
    state.busy = true
    const r = await rpc('turn/start', {
      threadId: state.thread,
      model: pref.model,
      effort: pref.effort || undefined,
      serviceTierForTurn: pref.speed || 'default',
      input: inputs(text, state.files, selected()?.inputModalities?.includes('image')),
    })
    if (state.busy) state.turn = r.turn.id
    state.draft = ''
    state.files = []
  } catch (e) {
    state.busy = false
    state.phase = 'Error'
    fail(e)
  } finally {
    state.loading = false
    refresh()
  }
}
export async function interrupt() {
  await rpc('turn/interrupt', { threadId: state.thread, turnId: state.turn })
}
export async function manage(id: string, name?: string) {
  if (locked()) return
  await rpc(name ? 'thread/name/set' : 'thread/archive', { threadId: id, name })
  if (state.thread === id) {
    if (name) state.title = name
    else reset()
  }
  await list()
}
export async function older() {
  if (!state.older || locked()) return
  state.loading = true
  refresh()
  try {
    const page = await rpc('thread/turns/list', {
      threadId: state.thread,
      limit: 15,
      cursor: state.older,
      sortDirection: 'desc',
      itemsView: 'full',
    })
    const existing = state.items,
      history = state.history
    const seen = new Set(indices.keys())
    state.items = []
    state.history = []
    indices.clear()
    for (const t of page.data.reverse())
      for (const item of t.items) if (!seen.has(t.id + ':' + item.id)) record(item, t.id, true, true)
    for (const row of existing) {
      indices.set(row.key, state.items.length)
      state.items.push(row)
    }
    state.history.push(...history)
    state.older = page.nextCursor || ''
  } finally {
    state.loading = false
    refresh()
  }
}
function record(item: Row, turn: string, completed = false, old = false) {
  const key = turn + ':' + item.id
  const index = indices.get(key) ?? -1
  const prev = state.items[index]
  const row: Row = { ...prev, ...publicItem(item), key, completed }
  if (prev?.aggregatedOutput && !row.aggregatedOutput) row.aggregatedOutput = prev.aggregatedOutput
  if (index < 0) {
    indices.set(key, state.items.length)
    state.items.push(row)
  } else state.items[index] = row
  const kind = category(row)
  if (completed && kind && row.text && !prev?.completed) {
    const entry = { key, kind, text: row.text }
    state.history.push(entry)
    if (!old) window.dispatchEvent(new CustomEvent('dialogue', { detail: entry }))
  }
  if (!old && state.busy) state.phase = activity(state.items.slice(-64))
  refresh()
}
export function respond(x: Row, approve: boolean, values: Row = {}) {
  const result = approvalResult(x.method, x.params, approve, values)
  post({ id: x.id, result })
  state.requests = state.requests.filter((y) => y !== x)
  record(
    { type: 'decision', id: 'decision:' + x.id, text: approve ? 'Approved or answered' : 'Declined' },
    x.params.turnId,
    true,
  )
  refresh()
}
export function status() {
  if (!state.online) return 'Disconnected'
  if (state.requests.length) return 'Awaiting approval'
  if (state.speaking && !state.paused) return 'Speaking'
  return state.phase
}
export function events(x: Row) {
  const { method, params: p } = x
  if (x.visibility !== undefined) {
    state.visible = x.visibility
    refresh()
    return
  }
  if (x.offline) {
    window.dispatchEvent(new Event('silence'))
    Object.assign(state, {
      online: false,
      busy: false,
      loading: false,
      phase: 'Disconnected',
      requests: [],
    })
    fail(x.offline)
    return
  }
  if (!p) return
  if (method === 'item/reasoning/textDelta') return
  if (x.id != null) {
    if (
      ![
        'item/commandExecution/requestApproval',
        'item/fileChange/requestApproval',
        'item/permissions/requestApproval',
        'item/tool/requestUserInput',
        'mcpServer/elicitation/request',
        'execCommandApproval',
        'applyPatchApproval',
      ].includes(method)
    ) {
      post({ id: x.id, error: { code: -32601, message: 'Request unsupported by E.L.Y' } })
      return
    }
    state.requests.push(x)
    record(
      { type: 'question', id: 'question:' + x.id, text: requestText(method, p), details: p },
      p.turnId,
      true,
    )
    refresh()
    return
  }
  if (method === 'account/updated' && p.authMode !== 'chatgpt') {
    state.online = false
    fail('ChatGPT sign-in changed. Reconnect to verify your account.')
    return
  }
  if (p.threadId && p.threadId !== state.thread) return
  switch (method) {
    case 'serverRequest/resolved':
      state.requests = state.requests.filter((y) => y.id !== p.requestId)
      break
    case 'account/rateLimits/updated':
      state.limits = p.rateLimits
      break
    case 'thread/tokenUsage/updated':
      state.usage = p.tokenUsage
      break
    case 'thread/name/updated':
      if (p.threadName) state.title = p.threadName
      break
    case 'thread/status/changed':
      if (p.status.type === 'systemError') state.phase = 'Error'
      break
    case 'turn/diff/updated':
      record({ type: 'diff', id: 'diff', diff: p.diff }, p.turnId, true)
      break
    case 'turn/plan/updated':
      record({ type: 'tasks', id: 'tasks', ...p }, p.turnId, true)
      break
    case 'hook/started':
    case 'hook/completed':
      record({ type: 'hook', ...p.run }, p.turnId, method.endsWith('completed'))
      break
    case 'warning':
    case 'guardianWarning':
    case 'configWarning':
    case 'error': {
      const text = p.error?.message || p.message || p.summary
      if (text) record({ id: 'warning:' + text, type: 'warning', text, details: p }, p.turnId, true)
      break
    }
    case 'turn/started':
      window.dispatchEvent(new Event('newTurn'))
      state.turn = p.turn.id
      state.busy = true
      state.phase = 'Thinking'
      break
    case 'turn/completed':
      state.busy = false
      state.turn = ''
      state.phase =
        p.turn.status === 'failed' ? 'Error' : p.turn.status === 'completed' ? 'Completed' : 'Idle'
      state.requests = state.requests.filter((x) => x.params.turnId !== p.turn.id)
      if (p.turn.error) {
        fail(p.turn.error)
        record(
          { type: 'warning', text: p.turn.error.message, id: 'warning:' + p.turn.error.message },
          p.turn.id,
          true,
        )
      }
      run(list())
      break
    case 'item/started':
    case 'item/completed':
      record(p.item, p.turnId, method === 'item/completed')
      break
    default: {
      if (!p.itemId || method === 'item/reasoning/textDelta') return
      const row = state.items[indices.get(p.turnId + ':' + p.itemId) ?? -1]
      if (row && !row.completed) delta(method, row, p)
    }
  }
  refresh()
}
export function start() {
  listen(events)
  run(connect())
}

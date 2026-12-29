import { normalizeFace } from './faceShapes'
import {team} from './team'
import { cue, cues, chime, stopEffects } from './sounds'
import { portraitDefaults } from './renderStyles'
import { quotaError, resetTime } from './usage'
import { instructions } from './identity'
import { projects, belongs, ordered, type Project } from './projects'
import { publicItem, category, activity, approvalResult, delta, requestText } from './events'
import { useSyncExternalStore } from 'react'
import { initialize, rpc, host, listen, inputs, post, type Row } from './client'
export const defaults = {
  workplace:false,
  houseFolder:'',
  houseModel:'',
  personalModel:'',
  residentVoices:{} as Record<string,{enabled:boolean,voice:Record<string,any>,presets:Record<string,Record<string,any>>}>,
  houseFree:true,
  gameSaver:true,autoHideTop:false,blackMode:false,surfaceColor:'',
  agentModels:{} as Record<string,string>,
  agentNotes:{} as Record<string,string>,
  houseMemory:{} as Record<string,string>,
  matchWorkHud:true,
  projects: [] as string[],
  cwd: '',
  model: '',
  effort: '',
  speed: '',
  sandbox: '',
  approval: '',
  layout: 'Auto',
  transcript: true,
  voicevox: 3,
  hud: 'Orbit',
  hudGrid: 2,
  hudWide: null as import('./instruments').Widget[] | null,
  hudTall: null as import('./instruments').Widget[] | null,
  flareHud: true,
  imageHud: true,
  artSeconds: 7,
  visualizer: true,
  waveformWidget: true,
  vfx: 80,
  hudHidden: false,
  miniHud: true,
  resources: true,
  clockHud: true,
  cpuHud: true,
  gpuHud: true,
  ramHud: true,
  storageHud: true,
  hudAngle: 32,
  hudDepth: 76,
  portraitDepth: 80,
  portraitScale: 100,
  waterfall: 'Task',
  fallOpacity: 44,
  fallSpeed: 100,
  fallDensity: 3,
  pointerLook: false,
  performanceMode: 'Balanced',
  modelRevision: 0,
  pronunciation: '',
  notebookSide: true,
  familiarity: false,
  hudOpacity: 35,
  hudPanels: 'Mixed',
  hudPanelOpacity: 88,
  hudGlass: 12,
  hudSpacing: 42,
  hudScale: 100,
  hudLift: 44,
  hudGaze: true,
  hudSpeed: 100,
  hudColor: '#94efff',
  side: innerWidth >= 1120 && innerWidth > innerHeight,

  projectId: '',
  collapsed: [] as string[],
  avatar: true,
  wardrobeVersion: 2,
  name: 'Anon',
  bio: '',
  chatPersona: 'Professor',
  linkPersona: true,
  intensity: 65,
  exaggeration: 1,
  chatIntensity: 90,
  ahoge: 'Curl',
  bangs: 'Natural',
  locks: 'Auto',
  fps: 30,
  scene: 'Moonlight',
  speedText: 0,
  chatRead: true,
  webChat: false,
  priorityAlerts: {} as Record<string,{enabled:boolean,text:string}>,
  messenger: false, starredThread:'', messengerBackground:false, messengerVolume:70,
  chatReadVersion: 2,
  suggest: true,
  learn: false,
  ambient: false,
  unlinked: false,
  idleMinutes: 10,
  workPages: true,
  proactive: false,
  faceShape: normalizeFace(),
  iris: 'Natural',
  expression: 'Auto',
  autoPage: false,
  customStyle: 'An affectionate, curious anime companion with a dry sense of humor.',
  nickname: '',
  relation: 'Friend',
  hair: 'Long straight',
  glasses: 'Round',
  outfit: 'Ribbon blazer',
  pin: 'Bunny',
  trim: 'Mint',
  charm: 'None',
  earrings: 'Drops',
  motion: 70,
  font: 15,
  split: 50,
  nav: 272,
  zoom: 100,
  accent: '#77e9e4',
  resumeAfterReset: true,
  auto: true,
  mute: false,
  codexMuted:false,
  volume: 80,
  voiceFilter: 'Off',
  filterStrength: 65,
  effects: 'Arcade',
  disabledSounds: [] as string[],
  effectsVersion: 2,
  uiVolume: 32,
  effectVolume: 52,
  notifyTasks: true,
  pitch: 0,
  rate: 0,
  voice: '',
  engine: 'Windows',
  kokoro: 'af_heart',
  dialogueLanguage: 'English',
  englishVoice: 'af_heart',
  japaneseVoice: 'jf_alpha',
  englishEngine: 'Kokoro',
  personality: 'Professor',
  translateDialogue: true,
  ...portraitDefaults,
  focus: false,
  piper: '',
  onnx: '',
  categories: { Progress: true, Final: true, Questions: true, Warnings: true },
  sendEnter: true,
  pushToTalk: true,
  dictationKey: 'Ctrl+Alt+Space',
}
export type Settings = typeof defaults
export function readStored(key:string, fallback:any):any {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    if(value && typeof value==='object' && Array.isArray(value)===Array.isArray(fallback)) return value
  } catch {}
  return fallback
}
const saved = readStored('preferences', {})
for (const [key,value] of Object.entries(defaults)) {
  if (!(key in saved) || value==null) continue
  if (saved[key]==null || typeof saved[key]!==typeof value || Array.isArray(value)!==Array.isArray(saved[key])) delete saved[key]
}
for(const key of Object.keys(saved.agentNotes||{})){
  if(key.endsWith(',"E.L.Y"]'))saved.agentNotes[key.slice(0,-8)+'"Ely"]']??=saved.agentNotes[key]
}
if(saved.agentModels?.['E.L.Y']) saved.agentModels.Ely ??= saved.agentModels['E.L.Y']
if (!saved.waveformWidget) {
  for (const slot of ['hudWide', 'hudTall'])
    if (Array.isArray(saved[slot]))
      saved[slot].push({
        id: 'Visualizer',
        kind: 'Visualizer',
        x: 50,
        y: 92,
        w: 41,
        h: 8,
        angle: 0,
        roll: 0,
      })
}
if (!saved.wardrobeVersion && saved.trim === 'Sakura') saved.trim = 'Monochrome'
if (saved.renderer === 'Chibi') {
  saved.bodyType = 'Chibi'
  saved.renderer = 'Vector'
}
export const pref: Settings = {
  ...defaults,
  ...saved,
  webChat:!!saved.messenger,
  workplace:saved.workplace ?? !!saved.openCode,
  accent:saved.accent==='#c59bff'?defaults.accent:saved.accent || saved.codexColor || defaults.accent,
  faceShape: normalizeFace(saved.faceShape),
  outfit:['Ribbon blazer','Cloud hoodie','Ribbed pullover','Haori','Celestial','Flight suit'].includes(saved.outfit)?saved.outfit:defaults.outfit,
  split: saved.split === 39 || !Number.isFinite(saved.split) ? 50 : saved.split,
  ...(saved.effectsVersion === 2
    ? {}
    : {
        effects: 'Arcade',
        effectVolume: saved.effectVolume === 0 ? 0 : Math.max(52, saved.effectVolume || 0),
        effectsVersion: 2,
      }),
  chatRead: saved.chatReadVersion === 2 ? (saved.chatRead ?? true) : true,
  effects: saved.effects === 'Off' ? 'Off' : 'Arcade',
  disabledSounds: saved.disabledSounds ?? cues.filter(phase =>
    saved.effects === 'Completion' ? phase !== 'Completed' :
    saved.effects === 'All' ? !['Completed','Thinking','Executing'].includes(phase) : false),
  linkPersona: saved.linkPersona ?? (!saved.chatPersona || saved.chatPersona === saved.personality),
  personality: saved.personality ?? (saved.professor === false ? 'Neutral' : 'Professor'),
}
if (pref.linkPersona) pref.chatPersona = pref.personality
if (!localStorage.getItem('ely.navigation.v2')) {
  pref.side = innerWidth >= 1120 && innerWidth > innerHeight
  localStorage.setItem('ely.navigation.v2', '1')
}
const rows = () => [] as Row[]
export const state = {
  team,
  notebook: false,
  mini: false,
  editHud: false,
  wake: false,
  chatMode: false, messengerDot:false, messengerStatus:'Off',
  chatDrawer: false,
  localBusy: false,
  localModel: 'Configured GGUF',
  profile: 'Balanced',
  online: false,
  connecting: false,
  foreground:true,
  visible: true,
  plan: '',
  models: rows(),
  threads: rows(),
  listError: '',
  conversationRevision: 0,
  listing: false,
  opening: null as Row | null,
  nativeProjects: rows(),
  groups: new Map<string, Row>(),
  projectError: '',
  notices: rows(),
  settingsTab: 'Voice',
  dialogueStatus: 'Starting',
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
  choicePrompt: null as Row | null,
  history: rows(),
  limits: null as Row | null,
  pendingResume: null as PendingResume | null,
  usage: null as Row | null,
  policy: '',
  autoReview: false,
  changingReview: false,
  draft: '',
  files: [] as string[],
  pasting: 0,
  settings: false,
  voices: rows(),
  voiceNotice: '',
  speaking: false,
  paused: false,
  binding: false,
  activeKey: '',
  bindingError: '',
  startingVoice: false,
  talkStage: '' as '' | 'Starting microphone' | 'Listening' | 'Transcribing' | 'Cancelling',
  current: null as Row | null,
}
export function workTint(){
  if(state.chatMode || state.notebook)return ''
  return pref.accent
}
export const hudTint=()=> (pref.matchWorkHud && workTint()) || pref.hudColor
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
  if (Object.hasOwn(p, 'faceShape')) pref.faceShape = normalizeFace(p.faceShape)
  if (p.mute) stopEffects()
  if (pref.linkPersona) {
    if (p.chatPersona && !p.personality) pref.personality = p.chatPersona
    else pref.chatPersona = pref.personality
  }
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
export const locked = () =>
  !!state.talkStage || state.loading || state.busy || state.requests.length > 0
export async function connect() {
  if (state.connecting) return
  state.connecting = true
  state.notices = []
  state.limits = null
  state.error = ''
  state.online = false
  refresh()
  try {
    const { account, models } = await initialize()
    await restoreRecents(account)
    state.listing = false
    state.models = models
    state.plan = account.planType
    state.online = true
    state.phase = 'Idle'
    choose(pref.model)
    run(loadProjects())
    run(list())
    readLimits().catch(() => {})
    if(!state.thread&&recentKey){
      try{
        const pending=JSON.parse(localStorage.getItem(activeKey())||'null')
        if(pending?.id&&Date.now()-pending.at<86400000&&!state.draft)await resume(pending.id)
      }catch(e){fail(e)}
    }else if (state.thread) {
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
const query = {
  sortKey: 'recency_at',
  sourceKinds: ['cli', 'vscode', 'appServer', 'exec'],
  currentAccountOnly: true,
}
export const allProjects = () => projects(state.nativeProjects, pref.projects)
export const projectFor = (cwd: string, id?: string) =>
  allProjects().find((p) => belongs({ cwd, projectId: id }, p))
export const currentProject = () => projectFor(pref.cwd, pref.projectId) || projectFor(pref.cwd)
export const recentHere = () => {
  const p = currentProject()
  return !pref.cwd
    ? state.threads
    : p
      ? groupRows(p)
      : state.threads.filter((t) => t.cwd === pref.cwd)
}
export function groupRows(p: Project) {
  return ordered(
    [...state.threads, ...(state.groups.get(p.key)?.items || [])].filter((t) => belongs(t, p)),
  )
}
export async function loadGroup(p: Project, more = false) {
  const active = state.groups
  const old = active.get(p.key)
  if (old?.pending || (!more && old?.ready)) return
  const page = old || { items: [], folder: undefined, assigned: undefined }
  page.pending = true
  active.set(p.key, page)
  refresh()
  try {
    const fetch = (filter: Row, cursor?: string | null) =>
      cursor === null ? { data: [], nextCursor: null } : fetchThreads(filter, cursor)
    const [folders, assigned] = await Promise.all([
      fetch({ cwd: p.roots }, page.folder),
      p.id ? fetch({ projectId: p.id }, page.assigned) : { data: [] },
    ])
    page.items = ordered(
      [...page.items, ...folders.data, ...assigned.data].filter((t) => belongs(t, p)),
    )
    page.folder = folders.nextCursor ?? null
    page.assigned = assigned.nextCursor ?? null
    page.ready = true
  } finally {
    page.pending = false
    refresh()
  }
}
type PendingResume = {
  thread: string
  turn: string
  at: number
  attempts: number
  windows: string[]
}
let timer: number | undefined
let exhaustedTurn = ''
export function cancelResume() {
  clearTimeout(timer)
  state.pendingResume = null
  refresh()
}
async function checkReset(job: PendingResume) {
  const current = () =>
    state.pendingResume === job &&
    state.thread === job.thread &&
    state.online &&
    pref.resumeAfterReset
  if (!current()) return
  function wait(at: number) {
    job.at = at
    refresh()
    timer = window.setTimeout(
      () => void checkReset(job),
      Math.max(1000, Math.min(at - Date.now(), 2147483000)),
    )
  }
  if (locked() || state.pasting) {
    wait(Date.now() + 5000)
    return
  }
  try {
    await readLimits()
    if (!current()) return
    const limits = state.limits
    const reset = resetTime(limits)
    const blocked = ['primary', 'secondary'].filter((w) => limits?.[w]?.usedPercent >= 100)
    for (const w of blocked) if (!job.windows.includes(w)) job.windows.push(w)
    if (reset === null || job.windows.some((w) => limits?.[w]?.usedPercent == null))
      throw Error('No confirmed usage window')
    if (reset > Date.now()) {
      job.attempts = 0
      wait(reset + 1200)
      return
    }
    if (!job.windows.length) throw Error('Waiting for quota snapshot')
    if (reset) throw Error('Waiting for usage refresh')
    const page = await rpc('thread/turns/list', {
      threadId: job.thread,
      limit: 1,
      sortDirection: 'desc',
    })
    if (!current()) return
    const latest = page.data[0]
    if (latest?.id !== job.turn || latest.status !== 'failed') {
      cancelResume()
      return
    }
    if (!canSend()) {
      wait(Date.now() + 5000)
      return
    }
    cancelResume()
    await send(
      'Continue the task interrupted by the usage limit. Review the existing work and latest instructions, then finish what remains. Do not repeat completed actions.',
    )
  } catch {
    if (!current()) return
    if (++job.attempts <= 5) wait(Date.now() + 60000)
    else {
      cancelResume()
      fail('Automatic resume stopped because the usage reset or last turn could not be verified.')
    }
  }
}
function scheduleResume(turn: string) {
  cancelResume()
  const job: PendingResume = {
    thread: state.thread,
    turn,
    at: Date.now(),
    attempts: 0,
    windows: [],
  }
  for (const key of ['primary', 'secondary'])
    if (state.limits?.[key]?.usedPercent >= 100) job.windows.push(key)
  state.pendingResume = job
  void checkReset(job)
}
export async function readLimits() {
  const data = await rpc('account/rateLimits/read')
  state.limits = data.rateLimitsByLimitId?.codex ?? data.rateLimits ?? null
  refresh()
}
export async function loadProjects() {
  const found: Row[] = []
  let cursor
  try {
    do {
      const r = await rpc('project/list', { sortKey: 'recencyAt', limit: 100, cursor })
      found.push(...r.data)
      cursor = r.nextCursor
    } while (cursor)
    state.nativeProjects = found
    state.projectError = ''
  } catch (e) {
    state.projectError = 'Codex projects unavailable. ' + String((e as Error).message)
  }
  refresh()
}
const fetching = new Map<string, Promise<Row>>()
export function fetchThreads(filter: Row = {}, cursor?: string) {
  const key = JSON.stringify([filter, cursor])
  const pending = fetching.get(key)
  if (pending) return pending
  const request = (limit: number) =>
    rpc('thread/list', { ...query, ...filter, useStateDbOnly: true, limit, cursor })
  const job = request(10)
    .catch((error) => {
      if (state.online && /timed out/i.test(error.message)) return request(5)
      throw error
    })
    .finally(() => {
      if (fetching.get(key) === job) fetching.delete(key)
    })
  fetching.set(key, job)
  return job
}
let recentKey = ''
const activeKey=()=>recentKey+'.active'
function checkpointTurn(active:boolean){
 if(!recentKey)return
 try{
 if(active&&state.thread)localStorage.setItem(activeKey(),JSON.stringify({id:state.thread,at:Date.now()}))
 else localStorage.removeItem(activeKey())
 }catch{}
}
export async function forkChat(separate=false){
 if(locked()||!state.thread||!state.online)return
 if(state.draft||state.files.length)throw Error('Save or send the current draft before branching.')
 const id=state.thread
 state.loading=true;refresh()
 let cwd=pref.cwd,created=false,next=''
 try{
 if(separate){
 cwd=await host('newWorktree',cwd)
 if(!cwd)return
 created=true
 }
 const r=await rpc('thread/fork',{threadId:id,cwd,excludeTurns:true,...await options(cwd)})
 next=r.thread.id
 }catch(e){throw Error(String(e)+(created?' The Git worktree remains at '+cwd:''))}
 finally{state.loading=false;refresh()}
 if(next){await resume(next);run(list())}
}

const previews = new Map<string, Row[]>()
async function restoreRecents(account: Row) {
  state.conversationRevision++
  sequence++
  fetching.clear()
  previews.clear()
  state.groups = new Map()
  state.cursor = null
  state.threads = []
  recentKey = ''
  if (!account.email || !crypto.subtle) return
  try {
    const identity = JSON.stringify([account.email, account.workspaceName, account.planType])
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity))
    recentKey =
      'ely.recents.' +
      Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('')
    const cached = JSON.parse(localStorage.getItem(recentKey) || '[]')
    if (Array.isArray(cached))
      state.threads = cached.filter((t) => typeof t?.id === 'string' && typeof t?.name === 'string')
  } catch {}
}
export async function list(more = false) {
  if (state.listing) return
  const seq = ++sequence
  state.listing = true
  state.listError = ''
  refresh()
  try {
    const r = await fetchThreads({}, more ? state.cursor : undefined)
    if (seq !== sequence) return
    state.threads = ordered(more ? [...state.threads, ...r.data] : r.data)
    state.cursor = r.nextCursor
    if (!more) {
      state.groups = new Map()
      if (recentKey)
        try {
          const compact = state.threads
            .slice(0, 10)
            .map(({ id, name, cwd, projectId, updatedAt, recencyAt }) => ({
              id,
              name: name || 'Untitled',
              cwd,
              projectId,
              updatedAt,
              recencyAt,
            }))
          localStorage.setItem(recentKey, JSON.stringify(compact))
        } catch {}
    }
  } catch (e) {
    if (seq === sequence)
      state.listError = 'Could not refresh chats. ' + String((e as Error).message)
  } finally {
    if (seq === sequence) {
      state.listing = false
      refresh()
    }
  }
}
export function sync() {
  if (!state.online) return
  run(loadProjects())
  run(list())
  run(readLimits())
}
export function fresh(cwd = pref.cwd, project?: Project) {
  if (locked()) return
  const p = project || (cwd === pref.cwd ? currentProject() : projectFor(cwd))
  reset()
  const local = cwd && !p?.id ? [cwd, ...pref.projects.filter((x) => x !== cwd)] : pref.projects
  save({ cwd, projectId: p?.id || '', projects: local })
  if (p && !groupRows(p).length) run(loadGroup(p))
}
const indices = new Map<string, number>()
export function reset(next = '') {
  cancelResume()
  exhaustedTurn = ''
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
    choicePrompt: null,
    older: '',
    draft: '',
    files: [],
    error: '',
    usage: null,
    policy: '',
    autoReview: false,
  })
  refresh()
}
export async function folder() {
  const path = await host('folder')
  if (path) fresh(path)
}
async function options(cwd?: string) {
  const { config } = await rpc('config/read', { cwd: cwd || undefined, includeLayers: false })
  return {
    developerInstructions: instructions(config.developer_instructions),
    model: pref.model,
    sandbox: pref.sandbox || undefined,
    approvalPolicy: pref.approval || undefined,
  }
}
function opened(r: Row) {
  const t = r.thread
  state.thread = t.id
  state.title = t.name || t.preview?.slice(0, 85) || 'New conversation'
  state.policy = [
    r.sandbox?.type,
    typeof r.approvalPolicy === 'string' ? r.approvalPolicy : 'custom',
  ]
    .filter(Boolean)
    .join(' · ')
  if (t.cwd) {
    const p = projectFor(t.cwd, t.projectId)
    save({
      cwd: t.cwd,
      projectId: p?.id || '',
      projects: p?.id ? pref.projects : [t.cwd, ...pref.projects.filter((x) => x !== t.cwd)],
    })
  }
}
function previewRows(turns: Row[]) {
  const messages: Row[] = []
  for (const t of turns) {
    for (const item of t.items || []) {
      if (item.type === 'agentMessage' && item.text)
        messages.push({ role: 'E.L.Y', text: item.text.slice(-2400) })
      if (item.type === 'userMessage') {
        const text = (item.content || [])
          .filter((c: Row) => c.type === 'text')
          .map((c: Row) => c.text)
          .join(' ')
        if (text) messages.push({ role: 'You', text: text.slice(0, 1200) })
      }
    }
  }
  return messages.slice(-4)
}
export async function resume(id: string) {
  if (locked() || (state.thread === id && !state.connecting)) return
  const known =
    state.threads.find((t) => t.id === id) ??
    Array.from(state.groups.values())
      .flatMap((g) => g.items)
      .find((t) => t.id === id)
  state.loading = true
  state.opening = {
    id,
    title: known?.name || known?.preview?.slice(0, 85) || 'Opening chat',
    messages: previews.get(id) || [],
    events: [] as Row[],
  }
  refresh()
  const loadPage = () =>
    rpc('thread/turns/list', { threadId: id, limit: 2, itemsView: 'full', sortDirection: 'desc' })
  // The read-only page can paint before the live session is ready.
  const opening = state.opening
  const pageJob = loadPage()
    .then((page) => {
      if (state.opening !== opening) return page
      const rows = previewRows(page.data.slice().reverse())
      previews.delete(id)
      previews.set(id, rows)
      if (previews.size > 8) previews.delete(previews.keys().next().value!)
      if (state.opening?.id === id) {
        state.opening.messages = rows
        refresh()
      }
      return page
    })
    .catch(() => null)
  try {
    const cwd =
      known?.cwd ?? (await rpc('thread/read', { threadId: id, includeTurns: false })).thread.cwd
    const r = await rpc('thread/resume', {
      threadId: id,
      excludeTurns: true,
      ...(await options(cwd)),
    })
    const first = await pageJob
    const page =
      !first || first.data.some((t: Row) => t.status === 'inProgress') ? await loadPage() : first
    if (state.opening !== opening) return
    reset(id)
    opened(r)
    state.autoReview = ['auto_review', 'guardian_subagent'].includes(r.approvalsReviewer)
    state.older = page.nextCursor || ''
    for (const t of page.data.slice().reverse()) {
      for (const item of t.items || []) record(item, t.id, true, true)
      if (t.status === 'inProgress') {
        state.turn = t.id
        state.busy = true
        state.phase = 'Thinking'
      }
      if (t.error) record({ type: 'warning', text: t.error.message, id: t.id }, t.id, true, true)
    }
    checkpointTurn(state.busy)
    state.opening = null
    for (const event of opening.events) events(event)
  } finally {
    if (!state.opening || state.opening === opening) {
      state.opening = null
      state.loading = false
      refresh()
    }
  }
}
export const canSend = () =>
  state.online &&
  !state.pasting &&
  !state.loading &&
  !state.talkStage &&
  !state.requests.length &&
  (!state.busy || !!state.turn)
export async function send(spoken?: string, answering?: Row) {
  const prompt = state.choicePrompt
  if (answering && answering !== prompt) return
  const text = (spoken ?? state.draft).trim()
  const files = spoken === undefined ? state.files : []
  if (!canSend() || (!text && !files.length)) return
  if (state.busy) {
    state.loading = true
    state.error = ''
    refresh()
    try {
      const previous = state.history.at(-1)
      const steeredThread = state.thread
      await rpc('turn/steer', {
        threadId: state.thread,
        expectedTurnId: state.turn,
        input: inputs(text, files, selected()?.inputModalities?.includes('image') ?? true),
      })
      if (state.choicePrompt === prompt) state.choicePrompt = null
      if (steeredThread === state.thread)
        window.dispatchEvent(new CustomEvent('steered', { detail: previous }))
      if (spoken === undefined) {
        state.draft = ''
        state.files = []
      }
    } catch (error) {
      if (spoken !== undefined && !answering) state.draft = [state.draft, spoken].filter(Boolean).join(' ')
      fail(error)
    } finally {
      state.loading = false
      refresh()
    }
    return
  }
  if (spoken !== undefined && !pref.cwd) return
  cancelResume()
  if (!pref.cwd) {
    const path = await host('folder')
    if (!path) return
    save({
      cwd: path,
      projectId: projectFor(path)?.id || '',
      projects: [path, ...pref.projects.filter((x) => x !== path)],
    })
  }
  state.loading = true
  state.error = ''
  state.phase = 'Thinking'
  refresh()
  try {
    if (!state.thread) {
      opened(
        await rpc('thread/start', {
          cwd: pref.cwd,
          projectId: currentProject()?.id,
          ...(await options(pref.cwd)),
        }),
      )
      state.title = text.slice(0, 85) || 'Attachments'
    }
    state.busy = true
    checkpointTurn(true)
    const r = await rpc('turn/start', {
      approvalsReviewer: state.autoReview ? 'auto_review' : 'user',
      threadId: state.thread,
      model: pref.model,
      effort: pref.effort || undefined,
      serviceTierForTurn: pref.speed || 'default',
      input: inputs(text, files, selected()?.inputModalities?.includes('image') ?? true),
    })
    if (state.busy) state.turn = r.turn.id
    if (state.choicePrompt === prompt) state.choicePrompt = null
    if (spoken === undefined) {
      state.draft = ''
      state.files = []
    }
  } catch (e) {
    state.busy = false
    state.phase = 'Error'
    fail(e)
  } finally {
    state.loading = false
    refresh()
  }
}
export async function startReview(target:Row) {
 if(!state.online||locked()||!pref.cwd) throw Error("Open an idle project conversation to start a review.")
 state.loading=true
 state.error=''
 refresh()
 try{
  if(!state.thread){
   opened(await rpc('thread/start',{cwd:pref.cwd,projectId:currentProject()?.id,...await options(pref.cwd)}))
   state.title='Code review'
  }
  save({transcript:true})
  state.busy=true
  state.phase='Thinking'
  const r=await rpc('review/start',{threadId:state.thread,target,delivery:'inline'})
  if(state.busy){state.turn=r.turn.id;checkpointTurn(true)}
 }catch(e){
  state.busy=false
  state.phase='Idle'
  throw e
 }finally{state.loading=false;refresh()}
}
export async function toggleReview() {
  if (state.changingReview || !state.online) return
  const target = !state.autoReview
  const threadId = state.thread,
    turnId = state.turn
  if (!state.busy) {
    state.autoReview = target
    refresh()
    return
  }
  if (!turnId) return
  state.changingReview = true
  refresh()
  try {
    const response = await rpc('turn/settings/update', {
      threadId,
      turnId,
      approvalsReviewer: target ? 'auto_review' : 'user',
    })
    if (threadId !== state.thread || (state.turn && state.turn !== turnId)) return
    if (response.status !== 'applied')
      throw Error('The task ended before Auto-allow could change. The setting was left unchanged.')
    state.autoReview = target
  } finally {
    state.changingReview = false
    refresh()
  }
}
export async function interrupt() {
  await rpc('turn/interrupt', { threadId: state.thread, turnId: state.turn })
}
export async function manage(
  id: string,
  action: 'Rename' | 'Archive' | 'Restore' | 'Delete',
  name?: string,
) {
  if (locked() || state.pasting || !state.online) throw Error('Wait until Work is ready.')
  const methods = {
    Rename: 'thread/name/set',
    Archive: 'thread/archive',
    Restore: 'thread/unarchive',
    Delete: 'thread/delete',
  }
  state.loading = true
  refresh()
  try {
    await rpc(methods[action], { threadId: id, ...(action === 'Rename' ? { name } : {}) })
    if (state.thread === id) {
      if (action === 'Rename') state.title = name!
      else if (action !== 'Restore') {
        const { draft, files } = state
        reset()
        Object.assign(state, { draft, files })
      }
    }
    if (action === 'Rename')
      state.threads = state.threads.map((t) => (t.id === id ? { ...t, name } : t))
    else if (action !== 'Restore') state.threads = state.threads.filter((t) => t.id !== id)
    previews.delete(id)
    try {
      if (recentKey) localStorage.removeItem(recentKey)
      if (action === 'Delete') {
        const prefix = 'ely.line.' + JSON.stringify([id]).slice(0, -1) + ','
        const index: string[] = JSON.parse(localStorage.getItem('ely.cacheIndex') || '[]')
        for (const key of index) if (key.startsWith(prefix)) localStorage.removeItem(key)
        localStorage.setItem(
          'ely.cacheIndex',
          JSON.stringify(index.filter((k) => !k.startsWith(prefix))),
        )
      }
    } catch {}
    sequence++
    state.listing = false
    state.groups = new Map()
    fetching.clear()
    state.conversationRevision++
    void list()
  } finally {
    state.loading = false
    refresh()
  }
}
export async function older() {
  if (!state.older || locked()) return
  state.loading = true
  refresh()
  try {
    const page = await rpc('thread/turns/list', {
      threadId: state.thread,
      limit: 5,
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
      for (const item of t.items)
        if (!seen.has(t.id + ':' + item.id)) record(item, t.id, true, true)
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
  if (old) return
  // Async choices arrive as ordinary messages. They have no JSON-RPC request
  // ID and may still be answered after the originating turn finishes.
  if (completed && !prev?.completed && row.type === 'agentMessage' && row.questions?.length) {
    state.choicePrompt = row
    notifyTask('Codex has a question.')
  }
  if (
    completed &&
    !prev?.completed &&
    item.type === 'imageGeneration' &&
    item.status !== 'failed'
  ) {
    window.dispatchEvent(new CustomEvent('elyArtwork', { detail: row }))
    sound('Image')
  }
  if (state.busy) {
    const next = activity(state.items.slice(-64))
    if (state.phase !== next) sound(next)
    state.phase = next
  }
  refresh()
}
function sound(phase: string) {
  if (pref.mute || pref.disabledSounds.includes(phase)) return
  const rich = pref.effects === 'Arcade'
  const volume = phase === 'Open' || phase === 'Select' ? pref.uiVolume : pref.effectVolume
  const duck = state.speaking && !state.paused
  if (cue(pref.effects, phase, volume, !!state.talkStage || (!rich && duck)))
    void chime(phase, duck ? volume * 0.42 : volume)
}
function notifyTask(message: string) {
  if (
    pref.notifyTasks &&
    (!state.visible || !document.hasFocus() || state.chatMode || state.notebook)
  ) {
    run(host('notify', message))
    return true
  }
  return false
}
export function respond(x: Row, approve: boolean, values: Row = {}) {
  if (!state.requests.some(y => y.id === x.id)) return
  const result = approvalResult(x.method, x.params, approve, values)
  post({ id: x.id, result })
  state.requests = state.requests.filter((y) => y.id !== x.id)
  record(
    {
      type: 'decision',
      id: 'decision:' + x.id,
      text: x.method === 'item/tool/requestUserInput'
        ? (approve ? 'Answered' : 'Skipped')
        : (approve ? 'Approved' : 'Declined'),
    },
    x.params.turnId,
    true,
  )
  refresh()
}
export function status() {
  if (!state.online) return 'Disconnected'
  if (state.requests[0]?.method === 'item/tool/requestUserInput') return 'Awaiting answer'
  if (state.requests.length) return 'Awaiting approval'
  if (state.talkStage) return state.talkStage
  if (state.speaking && !state.paused) return 'Speaking'
  return state.phase
}
export function events(x: Row) {
  if (x.alarm) {
    window.dispatchEvent(new CustomEvent('reminder', { detail: x }))
    return
  }
  if (x.voiceStage) {
    if (
      state.talkStage &&
      state.talkStage !== 'Cancelling' &&
      (x.voiceStage === 'Listening' || x.voiceStage === 'Transcribing')
    ) {
      state.talkStage = x.voiceStage
      refresh()
    }
    return
  }
  if(typeof x.messengerCall==='boolean'){window.dispatchEvent(new CustomEvent('messengerCall',{detail:{active:x.messengerCall,floating:!!x.floating}}));return}
  if(typeof x.messengerStatus==='string'){state.messengerStatus=x.messengerStatus;state.messengerDot=!!x.messengerDot;refresh();return}
  if(typeof x.captionZone==='number'){
    if(x.captionZone<0) delete document.documentElement.dataset.caption
    else document.documentElement.dataset.caption=String(x.captionZone)
    return
  }
  if(typeof x.appFocus==='boolean'){state.foreground=x.appFocus;refresh();return}
  if (x.dictate) {
    window.dispatchEvent(new CustomEvent('voiceTyping', { detail: x.editOnly }))
    return
  }
  const { method, params: p } = x
  if (x.visibility !== undefined) {
    const restored = !state.visible && x.visibility
    state.visible = x.visibility
    if (restored && state.online && !locked()) sync()
    refresh()
    return
  }
  if (x.offline) {
    state.opening = null
    sequence++
    state.listing = false
    fetching.clear()
    cancelResume()
    exhaustedTurn = ''
    if (state.talkStage) window.dispatchEvent(new Event('cancelVoice'))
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
  if (
    method === 'warning' &&
    typeof p.message === 'string' &&
    state.notices.some((n) => n.summary && p.message.startsWith(n.summary.split('\n')[0]))
  )
    return
  if (method === 'item/reasoning/textDelta') return
  if (
    state.opening &&
    p.threadId === state.opening.id &&
    (x.id != null ||
      method === 'turn/completed' ||
      method === 'turn/started' ||
      method === 'item/completed' ||
      method === 'serverRequest/resolved')
  ) {
    state.opening.events.push(x)
    return
  }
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
    if (state.talkStage) window.dispatchEvent(new Event('cancelVoice'))
    if (state.requests.some(y => y.id === x.id)) return
    state.requests.push(x)
    sound('Approval')
    notifyTask('Codex needs your input.')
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
      if (!p.rateLimits?.limitId || p.rateLimits.limitId === 'codex') state.limits = p.rateLimits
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
    case 'configWarning':
      if (!state.notices.some((n) => n.summary === p.summary && n.details === p.details))
        state.notices.push(p)
      break
    case 'project/changed':
      run(loadProjects())
      break
    case 'warning':
    case 'guardianWarning':
    case 'error': {
      if (method === 'error' && !p.willRetry && quotaError(p.error)) exhaustedTurn = p.turnId
      const text = p.error?.message || p.message || p.summary
      if (text)
        record(
          {
            id: 'warning:' + text,
            type: 'warning',
            audit: method === 'guardianWarning',
            text,
            details: p,
          },
          p.turnId,
          true,
        )
      break
    }
    case 'turn/started':
      cancelResume()
      exhaustedTurn = ''
      window.dispatchEvent(new Event('newTurn'))
      state.turn = p.turn.id
      state.busy = true
      checkpointTurn(true)
      state.phase = 'Thinking'
      sound('Thinking')
      break
    case 'turn/completed':
      if (state.turn && state.turn !== p.turn.id) break
      if (p.turn.status === 'failed') {
        sound('Error')
        notifyTask('A task failed.')
      } else if (p.turn.status === 'completed' && !notifyTask('A task finished.'))
        sound('Completed')
      state.busy = false
      checkpointTurn(false)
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
      if (
        pref.resumeAfterReset &&
        p.turn.status === 'failed' &&
        p.turn.id &&
        (quotaError(p.turn.error) || exhaustedTurn === p.turn.id)
      )
        scheduleResume(p.turn.id)
      else readLimits().catch(() => {})
      exhaustedTurn = ''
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
  window.addEventListener('effectsFailed', () => {
    state.voiceNotice = 'Audio effects unavailable. Check the active output device.'
    refresh()
  })
  document.addEventListener(
    'click',
    (e) => {
      if (pref.effects !== 'Arcade') return
      const button = (e.target as Element)?.closest('button')
      if (button && !button.closest('.effectSamples, .voiceToggle') && !button.disabled)
        sound(button.closest('.top,.quickHud,.settings nav') ? 'Open' : 'Select')
    },
    true,
  )
  team.connect(host,refresh)
  listen(events)
  run(connect())
}

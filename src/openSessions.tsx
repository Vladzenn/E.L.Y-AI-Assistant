import { useEffect, useRef, useState } from 'react'
import {
  FolderOpen,
  Plus,
  RefreshCw,
  Box,
  Brain,
  Paperclip,
  Send,
  Square,
  UserRound,
  PanelLeftClose,
} from 'lucide-react'
import { pref, state as s, save, refresh } from './store'
import { host, type Row } from './client'
import { Picker, Rich, CopyButton, readPasteImage } from './workspace'

const oc = s.oc
const api = (action: string, body?: Row, id = oc.id, extra: Row = {}) =>
  host('openCodeApi', { action, id, body, ...extra })
const modelKey = (m: Row) => m.providerID + '/' + m.id
const base = (dir: string) => dir.split(/[\\/]/).filter(Boolean).at(-1) || dir
const failed = (e: unknown) => {
  oc.error = String(e)
  refresh()
}
let version = 0,
  loadId = 0
const drafts = new Map<string, { text: string; files: string[] }>()
const key = () => oc.id || oc.dir
function select(id: string, dir: string) {
  drafts.set(key(), { text: oc.draft, files: oc.files })
  version++
  window.dispatchEvent(new Event('silence'))
  Object.assign(oc, {
    dir,
    id,
    opening: !!id,
    busy: false,
    history: [],
    messages: [],
    permissions: [],
    error: '',
    pending: '',
    cursor: '',
    phase: id ? 'Loading' : 'Idle',
  })
  if (!id) {
    oc.model = pref.ocModel
    oc.variant = pref.ocVariant
    oc.agent = pref.ocAgent
  }
  const draft = drafts.get(key())
  oc.draft = draft?.text || ''
  oc.files = draft?.files || []
  save({ ocDir: dir, ocSession: id })
}
export function ocNew(dir = oc.dir) {
  if (!oc.sending) select('', dir)
}
export async function ocFolder() {
  try {
    const dir = await host('folder')
    if (dir && !oc.sending) {
      save({ ocFolders: [dir, ...pref.ocFolders.filter((f) => f !== dir)] })
      ocNew(dir)
    }
  } catch (e) {
    failed(e)
  }
}
async function library() {
  const ticket = ++loadId
  try {
    oc.error = ''
    const [projects, sessions, models, agents] = await Promise.all(
      ['projects', 'sessions', 'models', 'agents'].map((a) => api(a)),
    )
    if (ticket !== loadId) return
    oc.folders = projects.map((p: Row) => p.canonical).filter(Boolean)
    oc.sessions = sessions.data.filter((r: Row) => !r.parentID && !r.time?.archived)
    oc.models = models
    oc.agents = agents
    oc.ready = true
  } catch (e) {
    if (ticket === loadId) failed(e)
  }
  refresh()
}
const textOf = (m: Row) =>
  m.type === 'user'
    ? m.text
    : (m.content || [])
        .filter((p: Row) => p.type === 'text')
        .map((p: Row) => p.text)
        .join('\n\n')
function merge(messages: Row[], announce: boolean) {
  const known = new Map(oc.history.map((r) => [r.key, r]))
  oc.messages = messages
  const history: Row[] = []
  const fresh: Row[] = []
  for (const m of messages) {
    if (m.type !== 'assistant' || !(m.time?.completed || m.finish)) continue
    const text = textOf(m).trim()
    if (!text) continue
    const key = 'opencode:' + oc.id + ':' + m.id
    const entry = known.get(key) ?? {
      key,
      text,
      oc: true,
      session: oc.id,
      kind: m.finish === 'tool-calls' ? 'Progress' : 'Final',
    }
    history.push(entry)
    if (announce && !known.has(key)) fresh.push(entry)
  }
  oc.history = history
  if (pref.openCode && !s.chatMode && !s.notebook)
    for (const detail of fresh) window.dispatchEvent(new CustomEvent('dialogue', { detail }))
}
async function update() {
  const id = oc.id,
    rev = version
  if (!id) return
  const [info, page, permissions] = await Promise.all([
    api('info'),
    api('messages'),
    api('permissions'),
  ])
  if (version !== rev || id !== oc.id) return
  const session = info.data
  const rows: Row[] = page.data.slice().reverse()
  const last = rows.at(-1)
  const busy =
    (session.time.busy || 0) > (session.time.idle || 0) ||
    last?.type === 'user' ||
    (last?.type === 'assistant' && !last.time?.completed && !last.finish)
  oc.permissions = permissions.data || []
  if (oc.opening) {
    oc.model = session.model ? modelKey(session.model) : ''
    oc.variant = session.model?.variant || ''
    oc.agent = session.agent || ''
  }
  if (
    oc.pending &&
    rows.some(
      (m) =>
        m.type === 'user' &&
        (m.id === oc.pendingId ||
          (m.text === oc.pending && !oc.messages.some((old) => old.id === m.id))),
    )
  )
    oc.pending = ''
  if (last?.type === 'idle' && last.outcome === 'failed' && !busy) oc.pending = ''
  oc.busy = !!busy || !!oc.pending
  oc.phase = oc.permissions.length
    ? 'Awaiting approval'
    : oc.busy
      ? last?.content?.some((p: Row) => p.type === 'tool')
        ? 'Executing'
        : 'Thinking'
      : last?.outcome === 'failed'
        ? 'Error'
        : 'Idle'
  const index = oc.sessions.findIndex((t) => t.id === id)
  if (index < 0) oc.sessions.unshift(session)
  else oc.sessions[index] = session
  const start = oc.messages.findIndex((r) => r.id === rows[0]?.id)
  if (start <= 0) oc.cursor = page.cursor?.next || ''
  merge(start > 0 ? [...oc.messages.slice(0, start), ...rows] : rows, !oc.opening)
  oc.opening = false
  refresh()
}
export function useOpenSessions(enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      oc.ready = false
      return
    }
    let cancelled = false,
      timer = 0
    async function tick() {
      try {
        if (!oc.sending && s.visible) await update()
      } catch (e) {
        if (!cancelled) failed(e)
      }
      if (!cancelled) timer = window.setTimeout(tick, oc.busy ? 900 : 5000)
    }
    void (oc.ready && oc.id ? Promise.resolve() : library()).then(() => {
      if (!cancelled) void tick()
    })
    return () => {
      version++
      loadId++
      cancelled = true
      clearTimeout(timer)
    }
  }, [enabled, oc.id])
}
async function send() {
  if (oc.sending || oc.opening || !oc.ready || !oc.dir || (!oc.draft.trim() && !oc.files.length))
    return
  oc.sending = true
  oc.error = ''
  version++
  refresh()
  const choice = oc.models.find((m) => modelKey(m) === oc.model)
  if (oc.model && !choice) {
    oc.sending = false
    failed('Choose an available OpenCode model.')
    return
  }
  const model = choice
    ? {
        id: choice.id,
        providerID: choice.providerID,
        ...(oc.variant ? { variant: oc.variant } : {}),
      }
    : undefined
  try {
    if (!oc.id) {
      const result = await api('create', {
        location: { directory: oc.dir },
        model,
        agent: oc.agent || undefined,
      })
      drafts.delete(key())
      oc.id = result.data.id
      oc.sessions.unshift(result.data)
      save({ ocSession: oc.id })
    } else {
      const session = oc.sessions.find((t) => t.id === oc.id)
      if (oc.agent && oc.agent !== session?.agent) await api('agent', { agent: oc.agent })
      if (
        model &&
        (!session?.model ||
          modelKey(session.model) !== oc.model ||
          (session.model.variant || '') !== oc.variant)
      )
        await api('model', { model })
    }
    const text = oc.draft.trim()
    const files = oc.files.map((f) => ({
      uri: f.startsWith('data:')
        ? f
        : encodeURI('file:///' + f.replaceAll('\\', '/'))
            .replaceAll('#', '%23')
            .replaceAll('?', '%3F'),
    }))
    const result = await api('prompt', { text, files, delivery: 'steer' })
    oc.pending = text || 'Attachment'
    oc.pendingId = result.data.id
    oc.draft = ''
    oc.files = []
    oc.busy = true
    oc.phase = 'Thinking'
    window.dispatchEvent(new Event('newTurn'))
    await update()
  } catch (e) {
    failed(e)
  } finally {
    oc.sending = false
    refresh()
  }
}
export function OpenSidebar({ close, hide }: { close: () => void; hide: () => void }) {
  const [query, search] = useState('')
  const [collapsed, toggle] = useState<string[]>([])
  const dirs = Array.from(
    new Set(
      [
        ...pref.ocFolders,
        ...oc.folders,
        ...oc.sessions.map((t) => t.location?.directory),
        oc.dir,
      ].filter(Boolean),
    ),
  ) as string[]
  function thread(t: Row) {
    return (
      <div key={t.id} className={'thread ' + (t.id === oc.id ? 'chosen' : '')}>
        <button
          disabled={oc.sending}
          title={t.title}
          onClick={() => {
            select(t.id, t.location.directory)
            close()
          }}
        >
          <span>{t.title || 'Untitled'}</span>
        </button>
      </div>
    )
  }
  return (
    <aside>
      <div className="line sideHead">
        <button
          className="outline"
          disabled={oc.sending}
          onClick={() => {
            ocNew()
            close()
          }}
        >
          <Plus />
          New chat
        </button>
        <button
          title="Refresh OpenCode"
          onClick={() =>
            void library()
              .then(() => update())
              .catch(failed)
          }
        >
          <RefreshCw />
        </button>
        <button title="Close sidebar" onClick={hide}>
          <PanelLeftClose />
        </button>
      </div>
      <div className="libraryFilter">
        <input
          type="search"
          placeholder="Search OpenCode chats"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="navScroll">
        <div className="line">
          <strong className="navTitle">Projects</strong>
          <button title="Open local folder" onClick={ocFolder}>
            <FolderOpen />
          </button>
        </div>
        {dirs.map((dir) => {
          const rows = oc.sessions.filter(
            (t) =>
              t.location?.directory === dir &&
              String(t.title).toLowerCase().includes(query.toLowerCase()),
          )
          if (query && !rows.length) return null
          return (
            <section key={dir}>
              <div className="line ocProject">
                <button
                  title={dir}
                  onClick={() =>
                    toggle(
                      collapsed.includes(dir)
                        ? collapsed.filter((d) => d !== dir)
                        : [...collapsed, dir],
                    )
                  }
                >
                  <FolderOpen />
                  {base(dir)}
                </button>
                <button
                  disabled={oc.sending}
                  title={'New chat in ' + base(dir)}
                  onClick={() => {
                    ocNew(dir)
                    close()
                  }}
                >
                  <Plus />
                </button>
              </div>
              {!collapsed.includes(dir) && <div className="children">{rows.map(thread)}</div>}
            </section>
          )
        })}
        <strong className="navTitle">Recents</strong>
        {oc.sessions
          .filter((t) => String(t.title).toLowerCase().includes(query.toLowerCase()))
          .slice(0, 12)
          .map(thread)}
      </div>
    </aside>
  )
}

export function OpenDock() {
  const m = oc.models.find((m) => modelKey(m) === oc.model)
  const permission = oc.permissions[0]
  const attach = (paths: string[]) => {
    oc.files = [...new Set([...oc.files, ...paths])]
    refresh()
  }
  function pickModel(v: string) {
    oc.model = v
    oc.variant = ''
    save({ ocModel: v, ocVariant: '' })
  }
  function reply(decision: string) {
    void api('permission', { decision }, oc.id, { request: permission.id })
      .then(update)
      .catch(failed)
  }
  return (
    <div className="dock">
      {oc.error && (
        <div className="error" role="alert">
          {oc.error}
          <button onClick={() => void library().then(update).catch(failed)}>Retry</button>
        </div>
      )}
      {permission ? (
        <section className="composer">
          <strong>{permission.action}</strong>
          <p>{permission.resources?.join(', ')}</p>
          <button onClick={() => reply('reject')}>Deny</button>
          <button onClick={() => reply('once')}>Allow once</button>
        </section>
      ) : (
        <>
          {oc.busy && <div className="running">{oc.phase}…</div>}
          {!oc.dir && (
            <button className="outline" onClick={ocFolder}>
              <FolderOpen />
              Open a project folder
            </button>
          )}
          <section className="composer">
            {oc.files.length > 0 && (
              <div className="files">
                {oc.files.map((f, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      oc.files.splice(i, 1)
                      refresh()
                    }}
                  >
                    {f.startsWith('data:') ? 'Image' : base(f)} ×
                  </button>
                ))}
              </div>
            )}
            <textarea
              id="draft"
              aria-label="Message"
              rows={2}
              disabled={oc.sending || oc.opening}
              value={oc.draft}
              placeholder={oc.busy ? 'Steer this task...' : 'Ask E.L.Y anything...'}
              onChange={(e) => {
                oc.draft = e.target.value
                refresh()
              }}
              onPaste={(e) => {
                const image = Array.from(e.clipboardData.files).find((f) =>
                  f.type.startsWith('image/'),
                )
                if (image) {
                  e.preventDefault()
                  const target = key()
                  void readPasteImage(image)
                    .then((data) => {
                      if (target === key()) attach([data])
                    })
                    .catch(failed)
                }
              }}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  (pref.sendEnter || e.ctrlKey)
                ) {
                  e.preventDefault()
                  void send()
                }
              }}
            />
            <footer>
              <button
                title="Attach files"
                onClick={() => {
                  const target = key()
                  void host('files')
                    .then((paths) => {
                      if (paths && target === key()) attach(paths)
                    })
                    .catch(failed)
                }}
              >
                <Paperclip />
              </button>
              <Picker
                title="Model"
                icon={<Box />}
                value={oc.model}
                change={pickModel}
                options={[
                  ...(!oc.model ? [['', 'Default model'] as [string, string]] : []),
                  ...oc.models.map((m): [string, string] => [
                    modelKey(m),
                    m.name + ' · ' + m.providerID,
                  ]),
                ]}
              />
              {!!m?.variants?.length && (
                <Picker
                  title="Reasoning effort"
                  icon={<Brain />}
                  value={oc.variant}
                  options={[
                    ['', 'Default'],
                    ...m.variants.map((v: string) => [v, v] as [string, string]),
                  ]}
                  change={(v) => {
                    oc.variant = v
                    save({ ocVariant: v })
                  }}
                />
              )}
              <Picker
                title="Agent"
                icon={<UserRound />}
                value={oc.agent}
                options={[
                  ...(!oc.agent ? [['', 'Default agent'] as [string, string]] : []),
                  ...oc.agents.map((a): [string, string] => [a.id, a.name]),
                ]}
                change={(v) => {
                  oc.agent = v
                  save({ ocAgent: v })
                }}
              />
              {oc.busy && (
                <button
                  className="primary send"
                  title="Interrupt OpenCode"
                  onClick={() =>
                    void api('interrupt', {})
                      .then(() => {
                        oc.pending = ''
                        return update()
                      })
                      .catch(failed)
                  }
                >
                  <Square />
                </button>
              )}
              <button
                className="primary send"
                title={oc.busy ? 'Steer current task' : 'Send message'}
                disabled={
                  !oc.dir ||
                  !oc.ready ||
                  oc.sending ||
                  oc.opening ||
                  (!oc.draft.trim() && !oc.files.length)
                }
                onClick={send}
              >
                <Send />
              </button>
            </footer>
          </section>
        </>
      )}
      <footer className="meta">
        <span>OpenCode · {oc.dir ? base(oc.dir) : 'Choose a project'}</span>
      </footer>
    </div>
  )
}
export function OpenTranscript() {
  const log = useRef<HTMLDivElement>(null),
    stick = useRef(true)
  const session = oc.sessions.find((t) => t.id === oc.id)
  useEffect(() => {
    stick.current = true
  }, [oc.id])
  useEffect(() => {
    if (log.current && stick.current) log.current.scrollTop = log.current.scrollHeight
  }, [oc.messages, oc.pending])
  return (
    <section className="work">
      <header className="bar">
        <button title="Open a project" onClick={ocFolder}>
          <FolderOpen />
          {oc.dir ? base(oc.dir) : 'Project'}
        </button>
        <span>/</span>
        <strong>{session?.title || 'New conversation'}</strong>
        <button title="New conversation · Ctrl N" onClick={() => ocNew()}>
          <Plus />
        </button>
      </header>
      <main>
        <div
          ref={log}
          className="log ocLog"
          onScroll={(e) => {
            const el = e.currentTarget
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 70
          }}
        >
          {oc.cursor && (
            <button
              onClick={async () => {
                const id = oc.id
                try {
                  const page = await api('messages', undefined, id, { cursor: oc.cursor })
                  if (id === oc.id) {
                    merge([...page.data.reverse(), ...oc.messages], false)
                    oc.cursor = page.cursor?.next || ''
                    refresh()
                  }
                } catch (e) {
                  failed(e)
                }
              }}
            >
              Load earlier messages
            </button>
          )}
          {oc.opening && <p>Opening conversation…</p>}
          {oc.messages.map((m) =>
            m.type === 'user' ? (
              <article className="you" key={m.id}>
                <header>You</header>
                <div className="plain">{m.text}</div>
                {m.files?.map((f: Row, i: number) => (
                  <small key={i}>{f.name || 'Attachment'}</small>
                ))}
              </article>
            ) : m.type === 'assistant' ? (
              <article className="agent" key={m.id}>
                <header>
                  E.L.Y <span className="spacer" />
                  <CopyButton text={textOf(m)} />
                </header>
                {m.content.map((part: Row, i: number) =>
                  part.type === 'text' ? (
                    <Rich key={i} text={part.text} />
                  ) : (
                    <details key={i}>
                      <summary>{part.type === 'reasoning' ? 'Thinking' : part.name}</summary>
                      <pre>{part.text || JSON.stringify(part.state, null, 2)}</pre>
                    </details>
                  ),
                )}
                {m.error && <p role="alert">{m.error.message || 'OpenCode response failed'}</p>}
              </article>
            ) : m.error ? (
              <p key={m.id} role="alert">
                {m.error.message || 'Task failed'}
              </p>
            ) : null,
          )}
          {oc.pending && <article className="you">{oc.pending}</article>}
        </div>
      </main>
    </section>
  )
}

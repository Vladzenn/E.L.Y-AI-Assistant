import { pref, state } from './store'
import { useMemo, useEffect, useState, useRef } from 'react'
import { host, type Row } from './client'
import { Tree, Editor, CanvasView, Reading, resolveNote } from './notes'
import { AlarmClock, X, FolderOpen, Save } from 'lucide-react'

export function Reminders({visible}:{visible:boolean}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [items, set] = useState<Row[]>([]),
    [due, alert] = useState<Row[]>([]),
    [error, warn] = useState('')
  async function update(data?: Row) {
    try {
      set((await host('reminders', data)) || [])
      warn('')
      return true
    } catch (e) {
      warn(String(e))
      return false
    }
  }
  useEffect(() => {
    function ring(e: Event) {
      const data = (e as CustomEvent).detail
      set(data.reminders)
      alert((old) => old.concat(data.alarm))
      ref.current?.showModal()
    }
    window.addEventListener('reminder', ring)
    return () => window.removeEventListener('reminder', ring)
  }, [])
  return (
    <>
      <button
        hidden={!visible} title="Schedules and alarms"
        onClick={() => {
          void update()
          ref.current?.showModal()
        }}
      >
        <AlarmClock /> Alarms
        {due.length || ''}
      </button>
      <dialog className="alarms" ref={ref}>
        <header>
          <strong>Schedules and alarms</strong>
          <div className="spacer" />
          <button title="Close alarms" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </header>
        {due.map((a, i) => (
          <section key={i}>
            {a.title}
            <button
              onClick={async () => {
                if (
                  await update({
                    ...a,
                    id: crypto.randomUUID(),
                    time: Date.now() + 300000,
                    repeat: 'Once',
                  })
                )
                  alert(due.filter((x) => x !== a))
              }}
            >
              Snooze 5 min
            </button>
            <button onClick={() => alert(due.filter((x) => x !== a))}>Dismiss</button>
          </section>
        ))}
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const f = e.currentTarget
            const data = new FormData(f)
            if (
              await update({
                id: crypto.randomUUID(),
                title: data.get('title'),
                time: new Date(String(data.get('time'))).getTime(),
                repeat: data.get('repeat'),
              })
            )
              f.reset()
          }}
        >
          <input required name="title" placeholder="Reminder" maxLength={100} />
          <input name="time" type="datetime-local" required />
          <select name="repeat">
            <option>Once</option>
            <option>Daily</option>
            <option>Weekly</option>
          </select>
          <button>Add alarm</button>
        </form>
        {error && <p>{error}</p>}
        <p>Local time · Keep E.L.Y running in the tray for alerts.</p>
        {items
          .slice()
          .sort((a, b) => a.time - b.time)
          .map((a) => (
            <section key={a.id}>
              {a.title}
              <small>
                {new Date(a.time).toLocaleString()} · {a.repeat}
              </small>
              <button title="Delete alarm" onClick={() => void update({ ...a, time: 0 })}>
                <X />
              </button>
            </section>
          ))}
      </dialog>
    </>
  )
}

export function Notebook() {
  const [index, list] = useState<Row>({}),
    [file, select] = useState(''),
    [draft, type] = useState(''),
    [query, search] = useState(''),
    [preview, toggle] = useState(false),
    [source, raw] = useState(false),
    [anchor, scroll] = useState(''),
    [note, set] = useState<Row>({ text: '' }),
    [busy, lock] = useState(false),
    [message, warn] = useState('')
  const files: string[] = useMemo(
    () =>
      (index.files || [])
        .map((p: string) => p.replaceAll('\\', '/'))
        .sort((a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })),
    [index.files],
  )
  const canvas = /\.canvas$/i.test(file)
  function jump(link: string) {
    if (/^https?:\/\//i.test(link)) {
      void run(async () => {
        await host('openLink', link)
      })
      return
    }
    let path = link
    try {
      path = decodeURIComponent(link)
    } catch {}
    const target = resolveNote(files, file, path)
    if (!target) {
      warn('Could not resolve link · ' + path)
      return
    }
    const fragment = path.split('#')[1] || ''
    if (target === file) {
      scroll(fragment)
      toggle(false)
      raw(false)
      return
    }
    open(target, fragment)
  }
  const dirty = draft !== note.text
  function changeDraft(next: string) {
    type(next)
    warn('')
  }
  async function run(action: () => Promise<void>) {
    if (busy) return
    lock(true)
    warn('')
    try {
      await action()
    } catch (e) {
      warn(String(e))
    } finally {
      lock(false)
    }
  }
  function load() {
    return run(async () => list((await host('notebook', {})) || {}))
  }
  useEffect(() => {
    void load()
  }, [])
  function open(path: string, fragment = '') {
    if (file === path) return
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    void run(async () => {
      const result = await host('notebook', { file: path })
      select(path)
      scroll(fragment)
      raw(false)
      type(result.text)
      set(result)
      toggle(false)
    })
  }
  function save() {
    void run(async () => {
      const result = await host('notebook', { file, text: draft, hash: note.hash })
      set({ ...result, text: draft })
      warn('Saved')
    })
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (state.notebook && !state.settings && e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (dirty && !busy && !e.repeat) save()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })
  return (
    <div className="notebook">
      <nav style={pref.notebookSide ? undefined : { display: 'none' }}>
        <button
          disabled={dirty || busy}
          onClick={() =>
            void run(async () => {
              if (await host('chooseVault')) {
                list(await host('notebook', {}))
                select('')
                set({ text: '' })
                type('')
              }
            })
          }
        >
          <FolderOpen />
          {index.title || 'Open vault'}
        </button>
        <input
          aria-label="Find note"
          placeholder="Find note"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <Tree
          key={query}
          files={files.filter((f) => f.toLowerCase().includes(query.toLowerCase()))}
          file={file}
          open={open}
        />
      </nav>
      <main>
        <header>
          <span>
            {file || 'Notebook'}
            {dirty ? ' • Unsaved' : ''}
          </span>
          <div className="spacer" />
          <button
            disabled={!file}
            onClick={() => {
              raw(!source)
              toggle(false)
            }}
          >
            {source ? 'Live' : 'Source'}
          </button>
          {!canvas && !source && (
            <button disabled={!file} onClick={() => toggle(!preview)}>
              {preview ? 'Edit' : 'Preview'}
            </button>
          )}
          <button disabled={!dirty || busy} onClick={save}>
            <Save /> Save
          </button>
        </header>
        {message && <p>{message}</p>}
        {!file ? (
          <p>Choose a note or canvas from your vault.</p>
        ) : source ? (
          <textarea
            aria-label="Source text"
            disabled={busy}
            value={draft}
            onChange={(e) => changeDraft(e.target.value)}
          />
        ) : canvas ? (
          <CanvasView key={file} text={draft} change={changeDraft} jump={jump} />
        ) : preview ? (
          <article>
            <Reading text={draft} jump={jump} />
          </article>
        ) : (
          <Editor key={file} text={draft} change={changeDraft} jump={jump} anchor={anchor} />
        )}
      </main>
    </div>
  )
}

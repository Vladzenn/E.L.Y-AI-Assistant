import { useEffect, useState, useRef } from 'react'
import { host, type Row } from './client'
import { Rich } from './workspace'
import { AlarmClock, X, FolderOpen, Save } from 'lucide-react'

export function Dashboard() {
  const [time, tick] = useState(new Date()),
    [info, set] = useState<Row>({})
  useEffect(() => {
    let active = true,
      count = 0,
      id: number
    const timer = setInterval(() => tick(new Date()), 1000)
    async function sample() {
      try {
        const value = await host('metrics', count++ % 30 === 0)
        if (active && value) set((old) => ({ ...value, drives: value.drives ?? old.drives }))
      } catch {
        if (active) set({})
      }
      if (active) id = window.setTimeout(sample, 2000)
    }
    void sample()
    return () => {
      active = false
      clearTimeout(id)
      clearInterval(timer)
    }
  }, [])
  function meter(label: string, n: number, caption?: string) {
    return (
      <section key={label}>
        <div>
          {label}
          <span>{caption ?? (n == null ? '—' : n + '%')}</span>
        </div>
        <meter min={0} max={100} value={n ?? 0} />
      </section>
    )
  }
  return (
    <div className="monitors">
      <div>
        <strong>{time.toLocaleTimeString([], { hour12: false })}</strong>
        {time.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
        {['cpu', 'gpu', 'ram'].map((k) => meter(k.toUpperCase(), info[k]))}
      </div>
      <div>
        <b>STORAGE</b>
        {info.drives?.map((d: Row) =>
          meter(d.name, 100 * (1 - d.free / d.total), Math.round(d.free / 1073741824) + ' GB free'),
        )}
      </div>
    </div>
  )
}

export function Reminders() {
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
        title="Schedules and alarms"
        onClick={() => {
          void update()
          ref.current?.showModal()
        }}
      >
        <AlarmClock />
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
    [note, set] = useState<Row>({ text: '' }),
    [busy, lock] = useState(false),
    [message, warn] = useState('')
  const dirty = draft !== note.text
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
  function open(path: string) {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    void run(async () => {
      const result = await host('notebook', { file: path })
      select(path)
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
  return (
    <div
      className="notebook"
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key.toLowerCase() === 's') {
          e.preventDefault()
          if (dirty && !busy) save()
        }
      }}
    >
      <nav>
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
        {index.files
          ?.filter((f: string) => f.toLowerCase().includes(query.toLowerCase()))
          .map((f: string) => (
            <button
              disabled={busy}
              key={f}
              title={f}
              aria-pressed={file === f}
              onClick={() => open(f)}
            >
              {f}
            </button>
          ))}
      </nav>
      <main>
        <header>
          <span>
            {file || 'Notebook'}
            {dirty ? ' • Unsaved' : ''}
          </span>
          <div className="spacer" />
          <button disabled={!file} onClick={() => toggle(!preview)}>
            {preview ? 'Edit' : 'Preview'}
          </button>
          <button disabled={!dirty || busy} onClick={save}>
            <Save /> Save
          </button>
        </header>
        {message && <p>{message}</p>}
        {!file ? (
          <p>Choose a Markdown note from your vault.</p>
        ) : preview ? (
          <article>
            <Rich text={draft} />
          </article>
        ) : (
          <textarea
            aria-label="Edit note"
            disabled={busy}
            value={draft}
            onChange={(e) => type(e.target.value)}
            placeholder="Start writing…"
          />
        )}
      </main>
    </div>
  )
}

import { host } from './client'
import { useState, useEffect, useRef } from 'react'
import { agenda, empty, pack, unpack, type Plan } from './plan'
import { dayKey } from './life'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
type Data = { p: Plan; images: Uint8Array<ArrayBuffer>[] }
function storage(value?: Data) {
  return new Promise<Data | undefined>((resolve, reject) => {
    const req = indexedDB.open('ely-dayline', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('planner')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result,
        t = db.transaction('planner', value ? 'readwrite' : 'readonly'),
        s = t.objectStore('planner')
      const job = value ? s.put(value, 'active') : s.get('active')
      t.oncomplete = () => {
        db.close()
        resolve(value || job.result)
      }
      t.onabort = () => {
        db.close()
        reject(t.error)
      }
    }
  })
}
const fmt = (m: number) =>
  [Math.floor(m / 60), m % 60].map((v) => String(v).padStart(2, '0')).join(':')
const toMin = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3)
const tabs = ['Agenda', 'Tasks', 'Routines', 'Journal', 'Insights']
export function Dayline() {
  const [data, set] = useState<Data>({ p: empty(), images: [] }),
    [ready, loaded] = useState(false),
    [error, warn] = useState(''),
    [date, pick] = useState(dayKey(new Date())),
    [tab, go] = useState(0),
    [q, search] = useState(''),
    [editing, edit] = useState(0),
    [task, select] = useState(''),
    [start, time] = useState('09:00')
  const file = useRef<HTMLInputElement>(null)
  const { p, images } = data
  useEffect(() => {
    storage()
      .then((v) => {
        if (v) set(v)
        loaded(true)
      })
      .catch((e) => warn(String(e)))
  }, [])
  function commit(change: Partial<Plan>, blobs = images) {
    const next = { p: { ...p, ...change }, images: blobs }
    set(next)
    warn('')
    storage(next).catch((e) => warn('Not saved. ' + String(e)))
  }
  const day = new Date(date + 'T12:00'),
    month = day.getMonth(),
    year = day.getFullYear()
  const key = (d: number, m = month) => dayKey(new Date(year, m, d, 12))
  const items = agenda(p, date)
  const current = p.events.find((e) => editing === e.id)
  const todo = p.tasks.find((t) => task === t.id)
  const entry = p.entries.find((e) => e.date === date)
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  const done = (id: number) => p.done.some((m) => m.id === id && m.date === date)
  function open(n: number) {
    edit(0)
    select('')
    go(n)
    warn('')
  }
  function choose(d: string) {
    if (d) {
      pick(d)
      edit(0)
    }
  }
  function add(events: Plan['events']) {
    const conflict = events.some((ev) =>
      items.some(
        (i) =>
          i.id !== ev.id &&
          !i.isAllDay &&
          ev.startMinute < i.endMinute &&
          ev.endMinute > i.startMinute,
      ),
    )
    if (conflict && !confirm('Overlap with an event. Schedule anyway?')) return
    commit({
      events: [...p.events.filter((e) => !events.some((item) => item.id === e.id)), ...events],
      tasks: todo ? p.tasks.filter((t) => t.id !== task) : p.tasks,
    })
    open(0)
  }
  async function backup() {
    const url = URL.createObjectURL(await pack(p, images))
    const a = document.createElement('a')
    a.href = url
    a.download = 'Dayline-' + date + '.dayline'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  function available(minutes: number) {
    let at = p.prefs.earliest ?? 480
    for (const item of items)
      if (!item.isAllDay && item.startMinute < at + minutes) at = Math.max(at, item.endMinute)
    return at + minutes <= (p.prefs.latest ?? 1200) ? fmt(at) : ''
  }
  if (!ready) return <p>{error || 'Opening Dayline…'}</p>
  return (
    <div className="planner">
      <div className="plannerNav">
        <h2>Dayline</h2>
        <header>
          <button title="Previous month" onClick={() => choose(key(1, month - 1))}>
            <ChevronLeft />
          </button>
          <strong className="grow">
            {day.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </strong>
          <button title="Next month" onClick={() => choose(key(1, month + 1))}>
            <ChevronRight />
          </button>
        </header>
        <div className="grid">
          {'MTWTFSS'.split('').map((v, i) => (
            <span key={i}>{v}</span>
          ))}
          {Array.from({ length: (new Date(year, month, 1).getDay() + 6) % 7 }, (_, i) => (
            <span key={'x' + i} />
          ))}
          {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => (
            <button
              key={i}
              aria-pressed={date === key(i + 1)}
              className={agenda(p, key(i + 1)).length ? 'marked' : ''}
              onClick={() => choose(key(i + 1))}
            >
              {i + 1}
            </button>
          ))}
        </div>
        {tabs.map((t, i) => (
          <button key={t} aria-pressed={tab === i} onClick={() => open(i)}>
            {t}
          </button>
        ))}
        <hr />
        <button onClick={() => file.current?.click()}>Import .dayline</button>
        <input
          hidden
          type="file"
          accept=".dayline"
          ref={file}
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const v = await unpack(await f.arrayBuffer())
              if (
                confirm(
                  'Replace this desktop planner with ' +
                    v.p.events.length +
                    ' events and ' +
                    v.p.tasks.length +
                    ' tasks? Export a backup first to keep current data.',
                )
              ) {
                commit(v.p, v.images)
                open(0)
              }
            } catch (err) {
              warn(String(err))
            }
          }}
        />
        <button onClick={() => backup().catch((e) => warn(String(e)))}>Export backup</button>
        <p>Stored locally. Backups include photos and are unencrypted.</p>
      </div>
      <article>
        <header>
          <h2 className="grow">{tabs[tab]}</h2>
          <button onClick={() => choose(dayKey(new Date()))}>Today</button>
          <input
            aria-label="Planner date"
            type="date"
            value={date}
            onChange={(e) => choose(e.target.value)}
          />
          <input placeholder="Search planner" value={q} onChange={(e) => search(e.target.value)} />
        </header>
        {error && <p role="alert">{error}</p>}
        {q &&
          [p.events, p.tasks, p.routines, p.entries].flatMap((group, i) =>
            group
              .filter((row) =>
                match([row.title, row.name, row.note, row.reflection, row.description].join(' ')),
              )
              .slice(0, 20)
              .map((r, j) => (
                <button
                  key={i + '-' + j}
                  onClick={() => {
                    choose(r.startDate || r.date || date)
                    open(i)
                    search('')
                  }}
                >
                  {r.title || r.name || r.date}
                </button>
              )),
          )}
        {tab === 0 && (
          <>
            <form
              key={date + editing + task}
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget,
                  d = new FormData(f),
                  at = toMin(String(d.get('start'))),
                  end = at + Number(d.get('length')),
                  title = String(d.get('title')).trim()
                if (end > 1440 || !title) return warn('Enter a title and finish before midnight.')
                add([
                  {
                    ...current,
                    id: editing || Date.now(),
                    title,
                    startDate: current?.startDate || date,
                    startMinute: at,
                    endMinute: end,
                    category: String(d.get('category')),
                    recurrence: String(d.get('repeat')),
                    isAllDay: d.has('allDay'),
                    interval: Number(d.get('interval')),
                    repeatUntil: d.get('until') || null,
                    reminderMinutesBefore: Number(d.get('lead')),
                    description: String(d.get('details')),
                    place:
                      String(d.get('address')).trim() === (current?.place?.address || '')
                        ? current?.place
                        : String(d.get('address')).trim()
                          ? { address: String(d.get('address')).trim() }
                          : null,
                  },
                ])
                if (!editing) f.reset()
              }}
            >
              <input
                className="grow"
                required
                name="title"
                placeholder="Event title"
                defaultValue={current?.title || todo?.title}
              />
              <input
                name="start"
                type="time"
                required
                defaultValue={current ? fmt(current.startMinute) : start}
              />
              <input
                name="length"
                type="number"
                min="1"
                max="1440"
                required
                title="Minutes"
                defaultValue={
                  current
                    ? Math.max(1, current.endMinute - current.startMinute)
                    : todo?.minutes || 30
                }
              />
              <input
                name="category"
                placeholder="Category"
                defaultValue={current?.category || todo?.category || 'Personal'}
              />
              <select name="repeat" defaultValue={current?.recurrence || 'NONE'}>
                {['NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY', 'YEARLY'].map((v) => (
                  <option key={v} value={v}>
                    {v === 'NONE' ? 'Once' : v[0] + v.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
              <details>
                <summary>Repeat interval, place and reminder</summary>
                <label>
                  <input type="checkbox" name="allDay" defaultChecked={!!current?.isAllDay} />
                  All day
                </label>
                <label>
                  Every
                  <input
                    type="number"
                    name="interval"
                    min="1"
                    max="99"
                    required
                    defaultValue={current?.interval || 1}
                  />
                </label>
                <label>
                  Until
                  <input
                    type="date"
                    name="until"
                    min={current?.startDate || date}
                    defaultValue={current?.repeatUntil || ''}
                  />
                </label>
                <label>
                  Reminder lead in minutes
                  <input
                    type="number"
                    name="lead"
                    min="0"
                    max="10080"
                    required
                    defaultValue={current?.reminderMinutesBefore || 0}
                  />
                </label>
                <input
                  name="address"
                  placeholder="Location"
                  maxLength={2000}
                  defaultValue={current?.place?.address || ''}
                />
                <textarea
                  name="details"
                  placeholder="Event notes"
                  defaultValue={current?.description || ''}
                />
                <p>Use Set alarm on the agenda to schedule a desktop alert for a specific date.</p>
              </details>
              <button className="primary">{editing ? 'Save series' : 'Add event'}</button>
              {(editing || todo) && (
                <button type="button" onClick={() => open(0)}>
                  Cancel
                </button>
              )}
            </form>
            {items.length === 0 && <p>No events scheduled.</p>}
            {items.map((e) => (
              <section key={e.id}>
                <input
                  type="checkbox"
                  aria-label={'Complete ' + e.title}
                  checked={done(e.id)}
                  onChange={() =>
                    commit({
                      done: done(e.id)
                        ? p.done.filter((m) => m.id !== e.id || m.date !== date)
                        : [...p.done, { id: e.id, date }],
                    })
                  }
                />
                <strong>
                  {e.isAllDay ? 'All day' : fmt(e.startMinute) + ' – ' + fmt(e.endMinute)}
                </strong>
                <div className="grow">
                  {e.title}
                  <br />
                  <small>
                    {[e.category, e.description, e.place?.address].filter(Boolean).join(' · ')}
                  </small>
                </div>
                <button
                  onClick={() => {
                    select('')
                    edit(e.id)
                  }}
                >
                  Edit
                </button>
                <button
                  onClick={() =>
                    commit({
                      overrides: [
                        ...p.overrides.filter(
                          (o) => o.scheduleId !== e.id || o.occurrenceDate !== date,
                        ),
                        { scheduleId: e.id, occurrenceDate: date, isCancelled: true },
                      ],
                    })
                  }
                >
                  Skip
                </button>
                <button
                  onClick={async () => {
                    const at = new Date(date + 'T00:00:00')
                    at.setMinutes(
                      (e.isAllDay ? 540 : e.startMinute) - (e.reminderMinutesBefore || 0),
                    )
                    if (at.getTime() <= Date.now()) return warn('Choose a future reminder.')
                    try {
                      await host('reminders', {
                        id: 'dayline-' + e.id + '-' + date,
                        title: e.title.slice(0, 100),
                        time: at.getTime(),
                        repeat: 'Once',
                      })
                      warn('Alarm set for ' + at.toLocaleString())
                    } catch (err) {
                      warn(String(err))
                    }
                  }}
                >
                  Set alarm
                </button>
                <button
                  onClick={() => {
                    const to = key(day.getDate() + 1)
                    if (
                      agenda(p, to).some(
                        (v) => v.startMinute < e.endMinute && v.endMinute > e.startMinute,
                      ) &&
                      !confirm('Overlap tomorrow. Move anyway?')
                    )
                      return
                    const next = {
                      id: Date.now(),
                      title: e.title,
                      description: e.description || '',
                      category: e.category || 'Personal',
                      startDate: to,
                      startMinute: e.startMinute,
                      endMinute: e.endMinute,
                      isAllDay: !!e.isAllDay,
                      place: e.place,
                      reminderMinutesBefore: e.reminderMinutesBefore || 0,
                    }
                    commit({
                      events: [...p.events, next],
                      overrides: [
                        ...p.overrides.filter(
                          (o) => o.scheduleId !== e.id || o.occurrenceDate !== date,
                        ),
                        { scheduleId: e.id, occurrenceDate: date, isCancelled: true },
                      ],
                      moves: [...p.moves, { title: e.title, from: date, to }],
                    })
                    choose(to)
                  }}
                >
                  Tomorrow
                </button>
                <button
                  title="Delete series"
                  onClick={() => {
                    if (confirm('Delete this event and its entire series?')) {
                      commit({
                        events: p.events.filter((v) => v.id !== e.id),
                        overrides: p.overrides.filter((o) => o.scheduleId !== e.id),
                        done: p.done.filter((m) => m.id !== e.id),
                      })
                      edit(0)
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </section>
            ))}
          </>
        )}
        {tab === 1 && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget,
                  d = new FormData(f),
                  title = String(d.get('title')).trim()
                if (!title) return
                commit({
                  tasks: [
                    ...p.tasks,
                    {
                      id: crypto.randomUUID(),
                      title,
                      minutes: Number(d.get('length')),
                      priority: Number(d.get('priority')),
                      created: date,
                      deadline: d.get('deadline') || null,
                    },
                  ],
                })
                f.reset()
              }}
            >
              <input name="title" required placeholder="New task" />
              <input
                type="number"
                name="length"
                title="Minutes"
                required
                min="1"
                max="1440"
                defaultValue="30"
              />
              <select name="priority" defaultValue="1">
                <option value="0">Low</option>
                <option value="1">Normal</option>
                <option value="2">High</option>
              </select>
              <input name="deadline" title="Due date" type="date" />
              <button className="primary">Add task</button>
            </form>
            {p.tasks.map((t) => (
              <section key={t.id}>
                <input
                  type="checkbox"
                  checked={!!t.done}
                  onChange={() =>
                    commit({
                      tasks: p.tasks.map((x) =>
                        x.id === t.id ? { ...x, done: t.done ? null : date } : x,
                      ),
                    })
                  }
                />
                <span className="grow">
                  {t.title} · {t.minutes || 30} min {t.deadline}
                </span>
                <button
                  onClick={() => {
                    const slot = available(t.minutes || 30)
                    if (!slot) return warn('No free block during planning hours.')
                    open(0)
                    select(t.id)
                    time(slot)
                  }}
                >
                  Find time
                </button>
                <button
                  title="Delete task"
                  onClick={() => commit({ tasks: p.tasks.filter((v) => v.id !== t.id) })}
                >
                  <Trash2 />
                </button>
              </section>
            ))}
          </>
        )}
        {tab === 2 && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget,
                  d = new FormData(f),
                  name = String(d.get('name')).trim(),
                  start = toMin(String(d.get('time'))),
                  steps = String(d.get('steps'))
                    .trim()
                    .split('\n')
                    .map((row) => ({
                      title: row.slice(row.indexOf(' ') + 1).trim(),
                      minutes: Number(row.split(' ')[0]),
                      category: 'Personal',
                    }))
                if (
                  !name ||
                  steps.length > 100 ||
                  steps.some((t) => !t.title || !Number.isInteger(t.minutes) || t.minutes < 1) ||
                  steps.reduce((s, t) => s + t.minutes, start) > 1440
                )
                  return warn('Use minutes followed by a step name. Finish before midnight.')
                commit({
                  routines: [...p.routines, { id: crypto.randomUUID(), name, start, steps }],
                })
                f.reset()
              }}
            >
              <input name="name" placeholder="Routine name" required />
              <input name="time" type="time" required defaultValue="08:00" />
              <textarea name="steps" required placeholder={'10 Stretch\n20 Breakfast'} />
              <button className="primary">Save routine</button>
            </form>
            {p.routines.map((r) => (
              <section key={r.id}>
                <span className="grow">
                  {fmt(r.start)} · {r.name} · {r.steps.map((s: any) => s.title).join(' / ')}
                </span>
                <button
                  onClick={() => {
                    let at = r.start
                    add(
                      r.steps.map((s: any, i: number) => ({
                        ...s,
                        minutes: undefined,
                        id: Date.now() + i,
                        description: r.name,
                        startDate: date,
                        startMinute: at,
                        endMinute: (at += s.minutes),
                      })),
                    )
                  }}
                >
                  Add to day
                </button>
                <button
                  title="Delete routine"
                  onClick={() => commit({ routines: p.routines.filter((v) => v.id !== r.id) })}
                >
                  <Trash2 />
                </button>
              </section>
            ))}
          </>
        )}
        {tab === 3 && (
          <>
            {['note', 'reflection'].map((k) => (
              <textarea
                key={k}
                placeholder={k === 'note' ? 'Today’s notes' : 'Daily reflection'}
                value={entry?.[k] || ''}
                onChange={(e) =>
                  commit({
                    entries: [
                      ...p.entries.filter((r) => r.date !== date),
                      { ...entry, date, [k]: e.target.value },
                    ],
                  })
                }
              />
            ))}
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                if (file.size > 900000) return warn('Choose a photo under 900 KB.')
                const bytes = new Uint8Array(await file.arrayBuffer())
                commit({ photos: [...p.photos, { id: crypto.randomUUID(), date }] }, [
                  ...images,
                  bytes,
                ])
              }}
            />
            {p.photos.map(
              (photo, i) => photo.date === date && <Photo key={photo.id} bytes={images[i]} />,
            )}
          </>
        )}
        {tab === 4 && (
          <>
            <h3>
              {items.filter((e) => done(e.id)).length} of {items.length} events complete
            </h3>
            <p>{p.tasks.filter((t) => t.done === date).length} tasks completed</p>
            {Array.from(new Set(items.map((e) => e.category || 'Personal'))).map((cat) => (
              <section key={cat}>
                <strong>{cat}</strong>
                {items
                  .filter((e) => (e.category || 'Personal') === cat && !e.isAllDay)
                  .reduce((v, e) => v + e.endMinute - e.startMinute, 0)}{' '}
                min
              </section>
            ))}
          </>
        )}
      </article>
    </div>
  )
}
function Photo({ bytes }: { bytes: Uint8Array<ArrayBuffer> }) {
  const [url, set] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([bytes]))
    set(u)
    return () => URL.revokeObjectURL(u)
  }, [bytes])
  return url ? <img alt="Journal photo" src={url} /> : null
}

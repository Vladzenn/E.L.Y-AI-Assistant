import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Search,
  Plus,
  SlidersHorizontal,
  ImagePlus,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  X,
  Check,
  Trash2,
  Clock3,
  ArrowUpRight,
} from 'lucide-react'
import './start.css'

type Link = { url: string; title: string; icon?: string }
const initial: Link[] = JSON.parse(document.getElementById('dial')?.textContent || '[]')
const key = 'ely.start.v1'
const defaults = { links: initial, wall: 'Fjord', hour12: false, clock: true }
function load(): typeof defaults {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') }
  } catch {
    return defaults
  }
}
function address(text: string, search = true) {
  const q = text.trim()
  if (!q) return ''
  if (!/^https?:\/\//i.test(q) && !/^([\w-]+\.)+[\w-]+([:/?#]|$)|^localhost(:|\/|$)/i.test(q))
    return search ? 'https://www.google.com/search?q=' + encodeURIComponent(q) : ''
  try {
    const u = new URL(/^https?:/i.test(q) ? q : 'https://' + q)
    return !u.username && !u.password && ['https:', 'http:'].includes(u.protocol) ? u.href : ''
  } catch {
    return ''
  }
}
function Clock({ hour12 }: { hour12: boolean }) {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    let timer = 0
    function update() {
      const now = new Date()
      setTime(now)
      timer = window.setTimeout(update, 60010 - (now.getTime() % 60000))
    }
    update()
    return () => clearTimeout(timer)
  }, [])
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12,
  }).formatToParts(time)
  return (
    <div className="time">
      <strong>
        {parts.map((p) => (p.type === 'dayPeriod' ? <small key="ampm">{p.value}</small> : p.value))}
      </strong>
      <div>
        {time.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
      </div>
    </div>
  )
}
function App() {
  const [state, update] = useState(load),
    [page, turn] = useState(0),
    [dialog, setDialog] = useState<number | null>(null),
    [err, error] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const { links, wall, clock, hour12 } = state
  const [count, size] = useState(12)
  useEffect(() => {
    function resize() {
      size((innerWidth < 500 ? 3 : innerWidth < 760 ? 4 : 6) * (innerHeight < 550 ? 1 : 2))
    }
    function sync(e: StorageEvent) {
      if (e.key === key) update(load())
    }
    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const pages = Math.ceil((links.length + 1) / count),
    current = Math.min(page, pages - 1),
    offset = current * count
  const save = (change: Partial<typeof state>) => {
    const next = { ...load(), ...change }
    try {
      localStorage.setItem(key, JSON.stringify(next))
      update(next)
      error('')
      return true
    } catch {
      error('Storage full. Choose a smaller image.')
      return false
    }
  }
  const close = () => {
    setDialog(null)
    error('')
  }
  async function choose(image: File) {
    try {
      const src = await createImageBitmap(image)
      const ratio = Math.min(1, 2400 / src.width, 1600 / src.height)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(src.width * ratio)
      canvas.height = Math.round(src.height * ratio)
      canvas.getContext('2d')!.drawImage(src, 0, 0, canvas.width, canvas.height)
      src.close()
      save({ wall: canvas.toDataURL('image/webp', 0.85) })
    } catch {
      error('Choose a JPEG, PNG or WebP image.')
    }
  }
  const custom = wall.startsWith('data:image/webp;')
  const entry = dialog !== null ? links[dialog] : undefined
  return (
    <main
      className={custom ? 'Photo' : wall}
      style={
        custom ? { backgroundImage: 'linear-gradient(#03081755,#03081799),url(' + wall + ')' } : {}
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape') close()
      }}
    >
      {!custom && wall !== 'Black' && (
        <div className="land">
          <div className="stars" />
          <div className="moon" />
          <div className="ridge" />
          <div className="ridge near" />
        </div>
      )}
      <header>
        <span className="logo">
          <i />
          E.L.Y
        </span>
        <button title="Customize start page" onClick={() => setDialog(-1)}>
          <SlidersHorizontal />
        </button>
      </header>
      <article>
        {clock && <Clock hour12={hour12} />}
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            const url = address(String(new FormData(e.currentTarget).get('q')))
            if (url) location.assign(url)
          }}
        >
          <Search />
          <input
            name="q"
            aria-label="Search or enter an address"
            placeholder="Search or enter an address"
            autoComplete="off"
          />
          <button title="Go">
            <ArrowUpRight />
          </button>
        </form>
        <section aria-label="Speed dial">
          {links.slice(offset, offset + count).map((item, j) => (
            <div className="tile" key={item.url + j}>
              <a title={item.title} href={item.url}>
                <b>
                  {item.icon ? (
                    <img alt="" src={item.icon} />
                  ) : (
                    item.title.slice(0, 1).toUpperCase()
                  )}
                </b>
                <span>{item.title}</span>
              </a>
              <button
                className="more"
                title={'Edit ' + item.title}
                onClick={() => setDialog(offset + j)}
              >
                <MoreHorizontal />
              </button>
            </div>
          ))}
          {offset + count > links.length && (
            <button className="add" onClick={() => setDialog(links.length)}>
              <b>
                <Plus />
              </b>
              Add shortcut
            </button>
          )}
        </section>
        {pages > 1 && (
          <nav>
            <button
              disabled={!current}
              title="Previous shortcuts"
              onClick={() => turn(current - 1)}
            >
              <ChevronLeft />
            </button>
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                aria-label={'Shortcut page ' + (i + 1)}
                aria-pressed={current === i}
                onClick={() => turn(i)}
              >
                <i />
              </button>
            ))}
            <button
              disabled={current === pages - 1}
              title="Next shortcuts"
              onClick={() => turn(current + 1)}
            >
              <ChevronRight />
            </button>
          </nav>
        )}
      </article>
      {dialog !== null && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close()
          }}
        >
          <div className="card" role="dialog">
            <header>
              {dialog === -1 ? 'Customize start page' : entry ? 'Edit shortcut' : 'Add shortcut'}
              <button autoFocus title="Close" onClick={close}>
                <X />
              </button>
            </header>
            {dialog === -1 ? (
              <>
                <h4>Wallpaper</h4>
                <div className="walls">
                  {['Fjord', 'Ember', 'Violet', 'Black'].map((w) => (
                    <button key={w} className={w} onClick={() => save({ wall: w })}>
                      {wall === w && <Check />}
                      {w}
                    </button>
                  ))}
                </div>
                <input
                  hidden
                  type="file"
                  ref={file}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void choose(f)
                    e.target.value = ''
                  }}
                />
                <button onClick={() => file.current?.click()}>
                  <ImagePlus />
                  Choose local image
                </button>
                <label>
                  <Clock3 />
                  Show clock
                  <input type="checkbox" checked={clock} onChange={() => save({ clock: !clock })} />
                </label>
                <label>
                  12-hour time
                  <input
                    type="checkbox"
                    checked={hour12}
                    onChange={() => save({ hour12: !hour12 })}
                  />
                </label>
                <button
                  onClick={() => {
                    const added = initial.filter((l) => !links.some((x) => x.url === l.url))
                    if (save({ links: [...links, ...added] }))
                      error(added.length + ' shortcuts added.')
                  }}
                >
                  Restore imported shortcuts
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const fields = new FormData(e.currentTarget),
                    url = address(String(fields.get('url')), false)
                  if (!url) {
                    error('Enter a valid website address.')
                    return
                  }
                  const copy = [...links]
                  copy[dialog] = {
                    url,
                    title: String(fields.get('title')).trim() || new URL(url).hostname,
                    icon: url === entry?.url ? entry.icon : undefined,
                  }
                  if (save({ links: copy })) close()
                }}
              >
                <input
                  name="title"
                  placeholder="Name"
                  aria-label="Name"
                  defaultValue={entry?.title}
                />
                <input
                  name="url"
                  required
                  placeholder="Website address"
                  aria-label="Website address"
                  defaultValue={entry?.url}
                />
                <footer>
                  {entry && (
                    <button
                      type="button"
                      onClick={() => {
                        if (save({ links: links.filter((_, i) => i !== dialog) })) close()
                      }}
                    >
                      <Trash2 />
                      Remove
                    </button>
                  )}
                  <button className="save">Save</button>
                </footer>
              </form>
            )}
            {err && <small role="status">{err}</small>}
          </div>
        </div>
      )}
    </main>
  )
}
createRoot(document.querySelector('#root')!).render(<App />)

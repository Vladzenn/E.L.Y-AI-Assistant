import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Star,
  Plus,
  X,
  House,
  Search,
  Globe,
  Columns2,
  Youtube,
  Shield,
  ExternalLink,
} from 'lucide-react'
import { state as s, pref, save } from './store'
import { host } from './client'
import { OnlineChat } from './onlineChat'
import { stop } from './speech'
import './browser.css'

export function pageCommand(key: string, action: string, options = {}) {
  return host('browser', { key, action, ...options })
}
type Info = { key: string; title: string; url: string; back: boolean; forward: boolean }
export function useSite(
  slot: RefObject<HTMLDivElement | null>,
  key: string,
  visible: boolean,
  receive: (info: any) => void,
  fail: (message: string) => void,
) {
  const callback = useRef(receive)
  callback.current = receive
  useLayoutEffect(() => {
    if (!visible || !slot.current) return
    const element = slot.current
    let closed = false,
      frame = 0
    const place = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = element.getBoundingClientRect(),
          px = (v: number) => Math.round(v * devicePixelRatio)
        if (box.width && box.height)
          void pageCommand(key, 'show', {
            initialUrl: info[key]?.url,
            x: px(box.left),
            y: px(box.top),
            w: px(box.width),
            h: px(box.height),
          })
            .then((info) => {
              if (info && !closed) callback.current(info)
            })
            .catch((e) => {
              if (!closed) fail(String(e))
            })
      })
    }
    const observer = new ResizeObserver(place)
    observer.observe(element)
    window.addEventListener('resize', place)
    place()
    return () => {
      closed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', place)
      void pageCommand(key, 'hide').catch(() => {})
    }
  }, [visible, key])
}

const modes = ['ChatGPT', 'YouTube', 'Search']
let split = false,
  left = 0,
  videos = ['youtube1'],
  video = videos[0],
  selected = 0,
  tabs = ['tab1'],
  active = tabs[0],
  serial = 1
const info: Record<string, Info> = {}
export function Browser() {
  const [, draw] = useState(0)
  const refresh = () => draw((n) => n + 1)
  const hasLeft = split || selected !== 2,
    hasSearch = split || selected === 2
  const key = selected === 1 ? video : active
  const movie = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null)
  const [draft, edit] = useState<string | null>(null),
    [error, fail] = useState('')
  const shown = s.chatMode && s.browser && !s.notebook && !s.settings && s.visible
  const [history, showHistory] = useState(false),
    [imported, setImported] = useState(0)
  useEffect(() => {
    if (!shown || !hasSearch) return
    let stale = false
    void host('browserImport', null)
      .then((data) => {
        if (stale || !data) return
        setImported(data.total)
        if (data.id === pref.braveImportId) return
        const existing = new Set(pref.browserBookmarks.map((b) => b.url))
        const added = data.bookmarks.filter((b: { url: string }) => !existing.has(b.url))
        save({ braveImportId: data.id, browserBookmarks: [...pref.browserBookmarks, ...added] })
      })
      .catch((e) => {
        if (!stale) fail(String(e))
      })
    return () => {
      stale = true
    }
  }, [shown, hasSearch])
  const current = info[key]
  const bookmarks = pref.browserBookmarks
  const marked = bookmarks.some((b) => b.url === current?.url)
  function change(next: number, id = next === 1 ? video : active) {
    if (hasLeft && left === 0 && (next === 1 || (!split && next === 2)) && s.current?.onlineReply)
      stop()
    showHistory(false)
    if (next !== 2) left = next
    selected = split && next === 0 ? 2 : next
    if (next === 2) active = id
    if (next === 1) video = id
    edit(null)
    fail('')
    refresh()
  }
  function receive(data: Info) {
    if (!data?.key) return
    info[data.key] = data
    refresh()
  }
  useSite(slot, active, shown && hasSearch && !history, receive, fail)
  useSite(movie, video, shown && hasLeft && left === 1, receive, fail)
  function newTab(yt = false, url = '') {
    const id = (yt ? 'youtube' : 'tab') + ++serial
    ;(yt ? videos : tabs).push(id)
    if (url) {
      info[id] = { key: id, title: new URL(url).hostname, url, back: false, forward: false }
      refresh()
      return
    }
    change(yt ? 1 : 2, id)
    requestAnimationFrame(() => input.current?.focus())
  }
  useEffect(() => {
    if (!shown || (!selected && !split)) return
    function shortcut(letter: string, source = key) {
      if (source !== key) change(source === video ? 1 : 2, source)
      if (letter === 'L') {
        input.current?.focus()
        input.current?.select()
      }
      if (letter === 'T') newTab(source === video)
      if (letter === 'W') close(source)
    }
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey && ['l', 't', 'w'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        shortcut(e.key.toUpperCase())
      }
    }
    window.addEventListener('keydown', keys)
    const update = (event: Event) => {
      const data = (event as CustomEvent).detail
      if (data.key !== active && data.key !== video) return
      if (data.focused) {
        if (split && data.key !== key) change(data.key === video ? 1 : 2, data.key)
        return
      }
      if (data.newTab)
        newTab(
          data.key === video && /(^|\.)youtube\.com$/.test(new URL(data.newTab).hostname),
          data.newTab,
        )
      else if (data.shortcut) shortcut(data.shortcut, data.key)
      else receive(data)
    }
    window.addEventListener('browserStatus', update)
    return () => {
      window.removeEventListener('browserStatus', update)
      window.removeEventListener('keydown', keys)
    }
  }, [key, shown, selected, split])
  function run(action: string, url?: string) {
    fail('')
    edit(null)
    input.current?.blur()
    void pageCommand(key, action, { url }).catch((e) => fail(String(e)))
  }
  function open(value: string) {
    const q = value.trim()
    if (!q) return
    if (/^https?:\/\//i.test(q)) run('go', q)
    else if (/^(?:localhost|[\w-]+(?:\.[\w-]+)+)(?::\d+)?(?:[/?#]\S*)?$/i.test(q))
      run('go', 'https://' + q)
    else if (/^[a-z]+:/i.test(q)) fail('Use an HTTP or HTTPS link.')
    else
      run(
        'go',
        (selected === 1
          ? 'https://www.youtube.com/results?search_query='
          : 'https://www.google.com/search?q=') + encodeURIComponent(q),
      )
  }
  function close(id: string) {
    const yt = videos.includes(id),
      list = yt ? videos : tabs
    const i = list.indexOf(id)
    if (i < 0) return
    list.splice(i, 1)
    if (!list.length) list.push((yt ? 'youtube' : 'tab') + ++serial)
    const next = list[Math.min(i, list.length - 1)]
    if (video === id) video = next
    if (active === id) active = next
    delete info[id]
    void pageCommand(id, 'close').catch((e) => fail(String(e)))
    refresh()
  }
  function strip(yt: boolean) {
    const Icon = yt ? Youtube : Globe
    return (
      <div className="siteTabs">
        {(yt ? videos : tabs).map((id) => (
          <div
            key={id}
            className={
              (yt ? video : active) === id && (yt ? hasLeft && left === 1 : hasSearch)
                ? 'chosen'
                : ''
            }
          >
            <button title={info[id]?.title || 'New tab'} onClick={() => change(yt ? 1 : 2, id)}>
              <Icon />
              {info[id]?.title || (yt ? 'YouTube' : 'New tab')}
            </button>
            <button title="Close tab" onClick={() => close(id)}>
              <X />
            </button>
          </div>
        ))}
        <button title={yt ? 'New YouTube tab' : 'New tab'} onClick={() => newTab(yt)}>
          <Plus />
        </button>
      </div>
    )
  }
  const mode = (i: number) => (
    <button
      className={(i === 2 ? hasSearch : hasLeft && left === i) ? 'chosen' : ''}
      onClick={() => change(i)}
    >
      {modes[i]}
    </button>
  )
  return (
    <div className="browserSpace">
      <div className="browserToolbar">
        <div className="modes chatModes">
          {mode(0)}
          {mode(1)}
        </div>
        <button
          title="Split screen"
          aria-pressed={split}
          className={split ? 'chosen' : ''}
          onClick={() => {
            split = !split
            change(split ? 2 : left)
          }}
        >
          <Columns2 />
        </button>
        <div className="modes chatModes">{mode(2)}</div>
        {(left === 1 || videos.length > 1 || info[video]) && strip(true)}
        {strip(false)}
      </div>
      {(selected !== 0 || split) && (
        <form
          className="addressBar"
          onSubmit={(e) => {
            e.preventDefault()
            open(draft ?? current?.url ?? '')
          }}
        >
          <button type="button" title="Back" disabled={!current?.back} onClick={() => run('back')}>
            <ArrowLeft />
          </button>
          <button
            type="button"
            title="Forward"
            disabled={!current?.forward}
            onClick={() => run('forward')}
          >
            <ArrowRight />
          </button>
          <button type="button" title="Reload page" onClick={() => run('reload')}>
            <RotateCw />
          </button>
          <button
            type="button"
            title="Home page"
            onClick={() =>
              run('go', selected === 1 ? 'https://www.youtube.com/' : 'https://www.google.com/')
            }
          >
            <House />
          </button>
          <input
            ref={input}
            aria-label="Address or search"
            spellCheck={false}
            placeholder={selected === 1 ? 'Search YouTube' : 'Search or enter a web address'}
            value={draft ?? current?.url ?? ''}
            onChange={(e) => edit(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => edit(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.blur()
            }}
          />
          <button title="Go" onMouseDown={(e) => e.preventDefault()}>
            <Search />
          </button>
          <button
            type="button"
            title={marked ? 'Remove bookmark' : 'Bookmark page'}
            aria-pressed={marked}
            disabled={!current?.url?.startsWith('http')}
            onClick={() =>
              save({
                browserBookmarks: marked
                  ? bookmarks.filter((b) => b.url !== current.url)
                  : [...bookmarks, { url: current.url, title: current.title || current.url }],
              })
            }
          >
            <Star fill={marked ? 'currentColor' : 'none'} />
          </button>
          {selected === 2 && imported > 0 && (
            <>
              <button
                type="button"
                title="Imported Brave history"
                aria-pressed={history}
                onClick={() => showHistory(!history)}
              >
                History
              </button>
              <button
                type="button"
                title="Open page in Brave Profile 1"
                disabled={!current?.url?.startsWith('http')}
                onClick={() => void host('openBrave', current.url).catch((e) => fail(String(e)))}
              >
                Open in Brave
              </button>
            </>
          )}
          {bookmarks.length > 0 && (
            <select aria-label="Bookmarks" value="" onChange={(e) => run('go', e.target.value)}>
              <option disabled value="">
                Bookmarks
              </option>
              {bookmarks.map((b) => (
                <option key={b.url} value={b.url}>
                  {b.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            title="Open in default browser"
            disabled={!current?.url?.startsWith('https://') && !current?.url?.startsWith('http://')}
            onClick={() => void host('openLink', current.url).catch((e) => fail(String(e)))}
          >
            <ExternalLink />
          </button>
          <Shield aria-label="Tracker protection" />{' '}
        </form>
      )}
      {history && selected === 2 && (
        <ImportedHistory
          exit={() => showHistory(false)}
          open={(url) => {
            showHistory(false)
            requestAnimationFrame(() => requestAnimationFrame(() => run('go', url)))
          }}
        />
      )}
      {error && <span role="status">{error}</span>}
      <div className={'browserPanes ' + (split ? 'dual' : hasLeft ? 'soloLeft' : 'soloRight')}>
        <div className="leftSite">
          {hasLeft && left === 0 ? (
            <OnlineChat switcher={null} />
          ) : (
            <div className="siteViewport" ref={movie} />
          )}
        </div>
        <div className="siteViewport" ref={slot} />
      </div>
    </div>
  )
}

type Visit = { url: string; title: string; last: number; visits: number }
function ImportedHistory({ open, exit }: { open: (value: string) => void; exit: () => void }) {
  const [query, setQuery] = useState(''),
    [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Visit[]>([]),
    [busy, setBusy] = useState(true),
    [error, fail] = useState('')
  useEffect(() => {
    let closed = false
    setBusy(true)
    const timer = setTimeout(() => {
      void host('browserImport', { query, offset })
        .then((rows) => {
          if (!closed) setRows(rows || [])
        })
        .catch((e) => {
          if (!closed) fail(String(e))
        })
        .finally(() => {
          if (!closed) setBusy(false)
        })
    }, 180)
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [query, offset])
  return (
    <section className="importHistory" aria-label="Brave history">
      <header>
        <input
          autoFocus
          type="search"
          maxLength={200}
          value={query}
          placeholder="Search Brave history"
          onChange={(e) => {
            setQuery(e.target.value)
            setOffset(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') exit()
          }}
        />
        <button disabled={busy || offset === 0} onClick={() => setOffset(offset - 50)}>
          Newer
        </button>
        <button disabled={busy || rows.length < 51} onClick={() => setOffset(offset + 50)}>
          Older
        </button>
        <button title="Close history" onClick={exit}>
          <X />
        </button>
      </header>
      {error && <small>{error}</small>}
      <div key={offset + query}>
        {busy
          ? 'Searching...'
          : !rows.length
            ? 'No matches'
            : rows.slice(0, 50).map((row) => (
                <button key={row.url} title={row.url} onClick={() => open(row.url)}>
                  <span>{row.title}</span>
                  <small>
                    {new Date(row.last).toLocaleDateString()} / {row.url}
                  </small>
                </button>
              ))}
      </div>
    </section>
  )
}

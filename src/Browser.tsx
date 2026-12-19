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
  Volume2,
  VolumeX,
  PanelsTopLeft,
  FolderPlus,
  Minus,
  Square,
  Puzzle,
  Pin,
  PinOff,
  Settings2,
} from 'lucide-react'
import { state as s, pref, save, refresh as redraw } from './store'
import { host } from './client'
import './browser.css'

export function pageCommand(key: string, action: string, options = {}) {
  return host('browser', { key, action, ...options })
}
type Info = {
  playing?: boolean
  muted?: boolean
  key: string
  title: string
  url: string
  back: boolean
  forward: boolean
}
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

const detached = location.pathname === '/detached.html'
const params = new URLSearchParams(location.search)
const prefix = detached ? params.get('prefix') || '' : ''
const home = 'https://start.ely.invalid/'
const modes = { 1: 'YouTube', 2: 'Web' }
let split = false,
  videos = ['youtube1'],
  video = detached ? '' : videos[0],
  selected = 2,
  tabs = [detached ? params.get('first')! : 'tab1'],
  active = tabs[0],
  serial = 1
// Detached windows own their group names and remember one selection per pane.
const membership = new Map<string, string>()
const remembered = new Map<string, string>()
let companion = '',
  focusLeft = false
const groupOf = (id: string) => membership.get(id) || ''
function groupTab(name: string) {
  const last = remembered.get(name)
  return last && tabs.includes(last) && groupOf(last) === name
    ? last
    : tabs.find((t) => groupOf(t) === name) || ''
}
const info: Record<string, Info> = {}
// Keep tab state current even while another workspace owns the screen.
window.addEventListener('browserStatus', (event) => {
  const data = (event as CustomEvent).detail
  if (data.redock) {
    const list = data.video && !detached ? videos : tabs
    if (data.group && list === tabs) membership.set(data.key, data.group)
    if (!list.includes(data.key)) list.splice(data.index ?? list.length, 0, data.key)
  }
  if (data.url && (tabs.includes(data.key) || videos.includes(data.key))) info[data.key] = data
})
type Extension = {
  id: string
  name: string
  enabled: boolean
  icon: string
  popup: boolean
  options: boolean
}
function extensionIcon(ext: Extension) {
  return ext.icon ? (
    <img alt="" width="18" height="18" src={ext.icon} />
  ) : (
    <span>{ext.name.slice(0, 2)}</span>
  )
}
export function Browser() {
  const [, draw] = useState(0)
  const refresh = () => draw((n) => n + 1)
  const hasLeft = split || selected !== 2,
    hasSearch = split || selected === 2
  const key = selected === 1 ? video : focusLeft && companion ? companion : active
  const [organize, setOrganize] = useState(false)
  const [name, setName] = useState('')
  const groups = Array.from(new Set(tabs.map(groupOf))).filter(Boolean)
  const colors = ['#67d7ef', '#c098fa', '#f1b865', '#82daa8', '#ff91a6']
  const color = (id: string) => colors[groups.indexOf(groupOf(id)) % colors.length]
  function assign(group: string) {
    if (selected !== 2) return
    if (group) membership.set(key, group)
    else membership.delete(key)
    if (companion && (!group || groupOf(companion) === groupOf(active))) {
      active = key
      companion = ''
      focusLeft = false
    }
    if (group) remembered.set(group, key)
    setName('')
    refresh()
  }
  function pair(other: string) {
    split = false
    if (!other) {
      active = key
      companion = ''
    } else {
      companion = key
      active = groupTab(other)
      showHistory(false)
    }
    focusLeft = false
    edit(null)
    refresh()
  }
  function frame(op: string, data?: string[]) {
    void host(
      op,
      op === 'windowDrag'
        ? data?.map((id) => ({ id, group: groupOf(id), url: info[id]?.url }))
        : data,
    ).catch((e) => fail(String(e)))
  }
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
        storeBookmarks({
          braveImportId: data.id,
          browserBookmarks: [...pref.browserBookmarks, ...added],
        })
      })
      .catch((e) => {
        if (!stale) fail(String(e))
      })
    return () => {
      stale = true
    }
  }, [shown, hasSearch])
  const [extensions, setExtensions] = useState<Extension[]>([])
  const [menu, setMenu] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const gesture = useRef<{
    id: string
    x: number
    y: number
    drag: boolean
    button: HTMLButtonElement
  } | null>(null)
  const [slotMark, markSlot] = useState<{ video: boolean; slot: number }>()
  const published = useRef('')
  useLayoutEffect(() => {
    if (!shown || !bar.current) return
    const element = bar.current
    function measure() {
      const rect = element.getBoundingClientRect()
      const px = (v: number) => Math.round(v * devicePixelRatio)
      const groups = Array.from(element.querySelectorAll<HTMLElement>('.siteTabs')).map((list) => {
        const r = list.getBoundingClientRect()
        const centers = Array.from(list.querySelectorAll(':scope>div')).map((t) => {
          const q = t.getBoundingClientRect()
          return px(q.left + q.width / 2)
        })
        return {
          left: px(r.left),
          right: px(r.right),
          y: px(r.top + r.height / 2),
          video: list.dataset.video === 'true',
          centers,
        }
      })
      const layout = { top: px(rect.top), bottom: px(rect.bottom), groups }
      const stamp = JSON.stringify(layout)
      if (stamp !== published.current) {
        published.current = stamp
        void host('tabStrip', layout).catch(() => {})
      }
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    element.querySelectorAll('.siteTabs,.siteTabs>div').forEach((node) => observer.observe(node))
    element.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    measure()
    return () => {
      observer.disconnect()
      element.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  })
  useLayoutEffect(() => {
    if (!shown) return
    return () => {
      published.current = ''
      void host('tabStrip', null).catch(() => {})
    }
  }, [shown])
  const dragFrame = useRef(0)
  function cancelDrag() {
    cancelAnimationFrame(dragFrame.current)
    dragFrame.current = 0
    const g = gesture.current
    if (!g) return
    g.button.style.removeProperty('transform')
    g.button.parentElement?.classList.remove('moving')
    if (g.drag) void host('tabPreview', true).catch(() => {})
    gesture.current = null
  }
  useEffect(() => {
    function cancel(e: KeyboardEvent) {
      if (e.key === 'Escape') cancelDrag()
    }
    window.addEventListener('keydown', cancel)
    return () => {
      window.removeEventListener('keydown', cancel)
      cancelDrag()
    }
  }, [])
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const box = panel.current,
      anchor = button.current
    if (!shown || !menu || !box || !anchor) return
    function place() {
      const rect = anchor!.getBoundingClientRect()
      box!.style.top = rect.bottom + 6 + 'px'
      box!.style.maxHeight = Math.max(80, innerHeight - rect.bottom - 16) + 'px'
      const { left, top, right, bottom } = box!.getBoundingClientRect()
      const px = (n: number) => Math.round(n * devicePixelRatio)
      void host('extensionPanel', {
        x: px(left),
        y: px(top),
        w: px(right) - px(left),
        h: px(bottom) - px(top),
      }).catch(() => {})
    }
    const outside = (e: PointerEvent) => {
      if (!box.contains(e.target as Node) && !anchor.contains(e.target as Node)) setMenu(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        anchor.focus()
      }
    }
    const dismiss = (e: Event) => {
      if ((e as CustomEvent).detail.dismissExtensions) setMenu(false)
    }
    const observer = new ResizeObserver(place)
    observer.observe(box)
    observer.observe(anchor.parentElement!)
    place()
    window.addEventListener('resize', place)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    window.addEventListener('browserStatus', dismiss)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
      window.removeEventListener('browserStatus', dismiss)
      void host('extensionPanel', null).catch(() => {})
    }
  }, [shown, menu])
  useEffect(() => {
    if (!shown || localStorage.getItem('ely.pinsSeeded')) return
    void host('extensionPins', null)
      .then((ids: string[]) => {
        if (!Array.isArray(ids) || localStorage.getItem('ely.pinsSeeded')) return
        const next = [
          ...new Set([...JSON.parse(localStorage.getItem('ely.extensionPins') || '[]'), ...ids]),
        ]
        localStorage.setItem('ely.extensionPins', JSON.stringify(next))
        localStorage.setItem('ely.pinsSeeded', '1')
        pin(next)
      })
      .catch(() => {})
  }, [shown])
  const [filter, find] = useState('')
  const [pins, pin] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ely.extensionPins') || '[]')
    } catch {
      return []
    }
  })
  function togglePin(id: string) {
    localStorage.setItem('ely.pinsSeeded', '1')
    const next = pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id]
    pin(next)
    localStorage.setItem('ely.extensionPins', JSON.stringify(next))
  }
  async function tools(action = 'list', id = '') {
    try {
      const data = await host('extensionTools', { action, id })
      if (Array.isArray(data)) setExtensions(data)
    } catch (e) {
      fail(String(e))
    }
  }
  const launch = (ext: Extension) => {
    if (!ext.enabled || (!ext.popup && !ext.options)) {
      find(ext.name)
      setMenu(true)
      return
    }
    setMenu(false)
    void tools(ext.popup ? 'popup' : 'options', ext.id)
  }
  useEffect(() => {
    if (shown && (menu || pins.length)) void tools()
  }, [shown, menu, pins.length])
  const current = info[key]
  const atHome = current?.url === home || current?.url === 'about:blank'
  useEffect(() => {
    if (detached) document.title = (current?.title || 'New tab') + ' | E.L.Y'
  }, [current?.title])
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === 'preferences' && e.newValue) {
        pref.browserBookmarks = JSON.parse(e.newValue).browserBookmarks || []
        refresh()
      }
      if (e.key === 'ely.extensionPins') pin(JSON.parse(e.newValue || '[]'))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function storeBookmarks(p: {
    braveImportId?: string
    browserBookmarks: typeof pref.browserBookmarks
  }) {
    if (!detached) {
      save(p)
      return
    }
    pref.browserBookmarks = p.browserBookmarks
    localStorage.setItem(
      'preferences',
      JSON.stringify({
        ...JSON.parse(localStorage.getItem('preferences') || '{}'),
        ...p,
      }),
    )
    refresh()
  }
  const bookmarks = pref.browserBookmarks
  const marked = bookmarks.some((b) => b.url === current?.url)
  function change(next: number, id = next === 1 ? video : active) {
    showHistory(false)
    selected = next
    if (next === 1) {
      companion = ''
      focusLeft = false
    }
    if (next === 2) {
      focusLeft = !!companion && groupOf(id) === groupOf(companion)
      if (focusLeft) companion = id
      else {
        if (!groupOf(id)) companion = ''
        active = id
      }
      if (groupOf(id)) remembered.set(groupOf(id), id)
    }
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
  useSite(movie, companion || video, shown && (!!companion || hasLeft), receive, fail)
  function newWindow() {
    if (!detached) {
      void host('openBrowser').catch((e) => fail(String(e)))
      return
    }
    void pageCommand(prefix + 'tab' + ++serial, 'detach', { url: home }).catch((e) =>
      fail(String(e)),
    )
  }
  function newTab(yt = false, url = '') {
    const id = prefix + (yt ? 'youtube' : 'tab') + ++serial
    ;(yt ? videos : tabs).push(id)
    if (!yt && groupOf(key)) membership.set(id, groupOf(key))
    if (url) {
      info[id] = {
        key: id,
        title: new URL(url).hostname,
        url,
        back: false,
        forward: false,
      }
      refresh()
      return
    }
    change(yt ? 1 : 2, id)
    requestAnimationFrame(() => input.current?.focus())
  }
  useEffect(() => {
    if (!shown) return
    document
      .querySelectorAll('.siteTabs .chosen')
      .forEach((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    function shortcut(letter: string, source = key) {
      if (source !== key) change(source === video ? 1 : 2, source)
      if (letter === 'L') {
        input.current?.focus()
        input.current?.select()
      }
      if (letter === 'N') newWindow()
      if (letter === 'Tab' || letter === 'PrevTab') {
        const list = source === video ? videos : tabs
        change(
          source === video ? 1 : 2,
          list[(list.indexOf(source) + (letter === 'Tab' ? 1 : -1) + list.length) % list.length],
        )
      }
      if (letter === 'T') newTab(source === video)
      if (letter === 'W') close(source)
    }
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault()
        const list = selected === 1 ? videos : tabs
        change(
          selected,
          list[(list.indexOf(key) + (e.shiftKey ? -1 : 1) + list.length) % list.length],
        )
        return
      }
      if (
        e.ctrlKey &&
        !e.shiftKey &&
        !e.altKey &&
        ['l', 't', 'w', 'n'].includes(e.key.toLowerCase())
      ) {
        e.preventDefault()
        shortcut(e.key.toUpperCase())
      }
    }
    window.addEventListener('keydown', keys)
    const update = (event: Event) => {
      const data = (event as CustomEvent).detail
      if (data.transferred) {
        close(data.transferred, true)
        return
      }
      if (detached && data.external) {
        newTab(false, data.external)
        change(2, tabs[tabs.length - 1])
        return
      }
      if (data.slot !== undefined) {
        markSlot(data.slot < 0 ? undefined : data)
        return
      }
      if (data.reorder) {
        const from = videos.includes(data.key) && !detached ? videos : tabs
        const to = data.video && !detached ? videos : tabs
        const old = from.indexOf(data.key)
        if (old < 0) return
        if (from !== to) {
          const previous = info[data.key]
          close(data.key, true)
          info[data.key] = previous
        } else from.splice(old, 1)
        to.splice(data.index - (from === to && old < data.index ? 1 : 0), 0, data.key)
        change(to === videos ? 1 : 2, data.key)
        return
      }
      if (data.dismissExtensions) return
      if (data.problem) {
        fail(data.problem)
        return
      }
      if (data.redock) {
        change(!detached && videos.includes(data.key) ? 1 : 2, data.key)
        return
      }
      if (data.key !== active && data.key !== companion && data.key !== video && !data.newTab) {
        if (info[data.key]) refresh()
        return
      }
      if (data.focused) {
        if ((split || companion) && data.key !== key) change(data.key === video ? 1 : 2, data.key)
        return
      }
      if (data.newTab)
        newTab(
          !detached &&
            data.key.startsWith('youtube') &&
            /(^|\.)youtube\.com$/.test(new URL(data.newTab).hostname),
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
  }, [key, shown, selected, split, companion, active])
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
  async function detach(id: string) {
    try {
      if (await pageCommand(id, 'drop', { url: info[id]?.url })) close(id, true)
    } catch (e) {
      fail(String(e))
    }
  }
  function close(id: string, moved = false) {
    const yt = !detached && videos.includes(id),
      list = yt ? videos : tabs
    const i = list.indexOf(id)
    if (i < 0) return
    list.splice(i, 1)
    if (!list.length && detached) {
      if (!moved) void pageCommand(id, 'close').catch(() => {})
      void host('closeBrowser').catch(() => {})
      return
    }
    if (!list.length) list.push(prefix + (yt ? 'youtube' : 'tab') + ++serial)
    const next = list[Math.min(i, list.length - 1)]
    if (video === id) video = next
    if (key === id) edit(null)
    const group = groupOf(id)
    membership.delete(id)
    if (group && remembered.get(group) === id) remembered.delete(group)
    if (companion && (id === companion || id === active)) {
      const replacement = groupTab(group)
      if (!replacement) {
        active = id === companion ? active : companion
        companion = ''
        focusLeft = false
      } else if (id === companion) companion = replacement
      else active = replacement
    } else if (active === id) active = (group && groupTab(group)) || next
    delete info[id]
    if (!moved) void pageCommand(id, 'close').catch((e) => fail(String(e)))
    refresh()
  }
  function strip(yt: boolean) {
    const Icon = yt ? Youtube : Globe
    return (
      <div className="siteTabs" data-video={yt}>
        {(yt ? videos : tabs).map((id, index) => (
          <div
            key={id}
            data-focused={companion && key === id ? true : undefined}
            style={groupOf(id) ? { borderBottom: '3px solid ' + color(id) } : undefined}
            onContextMenu={
              !yt
                ? (e) => {
                    e.preventDefault()
                    change(2, id)
                    setOrganize(true)
                  }
                : undefined
            }
            data-insert={
              slotMark?.video === yt
                ? slotMark.slot === index
                  ? 'before'
                  : slotMark.slot === index + 1 && index === (yt ? videos : tabs).length - 1
                    ? 'after'
                    : undefined
                : undefined
            }
            onAuxClick={(e) => {
              if (e.button === 1) close(id)
            }}
            className={
              ((yt ? video : active) === id || companion === id) && (yt ? hasLeft : hasSearch)
                ? 'chosen'
                : ''
            }
          >
            <button
              draggable={false}
              onPointerDown={(e) => {
                if (e.button !== 0) return
                e.currentTarget.setPointerCapture(e.pointerId)
                gesture.current = {
                  id,
                  x: e.clientX,
                  y: e.clientY,
                  drag: false,
                  button: e.currentTarget,
                }
              }}
              onPointerMove={(e) => {
                const g = gesture.current
                if (!g || g.id !== id) return
                const dx = e.clientX - g.x,
                  dy = e.clientY - g.y
                if (!g.drag && Math.hypot(dx, dy) < 6) return
                if (
                  detached &&
                  (tabs.length === 1 ||
                    e.clientY < -10 ||
                    e.clientY > (bar.current?.getBoundingClientRect().bottom ?? 50) + 10 ||
                    e.clientX < -10 ||
                    e.clientX > innerWidth + 10)
                ) {
                  cancelDrag()
                  e.currentTarget.releasePointerCapture(e.pointerId)
                  if (tabs.length === 1) frame('windowDrag', [id])
                  else void detach(id)
                  return
                }
                g.drag = true
                g.button.parentElement?.classList.add('moving')
                g.button.style.transform = 'translateX(' + dx + 'px)'
                if (!dragFrame.current)
                  dragFrame.current = requestAnimationFrame(() => {
                    dragFrame.current = 0
                    void host('tabPreview', {}).catch(() => {})
                  })
              }}
              onPointerUp={(e) => {
                if (!gesture.current) return
                const drag = gesture.current.drag
                cancelDrag()
                if (drag) {
                  e.preventDefault()
                  void detach(id)
                } else if (e.button === 0) change(yt ? 1 : 2, id)
              }}
              onLostPointerCapture={cancelDrag}
              title={
                (groupOf(id) ? groupOf(id) + ' \u00b7 ' : '') + (info[id]?.title || 'Untitled tab')
              }
              onClick={(e) => {
                if (e.detail === 0) change(yt ? 1 : 2, id)
              }}
            >
              {info[id]?.url === home ? <House /> : <Icon />}
              {info[id]?.title || (yt ? 'YouTube' : 'New tab')}
            </button>
            {(info[id]?.playing || info[id]?.muted) && (
              <button
                className="tabSpeaker"
                title={info[id].muted ? 'Unmute tab' : 'Mute tab'}
                aria-pressed={!!info[id].muted}
                onClick={() => {
                  void pageCommand(id, 'mute', {
                    muted: !info[id].muted,
                  }).catch((e) => fail(String(e)))
                }}
              >
                {info[id].muted ? <VolumeX /> : <Volume2 />}
              </button>
            )}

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
  const mode = (i: 1 | 2) => (
    <button className={(i === 2 ? hasSearch : hasLeft) ? 'chosen' : ''} onClick={() => change(i)}>
      {modes[i]}
    </button>
  )
  return (
    <div className="browserSpace">
      <div
        className="browserToolbar"
        ref={bar}
        onPointerDown={(e) => {
          if (!detached || e.button !== 0 || (e.target as Element).closest('button,.siteTabs>div'))
            return
          const x = e.clientX,
            y = e.clientY
          const toolbar = e.currentTarget
          toolbar.setPointerCapture(e.pointerId)
          toolbar.onpointermove = (ev) => {
            if (
              !toolbar.hasPointerCapture(ev.pointerId) ||
              Math.hypot(ev.clientX - x, ev.clientY - y) < 5
            )
              return
            toolbar.releasePointerCapture(ev.pointerId)
            toolbar.onpointermove = null
            frame('windowDrag', tabs)
          }
          toolbar.onlostpointercapture = () => {
            toolbar.onpointermove = null
          }
        }}
        onDoubleClick={(e) => {
          if (detached && !(e.target as Element).closest('button,.siteTabs>div')) frame('maximize')
        }}
      >
        {!detached && (
          <>
            <div className="modes chatModes">
              {mode(2)}
              {mode(1)}
            </div>
            <button
              title="Split screen"
              aria-pressed={split}
              className={split ? 'chosen' : ''}
              onClick={() => {
                split = !split
                companion = ''
                focusLeft = false
                change(split ? 2 : 1)
              }}
            >
              <Columns2 />
            </button>
            {(hasLeft || videos.length > 1 || info[video]) && strip(true)}
          </>
        )}
        {strip(false)}
        {hasSearch && (
          <button
            title="Tab groups"
            aria-expanded={organize}
            onClick={() => {
              if (selected !== 2) change(2)
              setOrganize(!organize)
            }}
          >
            <FolderPlus />
          </button>
        )}
        <button title="New window (Ctrl+N)" onClick={newWindow}>
          <PanelsTopLeft />
        </button>
        <div className="extPins" aria-label="Pinned extensions">
          {pins.map((id) => {
            const ext = extensions.find((x) => x.id === id)
            return (
              ext?.enabled && (
                <button title={ext.name} key={id} onClick={() => launch(ext)}>
                  {extensionIcon(ext)}
                </button>
              )
            )
          })}
        </div>
        <button
          ref={button}
          title="Extensions"
          aria-expanded={menu}
          onClick={() => {
            find('')
            setMenu(!menu)
          }}
        >
          <Puzzle />
        </button>
        {detached && (
          <div className="captionButtons">
            <button title="Minimize" onClick={() => frame('minimize')}>
              <Minus />
            </button>
            <button title="Maximize or restore" onClick={() => frame('maximize')}>
              <Square />
            </button>
            <button title="Close window" onClick={() => frame('closeBrowser')}>
              <X />
            </button>
          </div>
        )}
      </div>
      {selected === 2 && (organize || groups.length > 0) && (
        <div className="groupRow">
          {groups.map((group) => (
            <button
              key={group}
              title={group}
              style={{ borderColor: color(groupTab(group)) }}
              aria-pressed={groupOf(key) === group}
              onClick={() => change(2, groupTab(group))}
            >
              {group} &middot; {tabs.filter((t) => groupOf(t) === group).length}
            </button>
          ))}
          {groupOf(key) && groups.length > 1 && (
            <label>
              <Columns2 size={15} /> Split with
              <select
                aria-label="Split with"
                value={companion ? groupOf(focusLeft ? active : companion) : ''}
                onChange={(e) => pair(e.target.value)}
              >
                <option value="">Off</option>
                {groups
                  .filter((g) => g !== groupOf(key))
                  .map((g) => (
                    <option key={g}>{g}</option>
                  ))}
              </select>
            </label>
          )}
          {companion && <button onClick={() => pair('')}>Exit split</button>}
        </div>
      )}
      {selected === 2 && organize && (
        <form
          className="groupRow"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) assign(name.trim())
          }}
        >
          <label>
            Move tab to
            <select
              aria-label="Move tab to"
              value={groupOf(key)}
              onChange={(e) => assign(e.target.value)}
            >
              <option value="">Ungrouped</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <input
            aria-label="New group name"
            placeholder="New group name"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={!name.trim()}>Create group</button>
          <button type="button" title="Done" onClick={() => setOrganize(false)}>
            <X size={15} />
          </button>
        </form>
      )}
      {
        <form
          className="addressBar"
          onSubmit={(e) => {
            e.preventDefault()
            open(draft ?? (atHome ? '' : (current?.url ?? '')))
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
            onClick={() => run('go', selected === 1 ? 'https://www.youtube.com/' : home)}
          >
            <House />
          </button>
          <input
            ref={input}
            aria-label="Address or search"
            spellCheck={false}
            placeholder={selected === 1 ? 'Search YouTube' : 'Search or enter a web address'}
            value={draft ?? (atHome ? '' : (current?.url ?? ''))}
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
            disabled={atHome || !current?.url?.startsWith('http')}
            onClick={() =>
              storeBookmarks({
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
                title="Browsing history"
                aria-pressed={history}
                onClick={() => showHistory(!history)}
              >
                History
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
          <Shield aria-label="Tracker protection" />{' '}
        </form>
      }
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
      <div className="browserMain">
        <div
          className={
            'browserPanes ' + (split || companion ? 'dual' : hasLeft ? 'soloLeft' : 'soloRight')
          }
        >
          <div className="leftSite">
            <div className="siteViewport" ref={movie} />
          </div>
          <div className="siteViewport" ref={slot} />
        </div>
        {menu && (
          <aside ref={panel} className="extMenu" aria-label="Extensions">
            <header>
              Extensions
              <button title="Close extensions" onClick={() => setMenu(false)}>
                <X />
              </button>
            </header>
            <input
              type="search"
              placeholder="Find extension"
              value={filter}
              onChange={(e) => find(e.target.value)}
            />
            <section>
              {extensions
                .filter((x) => x.name.toLowerCase().includes(filter.toLowerCase()))
                .map((ext) => (
                  <div key={ext.id}>
                    <button
                      className="extName"
                      title={
                        ext.popup
                          ? 'Open popup'
                          : ext.options
                            ? 'Open options'
                            : 'Extension details'
                      }
                      onClick={() => launch(ext)}
                    >
                      {extensionIcon(ext)}
                      <span>{ext.name}</span>
                    </button>
                    <button
                      title={(pins.includes(ext.id) ? 'Unpin ' : 'Pin ') + ext.name}
                      aria-pressed={pins.includes(ext.id)}
                      onClick={() => togglePin(ext.id)}
                    >
                      {pins.includes(ext.id) ? <PinOff /> : <Pin />}
                    </button>
                    {ext.options && (
                      <button
                        disabled={!ext.enabled}
                        title={'Options for ' + ext.name}
                        onClick={() => void tools('options', ext.id)}
                      >
                        <Settings2 />
                      </button>
                    )}
                    <button
                      role="switch"
                      aria-checked={ext.enabled}
                      title={(ext.enabled ? 'Disable ' : 'Enable ') + ext.name}
                      onClick={() => void tools('enable', ext.id)}
                    >
                      {ext.enabled ? 'On' : 'Off'}
                    </button>
                    {filter === ext.name && !ext.popup && !ext.options && (
                      <small>No popup or options page supplied.</small>
                    )}
                  </div>
                ))}
            </section>
            <button
              onClick={() => {
                if (detached) {
                  void host('manageExtensions')
                  return
                }
                s.settingsTab = 'Interface'
                s.settings = true
                redraw()
              }}
            >
              Manage extensions
            </button>
          </aside>
        )}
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
    <section className="importHistory" aria-label="Browsing history">
      <header>
        <input
          autoFocus
          type="search"
          maxLength={200}
          value={query}
          placeholder="Search history"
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

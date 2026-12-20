import { Fragment, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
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
  Menu,
  History,
  Settings,
  FolderPlus,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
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
  favicon?: string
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
// Names are editable and can repeat. The group id survives a rename or window merge.
const names = new Map<string, string>()
const folded = new Set<string>()
const label = (group: string) => names.get(group) || 'Untitled'
type Destination = { index: number; group: string; folder?: string }
function moveTabs(ids: string[], { index, group }: Destination) {
  const moving = tabs.filter((t) => ids.includes(t))
  if (!moving.length) return
  const offset = tabs.slice(0, index).filter((t) => !ids.includes(t)).length
  tabs = tabs.filter((t) => !ids.includes(t))
  tabs.splice(offset, 0, ...moving)
  for (const id of moving) {
    if (group) membership.set(id, group)
    else membership.delete(id)
  }
  folded.delete(group)
  cleanGroups()
}
function cleanGroups() {
  for (const g of names.keys())
    if (!tabs.some((t) => groupOf(t) === g)) {
      names.delete(g)
      folded.delete(g)
      remembered.delete(g)
    }
  if (
    companion &&
    (!groupOf(active) || !groupOf(companion) || groupOf(active) === groupOf(companion))
  ) {
    if (focusLeft) active = companion
    companion = ''
    focusLeft = false
  }
}
function endOf(group: string) {
  return tabs.findLastIndex((t) => groupOf(t) === group) + 1
}
function destination(list: HTMLElement, x: number, y: number): Destination | undefined {
  const bounds = list.getBoundingClientRect()
  if (x < bounds.left || x > bounds.right || y < bounds.top - 5 || y > bounds.bottom + 5) return
  for (const el of list.querySelectorAll<HTMLElement>('[data-index]')) {
    if (!el.offsetWidth) continue
    const rect = el.getBoundingClientRect()
    const index = Number(el.dataset.index)
    const group = groupOf(tabs[index])
    if (el.dataset.folder) {
      if (x < rect.left + 6) return { index, group: '' }
      if (x < rect.right) return { index: endOf(group), group, folder: group }
    } else {
      if (x < rect.left + rect.width / 2) return { index, group }
      if (x < rect.right) {
        const outside = group && index + 1 === endOf(group) && x > rect.right - 12
        return { index: index + 1, group: outside ? '' : group }
      }
    }
  }
  return { index: tabs.length, group: '' }
}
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
const recentKey = 'ely.browser.recent'
function recentVisits(): Visit[] {
  try {
    return JSON.parse(localStorage.getItem(recentKey) || '[]')
  } catch {
    return []
  }
}
type Choice = { title: string; url: string; kind: string; tab?: string }
function matches(query: string, items: { title: string; url: string }[]) {
  const q = query.toLowerCase()
  return items.filter((i) => (i.title + ' ' + i.url).toLowerCase().includes(q))
}
function completions(q: string, source: string, remote: Visit[]) {
  if (!q) return []
  const items: Choice[] = []
  const add = (item: Choice) => {
    if (!item.url || item.url === home || items.some((t) => t.url === item.url)) return
    items.push(item)
  }
  for (const id of [...tabs, ...(detached ? [] : videos)]) {
    const data = info[id]
    if (data && id !== source && matches(q, [data]).length)
      add({ ...data, kind: 'Switch to tab', tab: id })
  }
  for (const b of matches(q, pref.browserBookmarks)) add({ ...b, kind: 'Bookmark' })
  for (const v of matches(q, [...recentVisits(), ...remote])) {
    try {
      const url = new URL(v.url)
      const term =
        url.hostname === 'www.google.com'
          ? url.searchParams.get('q')
          : url.hostname === 'www.youtube.com'
            ? url.searchParams.get('search_query')
            : null
      if (term && term.toLowerCase().includes(q.toLowerCase()))
        add({ title: term, url: v.url, kind: 'Previous search' })
      else add({ title: v.title, url: v.url, kind: 'History' })
    } catch {}
  }
  return items.slice(0, 7)
}
// Keep tab state current even while another workspace owns the screen.
window.addEventListener('browserStatus', (event) => {
  const data = (event as CustomEvent).detail
  if (data.visited) {
    try {
      const url = new URL(data.visited)
      if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.href.length > 2048)
        return
      url.hash = ''
      // Do not retain sign-in callbacks or recovery links in address suggestions.
      if (
        Array.from(url.searchParams.keys()).some((k) =>
          /token|password|secret|^code$|^state$|^session/i.test(k),
        )
      )
        return
      const rows = recentVisits()
      const old = rows.find((v) => v.url === url.href)
      const visit = {
        url: url.href,
        title: (data.title || url.hostname).slice(0, 220),
        last: Date.now(),
        visits: (old?.visits || 0) + 1,
      }
      localStorage.setItem(
        recentKey,
        JSON.stringify([visit, ...rows.filter((v) => v !== old)].slice(0, 300)),
      )
    } catch {}
    return
  }
  if (data.redock) {
    const list = data.video && !detached ? videos : tabs
    if (!list.includes(data.key)) {
      let at = data.index ?? list.length
      if (list === tabs) {
        const neighbor = groupOf(tabs[at])
        if (data.group) {
          if (endOf(data.group)) at = endOf(data.group)
          else if (neighbor && neighbor === groupOf(tabs[at - 1])) at = endOf(neighbor)
          membership.set(data.key, data.group)
          names.set(data.group, data.groupName || 'Untitled')
        } else if (neighbor && neighbor === groupOf(tabs[at - 1]))
          membership.set(data.key, neighbor)
      }
      list.splice(at, 0, data.key)
    }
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
  const [picked, pick] = useState<string[]>([])
  const anchorTab = useRef('')
  const [renaming, rename] = useState('')
  const [popup, openPopup] = useState<{ x: number; y: number; ids: string[]; folder?: string }>()
  const [drop, setDrop] = useState<Destination>()
  const context = useRef<HTMLElement>(null)
  function selectTab(id: string, ctrl: boolean, shift: boolean) {
    const anchor = anchorTab.current || key
    if (shift && tabs.includes(anchor)) {
      const a = tabs.indexOf(anchor),
        b = tabs.indexOf(id)
      const range = tabs.slice(Math.min(a, b), Math.max(a, b) + 1)
      pick(ctrl ? Array.from(new Set([...picked, ...range])) : range)
    } else if (ctrl) {
      const before = picked.length ? picked : tabs.includes(key) ? [key] : []
      pick(before.includes(id) ? before.filter((t) => t !== id) : [...before, id])
      anchorTab.current = id
    } else {
      change(2, id)
    }
  }
  function options(e: React.MouseEvent, ids: string[], folder?: string) {
    e.preventDefault()
    setMenu(false)
    pick(ids)
    openPopup({ x: e.clientX, y: e.clientY, ids, folder })
  }
  const contextGroup = popup?.folder || groupOf(popup?.ids[0] || '')
  function toggleFolder(g: string) {
    if (folded.has(g)) folded.delete(g)
    else folded.add(g)
    pick([])
    refresh()
  }
  const groups = Array.from(new Set(tabs.map(groupOf))).filter(Boolean)
  const colors = ['#67d7ef', '#c098fa', '#f1b865', '#82daa8', '#ff91a6']
  const color = (id: string) => colors[groups.indexOf(groupOf(id)) % colors.length]
  function assign(group: string, create = false) {
    if (!popup) return
    const ids = tabs.filter((t) => popup.ids.includes(t))
    if (!ids.length) return
    if (create) {
      group = crypto.randomUUID()
      names.set(group, 'Untitled')
    }
    const old = groupOf(ids[0])
    // Insert a new folder at the first selected tab, never inside a different folder.
    const index = group && !create ? endOf(group) : old ? endOf(old) : tabs.indexOf(ids[0])
    moveTabs(ids, { index, group })
    change(2, ids.includes(key) ? key : ids[0])
  }
  function pair(other: string) {
    split = false
    selected = 2
    if (!other) {
      active = key
      companion = ''
    } else {
      companion = groupTab(contextGroup)
      active = groupTab(other)
      folded.delete(contextGroup)
      folded.delete(other)
    }
    pick([])
    focusLeft = false
    edit(null)
    refresh()
  }
  function frame(op: string, data?: string[]) {
    void host(
      op,
      op === 'windowDrag'
        ? data?.map((id) => ({
            id,
            group: groupOf(id),
            groupName: label(groupOf(id)),
            url: info[id]?.url,
          }))
        : data,
    ).catch((e) => fail(String(e)))
  }
  const movie = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null)
  const [draft, edit] = useState<string | null>(null),
    [error, fail] = useState('')
  const shown = s.chatMode && s.browser && !s.notebook && !s.settings && s.visible
  const [imported, setImported] = useState(0)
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
  const [section, sectionTo] = useState<'' | 'main' | 'bookmarks' | 'history' | 'settings'>('')
  const [highlight, highlightAt] = useState(-1)
  const [results, setResults] = useState<Visit[]>([])
  const more = useRef<HTMLButtonElement>(null)
  const flyout = useRef<HTMLElement>(null)
  const query = draft?.trim() || ''
  useEffect(() => {
    setResults([])
    highlightAt(-1)
    if (!query || !imported || query.length > 200) return
    let stale = false
    const timer = setTimeout(
      () =>
        void host('browserImport', { query, offset: 0 })
          .then((rows) => {
            if (!stale) setResults(rows || [])
          })
          .catch(() => {}),
      160,
    )
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query, imported])
  const choices = completions(query, key, results)
  const suggesting = !!query && !popup && !section && !menu
  function choose(item: Choice) {
    edit(null)
    input.current?.blur()
    if (item.tab) change(videos.includes(item.tab) ? 1 : 2, item.tab)
    else open(item.url)
  }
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
          const q = (
            t.clientWidth
              ? t
              : t.parentElement!.querySelector(
                  '[data-folder="' + (t as HTMLElement).dataset.group + '"]',
                ) || t
          ).getBoundingClientRect()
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
      const layout = {
        top: px(rect.top),
        bottom: px(rect.bottom),
        contentTop: px(slot.current?.getBoundingClientRect().top ?? rect.bottom),
        groups,
      }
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
    setDrop(undefined)
    g.button.style.removeProperty('transform')
    g.button.parentElement?.classList.remove('moving')
    if (g.drag) void host('tabPreview', true).catch(() => {})
    gesture.current = null
  }
  useEffect(() => {
    function cancel(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        cancelDrag()
        pick([])
      }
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
    const box = popup ? context.current : section || suggesting ? flyout.current : panel.current,
      anchor = suggesting ? input.current : section ? more.current : button.current
    if (!shown || (!popup && !menu && !section && !suggesting) || !box || !anchor) return
    function place() {
      const rect = anchor!.getBoundingClientRect()
      if (popup) {
        box!.style.left = Math.max(6, Math.min(popup.x, innerWidth - box!.offsetWidth - 6)) + 'px'
        box!.style.top = Math.max(6, Math.min(popup.y, innerHeight - box!.offsetHeight - 6)) + 'px'
      } else {
        if (suggesting) {
          box!.style.left = rect.left + 'px'
          box!.style.width = Math.min(innerWidth - rect.left - 8, Math.max(260, rect.width)) + 'px'
        }
        box!.style.top = rect.bottom + 6 + 'px'
        box!.style.maxHeight = Math.max(80, innerHeight - rect.bottom - 16) + 'px'
      }
      const { left, top, right, bottom } = box!.getBoundingClientRect()
      const px = (n: number) => Math.round(n * devicePixelRatio)
      void host('extensionPanel', {
        x: px(left),
        y: px(top),
        w: px(right) - px(left),
        h: px(bottom) - px(top),
      }).catch(() => {})
    }
    const dismissAll = () => {
      if (suggesting) edit(null)
      sectionTo('')
      setMenu(false)
      openPopup(undefined)
    }
    const outside = (e: PointerEvent) => {
      if (!box.contains(e.target as Node) && !anchor.contains(e.target as Node)) dismissAll()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissAll()
        if (!popup) anchor.focus()
      }
    }
    const dismiss = (e: Event) => {
      if ((e as CustomEvent).detail.dismissExtensions) dismissAll()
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
  }, [shown, menu, popup, section, suggesting])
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
    pick([])
    anchorTab.current = id
    folded.delete(groupOf(id))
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
  useSite(slot, active, shown && !!active && hasSearch, receive, fail)
  useSite(movie, companion || video, shown && (!!companion || (hasLeft && !!video)), receive, fail)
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
    const group = yt ? '' : groupOf(key)
    if (group) {
      tabs.splice(endOf(group), 0, id)
      membership.set(id, group)
    } else (yt ? videos : tabs).push(id)
    if (url) {
      info[id] = {
        key: id,
        title: new URL(url).hostname,
        url,
        back: false,
        forward: false,
      }
      refresh()
      return id
    }
    change(yt ? 1 : 2, id)
    requestAnimationFrame(() => input.current?.focus())
    return id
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
      if (!source) {
        if (letter === 'T') newTab(selected === 1)
        return
      }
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
        if (!list.length) return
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
      if (data.visited) return
      if (data.transferred) {
        close(data.transferred, true)
        return
      }
      if (data.external) {
        change(2, newTab(false, data.external))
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
    if (!key) {
      if (action === 'go' && url) change(selected, newTab(selected === 1, url))
      return
    }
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
    pick((prev) => prev.filter((t) => t !== id))
    list.splice(i, 1)
    if (!list.length && detached) {
      if (!moved) void pageCommand(id, 'close').catch(() => {})
      void host('closeBrowser').catch(() => {})
      return
    }
    const next = list[Math.min(i, list.length - 1)] || ''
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
    cleanGroups()
    delete info[id]
    if (!moved) void pageCommand(id, 'close').catch((e) => fail(String(e)))
    refresh()
  }
  function folder(group: string, index: number) {
    const members = tabs.filter((t) => groupOf(t) === group)
    const closed = folded.has(group)
    const Arrow = closed ? ChevronRight : ChevronDown
    const Glyph = closed ? Folder : FolderOpen
    return (
      <span
        className="folderChip"
        data-index={index}
        data-folder={group}
        data-target={drop?.folder === group || undefined}
        data-before={(drop?.index === index && !drop.group) || undefined}
        style={{ color: color(members[0]) }}
        onContextMenu={(e) => options(e, members, group)}
      >
        <button
          title={closed ? 'Expand group' : 'Collapse group'}
          aria-expanded={!closed}
          onClick={() => toggleFolder(group)}
        >
          <Arrow />
          <Glyph />
        </button>
        {renaming === group ? (
          <input
            autoFocus
            aria-label="Group name"
            maxLength={48}
            defaultValue={label(group)}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') {
                e.currentTarget.value = label(group)
                e.currentTarget.blur()
              }
            }}
            onBlur={(e) => {
              names.set(group, e.currentTarget.value.trim() || 'Untitled')
              rename('')
            }}
          />
        ) : (
          <button
            className="folderLabel"
            title={label(group)}
            onClick={() => change(2, groupTab(group))}
            onDoubleClick={() => rename(group)}
          >
            {label(group)}
          </button>
        )}
        <small>{members.length}</small>
      </span>
    )
  }
  function strip(yt: boolean) {
    const Icon = yt ? Youtube : Globe
    return (
      <div className="siteTabs" data-video={yt}>
        {!(yt ? videos : tabs).length && (
          <button title={yt ? 'YouTube home' : 'Web home'} onClick={() => change(yt ? 1 : 2)}>
            <House />
          </button>
        )}
        {(yt ? videos : tabs).map((id, index) => (
          <Fragment key={id}>
            {!yt &&
              groupOf(id) &&
              groupOf(tabs[index - 1]) !== groupOf(id) &&
              folder(groupOf(id), index)}
            <div
              data-index={index}
              data-group={groupOf(id)}
              data-folded={folded.has(groupOf(id)) || undefined}
              data-picked={(!yt && picked.includes(id)) || undefined}
              data-focused={companion && key === id ? true : undefined}
              style={groupOf(id) ? { borderBottom: '3px solid ' + color(id) } : undefined}
              onContextMenu={
                !yt
                  ? (e) => {
                      options(e, picked.includes(id) ? picked : [id])
                    }
                  : undefined
              }
              data-insert={
                !yt && drop
                  ? drop.folder
                    ? undefined
                    : drop.index === index && (drop.group || !groupOf(id))
                      ? 'before'
                      : drop.index === index + 1 &&
                          (drop.index === tabs.length || drop.group !== groupOf(tabs[index + 1]))
                        ? 'after'
                        : undefined
                  : slotMark?.video === yt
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
                  if (!yt) {
                    const list = g.button.closest<HTMLElement>('.siteTabs')!
                    if (e.clientX < list.getBoundingClientRect().left + 18) list.scrollLeft -= 12
                    if (e.clientX > list.getBoundingClientRect().right - 18) list.scrollLeft += 12
                    const dest = destination(list, e.clientX, e.clientY)
                    setDrop(dest)
                    if (dest) return
                  }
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
                    const dest =
                      !yt &&
                      destination(
                        e.currentTarget.closest<HTMLElement>('.siteTabs')!,
                        e.clientX,
                        e.clientY,
                      )
                    if (dest) {
                      moveTabs(picked.includes(id) ? picked : [id], dest)
                      change(2, id)
                    } else void detach(id)
                  } else if (e.button === 0) {
                    if (yt) change(1, id)
                    else selectTab(id, e.ctrlKey || e.metaKey, e.shiftKey)
                  }
                }}
                onLostPointerCapture={cancelDrag}
                title={
                  (groupOf(id) ? label(groupOf(id)) + ' \u00b7 ' : '') +
                  (info[id]?.title || 'Untitled tab')
                }
                onClick={(e) => {
                  if (e.detail === 0) change(yt ? 1 : 2, id)
                }}
              >
                {info[id]?.url === home ? (
                  <House />
                ) : info[id]?.favicon ? (
                  <img
                    className="tabIcon"
                    alt=""
                    width="16"
                    height="16"
                    draggable={false}
                    src={info[id].favicon}
                  />
                ) : (
                  <Icon />
                )}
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
          </Fragment>
        ))}
        {!!(yt ? videos : tabs).length && (
          <button title={yt ? 'New YouTube tab' : 'New tab'} onClick={() => newTab(yt)}>
            <Plus />
          </button>
        )}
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
          if (
            !detached ||
            e.button !== 0 ||
            (e.target as Element).closest('button,input,.folderChip,.siteTabs>div')
          )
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
          if (detached && !(e.target as Element).closest('button,input,.folderChip,.siteTabs>div'))
            frame('maximize')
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
        {companion && (
          <button title="Exit split" onClick={() => pair('')}>
            <Columns2 />
          </button>
        )}
        <button title="New window (Ctrl+N)" onClick={newWindow}>
          <PanelsTopLeft />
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
      {popup && (
        <aside
          className="tabOptions"
          ref={context}
          aria-label="Tab options"
          role="menu"
          onClick={(e) => {
            if ((e.target as Element).closest('button')) openPopup(undefined)
          }}
        >
          <small>
            {popup.folder
              ? label(popup.folder)
              : popup.ids.length === 1
                ? 'Tab options'
                : popup.ids.length + ' tabs selected'}
          </small>
          {popup.folder && (
            <>
              <button onClick={() => rename(popup.folder!)}>Rename group</button>
              <button onClick={() => toggleFolder(popup.folder!)}>
                {folded.has(popup.folder) ? 'Expand' : 'Collapse'} group
              </button>
            </>
          )}
          {!popup.folder && (
            <button onClick={() => assign('', true)}>
              <FolderPlus /> Add to group
            </button>
          )}
          {groups
            .filter((g) => popup.ids.some((id) => groupOf(id) !== g))
            .map((g) => (
              <button key={g} onClick={() => assign(g)}>
                <Folder style={{ color: color(groupTab(g)) }} />
                Add to {label(g)}
              </button>
            ))}
          {popup.ids.some((id) => groupOf(id)) && (
            <button onClick={() => assign('')}>
              {popup.folder ? 'Ungroup tabs' : 'Remove from group'}
            </button>
          )}
          {contextGroup &&
            groups
              .filter((g) => g !== contextGroup)
              .map((g) => (
                <button key={g} onClick={() => pair(g)}>
                  <Columns2 />
                  Split with {label(g)}
                </button>
              ))}
          {companion && <button onClick={() => pair('')}>Exit split</button>}
          <hr />
          <button onClick={() => popup.ids.forEach((id) => close(id))}>
            <X />
            {popup.folder
              ? 'Close group'
              : popup.ids.length > 1
                ? 'Close selected tabs'
                : 'Close tab'}
          </button>
        </aside>
      )}
      {
        <form
          className="addressBar"
          onSubmit={(e) => {
            e.preventDefault()
            if (suggesting && choices[highlight]) choose(choices[highlight])
            else open(draft ?? (atHome ? '' : (current?.url ?? '')))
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
            role="combobox"
            aria-expanded={suggesting}
            aria-controls="addressResults"
            aria-autocomplete="list"
            aria-activedescendant={highlight >= 0 ? 'choice' + highlight : undefined}
            aria-label="Address or search"
            spellCheck={false}
            placeholder={selected === 1 ? 'Search YouTube' : 'Search or enter a web address'}
            value={draft ?? (atHome ? '' : (current?.url ?? ''))}
            onChange={(e) => edit(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => edit(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.blur()
              if (suggesting && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                e.preventDefault()
                const next =
                  e.key === 'ArrowDown'
                    ? highlight >= choices.length - 1
                      ? -1
                      : highlight + 1
                    : highlight < 0
                      ? choices.length - 1
                      : highlight - 1
                highlightAt(next)
                document.getElementById('choice' + next)?.scrollIntoView({ block: 'nearest' })
              }
              if (suggesting && e.key === 'Tab' && choices.length) {
                e.preventDefault()
                edit(choices[highlight < 0 ? 0 : highlight].url)
              }
            }}
          />
          <button title="Go" onMouseDown={(e) => e.preventDefault()}>
            <Search />
          </button>
          <div className="extPins" aria-label="Pinned extensions">
            {pins.map((id) => {
              const ext = extensions.find((x) => x.id === id)
              return (
                ext?.enabled && (
                  <button type="button" title={ext.name} key={id} onClick={() => launch(ext)}>
                    {extensionIcon(ext)}
                  </button>
                )
              )
            })}
          </div>
          <button
            type="button"
            ref={button}
            title="Extensions"
            aria-expanded={menu}
            onClick={() => {
              openPopup(undefined)
              find('')
              setMenu(!menu)
            }}
          >
            <Puzzle />
          </button>
          <button
            ref={more}
            type="button"
            title="Browser menu"
            aria-expanded={!!section}
            onClick={() => {
              setMenu(false)
              openPopup(undefined)
              sectionTo(section ? '' : 'main')
            }}
          >
            <Menu />
          </button>
        </form>
      }
      {suggesting && (
        <aside
          ref={flyout}
          className="browserFlyout addressResults"
          id="addressResults"
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}
        >
          <button role="option" aria-selected={highlight === -1} onClick={() => open(query)}>
            <Search />
            <span>{query}</span>
            <small>{selected === 1 ? 'YouTube' : 'Go or search'}</small>
          </button>
          {choices.map((item, i) => (
            <button
              key={item.url}
              id={'choice' + i}
              role="option"
              aria-selected={highlight === i}
              onClick={() => choose(item)}
            >
              {item.kind === 'Bookmark' ? <Star /> : <History />}
              <span>
                {item.title}
                <small>{item.url}</small>
              </span>
              <small>{item.kind}</small>
            </button>
          ))}
        </aside>
      )}
      {section && (
        <aside ref={flyout} className="browserFlyout" aria-label="Browser options">
          {section === 'main' ? (
            <>
              <button
                onClick={() => {
                  sectionTo('')
                  newTab(selected === 1)
                }}
              >
                <Plus />
                New tab <kbd>Ctrl+T</kbd>
              </button>
              <button
                onClick={() => {
                  sectionTo('')
                  newWindow()
                }}
              >
                <PanelsTopLeft />
                New window <kbd>Ctrl+N</kbd>
              </button>
              <hr />
              <button title="Browsing history" onClick={() => sectionTo('history')}>
                <History />
                History
                <ChevronRight />
              </button>
              <button title="Bookmarks" onClick={() => sectionTo('bookmarks')}>
                <Star />
                Bookmarks
                <ChevronRight />
              </button>
              <button
                onClick={() => {
                  sectionTo('')
                  setMenu(true)
                }}
              >
                <Puzzle />
                Extensions
              </button>
              <button onClick={() => sectionTo('settings')}>
                <Settings />
                Settings
                <ChevronRight />
              </button>
            </>
          ) : (
            <>
              <button onClick={() => sectionTo('main')}>
                <ArrowLeft />
                {section === 'bookmarks'
                  ? 'Bookmarks'
                  : section === 'history'
                    ? 'History'
                    : 'Settings'}
              </button>
              <hr />
              {section === 'bookmarks' && (
                <>
                  <button
                    type="button"
                    title={marked ? 'Remove bookmark' : 'Bookmark page'}
                    aria-pressed={marked}
                    disabled={atHome || !current?.url?.startsWith('http')}
                    onClick={() =>
                      storeBookmarks({
                        browserBookmarks: marked
                          ? bookmarks.filter((b) => b.url !== current.url)
                          : [
                              ...bookmarks,
                              { url: current.url, title: current.title || current.url },
                            ],
                      })
                    }
                  >
                    <Star />
                    {marked ? 'Remove bookmark' : 'Bookmark page'}
                  </button>

                  {bookmarks.map((b) => (
                    <button
                      key={b.url}
                      title={b.url}
                      onClick={() => {
                        sectionTo('')
                        open(b.url)
                      }}
                    >
                      <Globe />
                      <span>
                        {b.title}
                        <small>{b.url}</small>
                      </span>
                    </button>
                  ))}
                </>
              )}
              {section === 'history' && (
                <ImportedHistory
                  exit={() => sectionTo('')}
                  open={(url) => {
                    sectionTo('')
                    open(url)
                  }}
                />
              )}
              {section === 'settings' && (
                <>
                  <button
                    onClick={() => {
                      sectionTo('')
                      if (detached) void host('manageExtensions')
                      else {
                        s.settingsTab = 'Interface'
                        s.settings = true
                        redraw()
                      }
                    }}
                  >
                    <Settings2 />
                    Browser settings
                  </button>
                  <button
                    onClick={() => {
                      localStorage.removeItem(recentKey)
                      sectionTo('')
                    }}
                  >
                    <History />
                    Clear recent E.L.Y history
                  </button>
                  <small>
                    <Shield /> Tracker protection is on. Address suggestions use local data.
                  </small>
                </>
              )}
            </>
          )}
        </aside>
      )}
      {error && <span role="status">{error}</span>}
      <div className="browserMain">
        <div
          className={
            'browserPanes ' + (split || companion ? 'dual' : hasLeft ? 'soloLeft' : 'soloRight')
          }
        >
          <div className="leftSite">
            <div className="siteViewport" ref={movie}>
              {hasLeft && !video && !companion && (
                <div className="emptyBrowser">
                  <button title="New YouTube tab" onClick={() => newTab(true)}>
                    <Plus /> New YouTube tab
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="siteViewport" ref={slot}>
            {hasSearch && !active && (
              <div className="emptyBrowser">
                <button title="New tab" onClick={() => newTab()}>
                  <Plus /> New tab
                </button>
              </div>
            )}
          </div>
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
      const local = matches(query, recentVisits()) as Visit[]
      void host('browserImport', { query, offset: Math.max(0, offset - local.length) })
        .then((rows) => {
          if (!closed) setRows([...local.slice(offset), ...(rows || [])].slice(0, 51))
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

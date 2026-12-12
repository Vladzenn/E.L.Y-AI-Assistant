import { Avatar } from './avatar'
import { Settings } from './settings'
import { speechStart, stop, skip, pause, replay } from './speech'
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Pencil,
  Archive,
  PanelLeft,
  Volume2,
  VolumeX,
  Settings2,
  Maximize,
  Plus,
  FolderOpen,
  ChevronDown,
  RefreshCw,
  AudioLines,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Pause,
  Play,
  SkipForward,
  Square,
  PanelLeftClose,
} from 'lucide-react'
import { host, type Row } from './client'
import {
  state as s,
  pref,
  run,
  folder,
  start,
  useStore,
  refresh,
  resume,
  fresh,
  save,
  connect,
  status,
  locked,
  list,
  manage,
} from './store'
import { base, Workspace, CopyButton } from './workspace'
import './main.css'
function Mark() {
  return (
    <svg className="brand" viewBox="0 0 32 32" aria-hidden>
      <path
        d="M1 10 7 3H31L25 10ZM1 19 7 12H25L19 19ZM1 28 7 21H31L25 28Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}
function split(e: React.PointerEvent, nav = false) {
  const box = document.querySelector('.panels')!.getBoundingClientRect()
  const vertical = document.querySelector('.portrait')
  const move = (p: PointerEvent) => {
    const n = vertical ? (p.clientY - box.top) / box.height : (p.clientX - box.left) / box.width
    if (nav) pref.nav = Math.max(190, Math.min(360, p.clientX))
    else pref.split = Math.round(Math.max(25, Math.min(58, n * 100)))
    refresh()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener(
    'pointerup',
    () => {
      window.removeEventListener('pointermove', move)
      save({})
    },
    { once: true },
  )
}
function ThreadRow({ t, close }: { t: Row; close: () => void }) {
  const [mode, edit] = useState('')
  const [name, set] = useState(t.name || t.preview?.slice(0, 85) || '')
  const title = t.name || t.preview || 'Untitled'
  return (
    <>
      <div className={'thread ' + (s.thread === t.id ? 'chosen' : '')}>
        <button
          title={title}
          disabled={locked()}
          onClick={() => {
            run(resume(t.id))
            close()
          }}
        >
          <MessageSquare />
          <span>{title}</span>
        </button>
        <button title="Rename" disabled={locked()} onClick={() => edit('Rename')}>
          <Pencil />
        </button>
        <button title="Archive" disabled={locked()} onClick={() => edit('Archive')}>
          <Archive />
        </button>
      </div>
      {mode && (
        <div className="editThread">
          {mode === 'Rename' ? (
            <input
              autoFocus
              value={name}
              onChange={(e) => set(e.target.value)}
              aria-label="Conversation name"
            />
          ) : (
            <p>Archive this conversation?</p>
          )}
          <button onClick={() => edit('')}>Cancel</button>
          <button
            className="chosen"
            disabled={locked() || (mode === 'Rename' && !name.trim())}
            onClick={() =>
              run(manage(t.id, mode === 'Rename' ? name.trim() : undefined).then(() => edit('')))
            }
          >
            {mode}
          </button>
        </div>
      )}
    </>
  )
}
function Sidebar({ close }: { close: () => void }) {
  return (
    <aside>
      <div className="line">
        <label>Workspace</label>
        <button title="Close sidebar" onClick={() => save({ side: false })}>
          <PanelLeftClose />
        </button>
      </div>
      <button
        className="outline"
        disabled={locked()}
        onClick={() => {
          fresh()
          close()
        }}
      >
        <Plus /> New conversation
      </button>
      <div className="line">
        <label>Projects</label>
        <button title="Open project" disabled={locked()} onClick={() => run(folder())}>
          <FolderOpen />
        </button>
      </div>
      {pref.projects.map((p) => (
        <button
          key={p}
          disabled={locked()}
          className={pref.cwd === p ? 'chosen' : ''}
          title={p}
          onClick={() => {
            fresh(p)
            close()
          }}
        >
          <FolderOpen />
          <span>{base(p)}</span>
        </button>
      ))}
      <div className="line">
        <label>Conversations</label>
        <button title="Refresh" onClick={() => run(list())}>
          <RefreshCw />
        </button>
      </div>
      {s.threads.map((t) => (
        <ThreadRow key={t.id} t={t} close={close} />
      ))}
      {s.cursor && <button onClick={() => run(list(true))}>Load more</button>}
      <div className="grip nav" onPointerDown={(e) => split(e, true)} />
    </aside>
  )
}
function Companion() {
  const [index, set] = useState(-1)
  const all = s.history
  const entry = all[index] || s.current || all.at(-1)
  const pos = all.indexOf(entry!)
  const phase = status()
  useEffect(() => {
    set(-1)
  }, [all.length, s.thread])
  return (
    <section className="companion">
      <div className="stage">
        <Avatar phase={phase} />
        <div className="phase">
          <i />
          {phase}
        </div>
      </div>
      <div className="dialogue">
        <div className="line">
          <label>
            <AudioLines />
            Dialogue
          </label>
          <button disabled={pos < 1} title="Previous dialogue" onClick={() => set(pos - 1)}>
            <ChevronLeft />
          </button>
          <small>
            {pos + 1} / {all.length}
          </small>
          <button title="Next dialogue" disabled={pos >= all.length - 1} onClick={() => set(pos + 1)}>
            <ChevronRight />
          </button>
        </div>
        <div key={entry?.key} className={'quote ' + (!entry ? 'muted' : '')}>
          {entry?.text || 'Spoken updates will appear here.'}
        </div>
        <footer>
          <button title="Replay" disabled={!entry || pref.mute} onClick={() => entry && replay(entry)}>
            <RotateCcw />
          </button>
          <button title={s.paused ? 'Resume' : 'Pause'} onClick={pause} disabled={!s.speaking}>
            {s.paused ? <Play /> : <Pause />}
          </button>
          <button title="Skip" onClick={skip} disabled={!s.speaking}>
            <SkipForward />
          </button>
          <button title="Stop speech" onClick={stop} disabled={!s.speaking}>
            <Square />
          </button>
          <div className="spacer" />
          {entry && <CopyButton text={entry.text} />}
        </footer>
      </div>
    </section>
  )
}
function App() {
  useStore()
  useEffect(() => {
    document.title = 'E.L.Y · ' + (s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Disconnected')
  }, [s.online, s.connecting])
  const [, resize] = useState(0)
  const portrait =
    innerWidth < 690 ||
    pref.layout === 'Portrait' ||
    (pref.layout === 'Auto' && innerWidth <= innerHeight)
  const overlay = innerWidth < 1120 || portrait
  function toggle() {
    save({ side: !pref.side })
  }
  useEffect(() => {
    const size = () => resize((x) => x + 1)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault()
        run(host('fullscreen'))
      }
      if (e.key === 'Escape') {
        s.settings = false
        if (overlay) save({ side: false })
        refresh()
      }
      if (!e.ctrlKey || (s.settings && e.key !== ',')) return
      switch (e.key.toLowerCase()) {
        case 'b':
          toggle()
          break
        case 'o':
          if (!locked()) run(folder())
          break
        case 'n':
          fresh()
          break
        case ',':
          s.settings = !s.settings
          refresh()
          break
        case 'l':
          document.getElementById('draft')?.focus()
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('resize', size)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('resize', size)
      window.removeEventListener('keydown', key)
    }
  }, [overlay])
  return (
    <div
      className={
        'app ' +
        (portrait ? 'portrait ' : '') +
        (overlay ? 'overlay ' : '') +
        (!pref.avatar ? 'hiddenFace' : '')
      }
      style={
        {
          '--accent': pref.accent,
          '--font': pref.font + 'px',
          '--split': pref.split + '%',
          '--nav': pref.nav + 'px',
        } as React.CSSProperties
      }
    >
      <header className="top">
        <button title="Projects and conversations · Ctrl B" onClick={toggle}>
          <PanelLeft />
        </button>
        <Mark />
        <b>E.L.Y</b>
        <span className={'connection ' + (!s.online ? 'off' : '')}>
          <i />
          {s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Offline'}
        </span>
        {!s.online && !s.connecting && (
          <button onClick={() => run(connect())}>
            <RefreshCw />
            Reconnect
          </button>
        )}
        <div className="spacer" />
        <button
          title="Mute voice"
          className={!pref.mute ? 'active' : ''}
          onClick={() => {
            save({ mute: !pref.mute })
            if (pref.mute) window.dispatchEvent(new Event('silence'))
          }}
        >
          {pref.mute ? <VolumeX /> : <Volume2 />}
        </button>
        <button title="Fullscreen · F11" onClick={() => run(host('fullscreen'))}>
          <Maximize />
        </button>
        <button
          title="Settings · Ctrl ,"
          onClick={() => {
            s.settings = true
            refresh()
          }}
        >
          <Settings2 />
        </button>
      </header>
      {s.settings && <Settings />}
      <div className="body">
        {pref.side && (
          <>
            {overlay && <div className="shade" onClick={toggle} />}
            <Sidebar
              close={() => {
                if (overlay) toggle()
              }}
            />
          </>
        )}
        <div className="panels">
          <Companion />
          <div className="grip" onPointerDown={(e) => split(e)} />
          <section className="work">
            <header className="bar">
              <button
                title={pref.cwd || 'Open a project'}
                disabled={locked()}
                onClick={() => run(folder())}
              >
                <FolderOpen />
                <span>{base(pref.cwd) || 'Project'}</span>
                <ChevronDown />
              </button>
              <span>/</span>
              <strong>{s.title}</strong>
              <button title="New conversation · Ctrl N" disabled={locked()} onClick={() => fresh()}>
                <Plus />
              </button>
            </header>
            <Workspace />
          </section>
        </div>
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
speechStart()
start()
declare const VERIFY: boolean
if (VERIFY && (window as any).testPath)
  import('./verify').then((m) => m.verify((window as any).testPath))

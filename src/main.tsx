import { bindDictation, voiceTyping, pushToTalk, cancelVoice } from './dictation'
import { usageWindows, type Project } from './projects'
import { Avatar } from './avatar'
import { Settings } from './settings'
import { setDialogue, speechStart, stop, skip, pause, replay } from './speech'
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Folder,
  SquarePen,
  WandSparkles,
  Eye,
  EyeOff,
  BookOpen,
  Sparkles,
  X,
  TriangleAlert,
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
  allProjects,
  groupRows,
  loadGroup,
  sync,
  currentProject,
  readLimits,
  manage,
} from './store'
import { base, Workspace, CopyButton, Rich } from './workspace'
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
          {t.id === s.thread && s.busy && <i />}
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
function ProjectGroup({ project: p, close }: { project: Project; close: () => void }) {
  const [count, setCount] = useState(3)
  const open = !pref.collapsed.includes(p.key)
  const active = p.key === currentProject()?.key
  const children = groupRows(p)
  const group = s.groups.get(p.key)
  function toggle() {
    save({
      collapsed: open ? [...pref.collapsed, p.key] : pref.collapsed.filter((k) => k !== p.key),
    })
    if (!open) run(loadGroup(p))
  }
  function select() {
    if (!open) toggle()
    fresh(p.roots[0], p)
    close()
  }
  const hasMore = group?.ready
    ? group.folder || group.assigned
    : !!s.cursor && (!children.length || children.length >= count)
  return (
    <section className="projectGroup">
      <div className={'projectRow ' + (active ? 'chosen' : '')}>
        <button
          className="expand"
          title={(open ? 'Collapse ' : 'Expand ') + p.name}
          aria-expanded={open}
          onClick={toggle}
        >
          {open ? <ChevronDown /> : <ChevronRight />}
        </button>
        <button
          className="projectName"
          title={p.roots.join('\n')}
          disabled={locked()}
          onClick={select}
        >
          {open ? <FolderOpen /> : <Folder />}
          <span>{p.name}</span>
        </button>
        <button
          className="newIn"
          title={'New chat in ' + p.name}
          disabled={locked()}
          onClick={select}
        >
          <SquarePen />
        </button>
      </div>
      {open && (
        <div className="children">
          {children.slice(0, count).map((t) => (
            <ThreadRow key={t.id} t={t} close={close} />
          ))}
          {(group?.pending || children.length > count || hasMore) && (
            <button
              disabled={group?.pending}
              className="more"
              onClick={() => {
                if (children.length <= count) run(loadGroup(p, true))
                setCount(count + 10)
              }}
            >
              {group?.pending ? 'Loading…' : children.length ? 'Show more' : 'View chats'}
            </button>
          )}
          {group?.ready && !children.length && !hasMore && (
            <span className="emptyChats">No chats yet</span>
          )}
        </div>
      )}
    </section>
  )
}
function Usage() {
  const windows = usageWindows(s.limits)
  return (
    <button
      className="usageCard"
      title="View Codex usage and reset times"
      onClick={() => {
        s.settingsTab = 'Codex'
        s.settings = true
        refresh()
        if (s.online) run(readLimits())
      }}
    >
      <div>
        <strong>Usage</strong>
        <small>{s.online ? 'ChatGPT ' + s.plan : 'Offline'}</small>
      </div>
      {s.online && windows.length > 0 ? (
        windows.map((w) => (
          <div
            className="usageLine"
            key={w.label}
            title={w.reset ? 'Resets ' + w.reset : undefined}
          >
            <span>{w.label}</span>
            <progress aria-label={w.label + ' remaining'} max={100} value={w.left} />
            <span>{w.left}% left</span>
          </div>
        ))
      ) : (
        <small>Usage unavailable</small>
      )}
    </button>
  )
}
function Sidebar({ close, portrait }: { portrait: boolean; close: () => void }) {
  const projects = allProjects()
  const [all, showAll] = useState(false)
  const [expanded, expand] = useState(true)
  const [recents, reveal] = useState(true)
  const visible = all
    ? projects
    : projects.filter((p, i) => i < 6 || p.key === currentProject()?.key)
  return (
    <aside>
      <div className="line sideHead">
        <button
          className="outline"
          disabled={locked()}
          onClick={() => {
            fresh()
            close()
          }}
        >
          <Plus />
          New chat
        </button>
        <button title="Refresh projects, chats and usage" onClick={sync} disabled={!s.online}>
          <RefreshCw />
        </button>
        <button
          title="Close sidebar"
          onClick={() => {
            if (innerWidth < 1120 || document.querySelector('.portrait')) close()
            else save({ side: false })
          }}
        >
          <PanelLeftClose />
        </button>
      </div>
      <div className="navScroll">
        <div className="line">
          <button className="navTitle" aria-expanded={expanded} onClick={() => expand(!expanded)}>
            Projects{expanded ? <ChevronDown /> : <ChevronRight />}
          </button>
          <button title="Open local folder" disabled={locked()} onClick={() => run(folder())}>
            <FolderOpen />
          </button>
        </div>
        {expanded && (
          <>
            {s.projectError && <p className="muted">{s.projectError}</p>}
            {visible.map((p) => (
              <ProjectGroup key={p.key} project={p} close={close} />
            ))}
            {projects.length > 6 && (
              <button className="more" onClick={() => showAll(!all)}>
                {all ? 'Show fewer projects' : 'All projects (' + projects.length + ')'}
              </button>
            )}
          </>
        )}
        <div className="line">
          <button className="navTitle" aria-expanded={recents} onClick={() => reveal(!recents)}>
            Recents{recents ? <ChevronDown /> : <ChevronRight />}
          </button>
        </div>
        {recents && (
          <>
            {s.threads.map((t) => (
              <ThreadRow key={t.id} t={t} close={close} />
            ))}
            {s.cursor && (
              <button className="more" onClick={() => run(list(true))}>
                Load more chats
              </button>
            )}
          </>
        )}
      </div>
      {!portrait && <Usage />}
      <div className="grip nav" onPointerDown={(e) => split(e, true)} />
    </aside>
  )
}
function LogLine({ entry, n }: { entry: Row; n: number }) {
  const [raw, show] = useState(false)
  const text = raw ? entry.text : entry.spoken || entry.text
  return (
    <article>
      <header>
        <strong>
          {String(n).padStart(2, '0')} / {entry.kind}
        </strong>
        <div className="spacer" />
        {entry.spoken && (
          <button
            title={raw ? 'Show personality' : 'Show original'}
            aria-pressed={raw}
            onClick={() => show(!raw)}
          >
            {raw ? <EyeOff /> : <Eye />}
          </button>
        )}
        <button
          title="Replay line"
          disabled={pref.mute}
          onClick={() => replay({ ...entry, text }, true)}
        >
          <Play />
        </button>
        <CopyButton text={text} />
      </header>
      {raw || !entry.spoken ? <Rich text={text} /> : <div>{text}</div>}
    </article>
  )
}
function DialogueLog({ close }: { close: () => void }) {
  const [search, setSearch] = useState('')
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [close])
  return (
    <div className="shade modal" onClick={close}>
      <section
        className="settings backlog"
        role="dialog"
        aria-label="Dialogue log"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <BookOpen />
          <strong>Dialogue log</strong>
          <div className="spacer" />
          <button title="Close dialogue log" onClick={close}>
            <X />
          </button>
        </header>
        <input
          autoFocus
          value={search}
          placeholder="Search dialogue"
          aria-label="Search dialogue"
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="logLines">
          {!s.history.length && <p>New lines will appear here.</p>}
          {s.history
            .slice()
            .reverse()
            .map(
              (entry, i) =>
                (entry.text + ' ' + (entry.spoken || ''))
                  .toLowerCase()
                  .includes(search.toLowerCase()) && (
                  <LogLine key={entry.key} entry={entry} n={s.history.length - i} />
                ),
            )}
        </div>
      </section>
    </div>
  )
}
function Companion() {
  const [log, openLog] = useState(false)
  const [original, showOriginal] = useState('')
  const [index, set] = useState(-1)
  const all = s.history
  const entry = all[index] || s.current || all.at(-1)
  const raw = !!entry && (original === entry.key || !pref.translateDialogue)
  const shown = raw ? entry?.text : entry?.spoken || entry?.text
  const pos = all.findIndex((x) => x.key === entry?.key)
  const phase = status()
  useEffect(() => {
    set(-1)
  }, [all.length, s.thread])
  return (
    <section className="companion">
      <button
        className="customize"
        title="Customize character"
        aria-label="Customize character"
        onClick={() => {
          s.settingsTab = 'Appearance'
          s.settings = true
          refresh()
        }}
      >
        <WandSparkles />
      </button>
      <div className="stage">
        <Avatar phase={phase} />
        <div className="phase">
          <i />
          {phase}
        </div>
      </div>
      {log && <DialogueLog close={() => openLog(false)} />}
      <div className="dialogue">
        <div className="line">
          <label>
            <AudioLines />
            Dialogue
          </label>
          <button
            aria-label="Personality translation"
            role="switch"
            aria-checked={pref.translateDialogue}
            className="personalitySwitch"
            title={
              'Personality ' + (pref.translateDialogue ? 'on' : 'off') + ' / ' + s.dialogueStatus
            }
            onClick={() => setDialogue(!pref.translateDialogue)}
          >
            <Sparkles />
          </button>
          <button title="Dialogue log" onClick={() => openLog(true)}>
            <BookOpen />
          </button>
          <button disabled={pos < 1} title="Previous dialogue" onClick={() => set(pos - 1)}>
            <ChevronLeft />
          </button>
          <small>
            {pos + 1} / {all.length}
          </small>
          <button
            title="Next dialogue"
            disabled={pos >= all.length - 1}
            onClick={() => set(pos + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div key={entry?.key} className={'quote ' + (!entry ? 'muted' : '')}>
          {shown ? (
            !raw && entry.spoken ? (
              <span>{shown}</span>
            ) : (
              <Rich text={shown} />
            )
          ) : (
            'Spoken updates will appear here.'
          )}
        </div>
        <footer>
          <button
            title="Replay"
            disabled={!entry || pref.mute}
            onClick={() => entry && replay(entry, raw)}
          >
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
          {entry?.spoken && pref.translateDialogue && (
            <button
              title={raw ? 'Show personality' : 'Show original'}
              aria-pressed={raw}
              onClick={() => showOriginal(raw ? '' : entry.key)}
            >
              {raw ? <EyeOff /> : <Eye />}
            </button>
          )}
          {entry && <CopyButton text={shown} />}
        </footer>
      </div>
    </section>
  )
}
function App() {
  useStore()
  useEffect(() => {
    document.title =
      'E.L.Y · ' + (s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Disconnected')
  }, [s.online, s.connecting])
  const [, resize] = useState(0)
  const portrait =
    innerWidth < 690 ||
    pref.layout === 'Portrait' ||
    (pref.layout === 'Auto' && innerWidth <= innerHeight)
  const overlay = innerWidth < 1120 || portrait
  const [drawer, setDrawer] = useState(false)
  useEffect(() => {
    const dictate = (event: Event) => {
      setDrawer(false)
      if (pref.pushToTalk && !(event as CustomEvent).detail) void pushToTalk('key')
      else void voiceTyping()
    }
    window.addEventListener('voiceTyping', dictate)
    void bindDictation(pref.dictationKey)
    window.addEventListener('cancelVoice', cancelVoice)
    return () => {
      window.removeEventListener('voiceTyping', dictate)
      window.removeEventListener('cancelVoice', cancelVoice)
    }
  }, [])
  useEffect(() => {
    setDrawer(false)
  }, [overlay])
  function toggle() {
    if (overlay) {
      setDrawer((v) => !v)
      return
    }
    if (!pref.side) sync()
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
        cancelVoice()
        s.settings = false
        if (overlay) setDrawer(false)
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
          s.settingsTab = 'Voice'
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
        {s.notices.length > 0 && (
          <button
            title="Codex configuration notices"
            className="noticeButton"
            onClick={() => {
              s.settingsTab = 'Codex'
              s.settings = true
              refresh()
            }}
          >
            <TriangleAlert />
            {s.notices.length}
          </button>
        )}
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
            s.settingsTab = 'Voice'
            s.settings = true
            refresh()
          }}
        >
          <Settings2 />
        </button>
      </header>
      {s.settings && <Settings />}
      <div className="body">
        {(overlay ? drawer : pref.side) && (
          <>
            {overlay && <div className="shade" onClick={toggle} />}
            <Sidebar
              portrait={portrait}
              close={() => {
                if (overlay) setDrawer(false)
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
                <span>{currentProject()?.name || base(pref.cwd) || 'Project'}</span>
                <ChevronDown />
              </button>
              <span>/</span>
              <strong>{s.title}</strong>
              <button title="New conversation · Ctrl N" disabled={locked()} onClick={() => fresh()}>
                <Plus />
              </button>
            </header>
            <Workspace />
            {portrait && <Usage />}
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

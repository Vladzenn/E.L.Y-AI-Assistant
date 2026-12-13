import { useDialoguePage } from './language'
import { Dashboard, Notebook, Reminders } from './dashboard'
import { VoiceToggle } from './voiceToggle'
import { parts } from './filter'
import { Chat } from './chat'
import { displayed, personal, prepare, useVisibleDialogue } from './speech'
import { bindDictation, voiceTyping, pushToTalk, cancelVoice } from './dictation'
import { usageWindows, type Project } from './projects'
import { Avatar, emotion } from './avatar'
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
  PanelRight,
  PanelLeft,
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
import { base, Dock, Workspace, CopyButton, Rich } from './workspace'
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
function Sidebar({ close }: { close: () => void }) {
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
            {s.listError && <p className="muted">{s.listError}</p>}
            {s.listing && !s.threads.length && (
              <p className="muted" role="status">
                Loading chats…
              </p>
            )}
            {s.threads.map((t) => (
              <ThreadRow key={t.id} t={t} close={close} />
            ))}
            {s.cursor && (
              <button className="more" disabled={s.listing} onClick={() => run(list(true))}>
                Load more chats
              </button>
            )}
          </>
        )}
      </div>

      <div className="grip nav" onPointerDown={(e) => split(e, true)} />
    </aside>
  )
}
function LogLine({ entry, n }: { entry: Row; n: number }) {
  const [raw, show] = useState(false)
  const text = displayed(entry, raw)
  const ref = useVisibleDialogue(entry)
  return (
    <article ref={ref}>
      <header>
        <strong>
          {String(n).padStart(2, '0')} / {entry.kind}{' '}
          {personal(entry) && !raw && entry.notice ? ' · ' + entry.notice : ''}
        </strong>
        <div className="spacer" />
        {personal(entry) && (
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
          disabled={pref.mute || (!raw && entry.pending)}
          onClick={() => replay(entry, raw)}
        >
          <Play />
        </button>
        <CopyButton text={text} />
      </header>
      <Rich text={text} />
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
function Companion({ dashboard }: { dashboard: boolean }) {
  const [log, openLog] = useState(false)
  const [original, showOriginal] = useState('')
  const [index, set] = useState(-1)
  useEffect(() => {
    const follow = () => {
      set(-1)
      showOriginal('')
    }
    window.addEventListener('steered', follow)
    return () => window.removeEventListener('steered', follow)
  }, [])
  const all = s.history
  const entry = all[index] || (s.current?.kind !== 'Chat' && s.current?.source) || all.at(-1)
  const raw = !!entry && (original === entry.key || !pref.translateDialogue)
  useEffect(() => {
    if (entry && !s.settings && !s.chatMode) void prepare(entry)
  }, [
    s.settings,
    s.chatMode,
    entry,
    pref.personality,
    pref.translateDialogue,
    pref.intensity,
    pref.customStyle,
    pref.name,
    pref.nickname,
    pref.exaggeration,
  ])
  const shown = entry ? displayed(entry, raw) : ''
  const subtitle =
    s.current?.kind !== 'Chat' &&
    s.current?.source === entry &&
    (!raw || s.current?.exact || !personal(entry))
      ? s.current?.subtitle
      : ''
  const [page, flip] = useState(0)
  const pages =
    pref.workPages &&
    shown.length > 520 &&
    !shown.includes('~~~') &&
    !shown.includes(String.fromCharCode(96))
      ? parts(shown, 460)
      : [shown]
  const p = Math.min(page, pages.length - 1)
  const pageText = useDialoguePage(
    entry,
    pages[p] || '',
    !s.settings &&
      !s.chatMode &&
      !s.notebook &&
      !s.speaking &&
      !entry?.pending &&
      original !== entry?.key,
  )
  useEffect(() => {
    flip(0)
  }, [entry?.key, raw])
  useEffect(() => {
    if (s.speaking || !pref.autoPage || p >= pages.length - 1 || entry?.pending || s.chatMode)
      return
    const clock = setTimeout(() => flip(p + 1), Math.max(4500, pages[p].length * 52))
    return () => clearTimeout(clock)
  }, [entry?.key, p, shown, s.speaking, pref.autoPage, s.chatMode])
  useEffect(() => {
    if (subtitle && s.current?.lastCue) flip(pages.length - 1)
  }, [subtitle, s.current?.lastCue, pages.length])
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
        {dashboard && <Dashboard />}
        {!s.chatMode && <Avatar mood={emotion(shown)} phase={phase} />}
        <div className="phase">
          <i />
          {phase}
        </div>
      </div>
      {log && <DialogueLog close={() => openLog(false)} />}
      <div className="dialogue">
        <div className="line">
          <label title={entry?.notice || 'Local dialogue'}>
            <AudioLines />
            {raw && pref.translateDialogue
              ? 'Original'
              : personal(entry)
                ? entry.notice
                  ? ['Partial', 'Adapted'].includes(entry.notice)
                    ? entry.notice
                    : 'Original'
                  : entry.pending
                    ? 'Rewriting'
                    : 'Local AI'
                : 'Dialogue'}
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
          {s.opening
            ? 'Opening ' + s.opening.title + '…'
            : subtitle || (shown ? <Rich text={pageText} /> : 'Spoken updates will appear here.')}
        </div>
        {!subtitle && pages.length > 1 && (
          <div className="leaf">
            <button disabled={!p} onClick={() => flip(p - 1)}>
              <ChevronLeft />
            </button>{' '}
            Page {p + 1} of {pages.length}
            <button disabled={p >= pages.length - 1} onClick={() => flip(p + 1)}>
              <ChevronRight />
            </button>
          </div>
        )}
        <footer>
          <VoiceToggle />
          <button
            title="Replay"
            disabled={!entry || pref.mute || (!raw && !!entry.pending)}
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
          {entry && personal(entry) && (
            <button
              title={entry.notice || 'Regenerate locally'}
              disabled={entry.pending}
              onClick={() => {
                entry.retry = true
                entry.job = undefined
                void prepare(entry)
              }}
            >
              <RefreshCw />
            </button>
          )}
          {entry && personal(entry) && (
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
      {s.voiceNotice && <small role="status">{s.voiceNotice}</small>}
      <Dock />
      <Usage />
    </section>
  )
}
function App() {
  useStore()
  useEffect(() => {
    document.title =
      'E.L.Y · ' + (s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Disconnected')
  }, [s.online, s.connecting])
  const [book, showBook] = useState(false),
    [opened, mark] = useState(false)
  const [, resize] = useState(0)
  const portrait =
    innerWidth < 690 ||
    pref.layout === 'Portrait' ||
    (pref.layout === 'Auto' && innerWidth <= innerHeight)
  const overlay = innerWidth < 1120 || portrait
  const [drawer, setDrawer] = useState(false)
  useEffect(() => {
    const dictate = (event: Event) => {
      if (s.chatMode || s.notebook) return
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
    if (s.chatMode) {
      s.chatDrawer = !s.chatDrawer
      refresh()
      return
    }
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
      if (book) return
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
      if (s.chatMode && ![',', 'b'].includes(e.key.toLowerCase())) return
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
  }, [overlay, book])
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
        <button
          style={book ? { display: 'none' } : undefined}
          title="Projects and conversations · Ctrl B"
          onClick={toggle}
        >
          <PanelLeft />
        </button>
        <Mark />
        <b>E.L.Y</b>
        {!s.chatMode && (
          <span className={'connection ' + (!s.online ? 'off' : '')}>
            <i />
            {s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Offline'}
          </span>
        )}
        {!s.chatMode && !s.online && !s.connecting && (
          <button onClick={() => run(connect())}>
            <RefreshCw />
            Reconnect
          </button>
        )}
        <div className="spacer" />
        <div className="modes">
          {['Work', 'Chat'].map((m, i) => (
            <button
              key={m}
              aria-pressed={!book && s.chatMode === !!i}
              className={!book && s.chatMode === !!i ? 'chosen' : ''}
              onClick={() => {
                s.notebook = false
                showBook(false)
                if (s.chatMode === !!i) return
                cancelVoice()
                stop()
                if (pref.unlinked) {
                  const fields = [
                    'hair',
                    'bangs',
                    'ahoge',
                    'locks',
                    'glasses',
                    'pin',
                    'charm',
                    'trim',
                    'outfit',
                    'earrings',
                  ] as const
                  localStorage.setItem(
                    'ely.look.' + s.chatMode,
                    JSON.stringify(Object.fromEntries(fields.map((k) => [k, pref[k]]))),
                  )
                  const target = localStorage.getItem('ely.look.' + !!i)
                  if (target) save(JSON.parse(target))
                }
                s.chatMode = !!i
                setDrawer(false)
                refresh()
                if (s.chatMode && !s.localBusy)
                  void host('dialogueStatus', true).then((v) => {
                    s.dialogueStatus = v
                    refresh()
                  })
                else if (!s.chatMode && !pref.translateDialogue && !s.localBusy)
                  void host('dialogueStatus', false)
              }}
            >
              {m}
              {!i &&
                (s.chatMode || book) &&
                (s.requests.length
                  ? ' • Approval'
                  : s.busy
                    ? ' • Busy'
                    : s.phase === 'Completed'
                      ? ' ✓'
                      : '')}
            </button>
          ))}
          <button
            className={book ? 'chosen' : ''}
            onClick={() => {
              stop()
              cancelVoice()
              mark(true)
              s.notebook = true
              showBook(true)
            }}
          >
            Notebook
          </button>
        </div>
        <Reminders />
        <div className="spacer" />
        {!book && !s.chatMode && (
          <button
            title={pref.transcript ? 'Hide transcript' : 'Show transcript'}
            aria-pressed={pref.transcript}
            onClick={() => save({ transcript: !pref.transcript })}
          >
            <PanelRight />
          </button>
        )}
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
      {opened && (
        <div style={{ display: book ? 'contents' : 'none' }}>
          <Notebook />
        </div>
      )}
      <div style={{ display: s.chatMode && !book ? 'contents' : 'none' }}>
        <Chat />
      </div>
      <div className="body" style={s.chatMode || book ? { display: 'none' } : undefined}>
        {(overlay ? drawer : pref.side) && (
          <>
            {overlay && <div className="shade" onClick={toggle} />}
            <Sidebar
              close={() => {
                if (overlay) setDrawer(false)
              }}
            />
          </>
        )}
        <div
          className={
            'panels' + (pref.transcript ? '' : ' solo') + (s.requests.length ? ' requesting' : '')
          }
        >
          <Companion
            dashboard={
              !pref.transcript &&
              !(overlay ? drawer : pref.side) &&
              !book &&
              !s.chatMode &&
              s.visible &&
              innerWidth >= 790
            }
          />
          {pref.transcript && (
            <>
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
                  <strong>{s.opening?.title || s.title}</strong>
                  <button
                    title="New conversation · Ctrl N"
                    disabled={locked()}
                    onClick={() => fresh()}
                  >
                    <Plus />
                  </button>
                </header>
                <Workspace />
              </section>
            </>
          )}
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

import {useMessengerAlerts} from './messengerAlerts'
import {ImageViewer} from './imageViewer'
import {CodexSections} from './codexSections'
import {now as renderStore} from './store'
import {ThreadTools} from './threadTools'
import {flushSync} from "react-dom"
import {WorkModes,Workplace,TeamDock,TeamNav,WorkplaceCorners,chooseProject} from './workplace'
import { Conversation, LibraryFilter } from './conversations'
import { useDialoguePage } from './language'
import { Notebook, Reminders } from './dashboard'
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
  Globe,
  PictureInPicture2,
  Scan,
  ChartNoAxesColumn,
  Clock,
  CalendarDays,
  AudioWaveform,
  Orbit,
  Activity,
  Folder,
  SquarePen,
  WandSparkles,
  Eye,
  EyeOff,
  BookOpen,
  Sparkles,
  X,
  TriangleAlert,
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
  fetchThreads,
  allProjects,
  groupRows,
  loadGroup,
  sync,
  currentProject,
  readLimits,
  manage,
} from './store'
import { base, Dock, Workspace, CopyButton, Rich } from './workspace'
import { DialogueChoices } from './dialogueChoices'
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
function split(e: React.PointerEvent<HTMLDivElement>, nav = false) {
  if (e.button !== 0 || !e.isPrimary) return
  const handle = e.currentTarget
  const parent = handle.parentElement!
  const vertical = !nav && getComputedStyle(parent).flexDirection === 'column'
  const axis = vertical ? 'clientY' : 'clientX'
  const origin = e[axis]
  const box = parent.getBoundingClientRect()
  const size = vertical ? box.height : box.width
  const start = nav ? box.width : handle.getBoundingClientRect()[vertical?'top':'left'] - box[vertical?'top':'left'] + 0.5
  const id = e.pointerId
  e.preventDefault()
  handle.setPointerCapture(id)
  const move = (p: PointerEvent) => {
    if (p.pointerId !== id) return
    const dest = start + p[axis] - origin
    if(nav) pref.nav = Math.max(160,Math.min(480,innerWidth-60,Math.round(dest)))
    else {
      const edge = Math.min(vertical ? 200 : 230, size * .33)
      pref.split = Math.round(1000 * Math.max(edge, Math.min(size-edge,dest)) / size) / 10
    }
    refresh()
  }
  const done = () => {
    handle.removeEventListener('pointermove',move)
    handle.removeEventListener('lostpointercapture',done)
    save({})
  }
  handle.addEventListener('pointermove',move)
  handle.addEventListener('lostpointercapture',done)
}
function BackgroundSessions() {
  const [runs, setRuns] = useState<Row[]>([])
  const [live, setLive] = useState<Row[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let disposed = false, pending = false
    async function update() {
      if (disposed || pending || document.hidden) return
      pending = true
      const jobs = [host('backgroundRuns').then(rows => {
        if (!disposed) { setRuns(Array.isArray(rows) ? rows : []); setError('') }
      }).catch(() => { if (!disposed) setError('Local session status unavailable') })]
      if (s.online) jobs.push(fetchThreads().then(r => {
        if (!disposed) setLive(r.data.filter((t: Row) => t.status?.type === 'active'))
      }).catch(() => { if (!disposed) setLive([]) }))
      await Promise.allSettled(jobs)
      pending = false
    }
    void update()
    const timer = window.setInterval(update, 10000)
    document.addEventListener('visibilitychange', update)
    return () => { disposed = true; clearInterval(timer); document.removeEventListener('visibilitychange',update) }
  }, [s.online, s.conversationRevision])
  const rows = new Map<string,Row>()
  if (s.busy && s.thread) rows.set(s.thread,{id:s.thread,name:s.title,status:'Running'})
  for (const t of live) if (t.id !== s.thread) rows.set(t.id,{...t,status:'Running'})
  for (const t of runs) if (!rows.has(t.id)) rows.set(t.id,t)
  if (!rows.size && !error) return null
  return <section className="backgroundSessions">
    <strong>Sessions</strong>
    {error && <small>{error}</small>}
    {[...rows.values()].slice(0,6).map(t => {
      const known = s.threads.find(x => x.id === t.id)
      const label = t.name || known?.name || 'CLI ' + t.id.slice(0,8)
      return <details key={t.id}>
        <summary title={label}><span>{label}</span><small>{t.status}</small></summary>
        <code>{t.id}</code>
        {t.updated && <small>Last event {new Date(t.updated).toLocaleString()}</small>}
        <button onClick={() => void navigator.clipboard.writeText(t.id)}>Copy session ID</button>
      </details>
    })}
  </section>
}

function ThreadRow({
  t,
  close,
  archived = false,
}: {
  t: Row
  close: () => void
  archived?: boolean
}) {
  return (
    <Conversation
      title={t.name || t.preview || 'Untitled'}
      disabled={locked() || !s.online}
      selected={s.thread === t.id}
      running={s.thread === t.id ? s.busy : t.status?.type === 'active'}
      archived={archived}
      open={() => {
        run(resume(t.id))
        close()
      }}
      change={(action, name) => manage(t.id, action, name)}
    />
  )
}
function WorkResults({
  query,
  archived,
  close,
}: {
  query: string
  archived: boolean
  close: () => void
}) {
  const [rows, update] = useState<Row[]>([]),
    [cursor, next] = useState<string>(),
    [busy, wait] = useState(true),
    [error, warn] = useState('')
  const [page, load] = useState({ cursor: undefined as string | undefined })
  useEffect(() => {
    let cancelled = false
    wait(true)
    warn('')
    const timer = setTimeout(
      async () => {
        try {
          const result = await fetchThreads(
            { archived, ...(query ? { searchTerm: query } : {}) },
            page.cursor,
          )
          if (cancelled) return
          update((old) => [...new Map([...old, ...result.data].map((t) => [t.id, t])).values()])
          next(result.nextCursor)
        } catch (e) {
          if (!cancelled) warn((e as Error).message || String(e))
        } finally {
          if (!cancelled) wait(false)
        }
      },
      page.cursor ? 0 : 200,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [page, query, archived])
  return (
    <>
      {rows.map((t) => (
        <ThreadRow t={t} key={t.id} close={close} archived={archived} />
      ))}
      {busy ? (
        <p role="status">Loading chats…</p>
      ) : error ? (
        <p role="alert">
          {error}
          <button onClick={() => load({ ...page })}>Retry</button>
        </p>
      ) : cursor ? (
        <button onClick={() => load({ cursor })}>Load more chats</button>
      ) : (
        !rows.length && <p className="muted">No conversations found.</p>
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
        windows.map((w, i) => (
          <div
            className="usageLine"
            key={w.label}
            title={w.reset ? 'Resets ' + w.reset : undefined}
          >
            {i ? <CalendarDays /> : <Clock />}
            <span>{w.label}</span>
            <progress aria-label={w.label + ' remaining'} max={100} value={w.left} />
            <span>{w.left}% left</span>
            {w.reset && <small>Resets {w.reset}</small>}
          </div>
        ))
      ) : (
        <small>Usage unavailable</small>
      )}
    </button>
  )
}
function Sidebar({ close, collapse }: { close: () => void; collapse:()=>void }) {
  const projects = allProjects()
  const [all, showAll] = useState(false)
  const [expanded, expand] = useState(true)
  const [term, search] = useState(''),
    [archived, toggle] = useState(false)
  const [recents, reveal] = useState(true)
  const visible = all
    ? projects
    : projects.filter((p, i) => i < 6 || p.key === currentProject()?.key)
  return (
    <aside>
      <div className="line sideHead">
        <button title="Projects and conversations" aria-expanded="true" onClick={collapse}><PanelLeft/></button>
        <button
          className="outline"
          disabled={locked()}
          onClick={() => {
            search('')
            toggle(false)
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
      </div>
      <CodexSections closeDrawer={close}/>
      <LibraryFilter value={term} set={search} archived={archived} toggle={toggle} />
      <div className="navScroll">
        <BackgroundSessions />
        {archived || term.trim() ? (
          <WorkResults
            key={JSON.stringify([term.trim(), archived, s.online, s.conversationRevision])}
            query={term.trim()}
            archived={archived}
            close={close}
          />
        ) : (
          <>
            <div className="line">
              <button
                className="navTitle"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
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
          disabled={pref.mute || (!pref.workplace&&pref.codexMuted) || (!raw && entry.pending)}
          onClick={() => replay(entry, raw,!pref.workplace)}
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
 const history=pref.workplace?s.team.history:s.history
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
          {!history.length && <p>New lines will appear here.</p>}
          {history
            .slice()
            .reverse()
            .map(
              (entry, i) =>
                (entry.text + ' ' + (entry.spoken || ''))
                  .toLowerCase()
                  .includes(search.toLowerCase()) && (
                  <LogLine key={entry.key} entry={entry} n={history.length - i} />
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
  useEffect(() => {
    const follow = () => {
      set(-1)
      showOriginal('')
    }
    window.addEventListener('steered', follow)
    return () => window.removeEventListener('steered', follow)
  }, [])
  const all = pref.workplace?s.team.history:s.history
  const entry = all[index] || (!pref.workplace && s.current?.kind !== 'Chat' && s.current?.source) || all.at(-1)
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
    !pref.workplace && pref.workPages &&
    shown.length > 520 &&
    !shown.includes('~~~') &&
    !shown.includes(String.fromCharCode(96))
      ? parts(shown, 460)
      : [shown]
  const p = Math.min(page, pages.length - 1)
  const pageText = useDialoguePage(
    entry,
    pages[p] || '',
    !pref.workplace && !s.settings &&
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
  const phase = pref.workplace?(s.speaking&&!s.paused&&(!s.current?.resident||s.current.resident==='Ely')?'Speaking':s.team.phase):status()
  useEffect(() => {
    set(-1)
  }, [all.length, pref.workplace?s.team.id:s.thread])
  return (
    <section className={s.editHud ? 'companion editingHud' : 'companion'}>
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
      <div className="quickHud">
        <button
          title="Edit HUD"
          aria-pressed={s.editHud}
          onClick={() => {
            s.editHud = !s.editHud
            if (s.editHud)
              save({
                hudHidden: false,
                hud: pref.hud === 'Off' ? 'Orbit' : pref.hud,
                miniHud: true,
                avatar: true,
              })
            refresh()
          }}
        >
          <Scan />
        </button>
        <button
          disabled={s.editHud}
          title="Toggle HUD"
          aria-pressed={s.mini ? pref.miniHud : !pref.hudHidden && pref.hud !== 'Off'}
          onClick={() =>
            save(
              s.mini
                ? { miniHud: !pref.miniHud }
                : pref.hud === 'Off'
                  ? { hud: 'Orbit', hudHidden: false }
                  : { hudHidden: !pref.hudHidden },
            )
          }
        >
          <Orbit />
        </button>
        <button
          disabled={s.editHud}
          title="Toggle system panels"
          aria-pressed={pref.resources && !pref.hudHidden && pref.hud !== 'Off'}
          onClick={() =>
            save({
              resources: pref.hudHidden || pref.hud === 'Off' || !pref.resources,
              hudHidden: false,
              hud: pref.hud === 'Off' ? 'Orbit' : pref.hud,
            })
          }
        >
          <ChartNoAxesColumn />
        </button>
      </div>
      <div className="stage">
        {!s.chatMode && !s.notebook && <Avatar live mood={emotion(shown)} phase={phase} />}
        {pref.workplace && !s.mini && <WorkplaceCorners/>}
        <div className="phase">
          <i />
          {phase}
        </div>
      </div>
      {pref.workplace && <TeamNav/>}
      {log && <DialogueLog close={() => openLog(false)} />}
      <div className="dialogue">
        <div id="instrumentDock" />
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
        {!pref.workplace && !s.requests.length && s.choicePrompt && (
          <DialogueChoices key={s.choicePrompt.key} prompt={s.choicePrompt} />
        )}
        <div key={entry?.key} className={'quote ' + (!entry ? 'muted' : '')}>
          {!pref.workplace&&s.opening
            ? 'Opening ' + s.opening.title + '…'
            : subtitle || (shown ? <Rich text={pageText} /> : pref.workplace ? 'Ely will report here. Open Tasks for individual assignments.' : 'Spoken updates will appear here.')}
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
        {pref.workplace ? <footer><button onClick={()=>{s.team.page='Tasks';s.team.inspector='';refresh()}}>View tasks</button><div className="spacer"/>{entry&&<CopyButton text={shown}/>}</footer> : <footer>
          <button
            title="Toggle audio visualizer"
            aria-pressed={pref.visualizer}
            onClick={() => save({ visualizer: !pref.visualizer })}
          >
            <AudioWaveform />
          </button>
          <VoiceToggle codex />
          <button
            title="Replay"
            disabled={!entry || pref.mute || pref.codexMuted || (!raw && !!entry.pending)}
            onClick={() => entry && replay(entry, raw,!pref.workplace)}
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
        </footer>}
      </div>
      {s.voiceNotice && <small role="status">{s.voiceNotice}</small>}
      {pref.workplace?<TeamDock/>:<><Dock/><Usage/></>}
    </section>
  )
}
import {Dayline} from './dayline'
import './refresh.css'
let transitionId=0
function transition(change:()=>void){
  const selected = () => Array.from(document.querySelectorAll('.workModes button')).findIndex(b=>b.matches('.chosen'))
  const before = selected()
  flushSync(()=>{change();renderStore()})
  const delta = selected() - before
  if (!delta) return
  const generation=++transitionId
  requestAnimationFrame(()=>{
  if(generation!==transitionId)return
  const active=document.querySelector<HTMLElement>('.workModes .chosen')
  active?.scrollIntoView({block:'nearest',inline:'nearest'})
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  active?.animate([{backgroundColor:'var(--accent)',color:'var(--bg)'},{backgroundColor:'var(--tint)',color:'var(--accent)'}],{duration:240})
  const groups = ['.body>aside .navScroll,.localNav,.notebook nav,.plannerNav','.companion,.notebook main,.planner article,.localChat>main:not(.onlineChat),.localTools,.houseWorld','.work .log,.teamDock']
  groups.forEach((selector,i)=>{
    for(const panel of document.querySelectorAll<HTMLElement>(selector)){
      if (!panel.offsetWidth) continue
      const from = i===2 ? 'translateY(9px)' : 'translateX('+ (Math.sign(delta)*(i?18:10))+'px)'
      panel.getAnimations().filter(a=>a.id==='workspace-in').forEach(a=>a.cancel())
      panel.animate([{opacity:0,transform:from},{opacity:1,transform:'none'}],
        {id:'workspace-in',duration:220,delay:18*i,easing:'cubic-bezier(.18,.82,.24,1)',fill:'backwards'})
    }
  })
  })
}
function App() {
  useStore()
  useMessengerAlerts()
  const [planner,showPlanner]=useState(false)
  const workplace=pref.workplace&&!s.chatMode&&!s.notebook
  useEffect(() => {
    document.title =
      'E.L.Y · ' + (workplace?'Workplace':s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Disconnected')
  }, [s.online, s.connecting,workplace])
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
      if(pref.workplace){void voiceTyping();return}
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
    if (book) {
      save({ notebookSide: !pref.notebookSide })
      return
    }
    if (s.chatMode) {
      if (pref.webChat) return
      s.chatDrawer = !s.chatDrawer
      refresh()
      return
    }
    if (workplace) return
    if (overlay) {
      setDrawer((v) => !v)
      return
    }
    if (!pref.side&&!workplace) sync()
    save({ side: !pref.side })
  }
  useEffect(() => {
    const size = () => resize((x) => x + 1)
    const key = (e: KeyboardEvent) => {
      if (book && !s.settings && e.ctrlKey && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        if (!e.repeat) toggle()
        return
      }
      if ((book) && !['Escape', 'F11', ','].includes(e.key)) return
      if (e.key === 'F11') {
        e.preventDefault()
        run(host('fullscreen'))
      }
      if (e.key === 'Escape') {
        if (s.editHud && !s.settings) {
          s.editHud = false
          refresh()
          return
        }
        cancelVoice()
        s.settings = false
        if (overlay) setDrawer(false)
        refresh()
      }
      if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='b'&&!s.chatMode&&!workplace&&!s.settings){e.preventDefault();const show=!pref.side&&!pref.transcript;save({side:show,transcript:show});setDrawer(false);return}
      if (!e.ctrlKey || (s.settings && e.key !== ',')) return
      if (s.chatMode && ![',', 'b'].includes(e.key.toLowerCase())) return
      switch (e.key.toLowerCase()) {
        case 'b':
          toggle()
          break
        case 'o':
          if(workplace)void chooseProject();else if (!locked()) run(folder())
          break
        case 'n':
          if(!workplace) fresh()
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
  }, [overlay, book,workplace])
  return (
    <div
      className={
        'app ' + (pref.autoHideTop?'hideTop ':'') + (pref.blackMode?'themed black ':pref.surfaceColor?'themed ':'') +
        (portrait ? 'portrait ' : '') +
        (overlay ? 'overlay ' : '') +
        (!pref.avatar ? 'hiddenFace' : '')
      }
      style={
        {
          '--base':pref.blackMode?'#000':pref.surfaceColor,
          '--accent': pref.accent,
          '--font': pref.font + 'px',
          '--split': pref.split + '%',
          '--nav': pref.nav + 'px',
        } as React.CSSProperties
      }
    >
      <header className="top">
        <div className="edgeZone"><div className="edgePanel"><Mark />
        <button className="launchBrowser" title="Open default browser" onClick={()=>run(host('openBrowser'))}><Globe/></button>
        {s.wake && (
          <button
            title="Stop listening for Hey Ellie"
            onClick={() =>
              run(
                host('wake', false).then(() => {
                  s.wake = false
                  refresh()
                }),
              )
            }
          >
            Mic on
          </button>
        )}
        <b>E.L.Y</b>
        {(
          <span className={'connection ' + (!s.online ? 'off' : '')}>
            <i />
            {s.online ? 'Connected' : s.connecting ? 'Connecting' : 'Offline'}
          </span>
        )}
        {!s.online && !s.connecting && (
          <button onClick={() => run(connect())}>
            <RefreshCw />
            Reconnect
          </button>
        )}
        </div></div><div className="spacer" />
        <div className="edgeZone"><div className="edgePanel"><div className="modes workModes" aria-label="Workspace">
          {['Codex','Workplace','Chat'].map((m, index) => {const i=index>=2?1:0;const active=!book&&(i?s.chatMode:!s.chatMode&&pref.workplace===(index===1));return (
            <button
              key={m}
              aria-pressed={active} disabled={s.editHud&&!active}
              className={active ? 'chosen' : ''}
              onClick={() => transition(() => {
                if(active)return
                setDrawer(false)
                if(!i&&pref.workplace!==(index===1)){cancelVoice();if(!s.current?.codexDialogue)stop();save({workplace:index===1})}
                s.notebook = false
                showBook(false)
                pref.webChat=pref.messenger
                if (s.chatMode === !!i && !i) return
                cancelVoice()
                if(!s.current?.codexDialogue)stop()
                if (pref.unlinked && s.chatMode!==!!i) {
                  const fields = [
                    'hair',
                    'bangs',
                    'renderer', 'bodyType', 'ahoge',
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
                if (s.chatMode && !pref.webChat && !s.localBusy)
                  void host('dialogueStatus', true).then((v) => {
                    s.dialogueStatus = v
                    refresh()
                  })
                else if ((!s.chatMode||pref.webChat) && !pref.translateDialogue && !s.localBusy)
                  void host('dialogueStatus', false)
              })}
            >
              {m}{index===2&&s.messengerDot&&<span aria-label="New starred message" style={{color:"#ff617d",marginLeft:4}}>&#9679;</span>}
              {index===0?(s.requests[0]?.method==='item/tool/requestUserInput'?' \u2022 Question':s.requests.length?' \u2022 Approval':s.busy?' \u2022 Busy':''):index===1?(s.team.jobs.some(j=>j.permission)?' \u2022 Approval':s.team.busy?' \u2022 Busy':''):''}
            </button>
          )})}
          <button
            aria-pressed={book} disabled={s.editHud} className={book ? 'chosen' : ''}
            onClick={() => transition(() => {
              if(!s.current?.codexDialogue)stop()
              cancelVoice()
              mark(true)
              s.notebook = true
              showBook(true)
            })}
          >
            Notebook
          </button>
        </div>

        </div></div><div className="spacer" /><div className="edgeZone"><div className="edgePanel">
        {!workplace && s.notices.length > 0 && (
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
          title="Always-on-top companion"
          aria-pressed={s.mini}
          onClick={() =>
            run(
              host('compact').then((v) => {
                s.mini = !!v
                refresh()
              }),
            )
          }
        >
          <PictureInPicture2 />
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
        </button></div></div>
      </header>
      {s.settings && <Settings />}
      <ImageViewer/>
      <div className="pageTools bookTools" style={s.mini||!(book||s.chatMode&&!pref.webChat)?{display:"contents"}:undefined}>
        {!s.mini && (book||s.chatMode&&!pref.webChat) && <>
        {(!book||!planner)&&<button title={book?'Notebook sidebar \u00b7 Ctrl B':'Conversations'} aria-expanded={book?pref.notebookSide:s.chatDrawer} onClick={toggle}><PanelLeft/></button>}
        {book?<><button aria-pressed={!planner} onClick={()=>showPlanner(false)}>Notes</button><button aria-pressed={planner} onClick={()=>showPlanner(true)}>Dayline</button><div className="spacer"/></>:<strong>Conversations</strong>}
        </>}
        <Reminders visible={book&&!s.mini}/>
      </div>
      {opened && (
        <div style={{ display: book&&!planner ? 'contents' : 'none' }}>
          <Notebook />
        </div>
      )}
      <div style={{ display: s.chatMode && !book ? 'contents' : 'none' }}>
        <Chat />
      </div>
      {workplace&&!s.mini&&<WorkModes/>}
      {book&&planner&&<Dayline/>}
      {workplace&&<Workplace companion={<Companion key="team"/>}/>}
      <div className="body" style={workplace||s.chatMode || book ? { display: 'none' } : undefined}>
        {!workplace && (overlay ? drawer : pref.side) && (
          <>
            {overlay && <div className="shade" onClick={toggle} />}
            <Sidebar collapse={toggle}
              close={() => {
                if (overlay) setDrawer(false)
              }}
            />
          </>
        )}
        <div
          className={
            'panels' +
            (pref.transcript && !s.mini ? '' : ' solo') +
            (s.requests.length ? ' requesting' : '')
          }
        >
          {!workplace&&!s.mini&&<div className="restorePanels">
            {!(overlay?drawer:pref.side)&&<button title="Projects and conversations" aria-expanded="false" onClick={toggle}><PanelLeft/></button>}
            {!pref.transcript&&<button title="Show transcript" onClick={()=>save({transcript:true})}><PanelRight/></button>}
          </div>}
          {!workplace&&<Companion key="codex"/>}
          {!workplace&&pref.transcript && !s.mini && (
            <>
              <div className="grip" onPointerDown={(e) => split(e)}
                role="separator" tabIndex={0} aria-label="Resize panels"
                aria-orientation={portrait ? 'horizontal' : 'vertical'}
                aria-valuenow={pref.split} title="Drag to resize. Double-click for equal panels"
                onDoubleClick={() => save({split:50})}
                onKeyDown={e => {
                  const delta = ['ArrowLeft','ArrowUp'].includes(e.key)?-2:['ArrowRight','ArrowDown'].includes(e.key)?2:0
                  if(delta || e.key==='Enter') {
                    e.preventDefault()
                    save({split:delta?Math.min(95,Math.max(5,pref.split+delta)):50})
                  }
                }} />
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
                  <ThreadTools/>
                  <button title="Hide transcript" onClick={()=>save({transcript:false})}><PanelRight/></button>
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

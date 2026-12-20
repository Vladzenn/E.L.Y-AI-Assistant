import {MusicDock} from './MusicDock'
import { useRef, useState, useEffect, type ReactNode } from 'react'
import {
  Mail, House,
  Users,
  ClipboardList,
  BookOpen,
  Plug,
  ScrollText,
  FolderOpen,
  RefreshCw,
  Send,
  Square,
  Paperclip,
  X,
  Mic,
  Volume2,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import { deliveryMail, type Job, team as t, names, roles, route, pick, free, keyOf } from './team'
import { pref, state as s, save, refresh, now } from './store'
import { host } from './client'
import { ResidentVoice } from './settings'
import { stop, speakResident } from './speech'
import { cancelVoice, voiceTyping } from './dictation'
import { readPasteImage, Rich } from './workspace'
import { Diorama, Roster, Portrait } from './diorama'
import { WorkplaceSound } from './WorkplaceSound'
import './workplace.css'
const pages = ['House', 'Agents', 'Tasks', 'Memory', 'Providers', 'Logs']
const icons = [House, Users, ClipboardList, BookOpen, Plug, ScrollText]
const go = (page: string) => {
  if (page !== 'Activity') t.inspector = ''
  if (page !== 'House' && !t.group) t.select()
  t.page = page
  now()
}
const base = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1)

const model = (agent = '') =>
  pick(t.models, pref.agentModels[agent] || pref.houseModel, pref.houseFree)
const agentKey = (name: string) => JSON.stringify([pref.houseFolder, name])
function setAgentModel(n: string, key: string) {
  save({ agentModels: { ...pref.agentModels, [n]: key } })
}
function closeTalk() {
  t.select()
  go('House')
}

export async function chooseProject() {
  if (t.busy) return
  try {
    const dir = await host('folder')
    if (dir && dir !== pref.houseFolder) {
      save({ houseFolder: dir })
      t.restore(dir)
      refresh()
    }
  } catch (e) {
    t.error = String(e)
    refresh()
  }
}
export function WorkModes() {
  return (
    <div className="projectTools">
      {pref.workplace && (
        <>
          <div className="spacer" />
          <button className="providerLink" onClick={() => go('Providers')}>
            <Plug />
            {t.loading ? 'Connecting…' : model()?.providerID || 'Providers'}
            {pref.houseFree ? ' · Free only' : ''}
          </button>
        </>
      )}
    </div>
  )
}
export function TeamNav() {
  return (
    <div className="houseNav">
      {pages.map((p, i) => {
        const Icon = icons[i]
        return (
          <button
            key={p}
            aria-pressed={t.page === p}
            onClick={() => go(t.page === p ? 'House' : p)}
          >
            <Icon />
            {p}
          </button>
        )
      })}
    </div>
  )
}
function select(n: string) {
  t.select(n)
  go('House')
}
function Activity() {
  const agent = t.inspector
  const jobs = t.jobs.filter((j) => !agent || j.agent === agent)
  const [limit, setLimit] = useState(10)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!t.busy) return
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [t.busy])
  return (
    <>
      {agent && (
        <div className="agentTitle">
          <Portrait i={names.indexOf(agent)} />
          <strong>{agent}</strong>
          <button onClick={() => select(agent)}>Chat</button>
          <button
            onClick={() => {
              t.mode = 'Solo'
              t.worker = agent
              closeTalk()
            }}
          >
            Assign
          </button>
        </div>
      )}
      {!jobs.length && <p>No assignments yet for this project.</p>}
      {jobs.slice(0, limit).map((j, k) => (
        <article key={j.id || k}>
          <strong>
            {j.agent} / {j.status}
          </strong>
          {j.agent === 'Neru' && j.answer && j.status === 'Done' && (
            <button
              disabled={t.busy}
              onClick={() => {
                closeTalk()
                t.mode = 'Solo'
                t.worker = 'Miku'
                t.draft +=
                  (t.draft ? '\n' : '') +
                  'Check these review findings against the original request and fix confirmed issues.\n' +
                  j.task +
                  '\n' +
                  j.answer
                now()
              }}
            >
              Prepare fixes
            </button>
          )}
          <p style={{ whiteSpace: 'pre-wrap' }}>{j.task}</p>
          <small>
            {j.model}{' '}
            {j.start &&
              ' / ' +
                new Date(j.start).toLocaleString() +
                ' / ' +
                Math.floor(((j.end || Date.now()) - j.start) / 1000) +
                's'}{' '}
            {j.tokens != null && ' / ' + j.tokens + ' tokens'}{' '}
            {j.cost != null ? ' / $' + j.cost.toFixed(5) : ' / Cost unknown'}
          </small>
          {!!j.events?.length && (
            <details open={!j.end}>
              <summary>Activity / {j.events.length}</summary>
              {j.events.map((e, i) => (
                <p key={i}>{e}</p>
              ))}
            </details>
          )}
          {!!j.changes?.length && (
            <details>
              <summary>Changed files / {j.changes.length}</summary>
              {j.changes.map((x, i) => (
                <p key={i}>
                  {x.file} / {x.status} (+{x.additions} -{x.deletions})
                </p>
              ))}
            </details>
          )}
          {j.permission && <p>Approval needed / {j.permission.action}</p>}
          {j.answer && <Rich text={j.answer} />}
          {j.id&&['Disconnected','Failed','Stopped'].includes(j.status)&&<CheckAssignment job={j}/>}
          {['Starting', 'Waiting', 'Working'].includes(j.status) && (
            <>
              <p>
                {j.last
                  ? 'Last update ' + new Date(j.last).toLocaleTimeString()
                  : 'Awaiting provider response'}
              </p>
              <button onClick={() => t.cancel(j)}>Stop assignment</button>
            </>
          )}
        </article>
      ))}
      {jobs.length > limit && (
        <button onClick={() => setLimit(limit + 10)}>Load older assignments</button>
      )}
    </>
  )
}
function CheckAssignment({job}:{job:Job}){
  const [checking,check]=useState(false)
  const [lastCheck,checked]=useState('')
  async function reconcile(){
    check(true)
    try{await t.checkDelivery(job);checked('Checked '+new Date().toLocaleTimeString())}
    catch(e){checked('Could not check this session. '+String(e))}
    finally{check(false)}
  }
  return <>
    <button disabled={checking} onClick={reconcile}><RefreshCw/>{checking?'Checking...':'Check status'}</button>
    <small>{lastCheck}</small>
  </>
}
function Delivery({job,files:paths,messages}:{job:Job,files:string[],messages:string[]}){
  const [files,setFiles]=useState<string[]>([])
  const [error,fail]=useState('')
  const [open,expand]=useState(false)
  const folder=pref.houseFolder
  useEffect(()=>{
    if(!open)return
    let stale=false
    setFiles([])
    fail('')
    if(paths.length)void host('workFiles',{folder,paths}).then(result=>{
      if(stale)return
      setFiles(result||[])
      if(!result?.length)fail('Delivered files could not be found on this computer.')
    }).catch(e=>{if(!stale)fail(String(e))})
    return ()=>{stale=true}
  },[folder,open,job.answer])
  return <details className="delivery" onToggle={e=>expand(e.currentTarget.open)}>
    <summary><strong>{job.agent==='Ely'?'E.L.Y':job.agent}</strong>
      <time>{job.end||job.start?new Date((job.end||job.start)!).toLocaleString():''}</time>
      {(!open || !messages.length)&&<b>{messages[0]?.slice(0,160)||paths.map(base).join(', ')}</b>}
    </summary>
    {open&&<>
      {messages.map((message,i)=><p key={i}>{message}</p>)}
      {files.length>0&&<small>Select a file to show it in Explorer</small>}
      {files.map(file=><button key={file} title={file} onClick={()=>void host('openLink',encodeURI(file)).catch(e=>fail(String(e)))}><FolderOpen/>{base(file)}</button>)}
      {error&&<p role="alert">{error}</p>}
    </>}
  </details>
}
function Inbox(){
  const [filter,setFilter]=useState('')
  const mail=t.jobs.filter(job=>job.status==='Done').map(job=>({job,...deliveryMail(job)}))
    .filter(({job,files,messages})=>(files.length||messages.length)&&[job.agent,...messages,...files].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
  return <>
    <input className="inboxSearch" type="search" aria-label="Search inbox" placeholder="Search senders, files or messages" value={filter} onChange={e=>setFilter(e.target.value)}/>
    {!mail.length&&<p>{filter?'No matching deliveries.':'Files and messages sent with DELIVER will appear here.'}</p>}
    {mail.map(item=><Delivery key={item.job.agent+':'+item.job.start+':'+item.job.id} {...item}/>)}
  </>
}
export function WorkplaceCorners(){
  return <>
    <button className="projectPick" disabled={t.busy} aria-label="Choose a project"
      title={pref.houseFolder || 'Choose a project'} onClick={chooseProject}><FolderOpen /></button>
    <button className="mailPick" title="Workplace inbox" aria-pressed={t.page==='Inbox'}
      onClick={()=>go(t.page==='Inbox'?'House':'Inbox')}><Mail /></button>
  </>
}
function Panel() {
  const folder = pref.houseFolder
  switch (t.page) {
    case 'Inbox': return <Inbox/>
    case 'Sound':
      return <WorkplaceSound />
    case 'Agents':
      return (
        <>
          <button
            className={t.group ? 'chosen' : ''}
            onClick={() => {
              closeTalk()
            }}
          >
            Delegate through Ely
          </button>
          {names.map((n, i) => {
            const job = t.jobs.find((j) => j.agent === n)
            return (
              <article key={n}>
                <div className="agentTitle">
                  <Portrait i={i} />
                  <strong>{n}</strong> / {roles[i]}
                </div>
                <label>
                  Work model{' '}
                  <select
                    disabled={t.busy}
                    aria-label={n + ' model'}
                    value={pref.agentModels[n] || ''}
                    onChange={(e) => setAgentModel(n, e.target.value)}
                  >
                    <option value="">Use team model</option>
                    {t.models
                      .filter((m) => !pref.houseFree || free(m))
                      .map((m) => (
                        <option key={keyOf(m)} value={keyOf(m)}>
                          {keyOf(m)}
                        </option>
                      ))}
                  </select>
                </label>
                {i ? <ResidentVoice name={n} /> : <small>Personal chat uses the app voice.</small>}
                <label>
                  Resident notes for this project
                  <textarea
                    disabled={!folder}
                    placeholder={folder ? 'Context for ' + n : 'Choose a project first'}
                    value={pref.agentNotes[agentKey(n)] || ''}
                    onChange={(e) =>
                      save({ agentNotes: { ...pref.agentNotes, [agentKey(n)]: e.target.value } })
                    }
                  />
                </label>
                <p>
                  {job?.status || 'Idle'} {job && ' · ' + job.task.slice(0, 130)}
                </p>
                <button
                  className={!t.group && t.target === n ? 'chosen' : ''}
                  onClick={() => select(n)}
                >
                  Message {n}
                </button>
              </article>
            )
          })}
        </>
      )
    case 'Providers':
      return (
        <>
          <label>
            Personal chat model (all residents)
            <select
              value={pref.personalModel}
              onChange={(e) => save({ personalModel: e.target.value })}
            >
              <option value="">Automatic</option>
              {t.models
                .filter((m) => !pref.houseFree || free(m))
                .map((m) => (
                  <option key={keyOf(m)} value={keyOf(m)}>
                    {keyOf(m)}
                  </option>
                ))}
            </select>
          </label>
          <h3>Team work model</h3>
          <label>
            <input
              type="checkbox"
              checked={pref.houseFree}
              disabled={t.busy}
              onChange={(e) =>
                save({ houseFree: e.target.checked, houseModel: '', agentModels: {} })
              }
            />{' '}
            Free models only
          </label>
          <p>
            Requires a free model ID and zero listed rates. Unknown prices are excluded. Turning
            this off makes paid models selectable. The selected provider receives the assignment and
            shared context.
          </p>
          <button disabled={t.loading || t.busy} onClick={() => t.discover()}>
            <RefreshCw /> Refresh connections
          </button>
          {[...new Set(t.models.map((m) => m.providerID))].sort().map((p) => (
            <details key={p}>
              <summary>
                {p} · {t.models.filter((m) => m.providerID === p).length} models
              </summary>
              {t.models
                .filter((m) => m.providerID === p)
                .map((m) => (
                  <button
                    className={keyOf(m) === pref.houseModel ? 'chosen' : ''}
                    key={keyOf(m)}
                    disabled={t.busy || (pref.houseFree && !free(m))}
                    onClick={() => save({ houseModel: keyOf(m) })}
                  >
                    {m.id} {free(m) ? ' · Free' : ' · Check pricing'}
                  </button>
                ))}
            </details>
          ))}
        </>
      )
    case 'Memory':
      return (
        <>
          <p>
            Project notes are saved locally and included in every Workplace assignment for this
            folder.
          </p>
          <textarea
            disabled={!folder}
            placeholder={
              folder ? 'Add project conventions or shared context…' : 'Choose a project first'
            }
            value={pref.houseMemory[folder] || ''}
            onChange={(e) =>
              save({ houseMemory: { ...pref.houseMemory, [folder]: e.target.value } })
            }
          />
        </>
      )
    default:
      return <Activity key={t.inspector} />
  }
}
export function Workplace({ companion }: { companion: ReactNode }) {
  useEffect(() => {
    t.restore(pref.houseFolder)
    if (!t.models.length) void t.discover()
    else refresh()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !s.settings && (t.page !== 'House' || !t.group)) {
        if (t.page !== 'House') go('House')
        else closeTalk()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])
  const waiting = t.jobs.find((j) => j.permission)
  return (
    <div
      className={
        'houseLayout' +
        (t.expanded && !waiting && !s.mini ? ' expanded' : '') +
        (waiting ? ' pendingApproval' : '') +
        (s.mini ? ' compact' : '')
      }
    >
      {companion}
      {!s.mini && (
        <section className="houseWorld">
          <div className="houseHead">
            <strong className="housePageTitle">{t.page === 'House' ? 'The Estate' : t.page}</strong>
            <div className="spacer" />
            <button
              title="Workplace sound settings"
              onClick={() => go(t.page === 'Sound' ? 'House' : 'Sound')}
            >
              <Volume2 />
            </button>
            {t.page !== 'House' && (
              <button title="Return to house" onClick={() => go('House')}>
                <X />
              </button>
            )}
            <button
              title="Toggle full house"
              onClick={() => {
                t.expanded = !t.expanded
                refresh()
              }}
            >
              {t.expanded ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          <div className="houseViewport" hidden={t.page !== 'House'}>
            <Diorama select={select} close={closeTalk}>
              {!t.group && t.page === 'House' && <TeamDock direct />}
            </Diorama>
            <MusicDock/>
          </div>
          {t.page !== 'House' && (
            <div className="housePanel">
              <Panel />
            </div>
          )}
          <Roster
            select={(n) => {
              t.inspector = n
              go('Activity')
            }}
            close={closeTalk}
          />
        </section>
      )}
    </div>
  )
}
export function TeamDock({ direct = false }: { direct?: boolean }) {
  const j = direct ? undefined : t.jobs.find((x) => x.permission)

  const personal = direct && !t.group
  const locked = personal ? t.pending.has(t.target) : t.busy
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function paste(items: File[]) {
    const files = t.files
    try {
      const paths: string[] =
        items.length && items.every((f) => /^image\/(png|jpeg|gif|webp)$/i.test(f.type))
          ? await Promise.all(items.map(readPasteImage))
          : await host('clipboardFiles', { bitmap: true })
      if (files === t.files && paths?.length) t.files = [...new Set([...files, ...paths])]
    } catch (e) {
      t.error = String(e)
    }
    now()
  }
  if (!direct && !t.group && !j)
    return (
      <button className="backTeam" onClick={closeTalk}>
        <Users /> Delegate through Ely
      </button>
    )
  const chosen = personal ? pick(t.models, pref.personalModel, pref.houseFree) : model()
  const send = async () => {
    if (locked || !chosen || !t.draft.trim()) return
    if (personal) {
      const who = t.target
      const answer = await t.chat(chosen)
      if (
        answer &&
        !t.group &&
        who === t.target &&
        pref.workplace &&
        !s.chatMode &&
        !s.notebook &&
        s.visible &&
        t.page === 'House'
      )
        speakResident(who, answer, true)
      return
    }
    if (!pref.houseFolder) {
      await chooseProject()
      if (!pref.houseFolder) return
    }

    if (!t.group || t.busy) return
    const models: Record<string, NonNullable<typeof chosen>> = {}
    for (const n of t.mode === 'Auto'
      ? names
      : new Set([names[0], ...route(t.mode, t.draft, t.worker)])) {
      const m = model(n)
      if (!m) {
        t.error = 'Model unavailable for ' + n + '. Check Agents.'
        refresh()
        return
      }
      models[n] = m
    }
    await t.send(t.draft, {
      models,
      notes: Object.fromEntries(names.map((n) => [n, pref.agentNotes[agentKey(n)] || ''])),
      model: chosen,
      cwd: pref.houseFolder,
      memory: pref.houseMemory[pref.houseFolder] || '',
      group: t.group,
      target: t.worker,
      mode: t.mode,
      files: t.files,
    })
  }
  return (
    <div className="teamDock">
      {!personal && !j && (
        <div className="dispatch">
          <select
            aria-label="Execution mode"
            value={t.mode}
            onChange={(e) => {
              t.mode = e.target.value
              now()
            }}
          >
            {['Auto', 'Solo', 'Team', 'Parallel review'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {t.mode === 'Solo' ? (
            <select
              aria-label="Worker"
              value={t.worker}
              onChange={(e) => {
                t.worker = e.target.value
                now()
              }}
            >
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          ) : (
            <small>
              {t.coordination ||
                (t.mode === 'Auto'
                  ? 'Ely decides who works'
                  : route(t.mode, t.draft, t.worker).join(
                      t.mode === 'Parallel review' ? ' + ' : ' > ',
                    ))}
            </small>
          )}
        </div>
      )}
      {!chosen && !t.loading && !t.error && (
        <small>Choose an available model in Providers or Agents.</small>
      )}
      {t.error && (
        <div role="alert">
          {t.error}
          <button
            onClick={() => {
              t.error = ''
              refresh()
            }}
          >
            <X />
          </button>
        </div>
      )}
      {j ? (
        <div className="approval">
          <strong>
            {j.agent} · {j.permission?.action}
          </strong>
          <p>{j.permission?.resources?.join(', ')}</p>
          <button onClick={() => t.reply(j, 'reject')}>Deny</button>
          <button onClick={() => t.reply(j, 'once')}>Allow once</button>
        </div>
      ) : (
        <>
          {t.files.map((f) => (
            <button
              key={f}
              disabled={locked}
              onClick={() => {
                t.files = t.files.filter((x) => x !== f)
                refresh()
              }}
            >
              {f.startsWith('data:') ? <img width={36} src={f} /> : base(f)} <X />
            </button>
          ))}
          <textarea
            id="draft"
            placeholder={t.group ? 'Ask Ely to delegate…' : 'Message ' + t.target + '…'}
            value={t.draft}
            disabled={locked}
            onChange={(e) => {
              t.draft = e.target.value
              now()
            }}
            onPaste={(e) => {
              clearTimeout(timer.current)
              const items = Array.from(e.clipboardData.files)
              if (items.length || !e.clipboardData.getData('text/plain')) {
                e.preventDefault()
                void paste(items)
              }
            }}
            onKeyDown={(e) => {
              if (e.ctrlKey && e.key.toLowerCase() === 'v') {
                clearTimeout(timer.current)
                timer.current = window.setTimeout(() => void paste([]), 280)
              }
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send()
              }
            }}
          />
          <div className="teamTools">
            <button
              disabled={locked}
              title="Attach files"
              onClick={async () => {
                const old = t.files
                const files = await host('files')
                if (t.files !== old) return
                if (files) t.files = [...new Set<string>([...t.files, ...files])]
                refresh()
              }}
            >
              <Paperclip />
            </button>

            <select
              aria-label={personal ? 'Personal chat model' : 'Workplace model'}
              disabled={locked || t.loading}
              title={chosen ? keyOf(chosen) : 'Choose model'}
              value={chosen ? keyOf(chosen) : ''}
              onChange={(e) =>
                t.group
                  ? save({ houseModel: e.target.value })
                  : save({ personalModel: e.target.value })
              }
            >
              <option disabled value="">
                {t.loading ? 'Loading…' : 'Choose model'}
              </option>
              {t.models
                .filter((m) => !pref.houseFree || free(m))
                .map((m) => (
                  <option key={keyOf(m)} value={keyOf(m)}>
                    {m.id.startsWith(m.providerID + '/') ? m.id : keyOf(m)}
                  </option>
                ))}
            </select>
            <button title="Dictate" disabled={locked} onClick={voiceTyping}>
              <Mic />
            </button>
            {!personal && t.busy ? (
              <button title="Stop team" onClick={() => t.cancel()}>
                <Square />
              </button>
            ) : (
              <button
                title="Send"
                className="primary"
                disabled={locked || !chosen || !t.draft.trim()}
                onClick={send}
              >
                <Send />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

import {
  Phone, Video, Mic, Maximize2, Minimize2, ExternalLink, X, History,
  UserRound,
  Unlink2,
  Volume2,
  Square,
  ChevronDown,
  RefreshCw,
  ArrowLeft,
  Play,
} from 'lucide-react'
import { savePriority } from './messengerAlerts'
import { VoiceToggle } from './voiceToggle'
import { useMemo,useState, useLayoutEffect, useRef, type ReactNode } from 'react'
import { host, type Row } from './client'
import { Avatar } from './avatar'
import { save,pref, state as s, refresh } from './store'
import { stop, sayMessenger } from './speech'
import { additions, englishLook, type SeenRow } from './messengerLogic'
function local(key: string): Row {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {
    return {}
  }
}
const assignments = 'ely.messenger.assignments'
function presets() {
  return ['ely.cards', 'ely.lookVoice'].flatMap((k, i) =>
    Object.entries(local(k))
      .filter(([, v]) => v && typeof v === 'object')
      .map(([name, v]) => ({
        key: k + ':' + name,
        name,
        kind: i ? 'Outfit & voice' : 'Character',
        look: englishLook(v),
      })),
  )
}
export function Messenger({ switcher }: { switcher: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null)
  const [chat, setChat] = useState({ id: '', name: '', kind: '' })
  const [history, showHistory] = useState<SeenRow[] | null>(null)
  const [detected, setDetected] = useState(false)
  const play = useRef<(source: string) => void>(() => {})
  const [pick, setPick] = useState(false)
  const [bindings, setBindings] = useState(() => local(assignments))
  const [caption, setCaption] = useState('')
  const [notice, warn] = useState('')
  const [call,setCall]=useState({active:false,floating:false})
  const [callPrefs,setOptions]=useState({microphone:'ask',camera:'ask',background:false})
  const [preferences,showCalls]=useState(false)
  const [expanded,expand]=useState(false)
  const callSlot=useRef<HTMLDivElement>(null)
  const docked=call.active&&!call.floating
  const panelOpen=docked||preferences
  useLayoutEffect(()=>{
    let live=true
    const changed=(event:Event)=>{
      const data=(event as CustomEvent).detail
      setCall(data);showCalls(false);expand(false)
    }
    window.addEventListener('messengerCall',changed)
    void host('messengerCallSettings').then(data=>{
      if(live&&data?.options){
        setOptions(data.options)
        setCall({active:data.active,floating:data.floating})
      }
    }).catch(e=>warn(String(e)))
    return ()=>{live=false;window.removeEventListener('messengerCall',changed)}
  },[])
  function configure(value:Partial<typeof callPrefs>){
    void host('setMessengerCalls',{...callPrefs,...value}).then(v=>setOptions(v)).catch(e=>warn(String(e)))
  }
  const [attempt, retry] = useState(0)
  const active = s.chatMode && !s.notebook && !s.settings && s.visible
  const options = useMemo(()=>presets(),[active,pick])
  const direct = chat.kind === 'direct' && !!chat.id && !!chat.name
  const bound = direct && Object.hasOwn(bindings, chat.id) ? bindings[chat.id] : null
  const card = options.find((o) => o.key === bound?.key)
  const read = !!card && !!bound?.read && !pref.mute
  const speaking = !!chat.id && s.current?.messenger === chat.id
  const starred=direct && (chat.id===pref.starredThread || Object.hasOwn(pref.priorityAlerts,chat.id))
  const alert=pref.priorityAlerts[chat.id]
  const [draft,setDraft]=useState<{id:string,text:string}>()
  const phrase=draft?.id===chat.id?draft.text:alert?.text||'Message from '+chat.name
  const [generating,setGenerating]=useState(false)
  async function priority(enabled:boolean){
    const id=chat.id, text=phrase.trim()
    if(!starred||generating||(!text&&enabled))return
    setGenerating(true)
    try{
      if(enabled)await savePriority(id,text)
      save({priorityAlerts:{...pref.priorityAlerts,[id]:{enabled,text:enabled?text:alert?.text||''}}})
      setDraft(undefined)
      warn(enabled?'Voice saved. Plays only outside Chat.':'Priority alerts off.')
    }catch(e){warn(String(e))}
    finally{setGenerating(false)}
  }
  async function star(){
    const current=await host('messengerSnapshot','').catch(()=>null)
    if(!direct || current?.kind!=='direct'||current.id!==chat.id||current.name!==chat.name){warn('Reopen the conversation and try again.');return}
    const alerts={...pref.priorityAlerts}
    if(pref.starredThread && !alerts[pref.starredThread])alerts[pref.starredThread]={enabled:false,text:''}
    if(starred)delete alerts[chat.id]
    else alerts[chat.id]={enabled:false,text:''}
    save({priorityAlerts:alerts,...(starred?(chat.id===pref.starredThread?{starredThread:'',messengerBackground:false}:{}):{})})
  }
  async function past() {
    if (!direct || !card) return
    const r = await host('messengerSnapshot', chat.id).catch(() => null)
    if (r?.kind !== 'direct' || r.id !== chat.id || r.name !== chat.name) {
      warn('Conversation unavailable. Try again.')
      return
    }
    showHistory((r.rows || []).filter((x: SeenRow) => x.text).reverse())
  }
  async function assign(key?: string, read = false) {
    if (!direct) return
    const current = await host('messengerSnapshot', '').catch(() => null)
    if (current?.kind !== 'direct' || current.id !== chat.id || current.name !== chat.name) {
      setPick(false)
      warn('Conversation changed. Please try again.')
      return
    }
    const next = { ...bindings }
    if (key) next[chat.id] = { key, read }
    else delete next[chat.id]
    localStorage.setItem(assignments, JSON.stringify(next))
    setBindings(next)
    setPick(false)
    setCaption('')
    if (s.current?.messenger) stop()
  }
  useLayoutEffect(() => {
    if (!active) return
    const el = slot.current!
    function place() {
      const { left, top, width, height } = el.getBoundingClientRect()
      const px = (n: number) => Math.round(n * devicePixelRatio)
      if (width && height)
        void host('messengerBounds', {
          x: px(left),
          y: px(top),
          w: px(width),
          h: px(height),
        }).catch(() => warn('Could not open Facebook. Try reconnecting.'))
    }
    const observer = new ResizeObserver(place)
    observer.observe(el)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      void host('messengerBounds', null).catch(() => {})
    }
  }, [active, attempt])
  useLayoutEffect(()=>{
    const el=callSlot.current
    if(!active||!docked||!el)return
    function position(){
      const box=el!.getBoundingClientRect()
      const px=(n:number)=>Math.round(n*devicePixelRatio)
      if(box.width&&box.height)void host('messengerCallBounds',{x:px(box.left),y:px(box.top),w:px(box.width),h:px(box.height)}).catch(e=>warn(String(e)))
    }
    const observer=new ResizeObserver(position)
    observer.observe(el)
    window.addEventListener('resize',position)
    return ()=>{observer.disconnect();window.removeEventListener('resize',position)}
  },[active,docked,expanded])
  useLayoutEffect(() => {
    if (!active) {
      setChat({ id: '', name: '', kind: '' })
      setCaption('')
      setPick(false)
      showHistory(null)
      return
    }
    let closed = false,
      timer = 0,
      previous: string[] = [],
      chain = Promise.resolve()

    const seen = new Set<string>()
    const valid = () =>
      !closed &&
      !pref.mute &&
      !document.hidden &&
      s.visible &&
      s.chatMode &&
      pref.messenger &&
      !s.settings &&
      !s.notebook
    function clear() {
      showHistory(null)
      setDetected(false)
      setCaption('')
      setPick(false)
      if (s.current?.messenger) stop()
    }
    play.current = (source) => {
      if (!card || !direct || !valid()) return
      chain = chain
        .then(async () => {
          if (!valid()) return
          const same = async () => {
            const check = await host('messengerSnapshot', '')
            return (
              valid() &&
              check?.kind === 'direct' &&
              check.id === chat.id &&
              check.name === chat.name
            )
          }
          if (!(await same())) return
          setCaption(source)
          warn('')
          sayMessenger(source, chat.id, card.look)
        })
        .catch(() => {
          if (valid()) warn('Could not read this message. Try refreshing Messenger.')
        })
    }
    let first=true
    async function poll() {
      try {
        const r = await host(first?'messengerSnapshot':'messengerPoll', read && valid() ? chat.id : '')
        first=false
        if (closed || r?.unchanged) return
        const id = r?.id || '',
          name = r?.name || '',
          kind = r?.kind || ''
        if (id !== chat.id || name !== chat.name || kind !== chat.kind) {
          clear()
          warn('')
          setChat({ id, name, kind })
          return
        }
        if (kind !== 'direct' || !read || !id || !valid()) {
          previous = []
          return
        }
        const rows: SeenRow[] = r.rows || []
        const fresh = additions(
          previous,
          rows.map((row) => (seen.has(row.key) ? { ...row, text: '' } : row)),
        )
        for (const row of rows) seen.add(row.key)
        while (seen.size > 500) seen.delete(seen.values().next().value!)
        previous = rows.map((r) => r.key)
        setDetected(rows.length > 0)
        if (fresh.length) play.current(fresh.join('\n'))
      } catch {
        if (!closed) {
          clear()
          setChat({ id: '', name: '', kind: '' })
          warn('Conversation unavailable. Reconnect to try again.')
        }
      } finally {
        if (!closed) timer = window.setTimeout(poll, read?800:1500)
      }
    }
    void poll()
    return () => {
      play.current = () => {}
      showHistory(null)
      closed = true
      clearTimeout(timer)
      if (s.current?.messenger) stop()
    }
  }, [active, attempt, chat.id, chat.name, chat.kind, read, card?.key])
  return (
    <main className="onlineChat">
      <div className="localTools">
        {switcher}
        <span className="spacer" />
        {call.floating ? <button onClick={()=>void host('dockMessengerCall')}><Phone/> Dock call</button> :
          !docked && <button aria-pressed={preferences} onClick={()=>{showCalls(!preferences);expand(false)}}><Phone/> Calls</button>}
        <button
          onClick={() => {
            warn('')
            retry((x) => x + 1)
            void host('messengerHome')
          }}
        >
          Reconnect
        </button>
      </div>
      <div className={'onlineBody'+(panelOpen&&expanded?' callWide':'')}>
        <div className="onlineCompanion">
          {panelOpen&&<section className="callPanel" aria-label="Messenger calls">
            <header>
              <Phone/><strong>{docked?'Messenger':'Calls'}</strong>
              <button title={expanded?'Restore panel':'Expand panel'} onClick={()=>expand(!expanded)}>{expanded?<Minimize2/>:<Maximize2/>}</button>
              {docked&&<button title="Pop out call" onClick={()=>void host('floatMessengerCall')}><ExternalLink/></button>}
              <button title={docked?'Close Messenger window':'Close call settings'} onClick={()=>docked?void host('messengerCallClose'):showCalls(false)}><X/></button>
            </header>
            {docked?<div className="callSlot" ref={callSlot}/>:<div className="callPreferences">
              <h3>Voice and video</h3>
              <p>Use the phone or camera in a Messenger conversation to call. Answer incoming calls in Messenger.</p>
              {(['microphone','camera'] as const).map(device=><label key={device}>
                {device==='camera'?<Video/>:<Mic/>}{device==='camera'?'Camera':'Microphone'}
                <select aria-label={device==='camera'?'Camera':'Microphone'} value={callPrefs[device]} onChange={e=>configure({[device]:e.target.value})}>
                  <option value="ask">Ask</option><option value="allow">Allow</option><option value="block">Block</option>
                </select>
              </label>)}
              <label><input type="checkbox" checked={callPrefs.background} onChange={e=>configure({background:e.target.checked})}/> Ring in the background</label>
              <p>Keep Messenger connected while E.L.Y is open. Other Messenger sounds may also play.</p>
              <p>Device changes apply to new requests. End the call to stop active camera or microphone use.</p>
              {notice&&<small role="status">{notice}</small>}
            </div>}
          </section>}
          {history && direct && card ? (
            <div className="messengerPicker">
              <div>
                <button onClick={() => showHistory(null)}>
                  <ArrowLeft />
                  Back
                </button>
                <button onClick={past}>
                  <RefreshCw />
                  Refresh messages
                </button>
              </div>
              <h3>Read past messages</h3>

              <small>
                Scroll Messenger to an older message and refresh. Only incoming messages in view
                appear here.
              </small>
              {!history.length && <p>No incoming text detected in view.</p>}
              {history.map((row, i) => (
                <button
                  key={i}
                  disabled={pref.mute}
                  onClick={() => {
                    stop()
                    showHistory(null)
                    play.current(row.text)
                  }}
                >
                  <Play /> {row.text}
                </button>
              ))}
            </div>
          ) : pick && direct ? (
            <div className="messengerPicker">
              <button onClick={() => setPick(false)}>Back</button>
              <h3>Assign character</h3>
              {options.map((o) => (
                <button key={o.key} onClick={() => assign(o.key)}>
                  {o.name} &middot; {o.kind}
                </button>
              ))}
              {!options.length && <small>Save a character or outfit and voice first.</small>}
              <button
                onClick={() => {
                  s.settingsTab = 'Presets'
                  s.settings = true
                  refresh()
                }}
              >
                Manage presets
              </button>
            </div>
          ) : (
            <>
              <div className="localStage">
                {active && card ? (
                  <Avatar phase={speaking ? 'Speaking' : 'Idle'} appearance={card.look} />
                ) : (
                  <p>
                    {chat.kind === 'group'
                      ? 'Character assignment is disabled in group chats.'
                      : direct
                        ? 'No character assigned'
                        : chat.id
                          ? 'Open chat info to verify this is a one-to-one conversation.'
                          : 'Open a Messenger conversation.'}
                  </p>
                )}
              </div>
              <section className="story messengerCard">
                <header>
                  <div>
                    <small>MESSENGER</small>
                    <b>{chat.name || 'Messenger'}</b>
                  </div>
                  <VoiceToggle />
                </header>
                <div className="mActions">
                <button disabled={!direct||generating} aria-pressed={starred} onClick={star}>
                {starred?'★ Unstar chat':'☆ Star chat'}</button>
                {starred&&<label><input type="checkbox" checked={pref.messengerBackground&&chat.id===pref.starredThread} onChange={e=>save({starredThread:chat.id,messengerBackground:e.target.checked})}/> Background alerts</label>}
                </div>
                {starred&&<div className="messengerAlerts">
                  <label style={{flex:'none'}}><input type="checkbox" disabled={generating} checked={!!alert?.enabled} onChange={e=>void priority(e.target.checked)}/> Turn on priority alerts</label>
                  <input style={{width:'100%'}} aria-label="Priority alert message" maxLength={160} value={phrase} onChange={e=>setDraft({id:chat.id,text:e.target.value})}/>
                  <div>
                    <button disabled={generating||!phrase.trim()} onClick={()=>void priority(true)}>{generating?'Generating...':'Save voice alert'}</button>
                    <button disabled={!alert?.enabled||pref.mute||!pref.messengerVolume} onClick={()=>void savePriority(chat.id,alert!.text).then(data=>host('priorityPreview',{...data,volume:pref.messengerVolume})).catch(e=>warn(String(e)))}>Preview</button>
                  </div>
                  <small>Saved speech plays for new messages only while another tab is selected.</small>
                </div>}
                {starred&&(alert?.enabled||pref.messengerBackground)&&<div className="messengerAlerts">
                 <small role="status">{s.messengerStatus}</small>
                 <div><label>Alert volume<input aria-label="Messenger alert volume" type="range" min={0} max={100} value={pref.messengerVolume} onChange={e=>save({messengerVolume:e.target.valueAsNumber})}/>{pref.messengerVolume}%</label>
                 <button disabled={pref.mute||!pref.messengerVolume} onClick={()=>void host('messengerTest',pref.messengerVolume).catch(e=>warn(String(e)))}>Test chime</button></div>
                 {pref.mute?<button onClick={()=>save({mute:false})}>App muted. Unmute sound</button>:!pref.messengerVolume&&<small>Chime muted. Raise alert volume to enable sound.</small>}
                </div>}
                <div className="mActions">
                  <button
                    disabled={!direct}
                    aria-label={card ? 'Change character' : 'Assign character'}
                    onClick={() => setPick(true)}
                  >
                    <UserRound />
                    <span>{card?.name || 'Assign character'}</span>
                    <ChevronDown />
                  </button>
                  {card && (
                    <button disabled={pref.mute} onClick={past}>
                      <History />
                      Read past messages
                    </button>
                  )}
                  {bound && (
                    <button title="Remove assignment" onClick={() => assign()}>
                      <Unlink2 />
                    </button>
                  )}
                </div>
                {card && (
                  <label className="mRead">
                    <Volume2 />
                    Read new messages
                    <input
                      type="checkbox"
                      checked={!!bound?.read}
                      onChange={(e) => assign(card.key, e.target.checked)}
                    />
                  </label>
                )}
                {speaking && (
                  <button onClick={stop}>
                    <Square />
                    Stop voice
                  </button>
                )}
                <small role="status">
                  {notice ||
                    (card && s.voiceNotice) ||
                    (card && pref.mute
                      ? 'Voice muted'
                      : s.current?.messenger
                        ? s.current.subtitle
                        : caption) ||
                    (read && !detected
                      ? 'No message rows detected. Scroll to the latest messages.'
                      : read
                        ? 'Listening for new messages'
                        : 'Auto-read off')}
                </small>
              </section>
            </>
          )}
        </div>
        <div ref={slot} className="chatViewport">
          Opening Facebook Messenger...
        </div>
      </div>
    </main>
  )
}

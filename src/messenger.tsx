import { useState, useLayoutEffect, useRef, type ReactNode } from 'react'
import { host, type Row } from './client'
import { Avatar } from './avatar'
import { pref, state as s, refresh } from './store'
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
  const [asWritten, setAsWritten] = useState(false)
  const [detected, setDetected] = useState(false)
  const play = useRef<(source: string, original?: boolean) => void>(() => {})
  const [pick, setPick] = useState(false)
  const [bindings, setBindings] = useState(() => local(assignments))
  const [caption, setCaption] = useState('')
  const [notice, warn] = useState('')
  const [attempt, retry] = useState(0)
  const active = s.chatMode && !s.notebook && !s.settings && s.visible
  const options = presets()
  const direct = chat.kind === 'direct' && !!chat.id && !!chat.name
  const bound = direct && Object.hasOwn(bindings, chat.id) ? bindings[chat.id] : null
  const card = options.find((o) => o.key === bound?.key)
  const read = !!card && !!bound?.read && !pref.mute
  const speaking = !!chat.id && s.current?.messenger === chat.id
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
    place()
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      void host('messengerBounds', null).catch(() => {})
    }
  }, [active, attempt])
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

    const seen=new Set<string>()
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
    play.current = (source, original = false) => {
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
          warn(original ? 'Preparing voice…' : 'Translating…')
          const text =
            original || !/[\p{L}]/u.test(source) ? source : await host('messengerEnglish', source)
          if (!(await same())) return
          if (!text?.trim()) throw Error()
          setCaption(text)
          warn('')
          sayMessenger(text, chat.id, card.look)
        })
        .catch(() => {
          if (valid()) warn('Could not prepare speech. Try Read past messages → As written.')
        })
    }
    async function poll() {
      try {
        const r = await host('messengerSnapshot', read && valid() ? chat.id : '')
        if (closed) return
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
        const fresh = additions(previous, rows.map(row=>seen.has(row.key)?{...row,text:''}:row))
        for(const row of rows) seen.add(row.key)
        while(seen.size>500)seen.delete(seen.values().next().value!)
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
        if (!closed) timer = window.setTimeout(poll, 700)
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
      <div className="onlineBody">
        <div className="onlineCompanion">
          {history && direct && card ? (
            <div className="messengerPicker">
              <div>
                <button onClick={() => showHistory(null)}>Back</button>
                <button onClick={past}>Refresh messages</button>
              </div>
              <h3>Read past messages</h3>
              <label>
                <input
                  type="checkbox"
                  checked={asWritten}
                  onChange={(e) => setAsWritten(e.target.checked)}
                />
                As written · skip translation
              </label>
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
                    play.current(row.text, asWritten)
                  }}
                >
                  ▶ {row.text}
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
              <section className="story">
                <b>{chat.name || 'Messenger'}</b>
                {card && <span>{card.name} &middot; English</span>}
                <button disabled={!direct} onClick={() => setPick(true)}>
                  Assign character
                </button>
                {card && (
                  <button disabled={pref.mute} onClick={past}>
                    Read past messages
                  </button>
                )}
                {bound && <button onClick={() => assign()}>Remove assignment</button>}
                {card && (
                  <label>
                    <input
                      type="checkbox"
                      checked={!!bound?.read}
                      onChange={(e) => assign(card.key, e.target.checked)}
                    />
                    Read new messages in English
                  </label>
                )}
                {speaking && <button onClick={stop}>Stop voice</button>}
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
                        ? 'Listening for new incoming messages in this chat.'
                        : 'Speech off')}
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

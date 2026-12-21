import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ExternalLink, Pause, Play, RotateCcw, Square, WandSparkles } from 'lucide-react'
import { Avatar, emotion } from './avatar'
import { host } from './client'
import { pause, replay, stop } from './speech'
import { pref, refresh, save, state as s } from './store'
import { VoiceToggle } from './voiceToggle'

type Reply = { busy: boolean; text: string; path: string; id: string }

export function OnlineChat({ switcher }: { switcher: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null)
  const [thinking, think] = useState(false)
  const [notice, notify] = useState('')
  const [available,ready]=useState(false)
  const [attempt, retry] = useState(0)
  const active = s.chatMode && !s.notebook && !s.settings && s.visible
  const current = s.current?.onlineReply ? s.current : null
  const visible = () => pref.webChat && s.chatMode && !s.notebook && !s.settings && s.visible

  useLayoutEffect(() => {
    if (!active) return
    ready(false)
    const el = slot.current!
    let closed = false
    function place() {
      const { left, top, width, height } = el.getBoundingClientRect()
      const px = (n: number) => Math.round(n * devicePixelRatio)
      if (closed || !width || !height) return
      void host('webChatBounds', { x: px(left), y: px(top), w: px(width), h: px(height) }).catch(
        () => {
          if (!closed) notify('Could not start ChatGPT. Retry or open in browser.')
        },
      )
    }
    const observer = new ResizeObserver(place)
    observer.observe(el)
    window.addEventListener('resize', place)
    return () => {
      closed = true
      observer.disconnect()
      window.removeEventListener('resize', place)
      void host('webChatBounds', null).catch(() => {})
      if (s.current?.onlineReply) stop()
    }
  }, [active, attempt])

  function speak(reply: Reply | null) {
    if (!visible()) return
    if (!reply?.text) {
      notify(reply?.busy ? 'Waiting for ChatGPT…' : 'Open a completed text response to read it aloud.')
      return
    }
    notify('')
    replay({ kind: 'Chat', onlineReply: true, text: reply.text }, true)
  }

  useLayoutEffect(() => {
    if (!active) return
    let closed = false
    let timer = 0
    let generating = ''
    let remaining = 0
    // Only auto-read a response we saw being generated, never a loaded history.
    async function check() {
      const read = !!generating && pref.chatRead && !pref.mute
      const reply: Reply | null = await host('webChatReply', read).catch(() => null)
      if (closed) return
      think(!!reply?.busy)
      ready(!!reply?.id || !!reply?.text)
      if (reply?.busy) {
        if (!generating) {
          notify('')
          if (s.current?.onlineReply) stop()
        }
        generating = reply.path
        remaining = 5
      } else {
        if (read && reply && (reply.path === generating || (generating==='/' && reply.path.startsWith('/c/'))) && pref.chatRead) {
          if(reply.text) { speak(reply); generating='' }
          else if(--remaining<=0) generating=''
        } else generating=''
      }
      timer = window.setTimeout(check, generating ? 450 : 800)
    }
    void check()
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [active, attempt])

  return (
    <main className="onlineChat">
      <div className="localTools">
        {switcher}
        <span className="spacer" />
        <button
          title="Character studio"
          onClick={() => {
            s.settingsTab = 'Appearance'
            s.settings = true
            refresh()
          }}
        >
          <WandSparkles />
        </button>
        <button
          title="Return to ChatGPT home"
          onClick={() => {
            if(s.current?.onlineReply)stop()
            notify('')
            retry((x) => x + 1)
            void host('webChatReload').catch(() => notify('Could not reload ChatGPT.'))
          }}
        >
          <RotateCcw />
        </button>
        <button
          title="Open ChatGPT in your browser"
          onClick={() => void host('openLink', 'https://chatgpt.com/')}
        >
          <ExternalLink />
        </button>
      </div>
      <div className="onlineBody">
        <div className="onlineCompanion">
          <div className="localStage">
            {active && (
              <Avatar
                mood={current ? emotion(current.text) : 'Auto'}
                phase={current ? 'Speaking' : thinking ? 'Thinking' : 'Idle'}
              />
            )}
          </div>
          <section className="story">
            <div>
              <b>E.L.Y</b>
              <span className="spacer" />
              <VoiceToggle />
              {current ? (
                <>
                  <button title={s.paused ? 'Resume voice' : 'Pause voice'} onClick={pause}>
                    {s.paused ? <Play /> : <Pause />}
                  </button>
                  <button title="Stop voice" onClick={stop}>
                    <Square />
                  </button>
                </>
              ) : (
                <button
                  disabled={pref.mute || thinking || !available}
                  title="Read latest reply aloud"
                  onClick={() =>
                    void host('webChatReply', true)
                      .then(speak)
                      .catch(() => notify('Could not read this reply.'))
                  }
                >
                  <Play />
                </button>
              )}
            </div>
            <label>
              <input
                type="checkbox"
                checked={pref.chatRead}
                onChange={(e) => {
                  save({ chatRead: e.target.checked })
                  if (!pref.chatRead && current) stop()
                }}
              />{' '}
              Read replies aloud
            </label>
            <div className="webCaption" role="status">
              {current?.subtitle ||
                notice ||
                s.voiceNotice ||
                (thinking ? 'Thinking…' : 'ChatGPT · Online')}
            </div>
          </section>
        </div>
        <div className="chatViewport" ref={slot}>
          Opening ChatGPT…
        </div>
      </div>
    </main>
  )
}

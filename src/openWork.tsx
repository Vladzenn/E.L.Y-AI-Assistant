import { useLayoutEffect, useRef, useState } from 'react'
import { PanelLeft, RefreshCw, RotateCcw } from 'lucide-react'
import { host } from './client'
import { pref, state as s, save, refresh } from './store'
import { Avatar } from './avatar'
import { stop } from './speech'
import { cancelVoice } from './dictation'

export function WorkModes() {
  const oc = pref.openCode
  const color = oc ? pref.openCodeColor : pref.codexColor || pref.accent
  const set = (value: string) => save(oc ? { openCodeColor: value } : { codexColor: value })
  return (
    <div className="workModes">
      <div className="modes">
        {['Codex', 'OpenCode'].map((name, i) => (
          <button
            key={name}
            className={oc === !!i ? 'chosen' : ''}
            aria-pressed={oc === !!i}
            disabled={s.editHud || s.mini}
            onClick={() => {
              if (oc === !!i) return
              cancelVoice()
              stop()
              save({ openCode: !!i })
            }}
          >
            {name}
            {!i && oc && (s.requests.length ? ' • Approval' : s.busy ? ' • Busy' : '')}
          </button>
        ))}
      </div>
      <label className="workColor" title="Change this Work mode’s accent">
        <input
          aria-label={(oc ? 'OpenCode' : 'Codex') + ' accent'}
          type="color"
          value={color}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button title="Reset mode color" onClick={() => set(oc ? '#bba0ff' : '')}>
        <RotateCcw />
      </button>
      <div className="spacer" />
      {oc && (
        <button
          aria-pressed={pref.openCompanion}
          title="Toggle OpenCode companion"
          onClick={() => save({ openCompanion: !pref.openCompanion })}
        >
          <PanelLeft />
        </button>
      )}
    </div>
  )
}
export function OpenWork() {
  const view = useRef<HTMLDivElement>(null)
  const [attempt, retry] = useState(0),
    [error, warn] = useState(''),
    [phase, status] = useState('Loading')
  const visible = s.visible && !s.settings
  useLayoutEffect(() => {
    if (!visible) return
    let closed = false,
      frame = 0,
      timer = 0,
      last = '',
      started = false
    const fail = (e: unknown) => {
      if (!closed) {
        warn(String(e))
        status('Disconnected')
        void host('openCodeBounds', null).catch(() => {})
      }
    }
    async function poll() {
      if (closed) return
      try {
        const value = await host('openCodeActivity')
        if (closed) return
        if (value === 'Disconnected') throw Error('OpenCode stopped.')
        status(value)
        timer = window.setTimeout(poll, 1800)
      } catch (e) {
        fail(e)
      }
    }
    function place() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (closed) return
        const rect = view.current!.getBoundingClientRect()
        const px = (n: number) => Math.round(n * devicePixelRatio)
        const bounds =
          rect.width && rect.height && !document.querySelector('dialog[open]')
            ? { x: px(rect.left), y: px(rect.top), w: px(rect.width), h: px(rect.height) }
            : null
        const next = JSON.stringify(bounds)
        if (last === next) return
        last = next
        void host('openCodeBounds', bounds)
          .then(() => {
            if (!closed && bounds && !started) {
              started = true
              void poll()
            }
          })
          .catch(fail)
      })
    }
    const ro = new ResizeObserver(place)
    ro.observe(view.current!)
    const mo = new MutationObserver(place)
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
    window.addEventListener('resize', place)
    place()
    return () => {
      closed = true
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener('resize', place)
      void host('openCodeBounds', null).catch(() => {})
    }
  }, [visible, attempt])
  useLayoutEffect(() => {
    void host('openCodeAccent', pref.openCodeColor).catch(() => {})
  }, [pref.openCodeColor, attempt])
  return (
    <div className="body openWork">
      {pref.openCompanion && (
        <section className="ocCompanion">
          {visible && <Avatar phase={phase === 'Ready' ? 'Idle' : phase} />}
          <div className="phase">
            <i />
            {phase}
          </div>
          <button
            className="ocStudio"
            onClick={() => {
              s.settingsTab = 'Appearance'
              s.settings = true
              refresh()
            }}
          >
            Character studio
          </button>
        </section>
      )}
      <section className="ocSurface" ref={view}>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              onClick={() => {
                warn('')
                status('Loading')
                retry(attempt + 1)
              }}
            >
              <RefreshCw /> Retry OpenCode
            </button>
          </>
        ) : (
          <span>Opening OpenCode…</span>
        )}
      </section>
    </div>
  )
}

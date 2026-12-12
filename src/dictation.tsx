import { useState, useRef } from 'react'
import { Mic, Check } from 'lucide-react'
import { host } from './client'
import { pref, save, state as s, refresh, fail, now, canSend, send, run } from './store'
import { pause } from './speech'

const modifiers = ['Ctrl+Alt', 'Ctrl+Shift', 'Alt+Shift', 'Ctrl+Alt+Shift']
const keys = [
  'Space',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  ...Array.from({ length: 11 }, (_, i) => 'F' + (i + 1)),
]
const pretty = (key: string) => key.split('+').join(' + ')

export async function bindDictation(key: string) {
  if (s.binding) return
  s.binding = true
  refresh()
  try {
    await host('dictationKey', key)
    s.activeKey = key
    s.bindingError = ''
    if (pref.dictationKey !== key) save({ dictationKey: key })
  } catch (e) {
    s.bindingError = (e as Error).message
  } finally {
    s.binding = false
    refresh()
  }
}

export async function voiceTyping() {
  if (s.startingVoice) return
  if (s.loading || s.requests.length) {
    fail('Finish the pending request before starting voice typing.')
    return
  }
  s.settings = false
  s.startingVoice = true
  if (s.speaking && !s.paused) pause()
  now()
  try {
    const area = document.getElementById('draft') as HTMLTextAreaElement | null
    if (!area || area.disabled) throw Error('The composer is unavailable.')
    area.focus({ preventScroll: true })
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (document.activeElement !== area || s.requests.length || area.disabled)
      throw Error('Focus the message box and try again.')
    await host('dictate')
  } catch (e) {
    fail(e)
  } finally {
    s.startingVoice = false
    refresh()
  }
}

let cancelled = false
export function cancelVoice() {
  if (!s.talkStage || cancelled) return
  cancelled = true
  s.talkStage = 'Cancelling'
  refresh()
  run(host('cancelTalk'))
}

export async function pushToTalk(source: 'key' | 'button') {
  if (s.talkStage || s.startingVoice) return
  if (!canSend() || !pref.cwd) {
    fail(
      !s.online
        ? 'Reconnect to Codex before speaking.'
        : !pref.cwd
          ? 'Open a project or chat before using push-to-talk.'
          : 'Wait for the current task or approval to finish before speaking.',
    )
    return
  }
  const target = s.thread,
    turn = s.turn,
    folder = pref.cwd
  cancelled = false
  s.settings = false
  s.error = ''
  s.talkStage = 'Starting microphone'
  if (s.speaking && !s.paused) pause()
  now()
  let command = ''
  try {
    command = ((await host('talk', source)) || '').trim()
  } catch (error) {
    if (!cancelled) fail(error)
  } finally {
    s.talkStage = ''
    refresh()
  }
  if (cancelled || !command) return
  if (
    !s.online ||
    s.thread !== target ||
    pref.cwd !== folder ||
    !canSend() ||
    turn !== s.turn ||
    !s.visible
  ) {
    fail('The active chat changed. Voice command discarded.')
    return
  }
  await send(command)
}

export function VoiceStatus() {
  if (!s.talkStage) return null
  return (
    <div className="voiceStatus" role="status">
      <Mic />
      <strong>{s.talkStage}</strong>
      {s.talkStage === 'Listening' && <span>Release to send</span>}
      <button type="button" onClick={cancelVoice}>
        Cancel · Esc
      </button>
    </div>
  )
}

export function Microphone() {
  const pointer = useRef<number | null>(null)
  function release() {
    if (pointer.current === null) return
    pointer.current = null
    if (s.talkStage) run(host('releaseTalk'))
  }
  if (pref.pushToTalk) {
    const title = s.activeKey
      ? 'Hold to speak · ' + pretty(s.activeKey)
      : s.bindingError || 'Hold to speak'
    return (
      <button
        type="button"
        className={
          'microphone holdMic ' +
          (s.talkStage ? 'holding' : '') +
          (s.bindingError && !s.activeKey ? ' keyConflict' : '')
        }
        title={title}
        aria-label="Hold to speak and release to send"
        disabled={s.loading || (s.busy && !s.turn) || !!s.requests.length}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary || s.talkStage || pointer.current !== null) return
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          pointer.current = e.pointerId
          void pushToTalk('button')
        }}
        onPointerUp={(e) => {
          if (e.pointerId === pointer.current) release()
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === pointer.current) {
            pointer.current = null
            cancelVoice()
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.code === 'Space' && !e.repeat && !s.talkStage) {
            e.preventDefault()
            pointer.current = -1
            void pushToTalk('button')
          }
        }}
        onKeyUp={(e) => {
          if (e.code === 'Space' && pointer.current === -1) {
            e.preventDefault()
            release()
          }
        }}
        onBlur={() => {
          if (pointer.current === -1) {
            pointer.current = null
            cancelVoice()
          }
        }}
      >
        <Mic />
      </button>
    )
  }

  const label = s.activeKey
    ? 'Windows voice typing · ' + pretty(s.activeKey)
    : s.bindingError || 'Windows voice typing'
  return (
    <button
      className={s.bindingError && !s.activeKey ? 'microphone keyConflict' : 'microphone'}
      aria-label="Start voice typing"
      title={label}
      disabled={s.loading || !!s.requests.length || s.startingVoice}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => void voiceTyping()}
    >
      <Mic />
    </button>
  )
}
export function DictationSettings() {
  const initial = pref.dictationKey || 'Ctrl+Alt+Space'
  const [mods, setMods] = useState(initial.slice(0, initial.lastIndexOf('+')))
  const [key, setKey] = useState(initial.split('+').at(-1)!)
  const value = mods + '+' + key
  return (
    <section className="dictation">
      <div className="dictationTitle">
        <Mic />
        Online voice typing
      </div>
      <label>
        Input mode
        <select
          aria-label="Voice input mode"
          disabled={!!s.talkStage}
          value={pref.pushToTalk ? 'hold' : 'edit'}
          onChange={(e) => save({ pushToTalk: e.target.value === 'hold' })}
        >
          <option value="hold">Hold to talk · Send on release</option>
          <option value="edit">Dictate · Edit before sending</option>
        </select>
      </label>
      <p>
        Windows sends speech to Microsoft for transcription.{' '}
        {pref.pushToTalk
          ? 'Hold the shortcut or microphone, wait for Listening, then speak. Release to send only your voice command. Esc cancels.'
          : 'Review and edit the text in your message before sending.'}
      </p>
      <div className="keyControls">
        <select
          aria-label="Shortcut modifiers"
          value={mods}
          onChange={(e) => setMods(e.target.value)}
        >
          {modifiers.map((m) => (
            <option key={m} value={m}>
              {pretty(m)}
            </option>
          ))}
        </select>
        <span>+</span>
        <select aria-label="Shortcut key" value={key} onChange={(e) => setKey(e.target.value)}>
          {keys.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          className="outline"
          disabled={s.binding || (s.activeKey === value && !s.bindingError)}
          onClick={() => void bindDictation(value)}
        >
          {s.activeKey === value && !s.bindingError ? (
            <>
              <Check />
              Saved
            </>
          ) : (
            'Apply'
          )}
        </button>
      </div>
      <div className="line">
        <span>
          {s.activeKey ? 'Global shortcut · ' + pretty(s.activeKey) : 'Global shortcut off'}
        </span>
        {pref.dictationKey && (
          <button disabled={s.binding} onClick={() => void bindDictation('')}>
            Disable
          </button>
        )}
      </div>
      {s.bindingError && (
        <p role="alert" className="warn">
          {s.bindingError}
        </p>
      )}
    </section>
  )
}

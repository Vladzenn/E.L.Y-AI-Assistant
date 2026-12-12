import { useState } from 'react'
import { Mic, Check } from 'lucide-react'
import { host } from './client'
import { pref, save, state as s, refresh, fail, now } from './store'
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

export function Microphone() {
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
      <p>
        Windows sends speech to Microsoft for transcription. Review and edit the text in your message
        before sending.
      </p>
      <div className="keyControls">
        <select aria-label="Shortcut modifiers" value={mods} onChange={(e) => setMods(e.target.value)}>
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
        <span>{s.activeKey ? 'Global shortcut · ' + pretty(s.activeKey) : 'Global shortcut off'}</span>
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

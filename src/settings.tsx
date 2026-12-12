import { clothes, cuts } from './wardrobe'
import { personalities, persona } from './identity'
import { Avatar } from './avatar'
import { DictationSettings } from './dictation'
import { useState } from 'react'
import { X, Play, Square, FolderOpen, Trash2, RefreshCw } from 'lucide-react'
import { pref, save, state as s, refresh, run, folder, fresh, locked, readLimits } from './store'
import { host, rpc } from './client'
import { stop, replay, volume } from './speech'
export function Select({
  name,
  value,
  options,
  set,
}: {
  name: string
  value: string
  options: string[][]
  set: (v: string) => void
}) {
  return (
    <label>
      {name}
      <select aria-label={name} value={value} onChange={(e) => set(e.target.value)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t || v}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Range({
  name,
  field,
  min,
  max,
}: {
  name: string
  field: keyof typeof pref
  min: number
  max: number
}) {
  return (
    <label>
      {name}
      <span>
        <input
          type="range"
          min={min}
          max={max}
          value={Number(pref[field])}
          onChange={(e) =>
            field === 'volume' ? volume(+e.target.value) : save({ [field]: +e.target.value })
          }
        />
        <output>{Number(pref[field])}</output>
      </span>
    </label>
  )
}
export function Check({
  name,
  value,
  set,
}: {
  name: string
  value: boolean
  set: (v: boolean) => void
}) {
  return (
    <label>
      {name}
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
    </label>
  )
}
function Voice() {
  return (
    <>
      <DictationSettings />
      <h3>Text to speech</h3>
      <Select
        name="Engine"
        value={pref.engine}
        options={[
          ['Windows', 'Windows · SAPI'],
          ['Kokoro', 'Kokoro · local CPU'],
          ['Piper', 'Piper · local'],
        ]}
        set={(v) => {
          stop()
          save({ engine: v })
        }}
      />
      {pref.engine === 'Kokoro' ? (
        <Select
          name="Voice"
          value={pref.kokoro}
          options={[
            ['af_heart', 'Heart · US'],
            ['af_bella', 'Bella · US'],
            ['bf_emma', 'Emma · UK'],
          ]}
          set={(kokoro) => {
            stop()
            save({ kokoro })
          }}
        />
      ) : pref.engine === 'Windows' ? (
        <Select
          name="Voice"
          value={pref.voice}
          options={
            s.voices.length
              ? s.voices.map((v) => [v.name, v.name + ' · ' + v.language])
              : [['', 'No Windows voices']]
          }
          set={(v) => {
            stop()
            save({ voice: v })
          }}
        />
      ) : (
        <>
          {(['piper', 'onnx'] as const).map((k) => (
            <button
              key={k}
              title={pref[k]}
              onClick={() =>
                run(
                  host('files').then((x) => {
                    if (x?.[0]) save({ [k]: x[0] })
                  }),
                )
              }
            >
              <FolderOpen />
              <span>
                {pref[k] || (k === 'piper' ? 'Choose trusted piper.exe' : 'Select .onnx voice')}
              </span>
            </button>
          ))}
        </>
      )}
      <Range name="Volume" field="volume" min={0} max={100} />
      <Range name="Rate" field="rate" min={-6} max={6} />
      {pref.engine === 'Windows' && <Range name="Pitch (%)" field="pitch" min={-25} max={25} />}
      <div>
        <button
          className="outline"
          disabled={pref.mute}
          onClick={() =>
            replay({
              text: 'Hello, I’m E.L.Y. I’m ready to help with your project.',
              kind: 'Preview',
            })
          }
        >
          <Play />
          Preview
        </button>{' '}
        <button onClick={stop}>
          <Square />
          Stop
        </button>
      </div>
      <Check
        name="Mute speech"
        value={pref.mute}
        set={(mute) => {
          stop()
          save({ mute })
        }}
      />
      <Check
        name="Automatic playback"
        value={pref.auto}
        set={(auto) => {
          stop()
          save({ auto })
        }}
      />
      <h3>Personality</h3>
      <Personality />
      <Check
        name="Local remarks during long tasks"
        value={pref.reactions}
        set={(reactions) => save({ reactions })}
      />
      <Check
        name="Focus · skip remarks and progress"
        value={pref.focus}
        set={(focus) => {
          stop()
          save({ focus })
        }}
      />
      <h3>Speak automatically</h3>
      {Object.entries(pref.categories).map(([k, v]) => (
        <Check
          key={k}
          name={k === 'Final' ? 'Final answers' : k}
          value={v}
          set={(b) => save({ categories: { ...pref.categories, [k]: b } })}
        />
      ))}
    </>
  )
}
function Personality() {
  return (
    <>
      {' '}
      <Select
        name="Personality"
        value={pref.personality}
        options={Object.entries(personalities).map(([key, p]) => [key, p.title])}
        set={(personality) => save({ personality })}
      />
      <div className="sampleLine">{persona(pref.personality).lines[0]}</div>
      <small>
        Local dialogue - {s.dialogueStatus}. New lines and replays use this voice. Neutral keeps the
        original.
      </small>
    </>
  )
}
function Appearance() {
  return (
    <>
      <Check name="Show avatar" value={pref.avatar} set={(avatar) => save({ avatar })} />
      {pref.avatar && (
        <div className="wardrobe">
          <div className="avatarPreview">
            <Avatar phase="Idle" />
          </div>
          <div>
            <Select
              name="Hair"
              value={pref.hair}
              options={cuts.map((x) => [x])}
              set={(hair) => save({ hair })}
            />
            <Select
              name="Glasses"
              value={pref.glasses}
              options={[['Round'], ['Square'], ['Cat-eye'], ['None']]}
              set={(glasses) => save({ glasses })}
            />
            <Select
              name="Clothing"
              value={pref.outfit}
              options={clothes}
              set={(outfit) => save({ outfit })}
            />
            <Select
              name="Earrings"
              value={pref.earrings}
              options={[['Drops'], ['Hoops'], ['None']]}
              set={(earrings) => save({ earrings })}
            />

            <Select
              name="Hair clip"
              value={pref.pin}
              options={[['Star'], ['Bunny'], ['Cross'], ['None']]}
              set={(pin) => save({ pin })}
            />
            <Select
              name="Charm"
              value={pref.charm}
              options={[['Star'], ['Heart'], ['Moon'], ['None']]}
              set={(charm) => save({ charm })}
            />
            <Select
              name="Trim"
              value={pref.trim}
              options={[['Sakura'], ['Honey'], ['Mint'], ['Lilac'], ['Monochrome']]}
              set={(trim) => save({ trim })}
            />
          </div>
        </div>
      )}
      <Personality />
      <h3>Animation and display</h3>
      <Select
        name="Renderer"
        value={pref.renderer}
        options={[['Vector'], ['ASCII']]}
        set={(renderer) => save({ renderer })}
      />
      <Range field="zoom" name="Avatar size (%)" min={55} max={115} />
      <Range field="motion" name="Animation · 0 for still" min={0} max={100} />
      <h3>Workspace</h3>{' '}
      <Select
        name="Layout"
        value={pref.layout}
        options={[['Auto'], ['Landscape'], ['Portrait']]}
        set={(layout) => save({ layout })}
      />
      <label>
        Accent
        <input
          type="color"
          value={pref.accent}
          onChange={(e) => save({ accent: e.target.value })}
        />
      </label>
      <Range field="font" name="Text size" min={12} max={22} />
      <Range field="nav" name="Sidebar width" min={190} max={360} />
      <Range field="split" name="Companion panel (%)" min={25} max={58} />
    </>
  )
}
function Codex() {
  return (
    <>
      <label>
        ChatGPT<strong>{s.online ? s.plan || 'Connected' : 'Disconnected'}</strong>
      </label>
      <p className="muted">
        {pref.model} · {pref.effort} · {pref.speed || 'Standard'}
      </p>

      {s.notices.length > 0 && (
        <section className="notices">
          <h3>Configuration notices</h3>
          {s.notices.map((n, i) => (
            <div key={i}>
              <p>{n.summary}</p>
              {n.details && <p>{n.details}</p>}
              {n.path && <small>{n.path}</small>}
            </div>
          ))}
        </section>
      )}
      <h3>Permissions for new and resumed conversations</h3>
      <Select
        name="Sandbox"
        value={pref.sandbox}
        options={[
          ['', 'Use Codex configuration'],
          ['read-only', 'Read only'],
          ['workspace-write', 'Workspace write'],
        ]}
        set={(sandbox) => save({ sandbox })}
      />
      <Select
        name="Approvals"
        value={pref.approval}
        options={[
          ['', 'Use Codex configuration'],
          ['on-request', 'On request'],
          ['untrusted', 'Untrusted commands'],
        ]}
        set={(approval) => save({ approval })}
      />
      {s.thread && (
        <>
          <p>Current session · {s.policy}</p>
          <button
            className="outline"
            disabled={locked()}
            onClick={() => {
              run(rpc('thread/compact/start', { threadId: s.thread }))
              s.settings = false
              refresh()
            }}
          >
            Compact context
          </button>
        </>
      )}
      <h3>Usage limits</h3>
      {s.limits?.primary || s.limits?.secondary ? (
        [s.limits.primary, s.limits.secondary].filter(Boolean).map((w, i) => (
          <div key={i}>
            <label>
              {w.windowDurationMins
                ? w.windowDurationMins / 60 + ' h'
                : i
                  ? 'Secondary'
                  : 'Primary'}
              <span>{w.usedPercent}% used</span>
            </label>
            <progress value={w.usedPercent} max="100" />
            {w.resetsAt && (
              <p className="muted">Resets {new Date(w.resetsAt * 1000).toLocaleString()}</p>
            )}
          </div>
        ))
      ) : (
        <p className="muted">No limits reported by Codex.</p>
      )}
      <button disabled={!s.online} onClick={() => run(readLimits())}>
        <RefreshCw />
        Refresh limits
      </button>
    </>
  )
}
function Projects() {
  return (
    <>
      <button className="outline" disabled={locked()} onClick={() => run(folder())}>
        <FolderOpen />
        Choose project
      </button>
      {pref.projects.map((p) => (
        <div className="line" key={p}>
          <button
            className={p === pref.cwd ? 'chosen' : ''}
            title={p}
            disabled={locked()}
            onClick={() => {
              fresh(p)
              s.settings = false
              refresh()
            }}
          >
            <span>{p}</span>
          </button>
          <button
            title="Forget folder"
            disabled={locked()}
            onClick={() => {
              if (p === pref.cwd) fresh('')
              save({ projects: pref.projects.filter((x) => x !== p) })
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <h3>Keyboard shortcuts</h3>
      <Check
        name="Send with Enter"
        value={pref.sendEnter}
        set={(sendEnter) => save({ sendEnter })}
      />
      {Object.entries({
        'Send message': 'Ctrl Enter',
        'Line break': 'Shift Enter',
        'New conversation': 'Ctrl N',
        'Open project': 'Ctrl O',
        'Focus composer': 'Ctrl L',
        'Toggle sidebar': 'Ctrl B',
        Settings: 'Ctrl ,',
        Fullscreen: 'F11',
      }).map(([k, v]) => (
        <label key={k}>
          {k}
          <kbd>{v}</kbd>
        </label>
      ))}
    </>
  )
}
export function Settings() {
  const [tab, set] = useState(s.settingsTab)
  const close = () => {
    s.settings = false
    refresh()
  }
  return (
    <div className="shade modal" onClick={close}>
      <section
        className={tab === 'Appearance' ? 'settings dressingRoom' : 'settings'}
        role="dialog"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <strong>{tab === 'Appearance' ? 'Character studio' : 'Settings'}</strong>
          <button title="Close settings" onClick={close}>
            <X />
          </button>
        </header>
        <nav>
          {['Voice', 'Appearance', 'Codex', 'Projects & keys'].map((k) => (
            <button key={k} className={tab === k ? 'chosen' : ''} onClick={() => set(k)}>
              {k}
            </button>
          ))}
        </nav>
        <div key={tab} className="options">
          {tab === 'Voice' ? (
            <Voice />
          ) : tab === 'Appearance' ? (
            <Appearance />
          ) : tab === 'Codex' ? (
            <Codex />
          ) : (
            <Projects />
          )}
          {s.error && <p className="warn">{s.error}</p>}
        </div>
      </section>
    </div>
  )
}

import { renderers, noses, portraitDefaults } from './renderStyles'
import { workDirection, levels } from './tone'
import { download, style, NameFields } from './chat'
import { checkedLine } from './filter'
import { clothes, cuts } from './wardrobe'
import { personalities, persona } from './identity'
import { Avatar } from './avatar'
import { DictationSettings } from './dictation'
import { useState } from 'react'
import { X, Play, Square, FolderOpen, Trash2, RefreshCw } from 'lucide-react'
import {
  cancelResume,
  pref,
  save,
  state as s,
  refresh,
  run,
  folder,
  fresh,
  locked,
  readLimits,
} from './store'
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
      <small>Japanese voices translate locally for speech. Subtitles stay in English.</small>
      <Select
        name="Engine"
        value={pref.engine}
        options={[
          ['Windows', 'Windows · SAPI'],
          ['Kokoro', 'Kokoro · local CPU'],
          ['Piper', 'Piper · local'],
          ['Voicevox', 'VOICEVOX · local Japanese'],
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
            ['ely_hina', 'Hina · Genki'],
            ['ely_mio', 'Mio · Soft-spoken'],
            ['ely_rin', 'Rin · Tsundere'],
            ['ely_yuki', 'Yuki · Kuudere'],
            ['ely_sora', 'Sora · Idol'],
            ['ely_rei', 'Rei · Ojou-sama'],
            ['af_heart', 'Heart · US'],
            ['af_bella', 'Bella · US'],
            ...['jf_alpha', 'jf_gongitsune', 'jf_nezumi', 'jf_tebukuro', 'jm_kumo'].map(
              (v): [string, string] => [v, v.slice(3) + ' · Japanese'],
            ),
            ['af_alloy', 'Alloy · US'],
            ['af_aoede', 'Aoede · US'],
            ['af_jessica', 'Jessica · US'],
            ['af_kore', 'Kore · US'],
            ['af_nicole', 'Nicole · US'],
            ['af_nova', 'Nova · US'],
            ['af_river', 'River · US'],
            ['af_sarah', 'Sarah · US'],
            ['af_sky', 'Sky · US'],
            ['bf_alice', 'Alice · UK'],
            ['bf_emma', 'Emma · UK'],
            ['bf_isabella', 'Isabella · UK'],
            ['bf_lily', 'Lily · UK'],
          ]}
          set={(kokoro) => {
            stop()
            save({ kokoro })
          }}
        />
      ) : pref.engine === 'Voicevox' ? (
        <>
          <label>
            Speaker style ID
            <input
              type="number"
              min="0"
              value={pref.voicevox}
              onChange={(e) => {
                stop()
                save({ voicevox: +e.target.value })
              }}
            />
          </label>
          <small>Start VOICEVOX locally on port 50021.</small>
        </>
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
              text:
                pref.engine === 'Kokoro' && pref.kokoro.startsWith('ely_')
                  ? 'Hey, there you are! I was just about to start without you. Ready for our next adventure?'
                  : 'Hello, I’m E.L.Y. I’m ready to help with your project.',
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
      <Check
        name="Read local Chat replies aloud"
        value={pref.chatRead}
        set={(chatRead) => {
          stop()
          save({ chatRead })
        }}
      />
      <h3>Personality</h3>
      <Personality />

      <Check
        name="Focus · skip progress speech"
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
      <small>
        Local dialogue - {s.dialogueStatus}. Replay uses the displayed text. Neutral keeps the
        original.
      </small>
    </>
  )
}
const outfitKeys = [
  ...(Object.keys(portraitDefaults) as (keyof typeof portraitDefaults)[]),
  'exaggeration',
  'faceShape',
  'iris',
  'expression',
  'hair',
  'glasses',
  'pin',
  'trim',
  'charm',
  'earrings',
  'bangs',
  'locks',
  'ahoge',
  'outfit',
  'accent',
  'chatPersona',
  'personality',
  'customStyle',
  'intensity',
  'chatIntensity',
  'voice',
  'engine',
  'pitch',
  'rate',
  'kokoro',
] as const
const card = () => Object.fromEntries(outfitKeys.map((k) => [k, pref[k]]))
function Cards() {
  const [cards, set] = useState<Record<string, ReturnType<typeof card>>>(() =>
    JSON.parse(localStorage.getItem('ely.cards') || '{}'),
  )
  const [title, name] = useState('')
  const [undo, back] = useState([card()])
  const [redo, next] = useState<ReturnType<typeof card>[]>([])
  const change = (v: ReturnType<typeof card>) => {
    back([...undo.slice(-18), card()])
    next([])
    save(v)
  }
  const remember = () => {
    if (title.trim()) {
      const v = { ...cards, [title]: card() }
      set(v)
      localStorage.setItem('ely.cards', JSON.stringify(v))
      name('')
    }
  }
  const random = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
  return (
    <>
      <div>
        <button
          onClick={() =>
            change({
              hair: 'Long straight',
              bangs: 'Wispy',
              locks: 'Long',
              ahoge: 'Curl',
              outfit: 'Cloud hoodie',
              trim: 'Monochrome',
              charm: 'None',
              pin: 'Bunny',
              glasses: 'Round',
            })
          }
        >
          Moonlight
        </button>
        <button
          onClick={() =>
            change({
              hair: 'Bob',
              bangs: 'Wispy',
              locks: 'None',
              ahoge: 'None',
              outfit: 'Ribbed pullover',
              pin: 'Bunny',
            })
          }
        >
          Library
        </button>
        <button
          onClick={() =>
            change({
              hair: 'Ponytail',
              bangs: 'Swept',
              locks: 'Short',
              ahoge: 'Double',
              outfit: 'Ribbon blazer',
            })
          }
        >
          Academy
        </button>
        <button
          onClick={() =>
            change({
              outfit: random(clothes)[0],
              hair: random(cuts),
              bangs: random(['Blunt', 'Swept', 'Wispy', 'Curtain']),
            })
          }
        >
          Shuffle
        </button>
        <button
          disabled={!undo.length}
          onClick={() => {
            next([...redo, card()])
            save(undo.at(-1)!)
            back(undo.slice(0, -1))
          }}
        >
          Undo
        </button>
        <button
          disabled={!redo.length}
          onClick={() => {
            back([...undo, card()])
            save(redo.at(-1)!)
            next(redo.slice(0, -1))
          }}
        >
          Redo
        </button>
      </div>
      <details>
        <summary>Character cards</summary>
        <input
          placeholder="Preset name"
          value={title}
          onChange={(e) => name(e.target.value)}
          maxLength={36}
        />
        <button disabled={!title.trim()} onClick={remember}>
          Save preset
        </button>
        <button onClick={() => download('E.L.Y', card())}>Export</button>
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              const data = {
                faceShape: 'Classic',
                exaggeration: 1,
                ...portraitDefaults,
                ...JSON.parse(await f.text()),
              }
              if (
                !outfitKeys.every((k) => typeof data[k] === typeof pref[k]) ||
                !/^#[0-9a-f]{6}$/i.test(data.accent) ||
                ![1, 2, 3].includes(data.exaggeration) ||
                !noses.includes(data.nose) ||
                !renderers.some(([key]) => key === data.renderer) ||
                data.noseSize < 50 ||
                data.noseSize > 160 ||
                Math.abs(data.noseY) > 12 ||
                data.noseOpacity < 0 ||
                data.noseOpacity > 100 ||
                data.noseShadow < 0 ||
                data.noseShadow > 100
              )
                throw Error()
              change(Object.fromEntries(outfitKeys.map((k) => [k, data[k]])))
            } catch {
              alert('Invalid E.L.Y character card')
            }
          }}
        />
        {Object.entries(cards).map(([k, v]) => (
          <div key={k}>
            <button onClick={() => change(v)}>{k}</button>
            <button
              onClick={() => {
                const data = { ...cards }
                delete data[k]
                set(data)
                localStorage.setItem('ely.cards', JSON.stringify(data))
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </details>
    </>
  )
}
function Studio() {
  const [source, type] = useState("I'll check the personality prompts and leave the code as it is.")
  const [output, show] = useState(''),
    [running, start] = useState(false)
  const [info, details] = useState('')
  const ready = async () => {
    s.dialogueStatus = await host('dialogueStatus', true)
    refresh()
  }
  async function test() {
    start(true)
    try {
      await ready()
      const begin = performance.now()
      const p = persona(pref.personality)
      const text = await host('rewrite', {
        style: style(pref.personality),
        text: source,
        context: workDirection(
          pref.personality,
          p.title,
          pref.nickname || pref.name || 'Anon',
          pref.intensity,
          pref.exaggeration,
        ),
      })
      const validated = checkedLine(source, text || '')
      show(
        text
          ? validated +
              ' · ' +
              Math.round(performance.now() - begin) +
              ' ms · ' +
              (validated === source ? 'Original retained' : 'Accepted')
          : s.dialogueStatus,
      )
    } catch (e) {
      show(String(e))
    } finally {
      start(false)
    }
  }
  return (
    <>
      <Check
        name="Independent outfits per mode"
        value={pref.unlinked}
        set={(unlinked) => save({ unlinked })}
      />
      <Check
        name="Paginate long Work dialogue"
        value={pref.workPages}
        set={(workPages) => save({ workPages })}
      />
      <Check
        name="Auto advance dialogue pages"
        value={pref.autoPage}
        set={(autoPage) => save({ autoPage })}
      />
      <h3>Character voice</h3>
      <Check
        name="Share personality across Work and Chat"
        value={pref.linkPersona}
        set={(linkPersona) => save({ linkPersona })}
      />
      <Select
        name="Chat character"
        value={pref.chatPersona}
        options={Object.entries(personalities).map(([k, v]) => [k, v.title])}
        set={(chatPersona) => save({ chatPersona })}
      />
      <Range field="intensity" name="Work intensity" min={0} max={100} />
      <Range field="chatIntensity" name="Chat intensity" min={0} max={100} />
      <h3>Custom personality</h3>
      <small>
        Select Custom in either mode. Describe the backstory, humor, mannerisms and emotional
        reactions.
      </small>
      <textarea
        rows={4}
        aria-label="Character description"
        value={pref.customStyle}
        maxLength={1100}
        onChange={(e) => save({ customStyle: e.target.value })}
      />
      <details>
        <summary>Personality playground</summary>
        <p>{style(pref.personality)}</p>
        <textarea value={source} maxLength={900} onChange={(e) => type(e.target.value)} />
        <button disabled={running || !source || pref.personality === 'Neutral'} onClick={test}>
          {running ? 'Testing…' : 'Try Work personality'}
        </button>
        <p>{output}</p>
      </details>
      <h3>Local inference · this session</h3>
      <small>{s.localModel} · shared by Work and Chat</small>
      <Select
        name="Compute"
        value={s.profile}
        options={['Eco', 'Balanced', 'Quality', 'CPU'].map((x) => [x])}
        set={async (v) => {
          if (!s.localBusy) {
            await host('performance', v)
            s.profile = v
            await ready()
          }
        }}
      />
      <button
        disabled={s.localBusy}
        onClick={async () => {
          const chosen = await host('pickModel')
          if (chosen) {
            s.localModel = chosen
            await ready()
          }
        }}
      >
        Choose GGUF
      </button>
      <Range field="idleMinutes" name="Unload after idle minutes · 0 keeps warm" min={0} max={60} />
      <button disabled={s.localBusy} onClick={ready}>
        Load
      </button>
      <button
        onClick={async () => {
          const meta = await host('modelInfo')
          details(
            meta?.name
              ? meta.name +
                  ' · ' +
                  meta.memory +
                  ' MB process RAM' +
                  (meta.vision ? ' · Vision' : ' · Text')
              : 'Unloaded',
          )
        }}
      >
        Check usage
      </button>
      <small>{info}</small>
      <button
        disabled={s.localBusy}
        onClick={async () => {
          s.dialogueStatus = await host('dialogueStatus', false)
          refresh()
        }}
      >
        Unload
      </button>
    </>
  )
}
function Appearance() {
  return (
    <>
      <div className="studioNames">
        <NameFields />
      </div>
      <small>Nickname takes priority in dialogue. Names stay out of exported cards.</small>
      <Cards /> <Check name="Show avatar" value={pref.avatar} set={(avatar) => save({ avatar })} />
      {pref.avatar && (
        <div className="wardrobe">
          <div className="avatarPreview">
            <Avatar phase="Idle" />
          </div>
          <div>
            <Select
              name="Renderer"
              value={pref.renderer}
              options={renderers.map(([style, tier]) => [style, style + ' · ' + tier])}
              set={(renderer) => save({ renderer })}
            />
            <small>Estimated rendering cost, lowest first</small>
            <Select
              name="Floating HUD"
              value={pref.hud}
              options={['Off', 'Orbit', 'Radar', 'Minimal'].map((v) => [v, v])}
              set={(hud) => save({ hud })}
            />
            {pref.hud !== 'Off' && (
              <>
                <Range field="hudSpeed" name="HUD speed" min={10} max={200} />
                <Range field="hudOpacity" name="HUD opacity" min={5} max={100} />
                <label>
                  HUD color
                  <input
                    type="color"
                    value={pref.hudColor}
                    onChange={(e) => save({ hudColor: e.target.value })}
                  />
                </label>
              </>
            )}
            <Select
              name="Face shape"
              value={pref.faceShape}
              options={['Classic', 'Round', 'Heart', 'Oval', 'Angular', 'Petite'].map((x) => [x])}
              set={(faceShape) => save({ faceShape })}
            />
            <Select
              name="Nose"
              value={pref.nose}
              options={noses.map((n) => [n])}
              set={(nose) => save({ nose })}
            />
            {pref.nose !== 'None' && (
              <details className="noseTools">
                <summary>Adjust nose</summary>
                <Range name="Size (%)" field="noseSize" min={50} max={160} />
                <Range name="Height" field="noseY" min={-12} max={12} />
                <Range name="Opacity (%)" field="noseOpacity" min={0} max={100} />
                {['Soft shadow', 'Triangle', 'Short bridge', 'Highlight', 'Defined'].includes(
                  pref.nose,
                ) && <Range name="Shadow (%)" field="noseShadow" min={0} max={100} />}
                <button
                  onClick={() => save({ noseSize: 100, noseY: 0, noseOpacity: 85, noseShadow: 55 })}
                >
                  Reset adjustments
                </button>
              </details>
            )}
            <Select
              name="Hair"
              value={pref.hair}
              options={cuts.map((x) => [x])}
              set={(hair) => save({ hair })}
            />
            <Select
              name="Expression"
              value={pref.expression}
              options={['Auto', 'Joy', 'Smug', 'Concern', 'Curious', 'Sleepy', 'Blush'].map((x) => [
                x,
              ])}
              set={(expression) => save({ expression })}
            />
            <Select
              name="Iris"
              value={pref.iris}
              options={['Natural', 'Trim', 'Ink'].map((x) => [x])}
              set={(iris) => save({ iris })}
            />
            <Select
              name="Bangs"
              value={pref.bangs}
              options={['Natural', 'Swept', 'Blunt', 'Wispy', 'Curtain'].map((x) => [x])}
              set={(bangs) => save({ bangs })}
            />
            <Select
              name="Side locks"
              value={pref.locks}
              options={['Auto', 'Short', 'Long', 'Curl', 'None'].map((x) => [x])}
              set={(locks) => save({ locks })}
            />
            <Select
              name="Ahoge"
              value={pref.ahoge}
              options={['None', 'Curl', 'Double', 'Heart'].map((x) => [x])}
              set={(ahoge) => save({ ahoge })}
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
      <label className="actingLevel">
        Exaggeration
        <span>
          <input
            type="range"
            min={1}
            max={3}
            step={1}
            aria-label="Exaggeration"
            value={pref.exaggeration}
            aria-valuetext={levels[pref.exaggeration - 1]}
            onChange={(e) => save({ exaggeration: +e.target.value })}
          />
          <output>
            {pref.exaggeration} · {levels[pref.exaggeration - 1]}
          </output>
        </span>
      </label>
      <small>
        Sets the acting direction for both Work and Chat. Higher levels use more expressive wording.
      </small>
      <Studio />
      <h3>Animation and display</h3>
      <Select
        name="Frame limit"
        value={String(pref.fps)}
        options={[['15'], ['30'], ['60']]}
        set={(fps) => save({ fps: +fps })}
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
      <Check
        name="Resume after usage resets"
        value={pref.resumeAfterReset}
        set={(resumeAfterReset) => {
          save({ resumeAfterReset })
          if (!resumeAfterReset) cancelResume()
        }}
      />
      <small>
        Keep this chat open or in the tray. Changing chats or sending a new request cancels the
        countdown.
      </small>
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
          <strong>
            {tab === 'Appearance' || tab === 'Voice' ? 'Character studio' : 'Settings'}
          </strong>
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

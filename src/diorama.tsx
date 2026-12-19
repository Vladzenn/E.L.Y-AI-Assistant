import { speakResident, stop } from './speech'
import { state as s, pref } from './store'
import { atlasRows } from './animation'
import { EstateMenu } from './EstateMenu'
import { estate, household, saveEstate } from './life'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Layers3,
  Layers,
  PanelsTopLeft,
  MessagesSquare,
  Sun,
  Moon,
  Clock3,
  Sunset,
  X,
} from 'lucide-react'
import { names, team as t } from './team'
import { sheets, palette } from './sprites'
import { openHouse, type CameraControls } from './houseView'
import { Rich } from './workspace'
export function Portrait({ i }: { i: number }) {
  const [x, y, w, h] = [0, 0, 1 / 8, 1 / atlasRows]
  return (
    <span
      className="residentFace"
      style={{
        backgroundImage: 'url(' + sheets[i] + ')',
        backgroundSize: 125 / w + '% ' + 125 / h + '%',
        backgroundPosition:
          (x / (1 - w * 0.8)) * 100 +
          ((w * 0.1) / (1 - w * 0.8)) * 100 +
          '% ' +
          (y / (1 - h * 0.8)) * 100 +
          '%',
      }}
    />
  )
}
export function Diorama({
  select,
  close,
  children,
}: {
  select: (n: string) => void
  close: () => void
  children?: ReactNode
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<CameraControls | null>(null)
  // Keep fast switches instantaneous, then free the scene and texture mipmaps
  // when the user stays in another app or on another Workplace page.
  const inactive = !s.visible || t.page !== 'House' || (pref.gameSaver && !s.foreground)
  const [released, release] = useState(inactive)
  useEffect(() => {
    if (!inactive) {
      release(false)
      return
    }
    const timer = setTimeout(() => release(true), 30000)
    return () => clearTimeout(timer)
  }, [inactive])
  const [fault, setFault] = useState(false)
  const [, redraw] = useState(0)
  const [floor, setFloor] = useState(estate.floor)
  const previousFloor = useRef(estate.previousFloor)
  const [walls, setWalls] = useState(estate.walls)
  const [chatter, setChatter] = useState(() => localStorage.getItem('ely.house.chatter') !== 'off')
  const [hour, setHour] = useState(() => {
    const saved = Number(localStorage.getItem('ely.house.hour') ?? -1)
    return [0, 12, 18].includes(saved) ? saved : -1
  })
  const [stamp, setStamp] = useState(new Date())
  const i = t.group ? -1 : names.indexOf(t.target)
  const recent = t.jobs.find((j) => j.agent === t.target)
  useEffect(
    () => () => {
      if (s.current?.resident) stop()
    },
    [i],
  )
  const thread = t.privateLines[t.target] || []
  useEffect(() => {
    if (released) return
    const c = canvas.current!
    const labels = Array.from(c.parentElement!.querySelectorAll<HTMLButtonElement>('.residentHit'))
    try {
      const view = openHouse(c, labels, hour)
      controls.current = view.controls
      view.controls.settings(i >= 0 ? 0 : floor, walls, chatter)
      const clock = setInterval(() => setStamp(new Date()), 30000)
      return () => {
        clearInterval(clock)
        controls.current = null
        view.dispose()
      }
    } catch (err) {
      console.error(err)
      setFault(true)
    }
  }, [released])
  useEffect(() => {
    if (i >= 0) {
      const box = canvas.current?.parentElement?.querySelector('.talkHistory')
      if (box) box.scrollTop = box.scrollHeight
    }
  }, [i, thread.length, t.log, t.busy])
  useEffect(() => {
    if (i >= 0)
      canvas.current?.parentElement
        ?.querySelector<HTMLTextAreaElement>('#draft')
        ?.focus({ preventScroll: true })
  }, [i])
  useEffect(() => {
    if (i < 0) {
      Object.assign(estate, { floor, walls, previousFloor: previousFloor.current })
      saveEstate()
    }
    controls.current?.settings(i >= 0 ? 0 : floor, walls, chatter)
  }, [i, floor, walls, chatter])
  const rightStart = useRef<[number, number] | null>(null)
  const time =
    hour < 0
      ? stamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
      : hour === 12
        ? 'Day'
        : hour === 18
          ? 'Dusk'
          : 'Night'
  return (
    <div
      onPointerDownCapture={(e) => {
        rightStart.current = e.button === 2 ? [e.clientX, e.clientY] : null
      }}
      onContextMenu={(e) => {
        if (i < 0 && household.follow >= 0) {
          e.preventDefault()
          household.follow = -1
          t.refresh()
          return
        }
        if (i < 0 || (e.target as HTMLElement).closest('textarea,input,select,.talkHistory')) return
        e.preventDefault()
        const start = rightStart.current
        if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) close()
      }}
      className={'houseScene' + (i >= 0 ? ' talking' : '')}
    >
      <canvas
        key={String(released)}
        className="diorama"
        ref={canvas}
        aria-label="3D house. Drag to rotate, shift-drag to pan, scroll to zoom, double-click to focus a room. Home resets the camera. T switches to overhead."
      />
      {i < 0 && household.follow >= 0 && (
        <button
          className="stopFollow"
          onClick={() => {
            household.follow = -1
            t.refresh()
          }}
        >
          Following {names[household.follow]} / Stop
        </button>
      )}
      {fault && (
        <div className="sceneFault">
          The house needs WebGL 2. You can still reach everyone below.
        </div>
      )}
      {names.map((n, k) => (
        <button
          key={n}
          className="residentHit"
          aria-label={'Talk to ' + n}
          onClick={() => {
            household.follow = -1
            select(n)
          }}
        >
          <span style={{ borderColor: palette[k] }}>{n}</span>
          <em aria-live="off" />
        </button>
      ))}
      {i < 0 && (
        <EstateMenu
          exterior={() => {
            if (walls !== 1) previousFloor.current = floor
            estate.spread = false
            estate.roof = 0
            setFloor(0)
            setWalls(1)
            controls.current?.exterior()
          }}
        />
      )}
      <div className="estateTools">
        {i < 0 && (
          <>
            {(
              [
                ['All floors', 0],
                ['Roof terrace', 4],
                ['Suites', 3],
                ['Living floor', 2],
                ['Ground floor', 1],
              ] as const
            ).map(([v, k]) => (
              <button
                title={v}
                key={v}
                aria-pressed={floor === k}
                onClick={() => {
                  if (walls === 1) setWalls(0)
                  if (k) estate.spread = false
                  setFloor(k)
                  controls.current?.reset()
                }}
              >
                {!k ? <Layers /> : k}
              </button>
            ))}
            <button
              title="Separate all floors"
              aria-pressed={floor === 0 && estate.spread}
              onClick={() => {
                estate.spread = !(floor === 0 && estate.spread)
                setFloor(0)
                setWalls(0)
                saveEstate()
                redraw((x) => x + 1)
                controls.current?.reset()
              }}
            >
              <Layers3 />
              <small>Split</small>
            </button>
            <button
              title="Include floors below"
              disabled={!floor}
              aria-pressed={estate.below}
              onClick={() => {
                estate.below = !estate.below
                saveEstate()
                redraw((x) => x + 1)
              }}
            >
              <Layers />
              <small>Below</small>
            </button>
          </>
        )}
        <button
          title={'Walls: ' + ['Cutaway', 'Full', 'Hidden', 'Partial'][walls]}
          aria-label={walls === 0 ? 'Enclose house with walls and roof' : 'Change wall visibility'}
          onClick={() => {
            if (walls === 0) {
              previousFloor.current = floor
              estate.roof = 0
              estate.spread = false
              setFloor(0)
              controls.current?.exterior()
            } else if (walls === 1) {
              setFloor(previousFloor.current)
              controls.current?.reset()
            }
            setWalls((walls + 1) % 4)
          }}
        >
          <PanelsTopLeft />
          <small>{['Auto', 'Full', 'Off', 'Low'][walls]}</small>
        </button>
        <button
          title="Ambient conversations"
          aria-pressed={chatter}
          onClick={() => {
            localStorage.setItem('ely.house.chatter', chatter ? 'off' : 'on')
            setChatter(!chatter)
          }}
        >
          <MessagesSquare />
        </button>
      </div>
      <button
        className="houseClock"
        title="Lighting · Local time, day, dusk, night"
        onClick={() => {
          const next = hour < 0 ? 12 : hour === 12 ? 18 : hour === 18 ? 0 : -1
          setHour(next)
          localStorage.setItem('ely.house.hour', String(next))
          controls.current?.clock(next)
        }}
      >
        {hour < 0 ? <Clock3 /> : hour === 12 ? <Sun /> : hour === 18 ? <Sunset /> : <Moon />}
        {time}
      </button>
      {i >= 0 && (
        <section className="talkBox" aria-label={'Conversation with ' + t.target}>
          <header>
            <strong style={{ color: palette[i] }}>{t.target}</strong>
            <small>Personal chat</small>
            <div className="spacer" />
            {thread.length > 0 && t.log && !t.pending.has(t.target) && (
              <button
                title="Clear recent dialogue for this resident"
                onClick={() => {
                  t.forget()
                }}
              >
                Clear dialogue
              </button>
            )}
            <button
              title="Follow this resident"
              onClick={() => {
                household.follow = i
                close()
              }}
            >
              Follow
            </button>
            <button
              aria-pressed={t.log}
              onClick={() => {
                t.log = !t.log
                t.refresh()
              }}
            >
              History
            </button>
            <button
              onClick={() => t.transfer()}
              title="Copy draft into a work assignment for review"
            >
              Assign
            </button>
            <button title="Return to team" onClick={close}>
              <X />
            </button>
          </header>
          <div className="talkHistory" aria-live="polite">
            {(t.log ? thread : thread.slice(-2)).map((line, k) => (
              <div key={k}>
                <b>{line.from}</b>
                {line.from === t.target && (
                  <button
                    onClick={() =>
                      s.current?.resident ? stop() : speakResident(line.from, line.text, false)
                    }
                  >
                    {s.current?.resident ? 'Stop' : 'Read aloud'}
                  </button>
                )}
                <Rich text={line.text} />
                {s.current?.resident === line.from &&
                  s.current?.text === line.text &&
                  s.current?.subtitle &&
                  s.current.subtitle !== line.text && <small>{s.current.subtitle}</small>}
              </div>
            ))}
            {t.pending.has(t.target) && <small>Replying...</small>}
          </div>
          {children}
        </section>
      )}
    </div>
  )
}
export function Roster({ select, close }: { select: (n: string) => void; close: () => void }) {
  return (
    <div className="roster">
      {names.map((n, i) => {
        const j = t.jobs.find((x) => x.agent === n)
        const active = j && ['Waiting', 'Working', 'Starting'].includes(j.status)
        return (
          <button
            key={n}
            onClick={() => select(n)}
            aria-pressed={t.inspector === n}
            title={'Activity for ' + n}
          >
            <Portrait i={i} />
            <span>
              <b style={{ color: palette[i] }}>{n}</b>
              <small>{active ? j.status : t.activities[i]}</small>
            </span>
          </button>
        )
      })}
    </div>
  )
}

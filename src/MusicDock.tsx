import { useEffect, useRef, useState, useLayoutEffect, type RefObject } from 'react'
import {
  Music2,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Minimize2,
  Power,
  Library,
  House,
} from 'lucide-react'
import { host } from './client'
import { state as s } from './store'
import './dock.css'
const spotify = (action: string, options = {}) => host('spotify', { action, ...options })
function useSpotify(
  slot: RefObject<HTMLDivElement | null>,
  visible: boolean,
  receive: (info: Player) => void,
  fail: (message: string) => void,
) {
  const callback = useRef(receive)
  callback.current = receive
  useLayoutEffect(() => {
    if (!visible || !slot.current) return
    const element = slot.current
    let closed = false,
      frame = 0
    let lastBounds = ''
    const place = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = element.getBoundingClientRect(),
          px = (v: number) => Math.round(v * devicePixelRatio)
        const bounds = [px(box.left), px(box.top), px(box.width), px(box.height)].join(',')
        if (!box.width || !box.height || lastBounds === bounds) return
        lastBounds = bounds
        void spotify('show', {
          x: px(box.left),
          y: px(box.top),
          w: px(box.width),
          h: px(box.height),
        })
          .then((info) => {
            if (info && !closed) callback.current(info)
          })
          .catch((e) => {
            lastBounds = ''
            if (!closed) fail(String(e))
          })
      })
    }
    const observer = new ResizeObserver(place)
    observer.observe(element)
    window.addEventListener('resize', place)
    place()
    return () => {
      closed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', place)
      void spotify('hide').catch(() => {})
    }
  }, [visible])
}

const seconds = (stamp: string) => stamp.split(':').reduce((n, t) => 60 * n + Number(t), 0)
type Player = { track?: string[]; title: string; playing: boolean; site: string }
let connected = false
function OutputMeter() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let ended = false,
      timer = 0
    const bars = Array.from(ref.current!.children) as HTMLElement[]
    async function sample() {
      try {
        const level = Number(await host('outputPeak')) || 0
        if (ended) return
        for (let i = 0; i < bars.length - 1; i++) bars[i].style.height = bars[i + 1].style.height
        bars.at(-1)!.style.height = 2 + Math.min(1, Math.sqrt(level) * 1.3) * 23 + 'px'
      } catch {
        return
      }
      if (!ended) timer = window.setTimeout(sample, 140)
    }
    void sample()
    return () => {
      ended = true
      clearTimeout(timer)
    }
  }, [])
  return (
    <span
      className="outputBars"
      ref={ref}
      role="img"
      aria-label="Windows output level"
      title="Windows output level for all apps"
    >
      {Array.from({ length: 18 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  )
}
export function MusicDock() {
  const [open, expand] = useState(false),
    [session, setSession] = useState(connected)
  const [player, receive] = useState<Player>(),
    [error, fail] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const visible = !s.settings && s.visible && !s.mini && s.team.page === 'House' && s.team.group
  useEffect(() => {
    s.team.playerOpen = visible && open
    return () => {
      s.team.playerOpen = false
    }
  }, [visible, open])
  useSpotify(ref, visible && open, receive, fail)
  useEffect(() => {
    if (!session || !visible || !s.foreground) return
    let ended = false,
      timer = 0
    async function check() {
      try {
        const result = await spotify('status')
        if (!ended && result) receive(result)
      } catch {}
      if (!ended) timer = window.setTimeout(check, 1600)
    }
    void check()
    return () => {
      ended = true
      clearTimeout(timer)
    }
  }, [session, visible, s.foreground])
  function launch() {
    connected = true
    setSession(true)
    expand(true)
    fail('')
  }
  async function control(action: string) {
    fail('')
    if (action === 'close') {
      connected = false
      expand(false)
      setSession(false)
      receive(undefined)
    }
    try {
      const result = await spotify(action)
      if (result) receive((prev) => ({ ...result, track: result.track ?? prev?.track }))
    } catch (e) {
      if (action !== 'close') expand(true)
      fail(String(e))
    }
  }
  if (!visible) return null
  return (
    <section className={'musicDock' + (open ? ' musicOpen' : '')} aria-label="Spotify player">
      <div className="musicStrip">
        <button
          className="musicName"
          title={session ? 'Open Spotify player' : 'Connect Spotify'}
          onClick={launch}
        >
          <Music2 />
          <span>
            {session ? player?.track?.[0] || player?.title || 'Spotify' : 'Connect Spotify'}
            <small>{player?.track?.[1] || (session ? 'Spotify' : 'Music & playlists')}</small>
          </span>
        </button>
        {session && (
          <>
            <span className="meterSlot">
              {s.foreground &&
                player?.playing &&
                !matchMedia('(prefers-reduced-motion: reduce)').matches && <OutputMeter />}
            </span>
            <button title="Previous track" onClick={() => control('previous')}>
              <SkipBack />
            </button>
            <button title="Play or pause" onClick={() => control('playpause')}>
              {player?.playing ? <Pause /> : <Play />}
            </button>
            <button title="Next track" onClick={() => control('next')}>
              <SkipForward />
            </button>
            {open && (
              <button title="Minimize player" onClick={() => expand(false)}>
                <Minimize2 />
              </button>
            )}
            <button title="Close Spotify and stop playback" onClick={() => control('close')}>
              <Power />
            </button>
          </>
        )}
      </div>
      {(open || player?.track?.[3]) && (
        <div
          className="musicTime"
          style={{ visibility: player?.track?.[3] ? 'visible' : 'hidden' }}
        >
          {player?.track?.[2] || '0:00'}
          <progress
            aria-label="Playback position"
            max={seconds(player?.track?.[3] || '0:00') || 1}
            value={seconds(player?.track?.[2] || '0:00') || 0}
          />
          {player?.track?.[3] || '0:00'}
        </div>
      )}
      {open && (
        <>
          <div className="musicLinks">
            <button onClick={() => control('home')}>
              <House /> Spotify
            </button>
            <button onClick={() => control('library')}>
              <Library /> Playlists
            </button>
            <small>{player?.site || 'Opening Spotify...'}</small>
          </div>
          {error && <small role="status">{error}</small>}
          <div ref={ref} className="musicViewport" />
        </>
      )}
    </section>
  )
}

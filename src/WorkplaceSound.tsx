import { useEffect, useState, useRef } from 'react'
import { estate, saveEstate } from './life'
import { pref } from './store'
export function WorkplaceSound() {
  const [, draw] = useState(0)
  const preview = useRef<HTMLAudioElement | null>(null)
  const [message, set] = useState('')
  function stop() {
    preview.current?.pause()
    preview.current = null
    set('')
  }
  useEffect(
    () => () => {
      preview.current?.pause()
    },
    [],
  )
  function update() {
    saveEstate()
    draw((x) => x + 1)
    if (preview.current) preview.current.volume = pref.mute || estate.muted ? 0 : estate.room
  }
  function listen(name: string) {
    stop()
    const a = (preview.current = new Audio(name + '.ogg'))
    a.volume = estate.room
    a.onended = stop
    set('Playing ' + name)
    void a.play().catch(() => set('Playback unavailable'))
  }
  return (
    <section className="estateSound">
      <h2>Workplace sound</h2>
      <label>
        Mute Workplace
        <input
          type="checkbox"
          checked={estate.muted}
          onChange={() => {
            estate.muted = !estate.muted
            update()
          }}
        />
      </label>
      {(['room', 'sound', 'voice'] as const).map((k, i) => (
        <label key={k}>
          {['Garden ambience', 'Movement and effects', 'Conversation cues'][i]}
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(estate[k] * 100)}
            onChange={(e) => {
              estate[k] = e.target.valueAsNumber / 100
              update()
            }}
          />
          <output>{Math.round(estate[k] * 100)}%</output>
        </label>
      ))}
      <p>Garden birds play in clear weather. Rain replaces them on wet days.</p>
      {pref.mute && <p>App audio is muted. Unmute the app to hear Workplace.</p>}
      {['birds', 'rain'].map((n) => (
        <button
          key={n}
          disabled={pref.mute || estate.muted || !estate.room}
          onClick={() => listen(n)}
        >
          Preview {n}
        </button>
      ))}
      <button onClick={stop}>Stop</button>
      <p role="status">{message}</p>
      <p>Personal chat voices are under Agents.</p>
    </section>
  )
}

import { showImage } from './imageViewer'
import { estate, today, saveEstate, dates, household } from './life'
import { names } from './team'
import { useState } from 'react'
import { Settings2, House, Layers3, Eye, BookHeart } from 'lucide-react'
export function EstateMenu({ exterior }: { exterior: () => void }) {
  const [open, set] = useState(false),
    [, draw] = useState(0)
  const update = () => {
    saveEstate()
    draw((v) => v + 1)
  }
  const day = today()
  return (
    <div className={'estateMenu' + (estate.clean ? ' clean' : '')}>
      <button
        title="Estate settings"
        onClick={() => {
          if (estate.clean) {
            estate.clean = false
            update()
            return
          }
          set(!open)
        }}
      >
        <Settings2 />
        {!estate.clean && (day.event || day.weather)}
      </button>
      {open && (
        <section>
          <strong>Estate · {day.key}</strong>
          <div>
            <button
              title="Exterior"
              onClick={() => {
                exterior()
                set(false)
              }}
            >
              <House />
              Exterior
            </button>
            <button
              title="Clean view"
              onClick={() => {
                estate.clean = true
                set(false)
                update()
              }}
            >
              <Eye />
              Hide labels
            </button>
          </div>
          <button
            title="View floor plan"
            onClick={() => {
              set(false)
              showImage('https://ely.local/Cascade.png')
            }}
          >
            <Layers3 />
            Floor plan
          </button>
          <label>
            Roof
            <select
              value={estate.roof}
              onChange={(e) => {
                estate.roof = +e.target.value
                update()
              }}
            >
              {['Auto', 'Visible', 'Hidden'].map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            <Layers3 />
            Separate all floors
            <input
              type="checkbox"
              checked={estate.spread}
              onChange={() => {
                estate.spread = !estate.spread
                update()
              }}
            />
          </label>
          <label>
            Include floors below
            <input
              type="checkbox"
              checked={estate.below}
              onChange={() => {
                estate.below = !estate.below
                update()
              }}
            />
          </label>
          <label>
            Preview date
            <input
              type="date"
              value={estate.preview}
              onChange={(e) => {
                estate.preview = e.target.value
                update()
              }}
            />
          </label>
          <button
            onClick={() => {
              estate.preview = ''
              update()
            }}
          >
            Use today
          </button>
          <label>
            Weather
            <select
              value={estate.weather}
              onChange={(e) => {
                estate.weather = e.target.value
                update()
              }}
            >
              {['Seasonal', 'Clear', 'Rain', 'Mist', 'Snow'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <div>
            <button
              onClick={() => {
                household.invite = -1
                set(false)
              }}
            >
              Call to dinner
            </button>
            <button
              onClick={() => {
                household.greet = true
                set(false)
              }}
            >
              Call Nano
            </button>
          </div>
          <details>
            <summary>Scrapbook ({household.photos.length})</summary>
            <button
              onClick={() => {
                household.capture = true
                set(false)
              }}
            >
              Save this view
            </button>
            {household.photos.map((p, i) => (
              <figure style={{ margin: '7px 0' }} key={i}>
                <img style={{ width: '100%', borderRadius: 8 }} src={p.image} alt={p.title} />
                <figcaption>
                  {p.title} / {p.date}
                </figcaption>
              </figure>
            ))}
          </details>
          <details>
            <summary>Calendar</summary>
            {Object.entries({ ...dates, ...estate.custom })
              .sort()
              .map(([md, n]) => (
                <button
                  key={md}
                  onClick={() => {
                    estate.preview = day.key.slice(0, 4) + '-' + md
                    update()
                  }}
                >
                  {md} · {n}
                </button>
              ))}
            <label>
              Annual event
              <input
                maxLength={30}
                placeholder="Select date first"
                value={estate.custom[day.key.slice(5)] || ''}
                onChange={(e) => {
                  let key = day.key.slice(5)
                  if (e.target.value) estate.custom[key] = e.target.value
                  else delete estate.custom[key]
                  update()
                }}
              />
            </label>
          </details>
          <details>
            <summary>Sound</summary>
            <label>
              Mute
              <input
                type="checkbox"
                checked={estate.muted}
                onChange={() => {
                  estate.muted = !estate.muted
                  update()
                }}
              />
            </label>
            {(['sound', 'room', 'voice'] as const).map((key, i) => (
              <label key={key}>
                {['Effects', 'Ambience', 'Chatter'][i]}
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={estate[key]}
                  onChange={(e) => {
                    estate[key] = +e.target.value
                    update()
                  }}
                />
              </label>
            ))}
          </details>
          <details>
            <summary>
              <BookHeart /> Household journal
            </summary>
            {Object.entries(estate.bonds).map(([pair, n]) => (
              <small key={pair}>
                {pair
                  .split('-')
                  .map((i) => names[+i])
                  .join(' & ')}{' '}
                · {n} conversations
                <br />
              </small>
            ))}
            {estate.journal.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </details>
        </section>
      )}
    </div>
  )
}

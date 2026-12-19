import { estate, today, saveEstate, dates } from './life'
import { names } from './team'
import { useState } from 'react'
import { Settings2, House, Eye, BookHeart } from 'lucide-react'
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
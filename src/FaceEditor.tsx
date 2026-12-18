import { useState } from 'react'
import { controls, faceKeys, normalizeFace, type FaceKey } from './faceShapes'
import { pref, save } from './store'

function FaceSlider({ field }: { field: FaceKey }) {
  const label = controls[field]
  const value = pref.faceShape[field]
  const [draft, setDraft] = useState<string | null>(null)
  function update(next: number) {
    save({ faceShape: { ...pref.faceShape, [field]: next } })
  }
  return (
    <div className="faceSlider">
      <span>{label}</span>
      <input
        aria-label={label}
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => update(e.currentTarget.valueAsNumber)}
      />
      <input
        aria-label={label + ' value'}
        type="number"
        min={0}
        max={100}
        step={1}
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.currentTarget.value)
          if (Number.isFinite(e.currentTarget.valueAsNumber)) update(e.currentTarget.valueAsNumber)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  )
}

export function FaceEditor() {
  return (
    <section className="faceEditor" aria-label="Face shape">
      <div>
        <strong>Face shape</strong>
        <button type="button" onClick={() => save({ faceShape: normalizeFace() })}>
          Reset face
        </button>
      </div>
      {faceKeys.map((field) => (
        <FaceSlider key={field} field={field} />
      ))}
    </section>
  )
}

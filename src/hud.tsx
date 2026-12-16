import {hudTint} from './store'
import { memo } from 'react'
import { pref } from './store'

// Dwell between short eye movements. The canvas and panel highlights share one clock.
export function scan(elapsed: number, speed: number) {
  const time = elapsed * Math.min(1.55, speed / 100)
  const cycle = time % 6.8
  const ease = (x: number) => {
    x = Math.max(0, Math.min(1, x))
    return x * x * (3 - 2 * x)
  }
  const sweep = (lag: number) =>
    -ease((cycle - lag) / 0.23) +
    2 * ease((cycle - 1.8 - lag) / 0.27) -
    2 * ease((cycle - 4.14 - lag) / 0.26) +
    ease((cycle - 5.74 - lag) / 0.22)
  return { eyes: sweep(0), head: sweep(0.12) }
}

function Scope() {
  return (
    <g transform="translate(92 86)" fill="none" stroke="currentColor">
      <path d="M-58 0H58M0 -54V54" opacity=".5" />
      <circle r="49" strokeDasharray="1 4" strokeWidth="5" />
      <circle r="41" strokeWidth="2" strokeDasharray="71 6 11 4 23 14" />
      <circle r="32" opacity=".6" />
      <circle r="17" strokeDasharray="3 3" />
      <g className="sweep">
        <path
          d="M0 0L39 0A39 39 0 0 0 26 -29Z"
          fill="currentColor"
          fillOpacity=".18"
          stroke="none"
        />
        <path d="M0 0H41" strokeWidth="2" />
      </g>
      <path d="M-13 -6L-6 -13H6L13 -6V6L6 13H-6L-13 6Z" />
      {[
        [0, 0],
        [19, -22],
        [-17, 13],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3" fill="currentColor" />
      ))}
    </g>
  )
}
function Signal() {
  return (
    <g fill="none" stroke="currentColor">
      <path
        opacity=".32"
        d="M18 53H164M18 72H164M18 91H164M18 110H164M34 40V120M62 40V120M90 40V120M118 40V120M146 40V120"
      />
      <path
        strokeWidth="2"
        d="M17 87H34L43 75L51 91L61 56L73 108L82 81H95L105 69L114 83L121 43L129 96L139 77H164"
      />
      <path d="M17 100L40 98L61 81L90 91L120 68L164 70" opacity=".65" />
      <path className="probe" d="M23 38V119" strokeWidth="3" />
      {Array.from({ length: 18 }, (_, i) => (
        <rect
          key={i}
          x={19 + i * 8}
          y={137 - ((i * 17) % 19)}
          width="4"
          height={3 + ((i * 17) % 19)}
          fill="currentColor"
          stroke="none"
          opacity={0.4 + (i % 4) * 0.18}
        />
      ))}
    </g>
  )
}

const Panel = memo(function Panel({
  right,
  scope,
  phase,
}: {
  right: boolean
  scope: boolean
  phase: string
}) {
  return (
    <div className={'readout ' + (right ? 'east' : 'west')}>
      <svg viewBox="0 0 184 204" aria-hidden="true" fill="currentColor">
        <path className="glass" d="M4 16L17 3H140L151 13H180V142L166 156H4Z" />
        <path
          stroke="currentColor"
          fill="none"
          d="M4 16L17 3H140L151 13H180V142L166 156H4Z M4 30H179 M13 163H142L163 182H180"
        />
        <path d="M3 16L17 2H54V6H18L7 17V50H3ZM137 153H165L178 140V110H182V142L167 157H137Z" />
        <text x="19" y="22">
          {scope ? 'SCOPE' : 'SIGNAL'} / {right ? '02' : '01'}
        </text>
        <path stroke="currentColor" strokeWidth="4" strokeDasharray="3 3" d="M132 21H170" />
        {scope ? <Scope /> : <Signal />}
        <path d="M6 172H135L150 187H6Z" opacity=".18" />
        <text x="13" y="184">
          {phase.toUpperCase()}
        </text>
        <circle cx="176" cy="182" r="4" />
        <path stroke="currentColor" strokeWidth="3" strokeDasharray="11 4" d="M6 197H86" />
      </svg>
    </div>
  )
})
export function Flairs({ phase }: { phase: string }) {
  const {
    hudPanels,
    hudPanelOpacity,
    hudGlass,
    hudSpacing,
    hudScale,
    hudSpeed,
    hudLift,
  } = pref
  if (!hudPanelOpacity || hudPanels === 'None') return null
  return (
    <div
      className="flairs"
      aria-hidden="true"
      style={
        {
          '--panel-opacity': hudPanelOpacity / 100,
          '--glass': hudGlass / 100,
          '--space': hudSpacing / 100,
          '--scale': hudScale / 100,
          '--lift': hudLift + '%',
          '--sweep':
            ((phase === 'Executing' ? 2 : phase === 'Thinking' ? 4 : 12) * 100) / hudSpeed + 's',
          color: /approval/i.test(phase) ? '#ffc975' : phase === 'Error' ? '#ff8598' : hudTint(),
        } as React.CSSProperties
      }
    >
      <Panel phase={phase} right={false} scope={hudPanels === 'Scopes'} />
      <Panel phase={phase} right scope={hudPanels !== 'Signals'} />
    </div>
  )
}

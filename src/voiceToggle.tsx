import { Volume2, VolumeX } from 'lucide-react'
import { pref, save } from './store'
import { muteCodex } from './speech'
export function VoiceToggle({ codex = false }: { codex?: boolean }) {
  const muted = codex ? pref.codexMuted : pref.mute
  const label = (muted ? 'Unmute ' : 'Mute ') + (codex ? 'Codex dialogue' : 'voice')
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={muted}
      className={'voiceToggle ' + (muted ? '' : 'active')}
      onClick={() => {
        if (codex) return muteCodex(!muted)
        save({ mute: !pref.mute })
        if (pref.mute) window.dispatchEvent(new Event('silence'))
      }}
    >
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  )
}

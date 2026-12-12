import { Volume2, VolumeX } from 'lucide-react'
import { pref, save } from './store'
export function VoiceToggle() {
  const label = pref.mute ? 'Unmute voice' : 'Mute voice'
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pref.mute}
      className={'voiceToggle ' + (pref.mute ? '' : 'active')}
      onClick={() => {
        save({ mute: !pref.mute })
        if (pref.mute) window.dispatchEvent(new Event('silence'))
      }}
    >
      {pref.mute ? <VolumeX /> : <Volume2 />}
    </button>
  )
}

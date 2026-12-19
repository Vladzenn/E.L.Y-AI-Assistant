import { useEffect } from 'react'
import { chime } from './sounds'
import { host } from './client'
import { pref, state as s, refresh } from './store'
import { arrival, type Signal } from './arrival'

export function useMessengerAlerts() {
  const id = pref.messengerBackground ? pref.starredThread : ''
  useEffect(() => {
    let disposed = false,
      timer = 0,
      previous: Signal | undefined
    const poll = async () => {
      try {
        const signal = await host('messengerWatch', id)
        if (disposed || !signal) return
        const reading =
          signal.open &&
          !s.browser && pref.messenger &&
          s.chatMode &&
          !s.settings &&
          !s.notebook &&
          s.visible &&
          !document.hidden
        if (reading) {
          if (s.messengerDot) {
            s.messengerDot = false
            refresh()
          }
        } else if (arrival(previous, signal)) {
          s.messengerDot = true
          if (!pref.mute) void chime('Completed', pref.effectVolume)
          refresh()
        }
        previous = signal
      } catch {
      } finally {
        if (!disposed && id) timer = window.setTimeout(poll, 3500)
      }
    }
    if (id) void poll()
    return () => {
      disposed = true
      clearTimeout(timer)
      s.messengerDot = false
      refresh()
      if (id) void host('messengerWatch', '').catch(() => {})
    }
  }, [id])
}

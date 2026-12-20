import { useEffect } from 'react'
import { host } from './client'
import { pref, state as s, refresh } from './store'

export function useMessengerAlerts() {
  const id = pref.messengerBackground ? pref.starredThread : ''
  const inChat = s.chatMode && !s.browser && !s.notebook
  const priority = JSON.stringify(
    Object.entries(pref.priorityAlerts)
      .filter(([, v]) => v.enabled)
      .map(([id, v]) => ({ id, text: v.text })),
  )
  const volume = pref.mute ? 0 : pref.messengerVolume
  useEffect(() => {
    void host('messengerWatch', { id, volume, inChat, priority: JSON.parse(priority) }).catch(
      () => {
        s.messengerStatus = 'Could not start alerts. Reconnect Messenger.'
        refresh()
      },
    )
  }, [id, volume, inChat, priority])
}

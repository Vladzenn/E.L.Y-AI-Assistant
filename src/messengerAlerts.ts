import { useEffect } from 'react'
import { host } from './client'
import { pref, state as s, refresh } from './store'

export function useMessengerAlerts() {
  const id = pref.messengerBackground ? pref.starredThread : ''
  const volume=pref.mute?0:pref.messengerVolume
  useEffect(()=>{
    void host('messengerWatch',{id,volume}).catch(()=>{
      s.messengerStatus='Could not start alerts. Reconnect Messenger.'
      refresh()
    })
  },[id,volume])
}

import { useEffect } from 'react'
import { host } from './client'
import { pref, state as s, refresh } from './store'

import { voiceFilter } from './voiceFilters'

function alertData(id: string, text: string) {
  const binding =
    JSON.parse(localStorage.getItem('ely.messenger.assignments') || '{}')[id]?.key || ''
  const colon = binding.indexOf(':')
  const card =
    colon > 0
      ? JSON.parse(localStorage.getItem(binding.slice(0, colon)) || '{}')[binding.slice(colon + 1)]
      : null
  const {
    engine,
    voice,
    voicevox,
    kokoro,
    rate,
    pitch,
    piper,
    onnx,
    voiceFilter: filter,
    filterStrength,
  } = { ...pref, ...card }
  const options = {
    engine,
    voice,
    voicevox,
    kokoro,
    rate,
    pitch,
    piper,
    onnx,
    text,
    messenger: true,
  }
  return {
    id,
    text,
    preset: JSON.stringify({ ...options, filter, filterStrength }),
    options,
    filter,
    filterStrength,
  }
}
async function filteredAudio(options: any, filter: string, strength: number) {
  const bytes = Uint8Array.from(atob(await host('speak', options)), (x) => x.charCodeAt(0))
  const raw = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(bytes.buffer)
  const ctx = new OfflineAudioContext(1, raw.length + 600, 24000)
  const src = ctx.createBufferSource()
  src.buffer = raw
  voiceFilter(ctx, src, ctx.destination, filter, strength)
  src.start()
  const samples = (await ctx.startRendering()).getChannelData(0)
  const wav = new Uint8Array(44 + samples.length * 2)
  const v = new DataView(wav.buffer)
  const tag = (offset: number, value: string) => wav.set(new TextEncoder().encode(value), offset)
  tag(0, 'RIFF')
  v.setUint32(4, wav.length - 8, true)
  tag(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, 24000, true)
  v.setUint32(28, 48000, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  tag(36, 'data')
  v.setUint32(40, wav.length - 44, true)
  samples.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true))
  let binary = ''
  for (let i = 0; i < wav.length; i += 16384)
    binary += String.fromCharCode(...wav.subarray(i, i + 16384))
  return btoa(binary)
}
export async function savePriority(id: string, text: string) {
  const data = alertData(id, text)
  if (!(await host('priorityCached', data))) {
    const audio =
      data.filter !== 'Off' && data.filterStrength
        ? await filteredAudio(data.options, data.filter, data.filterStrength)
        : ''
    await host('priorityVoice', { ...data, audio })
  }
  return data
}
export function useMessengerAlerts() {
  const id = pref.messengerBackground ? pref.starredThread : ''
  const inChat = s.chatMode && !s.browser && !s.notebook
  const priority = JSON.stringify(
    Object.entries(pref.priorityAlerts)
      .filter(([, v]) => v.enabled)
      .map(([id, v]) => alertData(id, v.text)),
  )
  const volume = pref.mute ? 0 : pref.messengerVolume
  useEffect(() => {
    let stopped = false
    void (async () => {
      for (const item of JSON.parse(priority)) {
        if (stopped) return
        await savePriority(item.id, item.text).catch(() => {
          s.messengerStatus = 'Could not render the saved alert voice. Check the character preset.'
          refresh()
        })
      }
    })()
    return () => {
      stopped = true
    }
  }, [priority])
  useEffect(() => {
    void host('messengerWatch', { id, volume, inChat, priority: JSON.parse(priority) }).catch(
      () => {
        s.messengerStatus = 'Could not start alerts. Reconnect Messenger.'
        refresh()
      },
    )
  }, [id, volume, inChat, priority])
}

import { useEffect, useState } from 'react'
import { host } from './client'
import { pref } from './store'
import { subtitles } from './filter'

export function japaneseAudio(settings=pref) {
  return settings.engine === 'Voicevox' || (settings.engine === 'Kokoro' && /^j[fm]_/.test(settings.kokoro))
}
const kana = /[ぁ-んァ-ヶ一-龯]/
const readings: Record<string, string> = {
  GITHUB: 'ギットハブ',
  CODEX: 'コーデックス',
  WINDOWS: 'ウィンドウズ',
  HUD: 'エイチユーディー',
  TTS: 'ティーティーエス',
  'E.L.Y': 'エリー',
  ELLIE: 'エリー',
  OK: 'オーケー',
  OKAY: 'わかった',
  HMPH: 'ふん',
  YES: 'はい',
  NO: 'いいえ',
  AI: 'エーアイ',
  CPU: 'シーピーユー',
  GPU: 'ジーピーユー',
}

const pending = new WeakMap<object, Map<string, Promise<string>>>()
export function localized(owner: object, text: string, jp: boolean) {
  const source = text.trim()
  if (!source || jp === kana.test(source) || !/\p{L}/u.test(source)) return Promise.resolve(text)
  if (jp) {
    const word = source.replace(/[.?!。！]+$/, '').toUpperCase()
    if (Object.hasOwn(readings, word)) return Promise.resolve(readings[word])
  }
  let cache = pending.get(owner)
  if (!cache) {
    cache = new Map()
    pending.set(owner, cache)
  }
  const key = pref.modelRevision + ':' + String(jp) + source
  // Reuse only within the same message. Temporary conversations stay isolated.

  const found = cache.get(key)
  if (found) return found
  const job = host(jp ? 'translateVoice' : 'translateEnglish', source)
    .then((result: string) => {
      if (!result?.trim() || (jp ? !kana.test(result) : !/[a-z]/i.test(result)))
        throw Error('No usable translation')
      return result.trim()
    })
    .catch((error) => {
      cache.delete(key)
      throw error
    })
  cache.set(key, job)
  return job
}

// Translate the visible page only. Never replace source text or feed a translation into a new prompt.
export function useDialoguePage(owner: object | undefined, text: string, enabled: boolean) {
  const jp = pref.dialogueLanguage === 'Japanese'
  const [result, set] = useState<{ owner: object; text: string; jp: boolean; value: string }>()
  const active = !!owner && enabled && !!text && (jp || kana.test(text))
  useEffect(() => {
    if (!active || !owner) return
    let cancelled = false
    const run = async () => {
      const lines: string[] = []
      for (const part of subtitles(text)) {
        if (cancelled) return
        try {
          lines.push(await localized(owner, part, jp))
        } catch {
          lines.push(part)
        }
      }
      if (!cancelled) set({ owner, text, jp, value: lines.join(' ') })
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [active, owner, text, jp])
  return active && result?.owner === owner && result?.text === text && result.jp === jp
    ? result.value
    : text
}

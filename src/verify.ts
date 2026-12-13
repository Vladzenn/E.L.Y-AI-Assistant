import { state as s, save, send, resume, manage, reset } from './store'
import { host } from './client'
import { respond } from './store'
import { replay, pause, stop } from './speech'
const delay = (n: number) => new Promise((r) => setTimeout(r, n))
async function until(fn: () => boolean) {
  for (let i = 0; i < 900; i++) {
    if (fn()) return
    if (s.error) throw Error(s.error)
    await delay(100)
  }
  throw Error('timeout ' + s.phase + ' ' + s.items.map((i) => i.type))
}
export async function verify(path: string) {
  const facts: string[] = []
  try {
    await until(() => s.online)
    facts.push('signed in ' + s.plan + ' models ' + s.models.length)
    save({ cwd: path, auto: false, sandbox: 'read-only', approval: 'on-request' })
    const voices = await host('voices')
    for (const v of voices) {
      const wav = await host('speak', {
        engine: 'Windows',
        voice: v.name,
        text: 'Ready.',
        rate: 1,
        pitch: 5,
      })
      if (!wav.startsWith('UklGR') || wav.length < 1000) throw Error('Speech failed')
      facts.push(v.name + ' ' + wav.length)
    }
    save({ volume: 0 })
    replay({ kind: 'Preview', text: 'A sample to check local playback.' })
    await delay(350)
    pause()
    await delay(200)
    facts.push('paused ' + s.paused)
    pause()
    await until(() => !s.speaking)
    facts.push('audio finished ' + (s.error || 'ok'))
    stop()
    s.draft =
      'Test E.L.Y permission handling. Request elevated permissions for a single harmless PowerShell command Write-Output ELY_STORED using require_escalated, with justification "May I test approval handling?". Do not modify anything. If denied, do not retry. Finish with exactly ELY_STORED.'

    await send()
    if (!s.busy) throw Error('No active task before close')
    const background = await host('verifyHide')
    facts.push('background ' + JSON.stringify(background))
    if (background.visible || !background.tray || !background.running)
      throw Error('Close to tray failed')
    await until(() => {
      const r = s.requests[0]
      if (r) {
        facts.push('declining ' + r.method)
        respond(r, false)
      }
      return !s.busy
    })

    const restored = await host('verifyRestore')
    if (!restored.visible || restored.running !== background.running) throw Error('Restore failed')
    facts.push('restored with same Codex process')
    facts.push(
      'projects ' +
        s.nativeProjects.length +
        ' recent ' +
        s.threads.length +
        ' usage windows ' +
        [s.limits?.primary, s.limits?.secondary].filter(Boolean).length,
    )
    facts.push(s.items.map((i) => i.type).join(','))
    const id = s.thread
    facts.push('turn ' + s.phase + ' ' + s.policy)
    await manage(id, 'Rename', 'ELY verification')
    reset()
    await resume(id)
    if (!s.items.some((i) => i.type === 'agentMessage' && i.text?.includes('ELY_STORED')))
      throw Error('missing agent message')
    facts.push('resumed ' + s.title + ' ' + s.items.length)
    await manage(id, 'Archive')
    facts.push('archived')
  } catch (e) {
    facts.push('failed ' + e)
  }
  ;(window as any).report = facts
}

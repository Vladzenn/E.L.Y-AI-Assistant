import type { Row } from './client'
export const names = ['E.L.Y', 'Miku', 'Teto', 'Neru']
export const roles = ['Coordinator', 'Implementation', 'Design', 'Review']
export const keyOf = (m: Row) => m.providerID + '/' + m.id
export function free(m: Row) {
  return /(?:^|[:/-])free$/i.test(m.id) && m.zeroCost === true
}
export function pick(models: Row[], key: string, onlyFree: boolean) {
  const list = models.filter((m) => !onlyFree || free(m))
  if (key) return list.find((m) => keyOf(m) === key)
  return (
    [
      'orcarouter/orcarouter/free',
      'openrouter/openrouter/free',
      'opencode/deepseek-v4.1-flash-free',
    ]
      .map((k) => list.find((m) => keyOf(m) === k))
      .find(Boolean) ?? list.find(free)
  )
}
export function plan(text: string) {
  const data = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''))
  if (
    !Array.isArray(data) ||
    !data.length ||
    data.length > 3 ||
    new Set(data.map((x) => x.agent)).size !== data.length ||
    data.some(
      (x) =>
        !names.slice(1).includes(x.agent) ||
        typeof x.task !== 'string' ||
        !x.task.trim() ||
        x.task.length > 4000,
    )
  )
    throw Error('Invalid delegation plan. No workers started.')
  return data as { agent: string; task: string }[]
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
export function route(mode: string, text: string, worker: string) {
  if (mode === 'Parallel review') return ['Teto', 'Neru']
  if (mode === 'Solo') return [worker]
  if (mode === 'Team') return ['Teto', 'Miku', 'Neru']
  if (
    /^(review|audit|inspect|check)\b/i.test(text.trim()) &&
    !/\b(fix|implement|change)\b/i.test(text)
  )
    return ['Neru']
  const team =
    /\b(design|mockup|prototype)\b/i.test(text) && /\b(build|implement|code)\b/i.test(text)
  return [
    ...(team ? ['Teto'] : []),
    /^(design|sketch|mockup)\b/i.test(text) && !team ? 'Teto' : 'Miku',
    ...(/\b(independent review|peer review|then review)\b/i.test(text) ? ['Neru'] : []),
  ]
}
function trace(rows: Row[]) {
  return [...rows].reverse().flatMap((m) =>
    m.type !== 'assistant'
      ? []
      : (m.content || []).flatMap((p: Row) => {
          if (p.type === 'tool') {
            const args = p.state?.input || {}
            const file = [args.path, args.filePath, args.file].find((x) => typeof x === 'string')
            return [
              String(p.name || p.tool || 'Tool').slice(0, 45) +
                ' / ' +
                (p.state?.status || 'started') +
                (file ? ' / ' + file.split(/[\\/]/).pop()?.slice(0, 130) : ''),
            ]
          }
          if (p.type === 'text' && p.text && m.finish === 'tool-calls')
            return [
              String(p.text)
                .replace(/(?:sk-|Bearer |password[=:])\S+/gi, '[redacted]')
                .slice(0, 300),
            ]
          return []
        }),
  )
}
export type Job = {
  changes?: Row[]
  start?: number
  end?: number
  events?: string[]
  last?: number
  tokens?: number
  cost?: number
  agent: string
  task: string
  status: string
  answer: string
  id: string
  model: string
  permission?: Row
  stop?: boolean
}
type Options = {
  mode?: string
  display?: string
  cwd: string
  model: Row
  files: string[]
  memory: string
  group: boolean
  target: string
  models?: Record<string, Row>
  notes?: Record<string, string>
}
export class Team {
  host!: (op: string, data?: any) => Promise<any>
  refresh = () => {}
  connect(host: Team['host'], refresh: () => void) {
    this.host = host
    this.refresh = refresh
  }
  mode = 'Auto'
  worker = 'Miku'
  inspector = ''
  log = false
  pending = new Set<string>()
  privateLines: Record<string, { from: string; text: string }[]> = {}
  async chat(model: Row) {
    const who = this.target,
      message = this.draft.trim()
    if (!message || this.pending.has(who)) return
    if (this.files.length) {
      this.error = 'Personal chat is text only. Use Assign for attachments.'
      this.refresh()
      return
    }
    const thread = this.privateLines[who] || []
    const prompt =
      'You are ' +
      who +
      ', a friendly resident of the E.L.Y estate with Miku, Teto, Neru, E.L.Y and Nano the Shih Tzu. Personal conversation only. No file or project access. Never claim to perform work.\n' +
      [
        ...thread.slice(-8).map((l) => l.from + ': ' + l.text.slice(0, 1500)),
        'You: ' + message,
      ].join('\n')
    this.pending.add(who)
    this.draft = ''
    this.error = ''
    this.privateLines[who] = [...thread, { from: 'You', text: message }].slice(-99)
    this.refresh()
    try {
      const r = await this.api('chat', '', {
        model: { providerID: model.providerID, id: model.id },
        prompt,
      })
      if (!r.data?.text) throw Error('Empty response')
      this.privateLines[who].push({ from: who, text: r.data.text })
    } catch (e) {
      this.privateLines[who].push({ from: 'System', text: String(e) })
    } finally {
      this.pending.delete(who)
      this.saveChat()
      this.refresh()
    }
  }
  saveChat() {
    try {
      localStorage.setItem('ely.social.3', JSON.stringify(this.privateLines))
    } catch {
      this.error = 'Chat storage full'
    }
  }
  transfer() {
    const { draft, files, target } = this
    this.select()
    if (this.draft && draft) this.draft += '\n'
    this.draft += draft
    this.files = [...new Set([...this.files, ...files])]
    this.drafts.delete(target)
    this.worker = target
    this.mode = 'Solo'
    this.refresh()
  }
  id = 'workplace'
  history: Row[] = []
  jobs: Job[] = []
  models: Row[] = []
  activities = names.map(() => 'Idle')
  expanded = false
  page = 'House'

  conversations: Record<string, { from: string; text: string }[]> = {}
  private drafts = new Map<string, { text: string; files: string[] }>()
  private project = ''
  select(name?: string) {
    this.log = false
    this.drafts.set(this.group ? 'Team' : this.target, { text: this.draft, files: this.files })
    this.target = name || names[0]
    this.group = !name
    const saved = this.drafts.get(name || 'Team')
    this.draft = saved?.text || ''
    this.files = saved?.files || []
    this.error = ''
  }
  restore(folder: string) {
    try {
      if (!this.pending.size)
        this.privateLines = JSON.parse(localStorage.getItem('ely.social.3') || '{}')
    } catch {}
    if (folder === this.project) return
    if (this.project) {
      this.draft = ''
      this.files = []
      this.drafts.clear()
      this.history = []
      this.jobs = []
    }
    this.project = folder
    this.conversations = {}
    try {
      const saved = JSON.parse(localStorage.getItem('ely.house.v2.' + folder) || '{}')
      this.conversations = saved.conversations || {}
      this.jobs = (saved.jobs || []).map((job: Job) =>
        ['Starting', 'Working', 'Waiting'].includes(job.status)
          ? {
              ...job,
              status: 'Disconnected',
              answer: 'Check this session in OpenCode before restarting work.',
            }
          : job,
      )
      this.history = this.jobs
        .filter((j) => !!j.answer)
        .reverse()
        .map((j) => ({ key: j.id, session: j.id, kind: 'Final', workplace: true, text: j.answer }))
    } catch {}
  }
  persist() {
    if (!this.project) return
    try {
      localStorage.setItem(
        'ely.house.v2.' + this.project,
        JSON.stringify({
          conversations: this.conversations,
          jobs: this.jobs.slice(0, 35).map((j) => ({
            ...j,
            permission: undefined,
          })),
        }),
      )
    } catch {
      this.error = 'Could not save local Workplace history.'
    }
  }
  forget() {
    delete this.privateLines[this.target]
    this.saveChat()
    delete this.conversations[this.target]
    this.persist()
    this.refresh()
  }
  target = names[0]
  group = true
  loading = false
  error = ''
  busy = false
  cancelled = false
  draft = ''
  files: string[] = []
  get phase() {
    return this.jobs.some((j) => j.permission)
      ? 'Awaiting approval'
      : this.busy
        ? 'Working'
        : 'Idle'
  }
  api(action: string, id = '', body?: Row, request?: string) {
    return this.host('workplaceProvider', { action, id, body, request })
  }
  async discover() {
    if (this.loading || this.busy) return
    this.loading = true
    this.error = ''
    this.refresh()
    try {
      for (let i = 0; i < 10; i++) {
        this.models = await this.api('models')
        if (this.models.length) return
        await sleep(700)
      }
      throw Error('No connected chat models. Check OpenCode and refresh.')
    } catch (e) {
      this.error = String(e)
    } finally {
      this.loading = false
      this.refresh()
    }
  }
  private replying = new Set<Job>()
  async reply(j: Job, decision: string) {
    const id = j.permission?.id
    if (!id || this.replying.has(j)) return
    this.replying.add(j)
    try {
      await this.api('permission', j.id, { decision }, id)
      if (j.permission?.id === id) j.permission = undefined
    } catch (e) {
      this.error = String(e)
    }
    this.replying.delete(j)
    this.refresh()
  }
  async cancel(j?: Job) {
    if (!j) this.cancelled = true
    for (const item of j
      ? [j]
      : this.jobs.filter((x) => ['Starting', 'Working', 'Waiting'].includes(x.status))) {
      item.stop = true
      if (item.id)
        try {
          await this.api('interrupt', item.id, {})
        } catch (e) {
          this.error = 'Check session ' + item.id + ' in OpenCode. ' + e
        }
    }
    this.refresh()
  }
  async run(agent: string, task: string, o: Options, readOnly = false) {
    if (this.cancelled) throw Error('Cancelled')

    const notes = o.notes?.[agent]
    o = {
      ...o,
      model: o.models?.[agent] || o.model,
      memory: [o.memory, notes].filter(Boolean).join('\n'),
    }
    const j: Job = {
      agent,
      task: o.display || task,
      start: Date.now(),
      events: [],
      status: 'Starting',
      id: '',
      answer: '',
      model: keyOf(o.model),
    }
    this.jobs.unshift(j)
    this.refresh()
    const check = () => {
      if (j.stop || this.cancelled) throw Error('Cancelled')
    }
    try {
      const model = { id: o.model.id, providerID: o.model.providerID }
      const r = await this.api('create', '', {
        location: { directory: o.cwd },
        model,
        agent: readOnly ? 'plan' : 'build',
        ...(readOnly
          ? {
              permissions: ['edit', 'write', 'bash', 'shell', 'apply_patch', 'task'].map(
                (action) => ({ action, resource: '*', effect: 'deny' }),
              ),
            }
          : {}),
      })
      j.id = r.data.id
      check()
      const session = (await this.api('info', j.id)).data
      if (!session.model || keyOf(session.model) !== j.model)
        throw Error('Selected model unavailable. Stopped before sending.')
      check()
      const files = o.files.map((f) => ({
        uri: f.startsWith('data:image/')
          ? f
          : encodeURI('file:///' + f.replaceAll('\\', '/'))
              .replaceAll('#', '%23')
              .replaceAll('?', '%3F'),
      }))
      const text =
        'You are ' +
        agent +
        ' (' +
        roles[names.indexOf(agent)] +
        ') in E.L.Y Workplace. Work only on this assignment. Do not spawn agents. ' +
        (o.memory ? 'Project notes:\n' + o.memory + '\n' : '') +
        '\n' +
        task

      const previous = o.group ? [] : (this.conversations[agent] || []).slice(-6)
      const context = previous.length
        ? '\nRecent dialogue for reference only:\n' +
          previous.map((l) => l.from + ': ' + l.text.slice(0, 1000)).join('\n') +
          '\nCurrent assignment:\n'
        : ''
      await this.api('prompt', j.id, {
        text: context ? text.slice(0, -task.length) + context + task : text,
        files,
        delivery: 'steer',
      })
      if (j.stop || this.cancelled) await this.cancel(j)
      j.status = 'Working'
      this.refresh()
      let poll = 0
      for (;;) {
        check()
        await sleep(950)
        check()
        const [info, permissions] = await Promise.all([
          this.api('info', j.id),
          this.api('permissions', j.id),
        ])
        check()
        j.permission = permissions.data[0]
        const status = j.permission ? 'Waiting' : 'Working'
        if (status !== j.status) {
          j.status = status
          this.refresh()
        }
        const time = info.data.time
        const active = (time.busy || 0) > (time.idle || 0)
        if (j.permission || (active && Date.now() - poll < 3200)) continue
        poll = Date.now()
        const rows: Row[] = (await this.api('messages', j.id)).data
        check()
        const events: string[] = trace(rows).slice(-60)
        if (JSON.stringify(events) !== JSON.stringify(j.events)) {
          j.events = events
          j.last = Date.now()
        }
        const usage = rows.filter((m) => m.type === 'assistant')
        if (usage.some((m) => m.tokens))
          j.tokens = usage.reduce((a, m) => a + (m.tokens?.input || 0) + (m.tokens?.output || 0), 0)
        if (usage.some((m) => typeof m.cost === 'number'))
          j.cost = usage.reduce((a, m) => a + (m.cost || 0), 0)
        this.refresh()
        if (active) continue
        if (!rows.length || rows[0].type === 'user') continue
        if (rows[0].outcome === 'failed' || rows[0].type === 'error')
          throw Error(agent + ' failed. Check the model or session in OpenCode.')
        if (rows[0].type === 'idle' && ['interrupted', 'cancelled'].includes(rows[0].outcome))
          throw Error('Interrupted')
        const last = rows.find((m) => m.type === 'assistant')
        if (rows[0].type !== 'idle' && (!last?.time?.completed || last.finish === 'tool-calls'))
          continue
        j.answer =
          last?.content
            ?.filter((p: Row) => p.type === 'text')
            .map((p: Row) => p.text)
            .join('\n') || ''
        if (!j.answer) throw Error('No final reply from ' + agent)
        if (o.mode && !readOnly) {
          try {
            const diffs = await this.api('diff', j.id)
            if (Array.isArray(diffs))
              j.changes = diffs.map(({ file, status, additions, deletions }) => ({
                file,
                status,
                additions,
                deletions,
              }))
          } catch {}
        }
        check()
        j.status = 'Done'
        return j.answer
      }
    } catch (e) {
      j.status = j.stop || this.cancelled ? 'Stopped' : 'Failed'
      j.answer = String(e)
      if (j.id && j.status === 'Failed') await this.cancel(j)
      throw e
    } finally {
      j.end = Date.now()
      j.permission = undefined
      this.persist()
      this.refresh()
    }
  }
  async send(text: string, o: Options) {
    if (this.busy || !text.trim() || !o.cwd || !o.model) return
    this.busy = true
    this.error = ''
    this.cancelled = false
    this.draft = ''
    this.files = []
    this.refresh()
    try {
      let answer = ''
      if (o.mode) {
        const agents = route(o.mode, text, o.target)
        const reports: string[] = []
        if (o.mode === 'Parallel review') {
          const independent = await Promise.allSettled(
            agents.map((name, i) =>
              this.run(
                name,
                (i
                  ? 'Assess correctness and edge cases.'
                  : 'Assess clarity, design and usability.') +
                  ' Read only. Review independently.\n' +
                  text,
                { ...o, group: true, display: text },
                true,
              ),
            ),
          )
          for (const [i, result] of independent.entries())
            reports.push(
              agents[i] +
                '\n' +
                (result.status === 'fulfilled' ? result.value : String(result.reason)),
            )
          if (this.cancelled || independent.every((x) => x.status === 'rejected'))
            throw Error(reports.join('\n'))
        } else
          for (const name of agents) {
            const stage =
              name === 'Neru'
                ? 'Read-only review. Inspect results, list findings. Do not edit.'
                : name === 'Teto' && agents.length > 1
                  ? 'Prepare a concise design handoff. No edits.'
                  : 'Implement the assignment and verify results.'
            const result = await this.run(
              name,
              stage + '\nRequest: ' + text + '\n' + reports.map((s) => s.slice(0, 1800)).join('\n'),
              { ...o, group: true, display: text },
              name === 'Neru' || (name === 'Teto' && agents.length > 1),
            )
            reports.push(name + '\n' + result)
          }
        answer = reports.join('\n\n')
      } else if (o.group) {
        const tasks = plan(
          await this.run(
            names[0],
            'Plan only. Return only a JSON array of 1 to 3 objects {"agent":"Miku","task":"specific assignment"}. Use each at most once. Miku implements, Teto designs, Neru reviews. Choose the fewest necessary. No tools. Request: ' +
              text,
            o,
            true,
          ),
        )
        let reports = ''
        for (const t of tasks) {
          const result = await this.run(
            t.agent,
            t.task + (reports ? '\nPrevious reports for context:\n' + reports : ''),
            o,
          )
          reports += t.agent + ' — ' + result.slice(0, 4000) + '\n'
        }
        answer = await this.run(
          names[0],
          'Summarize the following work and outstanding issues. Use reports only. No tools. Request: ' +
            text +
            '\nReports:\n' +
            reports,
          { ...o, files: [] },
          true,
        )
      } else answer = await this.run(o.target, text, o)

      if (!o.group && !o.mode) {
        this.conversations[o.target] = [
          ...(this.conversations[o.target] || []),
          { from: 'You', text: text.slice(0, 8000) },
          { from: o.target, text: answer.slice(0, 12000) },
        ].slice(-24)
      }
      const detail = {
        key: this.jobs[0].id,
        session: this.jobs[0].id,
        workplace: true,
        kind: 'Final',
        text: answer,
      }
      this.history.push(detail)
      this.history = this.history.slice(-60)
      window.dispatchEvent(new CustomEvent('dialogue', { detail }))
    } catch (e) {
      this.error = String(e)
      if (this.group && !this.draft) {
        this.draft = text
        this.files = o.files
      } else if (!this.group) this.drafts.set('Team', { text, files: o.files })
    } finally {
      this.busy = false
      this.jobs = this.jobs.slice(0, 100)
      this.persist()
      this.refresh()
    }
  }
}
export const team = new Team()

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Team, plan, pick, free } from '../src/team.ts'
const model = { providerID: 'orcarouter', id: 'orcarouter/free', zeroCost: true }
const options = { cwd: 'R:/Example', target: 'Miku', model, files: [], memory: '', group: true }
test('Free-only selection excludes unpriced and paid routes, never replaces a missing choice', () => {
  const paid = { ...model, id: 'fast', zeroCost: false }
  assert.equal(free({ ...model, zeroCost: false }), false)
  assert.equal(free({ ...model, zeroCost: undefined }), false)
  assert.equal(pick([paid, model], '', true), model)
  assert.equal(pick([paid, model], 'orcarouter/fast', true), undefined)
  assert.equal(pick([paid, model], 'orcarouter/fast', false), paid)
  assert.equal(pick([paid], '', false), undefined)
  assert.equal(pick([model], 'unavailable', true), undefined)
})
test('The planner cannot introduce unknown workers, empty tasks, or recursive delegation', () => {
  const valid = { agent: 'Miku', task: 'test' }
  for (const data of [
    [],
    [valid, valid],
    [{ agent: 'E.L.Y', task: 'delegate' }],
    [{ agent: 'Neru', task: '' }],
    [{ agent: 'unknown', task: 'go' }],
  ])
    assert.throws(() => plan(JSON.stringify(data)))
  assert.deepEqual(plan(JSON.stringify([valid])), [valid])
})
test('OpenCode model mismatch stops before prompt submission', async () => {
  const t = new Team(),
    calls = []
  t.connect(
    async (_, r) => {
      calls.push(r.action)
      return { data: { id: 'x', model: { ...model, id: 'premium' } } }
    },
    () => {},
  )
  await assert.rejects(t.run('Miku', 'test', options), /unavailable/)
  assert.ok(!calls.includes('prompt'))
})
test('Cancellation during session creation prevents dispatch', async () => {
  const t = new Team()
  t.connect(
    async (_, r) => {
      assert.equal(r.action, 'create')
      await t.cancel()
      return { data: { id: 'x' } }
    },
    () => {},
  )
  await assert.rejects(t.run('Miku', 'test', options), /Cancelled/)
  assert.equal(t.jobs[0].status, 'Stopped')
})
test('Team runs an isolated planner, worker and summary with the pinned model', async () => {
  const t = new Team(),
    sessions = [],
    prompts = []
  const responses = ['[{"agent":"Teto","task":"inspect"}]', 'checked controls', 'report']
  globalThis.window = new EventTarget()
  t.connect(
    async (_, r) => {
      switch (r.action) {
        case 'create':
          sessions.push(r.body)
          return { data: { id: String(sessions.length) } }
        case 'info':
          return { data: { model, time: { busy: 1, idle: 2 } } }
        case 'prompt':
          prompts.push(r.body.text)
          return {}
        case 'permissions':
          return { data: [] }
        case 'messages':
          return {
            data: [
              { type: 'idle', outcome: 'completed' },
              { type: 'assistant', content: [{ type: 'text', text: responses[+r.id - 1] }] },
            ],
          }
        default:
          throw Error(r.action)
      }
    },
    () => {},
  )
  await t.send('review controls', options)
  assert.equal(t.error, '')
  assert.deepEqual(
    sessions.map((s) => s.agent),
    ['plan', 'build', 'plan'],
  )
  assert.ok(sessions.every((s) => s.model.id === model.id))
  assert.match(prompts[2], /checked controls/)
  assert.equal(t.history[0].text, 'report')
  assert.equal(t.busy, false)
})

test('Switching residents keeps drafts and attachments separate', () => {
  const t = new Team()
  t.draft = 'delegate'
  t.files = ['team.txt']
  t.select('Teto')
  assert.equal(t.draft, '')
  assert.deepEqual(t.files, [])
  t.draft = 'draw'
  t.select('Neru')
  assert.equal(t.draft, '')
  t.select('Teto')
  assert.equal(t.draft, 'draw')
  t.select()
  assert.equal(t.draft, 'delegate')
  assert.deepEqual(t.files, ['team.txt'])
})
test('Local resident dialogue survives a restart and is scoped by project', () => {
  const db = new Map()
  const previous = globalThis.localStorage
  try {
    globalThis.localStorage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) }
    const a = new Team()
    a.restore('A')
    a.conversations.Miku = [{ from: 'You', text: 'first' }]
    a.persist()
    const b = new Team()
    b.restore('B')
    assert.deepEqual(b.conversations, {})
    b.restore('A')
    assert.deepEqual(b.conversations, a.conversations)
    b.select('Miku')
    b.forget()
    b.restore('B')
    b.restore('A')
    assert.deepEqual(b.conversations, {})
  } finally {
    globalThis.localStorage = previous
  }
})
test('Direct assignments apply the pinned resident model and only that resident notes and context', async () => {
  const t = new Team()
  const alt = { id: 'another:free', providerID: 'openrouter' }
  t.conversations = {
    Neru: [{ from: 'You', text: 'unrelated' }],
    Miku: [{ from: 'You', text: 'previous' }],
  }
  let sent
  t.connect(
    async (_, r) => {
      if (r.action === 'create') {
        assert.deepEqual(r.body.model, alt)
        return { data: { id: 'direct' } }
      }
      if (r.action === 'info') return { data: { model: alt, time: { busy: 0, idle: 3 } } }
      if (r.action === 'prompt') {
        sent = r.body.text
        return {}
      }
      if (r.action === 'permissions') return { data: [] }
      if (r.action === 'messages')
        return {
          data: [
            { type: 'idle' },
            { type: 'assistant', content: [{ type: 'text', text: 'done' }] },
          ],
        }
      throw Error(r.action)
    },
    () => {},
  )
  const reply = await t.run('Miku', 'hello', {
    ...options,
    group: false,
    notes: { Miku: 'mine', Neru: 'other' },
    models: { Miku: alt },
  })
  assert.equal(reply, 'done')
  assert.match(sent, /previous/)
  assert.match(sent, /mine/)
  assert.doesNotMatch(sent, /unrelated|other/)
})

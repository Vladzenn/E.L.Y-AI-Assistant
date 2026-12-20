import test from 'node:test'
import assert from 'node:assert/strict'
import { assignments, deliveries, deliveryMail, Team } from '../src/team.ts'
import { arrival } from '../src/arrival.ts'
import { spriteFrame } from '../src/animation.ts'
import { conversation, today } from '../src/life.ts'

test('Auto coordinates parallel researchers, then work, review and a single Ely report', async () => {
  const task = 'parallel research and review after'
  const plan = JSON.stringify(
    ['Miku', 'Teto', 'Ely', 'Neru'].map((agent, i) => ({
      agent,
      task: 'assignment ' + i,
      stage: ['research', 'research', 'work', 'review'][i],
    })),
  )
  assert.throws(() => assignments('[{"agent":"Miku","stage":"work","task":"only one"}]', task))
  const t = new Team(),
    calls = [],
    store = new Map()
  globalThis.localStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) }
  globalThis.window = new EventTarget()
  t.restore('project')
  t.connect(
    () => {},
    () => {},
  )
  let running = 0,
    peak = 0
  t.run = async (agent, text, o, readOnly) => {
    calls.push([agent, readOnly])
    t.jobs.unshift({ id: String(calls.length), agent })
    if (calls.length === 1) return plan
    if (calls.length === 6) return 'Combined'
    running++
    peak = Math.max(peak, running)
    await new Promise((resolve) => setTimeout(resolve, 10))
    running--
    return agent + ' complete'
  }
  await t.send(task, { mode: 'Auto', group: true, model: {}, cwd: 'project', files: [] })
  assert.equal(t.error, '')
  assert.equal(peak, 2)
  assert.deepEqual(calls, [
    ['Ely', true],
    ['Miku', true],
    ['Teto', true],
    ['Ely', false],
    ['Neru', true],
    ['Ely', true],
  ])
  const restored = new Team()
  restored.restore('project')
  assert.deepEqual(
    restored.history.map((x) => [x.from, x.text]),
    [['Ely', 'Combined']],
  )
  delete globalThis.localStorage
  delete globalThis.window
})
test('no alerts for baseline, outgoing messages, unchanged messages or switching views', () => {
  const signal = { key: 'one', source: 'row', incoming: true }
  assert.equal(arrival(undefined, signal), false)
  assert.equal(arrival(signal, signal), false)
  assert.equal(arrival(signal, { ...signal, source: 'sidebar' }), false)
  assert.equal(arrival(signal, { ...signal, key: 'two', incoming: false }), false)
  assert.equal(arrival(signal, { ...signal, key: 'two' }), true)
})
test('distinct overhead activities and three hours of unique exchanges', () => {
  assert.equal(new Set([3, 4, 5, 7].map((a) => spriteFrame(0, true, -1, a))).size, 4)
  const day = today()
  const seen = new Set()
  for (let k = 0; k < 640; k++) {
    const lines = conversation(0, 2, 'Walking', 'Walking', k, day)
    assert.ok(lines.length >= 2)
    seen.add(lines.join('|'))
  }
  assert.equal(seen.size, 640)
})

test('Workplace only accepts explicit deliveries and preserves spaces',()=>{
  assert.deepEqual(deliveries({
    answer:'DELIVER: results/final report.zip\n[report](summary%20notes.txt) [remote](https://example.org/archive.zip)',
    changes:[{file:'results/final report.zip'},{file:'obsolete',status:'deleted'},{file:'index.html'}]
  }),['results/final report.zip'])
  assert.deepEqual(deliveryMail({answer:'DELIVER MESSAGE: Ready for you.\nRoutine update\nDELIVER: https://example.org/doc\n~~~\nDELIVER: example.zip\n~~~'}),{files:[],messages:['Ready for you.']})
})

test('refreshing a disconnected assignment recovers files without submitting work',async()=>{
 const team=new Team()
 const job={id:'record',agent:'Miku',status:'Disconnected',answer:'',task:'Export'}
 team.jobs.push(job)
 const calls=[]
 team.connect(async(_,request)=>{
  calls.push(request.action)
  if(request.action==='info')return {data:{time:{idle:4,busy:1}}}
  if(request.action==='diff')return [{file:'archive.zip'}]
  return {data:[{type:'idle'},{type:'assistant',content:[{type:'text',text:'DELIVER: archive.zip'}]}]}
 },()=>{})
 await team.checkDelivery(job)
 assert.equal(job.status,'Done')
 assert.deepEqual(deliveries(job),['archive.zip'])
 assert.deepEqual(calls,['info','messages','diff'])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { route, Team } from '../src/team.ts'
import { calendar, dayKey } from '../src/life.ts'
import { pathBetween, room, desk, destination, meeting, bed, routine } from '../src/residentRoutes.ts'
test('a simple implementation takes one worker and a requested review has no writer', () => {
  assert.deepEqual(route('Auto', 'fix the spacing', 'Teto'), ['Miku'])
  assert.deepEqual(route('Auto', 'review code', 'Teto'), ['Neru'])
  assert.deepEqual(route('Auto', 'design and build this then review', 'Miku'), [
    'Teto',
    'Miku',
    'Neru',
  ])
  assert.deepEqual(route('Solo', 'design and build', 'E.L.Y'), ['E.L.Y'])
  assert.deepEqual(route('Parallel review', 'audit', 'E.L.Y'), ['Teto', 'Neru'])
})
test('personal chat remains isolated while work runs and the user changes resident', async () => {
  const t = new Team()
  t.select('Miku')
  t.busy = true
  t.draft = 'hi'
  const calls = []
  t.connect(
    async (_, r) => {
      calls.push(r)
      return { data: { text: 'hey' } }
    },
    () => {},
  )
  const promise = t.chat({ providerID: 'mock', id: 'free' })
  t.select('Neru')
  t.draft = 'unrelated'
  await promise
  assert.equal(calls.length, 1)
  assert.equal(calls[0].action, 'chat')
  assert.deepEqual(Object.keys(calls[0].body).sort(), ['model', 'prompt'])
  assert.equal(t.jobs.length, 0)
  assert.equal(t.privateLines.Miku[1].text, 'hey')
  assert.equal(t.draft, 'unrelated')
  assert.equal(t.busy, true)
})
test('birthdays use local dates and do not change with weather', () => {
  for (const [md, who] of [
    ['04-01', 'Teto'],
    ['08-31', 'Miku'],
    ['09-15', 'E.L.Y'],
    ['11-01', 'Neru'],
  ]) {
    const key = dayKey(new Date('2027-' + md + 'T00:01:00'))
    assert.ok(calendar(key, 'Snow').event.startsWith(who))
  }
})
test('offices have separate seats and routes, all floors connect', () => {
  const chairs = new Set()
  for (let i = 0; i < 4; i++) {
    assert.equal(desk(i).y, 0)
    assert.equal(bed(i).y,7.2)
    assert.ok(pathBetween(room(i), desk(i)).some((p) => p.y === 7.2))
    assert.equal(pathBetween(desk(i), meeting(i)).at(-1).y, 0)
    const party = destination(i, 1, 18, true, false)
    chairs.add(party.x + ' ' + party.z)
  }
  assert.equal(chairs.size, 4)
  const path=pathBetween(desk(0),routine(2,1))
  assert.equal(path.at(-1).y,10.8)
  assert.equal(path.filter((p,i)=>i>0&&p.y!==path[i-1].y).length,6)
})

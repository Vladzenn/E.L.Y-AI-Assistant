import test from 'node:test'
import assert from 'node:assert/strict'
import { empty, pack, unpack, agenda } from '../src/plan.ts'
import { destination } from '../src/residentRoutes.ts'
import { conversation, calendar } from '../src/life.ts'
test('Dayline/1 round-trip preserves photo bytes, exclusions and completion marks', async () => {
  const plan = empty()
  plan.events.push({
    id: 1,
    title: 'Walk',
    description: '',
    startDate: '2026-01-01',
    startMinute: 520,
    endMinute: 550,
    recurrence: 'WEEKLY',
    weekdayMask: 1,
  })
  plan.done = [{ id: 1, date: '2026-01-05' }]
  plan.overrides = [{ scheduleId: 1, occurrenceDate: '2026-01-12', isCancelled: true }]
  plan.photos = [{ id: 'one', date: '2026-01-03' }]
  const images = [new Uint8Array([1, 2, 3, 4])]
  const bytes = await (await pack(plan, images)).arrayBuffer()
  assert.equal(new DataView(bytes).getUint16(0), 9)
  assert.deepEqual(await unpack(bytes), { p: plan, images })
  assert.equal(agenda(plan, '2026-01-05').length, 1)
  assert.equal(agenda(plan, '2026-01-12').length, 0)
  new Uint8Array(bytes)[24] ^= 1
  await assert.rejects(unpack(bytes), /checksum/)
})
test('movie night includes the television, takes breaks and cycles dialogue', () => {
  for (let i = 0; i < 4; i++) {
    const poses = Array.from(
      { length: 12 },
      (_, n) => destination(i, n, 20, 'Movie night', false).pose,
    )
    assert.ok(poses.includes('Watching TV') && !poses.includes('Eating') && new Set(poses).size > 1)
  }
  const day = { ...calendar('2026-12-18', 'Clear'), event: 'Movie night', key: '2026-12-18' }
  assert.equal(
    new Set(
      Array.from(
        { length: 10 },
        (_, k) => conversation(0, 1, 'Watching TV', 'Watching TV', k, day)[0],
      ),
    ).size,
    10,
  )
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { projects, belongs, usageWindows, ordered } from '../src/projects.ts'
test('Desktop projects preserve names and match legacy chats without duplicating Windows folders', () => {
  const items = projects(
    [{ id: 'p', name: 'Custom title', roots: [{ path: 'R:\\Folder' }, { path: 'D:\\Other' }] }],
    ['r:/folder/', 'D:\\New'],
  )
  assert.equal(items.length, 2)
  assert.equal(items[0].name, 'Custom title')
  assert.equal(belongs({ cwd: '\\\\?\\R:\\Folder' }, items[0]), true)
  assert.equal(belongs({ cwd: 'D:/other/' }, items[0]), true)
  assert.equal(belongs({ projectId: 'another', cwd: 'R:\\Folder' }, items[0]), false)
  assert.equal(belongs({ projectId: 'p', cwd: 'D:\\Unrelated' }, items[0]), true)
})
test('Global recents retain distinct threads in recency order', () => {
  const rows = ordered([
    { id: 'a', updatedAt: 5 },
    { id: 'b', updatedAt: 3, recencyAt: 8 },
    { id: 'a', updatedAt: 7 },
  ])
  assert.deepEqual(
    rows.map((t) => t.id),
    ['b', 'a'],
  )
})
test('Remaining usage uses real limits only', () => {
  assert.deepEqual(usageWindows(null), [])
  assert.deepEqual(usageWindows({ primary: { usedPercent: null } }), [])
  assert.deepEqual(
    usageWindows({
      primary: { windowDurationMins: 300, usedPercent: 21 },
      secondary: { windowDurationMins: 10080, usedPercent: 100 },
    }).map((w) => [w.label, w.left]),
    [
      ['5h', 79],
      ['Weekly', 0],
    ],
  )
})

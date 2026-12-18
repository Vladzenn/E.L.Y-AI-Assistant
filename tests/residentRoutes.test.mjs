import test from 'node:test'
import assert from 'node:assert/strict'
import { room, bed, desk, pathBetween, routine, facing } from '../src/residentRoutes.ts'

test('orbit changes facing one sixth turn at a time', () => {
  const angles = [0, Math.PI / 3, Math.PI, (Math.PI * 5) / 3]
  assert.deepEqual(
    angles.map((a) => facing(0, a)),
    [0, 5, 3, 1],
  )
  for (const a of angles) assert.equal(facing(a, a + 2 * Math.PI), 0)
})

test('every resident can reach their bed and job via the stairs in either direction', () => {
  for (let i = 0; i < 4; i++) {
    const stations = [
      room(i),
      bed(i),
      desk(i),
      ...Array.from({ length: 4 }, (_, n) => routine(i, n)),
    ]
    for (const a of stations)
      for (const b of stations) {
        const path = [a.path.at(-1), ...pathBetween(a, b)]
        assert.deepEqual(path.at(-1), b.path.at(-1))
        for (const [j, p] of path.entries()) {
          if (!j || p.y === path[j - 1].y) continue
          assert.equal(Math.abs(p.x), 1)
          assert.ok(Math.abs(Math.abs(p.y - path[j - 1].y) - 1.8) < 0.001)
          assert.equal(path[j - 1].x, p.x)
          assert.ok(Math.abs(p.z - path[j - 1].z) > 3.3)
        }
      }
  }
})

import { readFileSync } from 'node:fs'
import { meeting, petSpots, destination } from '../src/residentRoutes.ts'
const plan = JSON.parse(readFileSync(new URL('../design/cascade.json', import.meta.url)))
test('Cascade paths clear walls, stair voids and the fountain', () => {
  const stops = [...petSpots]
  for (let i = 0; i < 4; i++) {
    stops.push(desk(i), meeting(i), bed(i), destination(i, 1, 18, 'Movie night', false))
    for (let j = 0; j < 5; j++) stops.push(routine(i, j))
  }
  for (const { path, pose } of stops) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      const level = Math.round(a.y / 3.6)
      if (a.y !== b.y || Math.abs(a.y - level * 3.6) > 0.01) continue
      for (let n = 0; n <= 100; n++) {
        const x = a.x + ((b.x - a.x) * n) / 100,
          z = a.z + ((b.z - a.z) * n) / 100
        const f = plan.floors[level]
        const label = pose + ' at ' + [x, z, level]
        if (level > 0)
          assert.ok(
            f.slabs.some(
              ([l, t, r, d]) =>
                x >= l - 0.001 && x <= r + 0.001 && z >= t - 0.001 && z <= d + 0.001,
            ),
            label,
          )
        else assert.ok(Math.hypot(x - plan.fountain[0], z - plan.fountain[1]) > 2.5, label)
        for (const [l, t, r, d, k] of f.walls) {
          if (k === 'door' || k === 'entry') continue
          assert.ok(
            x < Math.min(l, r) - 0.17 ||
              x > Math.max(l, r) + 0.17 ||
              z < Math.min(t, d) - 0.17 ||
              z > Math.max(t, d) + 0.17,
            label + ' ' + k,
          )
        }
      }
    }
  }
})
test('sleeping stations coincide with all four mattress centers', () => {
  const beds = plan.floors[2].items.filter((m) => m[0] === 'bed')
  assert.equal(beds.length, 4)
  beds.forEach(([, x, z], i) => assert.deepEqual([bed(i).x, bed(i).z, bed(i).y], [x, z, 7.2]))
})

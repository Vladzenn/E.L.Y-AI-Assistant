import test from 'node:test'
import assert from 'node:assert/strict'
import { sleepTransform, phase, spriteFrame } from '../src/animation.ts'
import { facing } from '../src/residentRoutes.ts'
import { createRequire } from 'node:module'
import fs from 'node:fs'
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
test('six dedicated views share eight stride phases and a separate overhead cycle', () => {
  const dirs = Array.from({ length: 6 }, (_, i) => facing((i * Math.PI) / 3, 0))
  assert.deepEqual(dirs, [0, 1, 2, 3, 4, 5])
  const cells = new Set()
  for (const d of dirs) {
    assert.equal(spriteFrame(d,false,-1,1),112+d)
    cells.add(spriteFrame(d, false, -1, -1))
    for (const action of [0, 2, 3, 4, 5, 6, 7]) cells.add(spriteFrame(d, false, -1, action))
    for (let k = 0; k < 8; k++) {
      const step = phase((k + 0.01) * 0.1075)
      assert.equal(step, k)
      cells.add(spriteFrame(d, false, step, -1))
      assert.equal(spriteFrame(d, true, step, -1), 104 + k)
    }
    assert.equal(spriteFrame(d, true, -1, -1), 100)
    assert.equal(spriteFrame(d, true, -1, 1), 112+d)
    for(const over of [true,false]){
      const pose=sleepTransform(0,over,d*Math.PI/3,1.35,d)
      assert.equal(pose.rotation,0)
      assert.equal(pose.size,1.55)
    }
    assert.equal(spriteFrame(d, true, -1, 2), 102)
    assert.equal(spriteFrame(d, true, -1, 3), 103)
  }
  assert.equal(phase(0.861), 0)
  assert.equal(cells.size, 96)
})
test('template, costumes and Nano keep transparent gutters and grounded feet', () => {
  for (const file of [
    'design/actorBase.png',
    ...fs
      .readdirSync('src')
      .filter((n) => /^actor.*png$/.test(n))
      .map((n) => 'src/' + n),
  ]) {
    const resident = /actor(Ely|Miku|Neru|Teto)\.png$/.test(file),
      dog = file.includes('Nano')
    const p = PNG.sync.read(fs.readFileSync(file)),
      size = resident || dog ? 256 : 144,
      cols = dog ? 3 : 8
    assert.deepEqual([p.width, p.height], [cols * size, (dog ? 3 : resident ? 15 : 16) * size])
    for (let id = 0; id < (dog ? 9 : resident ? 118 : 128); id++) {
      let top = size,
        bottom = -1,
        left = size,
        right = -1
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
          if (
            p.data[
              ((Math.floor(id / cols) * size + y) * p.width + (id % cols) * size + x) * 4 + 3
            ] > 128
          ) {
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
            left = Math.min(left, x)
            right = Math.max(right, x)
          }
      assert.ok(
        top > 0 && left > 0 && bottom > top && bottom < size - 1 && right < size - 1,
        [file, id, top, bottom, left, right].join(' '),
      )
      if (!dog && id < (resident ? 54 : 115))
        assert.ok(Math.abs(bottom - (resident ? 235 : 132)) <= 2, [file, id, bottom].join(' '))
    }
  }
})

test('sleep pivots stay on the pillow and both diagonals reflect around the same point', () => {
  for (let actor = 0; actor < 4; actor++)
    for (let i = 0; i <= 180; i++) {
      const a = (i * Math.PI) / 180
      const pose = (angle) => {
        return sleepTransform(actor, false, angle, 0.66, facing(angle,0))
      }
      const l = pose(-a),
        r = pose(a)
      assert.equal(l.size, r.size)
      assert.equal(l.y, r.y)
      assert.ok(l.y > 0 && l.y < 1 && Number.isFinite(l.rotation))
      if ([1, 2].includes(facing(a, 0))) {
        assert.equal(l.x+r.x,1)
        assert.ok(Math.abs(Math.sin(l.rotation + r.rotation)) < 1e-6)
      }
    }
})

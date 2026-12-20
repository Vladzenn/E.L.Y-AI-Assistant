import test from 'node:test'
import assert from 'node:assert/strict'
import { sleepDirection, phase, spriteFrame } from '../src/animation.ts'
import { facing } from '../src/residentRoutes.ts'
import { createRequire } from 'node:module'
import fs from 'node:fs'
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
test('six dedicated views share eight stride phases and a separate overhead cycle', () => {
  const dirs = Array.from({ length: 6 }, (_, i) => facing((i * Math.PI) / 3, 0))
  assert.deepEqual(dirs, [0, 1, 2, 3, 4, 5])
  const cells = new Set()
  for (const d of dirs) {
    assert.equal(spriteFrame(d, false, -1, 1), 112 + d)
    cells.add(spriteFrame(d, false, -1, -1))
    for (const action of [0, 2, 3, 4, 5, 6, 7]) cells.add(spriteFrame(d, false, -1, action))
    for (let k = 0; k < 8; k++) {
      const step = phase((k + 0.01) * 0.1075)
      assert.equal(step, k)
      cells.add(spriteFrame(d, false, step, -1))
      assert.equal(spriteFrame(d, true, step, -1), 104 + k)
    }
    assert.equal(spriteFrame(d, true, -1, -1), 100)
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
    assert.deepEqual([p.width, p.height], [cols * size, (dog ? 3 : resident ? 16 : 16) * size])
    for (let id = 0; id < (dog ? 9 : 128); id++) {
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

test('sleep uses fixed frames for eight compass directions at each elevation', () => {
  const frames = new Set()
  for (let d = 0; d < 8; d++) {
    for (const offset of [-0.38, 0, 0.38]) {
      const heading = (d * Math.PI) / 4 + offset
      assert.equal(sleepDirection(heading, 0), d)
      assert.equal(sleepDirection(0, -heading), d)
    }
    for (const overhead of [true, false]) {
      const cell = spriteFrame(d, overhead, -1, 1)
      assert.equal(cell, (overhead ? 120 : 112) + d)
      frames.add(cell)
    }
  }
  assert.equal(frames.size, 16)
})

test('overhead and profile sleepers have the same length as the standing sprite', () => {
  for (const name of ['Ely', 'Miku', 'Teto', 'Neru']) {
    const image = PNG.sync.read(fs.readFileSync('src/actor' + name + '.png'))
    function length(id, horizontal = false) {
      let min = 256,
        max = 0
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const px = (id % 8) * 256 + x,
            py = Math.floor(id / 8) * 256 + y
          if (image.data[4 * (py * image.width + px) + 3] <= 128) continue
          min = Math.min(min, horizontal ? x : y)
          max = Math.max(max, horizontal ? x : y)
        }
      return max - min + 1
    }
    for (const cell of [114, 118, 120, 124]) {
      assert.ok(Math.abs(length(cell, cell < 120) - length(0)) <= 4, name + ' frame ' + cell)
    }
  }
})

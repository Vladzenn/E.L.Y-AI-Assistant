import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { faceKeys, faceGeometry, normalizeFace } from '../src/faceShapes.ts'

test('each manual face parameter changes the contour and shading independently', () => {
  const neutral = normalizeFace()
  for (const key of faceKeys) {
    const low = normalizeFace({ [key]: -10 })
    const high = normalizeFace({ [key]: 110 })
    assert.equal(low[key], 0)
    assert.equal(high[key], 100)
    for (const path of ['contour', 'shadow']) {
      const curves = [low, neutral, high].map((v) => faceGeometry(v)[path])
      assert.equal(new Set(curves).size, 3)
      for (const curve of curves) assert.doesNotMatch(curve, /NaN|undefined/)
    }
  }
  for (const old of ['Classic', 'Petite', 'Soft oval', null, { jawWidth: NaN }])
    assert.deepEqual(normalizeFace(old), neutral)
})

test('assembled estate has no overlapping axis-aligned faces with matching normals', () => {
  execFileSync(process.execPath, ['design/separate-surfaces.mjs'])
})

test('all 64 slider extremes keep the face within its drawing area', () => {
  for (let mask = 0; mask < 2 ** faceKeys.length; mask++) {
    const params = Object.fromEntries(faceKeys.map((key, i) => [key, mask & (1 << i) ? 100 : 0]))
    for (const path of Object.values(faceGeometry(normalizeFace(params)))) {
      const coords = path.match(/-?\d+(?:\.\d+)?/g).map(Number)
      coords.forEach((v, i) => assert.ok(i % 2 ? v >= 60 && v <= 370 : v >= 108 && v <= 392, path))
    }
  }
})

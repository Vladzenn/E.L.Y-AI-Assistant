// Run after cascade.py. Keep each solid watertight by moving shared vertices,
// including the edges of adjacent faces. Work in assembled floor coordinates.
import fs from 'node:fs'
const file = new URL('../src/cascade.json', import.meta.url)
const batches = JSON.parse(fs.readFileSync(file))
function separate() {
  const planes = new Map()
  for (const { level, p, t } of batches) {
    const parent = Array.from({ length: p.length / 3 }, (_, i) => i)
    const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])))
    for (let i = 0; i < t.length; i += 4) {
      for (let j = 1; j < 3; j++) parent[root(t[i + j])] = root(t[i])
    }
    const faces = new Map()
    for (let i = 0; i < t.length; i += 4) {
      const ids = t.slice(i, i + 3)
      for (let axis = 0; axis < 3; axis++) {
        const a = (axis + 1) % 3,
          b = (axis + 2) % 3
        const point = (j, d) => p[ids[j] * 3 + d] + (d === 1 ? level * 3.6 : 0)
        if (
          point(0, axis) !== point(1, axis) ||
          point(0, axis) !== point(2, axis)
        )
          continue
        const delta = (j, d) => point(j, d) - point(0, d)
        const sign = Math.sign(
          delta(1, a) * delta(2, b) - delta(1, b) * delta(2, a),
        )
        if (!sign) continue
        const key = [axis, sign, Math.round(point(0, axis) * 10000)].join('/')
        const id = root(ids[0]) + '@' + key
        if (!faces.has(id)) {
          const face = {
            p,
            axis,
            sign,
            indices: new Set(),
            left: Infinity,
            right: -Infinity,
            low: Infinity,
            high: -Infinity,
          }
          faces.set(id, face)
          if (!planes.has(key)) planes.set(key, [])
          planes.get(key).push(face)
        }
        const f = faces.get(id)
        for (let j = 0; j < 3; j++) {
          f.indices.add(ids[j] * 3 + axis)
          f.left = Math.min(f.left, point(j, a))
          f.right = Math.max(f.right, point(j, a))
          f.low = Math.min(f.low, point(j, b))
          f.high = Math.max(f.high, point(j, b))
        }
      }
    }
  }
  const area = (f) => (f.right - f.left) * (f.high - f.low)
  let count = 0
  for (const group of planes.values()) {
    // Keep broad backing surfaces fixed. Smaller trims sit in front.
    group.sort((a, b) => area(b) - area(a))
    group.forEach((f, i) => {
      f.layer = 0
      for (let j = 0; j < i; j++) {
        const g = group[j]
        if (
          Math.min(f.right, g.right) - Math.max(f.left, g.left) > 1e-6 &&
          Math.min(f.high, g.high) - Math.max(f.low, g.low) > 1e-6
        )
          f.layer = Math.max(f.layer, g.layer + 1)
      }
      if (!f.layer) return
      count++
      for (const idx of f.indices)
        f.p[idx] = Number((f.p[idx] + f.sign * f.layer * 0.0015).toFixed(4))
    })
  }
  console.log(count, 'overlapping plane bounds')
  return count
}
if (process.argv.includes('--write')) {
  for (let pass = 0; separate(); pass++)
    if (pass >= 10) throw Error('Surface separation did not converge')
  fs.writeFileSync(file, JSON.stringify(batches))
} else if (separate()) process.exitCode = 1

// Append two rows of discrete sleep views, preserving all awake animation cells.
// Run from the project root with node design/pack-sleep.cjs.
const { PNG } = require('playwright-core/lib/utilsBundle')
const fs = require('node:fs')
const read = (path) => PNG.sync.read(fs.readFileSync(path))
const cardinal = read('design/rest-cardinal.png')
const oblique = read('design/rest-oblique.png')
const names = ['Ely', 'Miku', 'Teto', 'Neru']
const proof = new PNG({ width: 9 * 128, height: 8 * 128 })
for (const [actor, name] of names.entries()) {
  const path = 'src/actor' + name + '.png'
  const old = read(path)
  const sheet = new PNG({ width: 2048, height: 4096 })
  PNG.bitblt(old, sheet, 0, 0, 2048, 14 * 256, 0, 0)
  function cell(src, col) {
    const x0 = Math.round((src.width * col) / 4),
      y0 = Math.round((src.height * actor) / 4)
    let l = Infinity,
      t = Infinity,
      r = 0,
      b = 0
    for (let y = y0; y < Math.round((src.height * (actor + 1)) / 4); y++)
      for (let x = x0; x < Math.round((src.width * (col + 1)) / 4); x++)
        if (src.data[4 * (y * src.width + x) + 3] > 150) {
          l = Math.min(l, x)
          r = Math.max(r, x)
          t = Math.min(t, y)
          b = Math.max(b, y)
        }
    return { src, l, t, r, b, w: r - l + 1, h: b - t + 1 }
  }
  const c = [0, 1, 2, 3].map((i) => cell(cardinal, i)),
    d = [0, 1, 2, 3].map((i) => cell(oblique, i))
  const views = [c[3], d[0], c[1], d[1], d[2], d[1], c[2], d[3]]
  // Measured crown to boot, chin to boot and hair widths in standing cell 0.
  const length = [212, 194, 212, 212][actor],
    hair = [162, 198, 182, 174][actor]
  for (let row = 0; row < 2; row++)
    for (let dir = 0; dir < 8; dir++) {
      const { src, l, t, r, b, w, h } = row ? c[0] : views[dir]
      const scale = row
        ? length / h
        : dir === 0 || dir === 4
          ? hair / w
          : dir % 2
            ? (length * 0.92) / Math.max(w, h)
            : length / w
      // Only the atlas builder lays out the overhead compass. Runtime uses UV lookup.
      const theta = row ? (dir * Math.PI) / 4 : 0,
        cos = Math.cos(theta),
        sin = Math.sin(theta)
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const dx = (x - 127.5) / scale,
            dy = (y - 127.5) / scale
          const u = Math.round((l + r) / 2 + (dx * cos - dy * sin) * (dir === 5 && !row ? -1 : 1))
          const v = Math.round((t + b) / 2 + dx * sin + dy * cos)
          if (u < l || u > r || v < t || v > b) continue
          const off = (v * src.width + u) * 4
          const out = ((y + (14 + row) * 256) * sheet.width + dir * 256 + x) * 4
          src.data.copy(sheet.data, out, off, off + 4)
        }
    }
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 9; col++)
      for (let y = 0; y < 128; y++)
        for (let x = 0; x < 128; x++) {
          const a =
            4 *
            ((col ? (14 + row) * 256 : 0) * sheet.width +
              y * 2 * sheet.width +
              (col ? col - 1 : 0) * 256 +
              x * 2)
          const b = 4 * ((actor * 256 + row * 128 + y) * proof.width + col * 128 + x)
          sheet.data.copy(proof.data, b, a, a + 4)
        }
  fs.writeFileSync(path, PNG.sync.write(sheet))
}
fs.writeFileSync('design/rest-comparison.png', PNG.sync.write(proof))

// Store high-resolution production sheets in source. Ship half-resolution
// cells with alpha-weighted colors to avoid dark fringes and excess GPU use.
import { createRequire } from 'node:module'
import fs from 'node:fs'
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
for (const name of ['Ely', 'Miku', 'Teto', 'Neru']) {
  const path = 'dist/actor' + name + '.png'
  const img = PNG.sync.read(fs.readFileSync('src/actor' + name + '.png'))
  const dst = new PNG({ width: img.width / 2, height: img.height / 2 })
  for (let y = 0; y < dst.height; y++)
    for (let x = 0; x < dst.width; x++) {
      const i = 8 * (y * img.width + x),
        o = 4 * (y * dst.width + x)
      let a = 0,
        r = 0,
        g = 0,
        b = 0
      for (const offset of [0, 4, img.width * 4, img.width * 4 + 4]) {
        const p = i + offset,
          w = img.data[p + 3]
        a += w
        r += w * img.data[p]
        g += w * img.data[p + 1]
        b += w * img.data[p + 2]
      }
      if (a) {
        dst.data[o] = Math.round(r / a)
        dst.data[o + 1] = Math.round(g / a)
        dst.data[o + 2] = Math.round(b / a)
      }
      dst.data[o + 3] = Math.round(a / 4)
    }
  fs.writeFileSync(path, PNG.sync.write(dst))
}

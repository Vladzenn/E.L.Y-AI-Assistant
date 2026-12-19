// Build six directions and dedicated overhead cells from the painted sources.
import fs from 'node:fs'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ path: 'design/shared-rig.js' })
  for (const name of ['Ely', 'Miku', 'Teto', 'Neru']) {
    if (process.argv.includes('--ely') && name !== 'Ely') continue
    const urls = ['expressions', 'activity'].map(
      (k) =>
        'data:image/png;base64,' +
        fs.readFileSync('design/' + k + '-' + name + '.png').toString('base64'),
    )
    urls.push(
      'data:image/png;base64,' + fs.readFileSync('design/sleep-full.png').toString('base64'),
    )
    urls.push('data:image/png;base64,' + fs.readFileSync('src/overhead.png').toString('base64'))
    urls.push("data:image/png;base64,"+fs.readFileSync("design/Heads.png").toString("base64"))
    const data = await page.evaluate(
      async ({ name, urls }) => {
        const canvas = (w, h) => {
          const c = document.createElement('canvas')
          c.width = w
          c.height = h
          return c
        }
        const atlas = canvas(8 * 256, 7 * 256),
          ctx = atlas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        const sources = await Promise.all(
          urls.map(async (url, i) => {
            const im = new Image()
            im.src = url
            await im.decode()
            const w = im.width,
              h = im.height,
              c = canvas(w, h),
              g = c.getContext('2d')
            g.drawImage(im, 0, 0)
            const pixels = g.getImageData(0, 0, w, h),
              d = pixels.data
            const cols = i === 1 ? 7 : 4,
              rows = i === 1 ? 5 : 4
            const counts = new Uint32Array(h)
            for (let p = 0; p < w * h; p++)
              if (d[p * 4 + 3] >= 110) counts[Math.floor(p / w)]++
              else d[p * 4 + 3] = 0
            g.putImageData(pixels, 0, 0)
            // Search around expected boundaries for transparent gutters, per row.
            function cuts(a, n) {
              const list = [0],
                step = a.length / n
              for (let j = 1; j < n; j++) {
                let best = Infinity,
                  pos = 0
                for (let k = Math.round((j - 0.3) * step); k < (j + 0.3) * step; k++) {
                  const v = a[k] + Math.abs(j * step - k) / step
                  if (v < best) {
                    best = v
                    pos = k
                  }
                }
                list.push(pos)
              }
              list.push(a.length)
              return list
            }
            const ys = cuts(counts, rows)
            const xs = ys.slice(0, -1).map((y, row) => {
              const hist = new Uint32Array(w)
              for (let j = y; j < ys[row + 1]; j++)
                for (let x = 0; x < w; x++) if (d[(j * w + x) * 4 + 3]) hist[x]++
              return cuts(hist, cols)
            })
            return (row, col, id) => {
              const left = xs[row][col],
                right = xs[row][col + 1],
                top = ys[row],
                bottom = ys[row + 1]
              let l = w,
                r = 0,
                t = h,
                b = 0
              for (let y = top; y < bottom; y++)
                for (let x = left; x < right; x++)
                  if (d[(y * w + x) * 4 + 3] > 153) {
                    l = Math.min(l, x)
                    r = Math.max(r, x)
                    t = Math.min(t, y)
                    b = Math.max(b, y)
                  }
              const sw = r - l + 1,
                sh = b - t + 1
              if (sh < (h / rows) * 0.43 || sw < (w / cols) * 0.25)
                throw Error([name, i, row, col, sw, sh].join(' '))
              const scale = Math.min(214 / sh, 236 / sw)
              const dw = Math.round(sw * scale),
                dh = Math.round(sh * scale)
              ctx.drawImage(
                c,
                l,
                t,
                sw,
                sh,
                (id % 8) * 256 + Math.round((256 - dw) / 2),
                Math.floor(id / 8) * 256 + 236 - dh,
                dw,
                dh,
              )
            }
          }),
        )
        const [still, act, sleep, top] = sources
        for (let v = 0; v < 4; v++) {
          const row = [0, 1, 3, 4][v]
          still(
            ...[
              [0, 0],
              [1, 0],
              [2, 2],
              [2, 0],
            ][v],
            v,
          )
          for (let a = 0; a < 7; a++) act(row, a, 20 + v * 7 + a)
        }
        const actor = ['Ely', 'Miku', 'Teto', 'Neru'].indexOf(name)
        for (let v = 0; v < 4; v++) sleep(actor, v, 48 + v)
        for (let a = 0; a < 4; a++) top(actor, a, 52 + a)
        sources[4](actor,3,4)
        return bakeCast(atlas, actor, canvas)
      },
      { name, urls },
    )
    fs.writeFileSync('src/actor' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
}

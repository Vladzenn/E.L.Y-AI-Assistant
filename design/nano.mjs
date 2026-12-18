// Pack the painted sheet. Align standing and trotting paws to the same baseline.
import fs from 'node:fs'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage()
  const data = await page.evaluate(
    async (url) => {
      const im = new Image()
      im.src = url
      await im.decode()
      const out = document.createElement('canvas')
      out.width = out.height = 768
      const c = out.getContext('2d')
      c.imageSmoothingQuality = 'high'
      const src = document.createElement('canvas')
      src.width = im.width
      src.height = im.height
      const g = src.getContext('2d')
      g.drawImage(im, 0, 0)
      const pixels = g.getImageData(0, 0, im.width, im.height).data
      const cuts = [0, 414, 811, im.height]
      for (let i = 0; i < 9; i++) {
        const col = i % 3,
          row = Math.floor(i / 3)
        const xs = row === 1 ? [0, 420, 826, im.width] : [0, 410, 850, im.width]
        let l = im.width,
          t = im.height,
          r = 0,
          b = 0
        for (let y = cuts[row]; y < cuts[row + 1]; y++)
          for (let x = xs[col]; x < xs[col + 1]; x++) {
            if (pixels[4 * (y * im.width + x) + 3] < 105) continue
            l = Math.min(l, x)
            r = Math.max(r, x)
            t = Math.min(t, y)
            b = Math.max(b, y)
          }
        const w = r - l + 1,
          h = b - t + 1
        const scale = Math.min(226 / w, 206 / h, i === 8 ? 1 : 0.59)
        const dh = h * scale,
          dw = w * scale
        c.drawImage(
          im,
          l,
          t,
          w,
          h,
          col * 256 + 128 - dw / 2,
          row * 256 + (i === 8 ? 128 - dh / 2 : 224 - dh),
          dw,
          dh,
        )
      }
      return out.toDataURL()
    },
    'data:image/png;base64,' + fs.readFileSync('design/Nano-painted.png').toString('base64'),
  )
  fs.writeFileSync('src/actorNano.png', Buffer.from(data.split(',')[1], 'base64'))
} finally {
  await browser.close()
}

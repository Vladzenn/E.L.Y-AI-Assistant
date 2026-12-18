import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { spriteFrame } from '../src/animation.ts'
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } })
  const names = ['Ely', 'Miku', 'Teto', 'Neru']
  await page.setContent(
    '<style>body{margin:0;background:#101d28}</style><canvas width="900" height="600"></canvas>' +
      names
        .map(
          (n) =>
            '<img hidden src="data:image/png;base64,' +
            fs.readFileSync('src/actor' + n + '.png').toString('base64') +
            '">',
        )
        .join(''),
  )
  await page.evaluate(async () => Promise.all(Array.from(document.images, (img) => img.decode())))
  for (let f = 0; f < 8; f++) {
    const frames = [0, 1, 2, 3, 4, 5].map((d) => spriteFrame(d, false, f, -1))
    await page.evaluate(
      ({ frames, f }) => {
        const c = document.querySelector('canvas').getContext('2d')
        c.clearRect(0, 0, 900, 600)
        Array.from(document.images).forEach((img, y) =>
          frames.forEach((id, x) => {
            c.save()
            c.translate(75 + 150 * x, 75 + 150 * y)
            c.fillStyle = '#223443'
            c.beginPath()
            c.ellipse(0, 53, 36, 6, 0, 0, Math.PI * 2)
            c.fill()

            c.drawImage(
              img,
              (id % 8) * 256,
              Math.floor(id / 8) * 256,
              256,
              256,
              -64,
              -64,
              128,
              128,
            )
            c.restore()
          }),
        )
      },
      { frames, f },
    )
    await page.screenshot({ path: '.test/gait' + f + '.png' })
  }
} finally {
  await browser.close()
}

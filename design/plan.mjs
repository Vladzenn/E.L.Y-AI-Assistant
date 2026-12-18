import fs from 'node:fs'
import { chromium } from 'playwright-core'
const plan = JSON.parse(fs.readFileSync('design/cascade.json'))
const { floors } = plan
let s =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1900" height="1400" viewBox="0 0 1900 1400"><defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" fill="none" stroke="#183551"/></pattern></defs><rect width="1900" height="1400" fill="#071e34"/><rect width="1900" height="1400" fill="url(#g)"/>'
const txt = (x, y, t, n = 14, c = '#eaf8ff', a = 'middle') =>
  (s +=
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    c +
    '" text-anchor="' +
    a +
    '" font-family="Segoe UI" font-weight="600" font-size="' +
    n +
    '">' +
    t +
    '</text>')
const box = (x, y, w, h, c = 'none', stroke = '#95dbeb', b = 0.04) =>
  (s +=
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    b +
    '" fill="' +
    c +
    '"/>')
const line = (x, y, X, Y, b = 0.06, c = '#c4e4e9') =>
  (s +=
    '<path d="M' +
    x +
    ' ' +
    y +
    'L' +
    X +
    ' ' +
    Y +
    '" stroke="' +
    c +
    '" stroke-width="' +
    b +
    '"/>')
function panel(i, title, scale, x, z) {
  const X = 37 + (i % 3) * 612,
    Y = 122 + Math.floor(i / 3) * 596
  box(X, Y, 600, 582, '#0c2943', '#335671', 1)
  txt(X + 24, Y + 42, title, 23, '#97ede0', 'start')
  s += '<g transform="translate(' + (X + x) + ' ' + (Y + z) + ') scale(' + scale + ')">'
}
txt(40, 66, 'CASCADE   /   HOUSE', 41, '#ffffff', 'start')
txt(
  1850,
  60,
  'A 01      /      RESIDENTIAL CONCEPT      +      GAME ENVIRONMENT       /       METRES',
  18,
  '#98d6dd',
  'end',
)
panel(0, '00   /   Arrival court', 15, 300, 294)
box(-18, -14, 36, 30, '#123c46')
box(-15, 6, 9, 10, '#254760')
for (const [x, z, X, Z] of floors[0].slabs) box(x, z, X - x, Z - z, '#16304b')
txt(0, -2, 'RESIDENCE', 1)
txt(-10.5, 12, 'DRIVE', 0.86)
for (const r of [3.65, 2.18, 1, 0.33])
  s +=
    '<circle cx="-1" cy="10.6" r="' +
    r +
    '" stroke="#96dded" stroke-width=".09" fill="' +
    (r === 2.18 ? '#327994' : 'none') +
    '"/>'
for (let i = 0; i < 11; i++) box(2.7 + i * 0.97, 9.9, 0.895, 1.46)
for (let i = 0; i < 14; i++) box(12.23, 9.1 - i * 1.16, 1.54, 1.045)
txt(6, 9.3, 'FOUNTAIN', 0.8)
txt(11, 7, 'LAWN', 0.9)
line(-1, 5, -1, 6.95, 1.85)
line(-1, 14.25, -1, 16, 1.85)
for (let i = -15; i < 17; i += 4) s += '<circle cx="' + i + '" cy="-12" r="1" fill="#35675c"/>'
txt(15, -8, 'N', 1)
line(15, -7.55, 15, -5, 0.11)
txt(0, 18.15, '36.0 x 30.0 m   /   South entry', 0.94)
s += '</g>'
for (const { level: l, slabs, walls, labels, items } of floors) {
  panel(
    l + 1,
    [
      '01   /   Entry + work',
      '02   /   Living + pool',
      '03   /   Private suites',
      '04   /   Roof garden',
    ][l],
    l <= 1 ? 21 : 24,
    l <= 1 ? 355 : 300,
    l === 1 ? 325 : 369,
  )
  for (const [x, z, X, Z] of slabs) box(x, z, X - x, Z - z, '#173751', '#38637d')
  if (l === 0) box(-2, -10, 4, 5, '#0a2039')
  for (const [x, z, X, Z, k] of walls) {
    if (k === 'door' || k === 'entry') {
      const d = Math.hypot(x - X, z - Z)
      line(x, z, x + (x === X ? d : 0), z + (x === X ? 0 : -d))
      s +=
        '<path d="M' +
        X +
        ' ' +
        Z +
        ' A' +
        d +
        ' ' +
        d +
        ' 0 0 0 ' +
        (x + (x === X ? d : 0)) +
        ' ' +
        (z + (x === X ? 0 : -d)) +
        '" stroke="#8ce3cd" stroke-width=".04" fill="none"/>'
    } else
      line(
        x,
        z,
        X,
        Z,
        k.endsWith('Glass') ? 0.085 : 0.21,
        k.endsWith('Glass') ? '#57c7e2' : '#e0f5ff',
      )
  }
  for (const [name, x, z, w, d] of items) {
    box(x - w / 2, z - d / 2, w, d, name === 'pool' ? '#1e6381' : '#20415d')
    if (name === 'bed')
      for (let j of [-1, 1]) box(x + Math.sign(x) * 0.95 - 0.3, z + j * 0.51 - 0.4, 0.6, 0.8)
    if (name === 'car') box(x - 0.91, z - 1.33, 1.82, 2.64)
    if (name === 'desk') box(x - 0.26, z + 0.96, 0.52, 0.52)
    if (name === 'table')
      for (const a of [-1, 1])
        for (const j of [-1, 1]) box(x + 0.89 * a - 0.24, z + j * 1.15 - 0.24, 0.48, 0.48)
    if (name === 'sofa')
      for (let i = 1; i < 4; i++)
        line(x - w / 2 + (i * w) / 4, z - d / 2, x - w / 2 + (i * w) / 4, z + d / 2)
    if (name === 'bath') {
      box(x - w * 0.47, z - d * 0.46, w * 0.94, d * 0.41)
      box(x + 0.23, z + 0.34, 0.72, 0.62)
    }
    if (name === 'dining')
      for (let j of [-1, 1])
        for (let a of [-1, 1])
          box(x + j * (w / 2 + 0.34) - 0.23, z + a * d * 0.25 - 0.22, 0.46, 0.44)
  }
  for (let i = 0; i < 11; i++)
    for (let x of [-1.84, 0.16]) line(x, -8.5 + i * 0.34, x + 1.68, -8.5 + i * 0.34)
  for (const [x, z, n] of labels) {
    box(x - n.length * 0.19, z - 0.41, n.length * 0.38, 0.84, '#0b2238', 'none')
    txt(x, z + 0.19, n, 0.57)
  }
  const edge = l === 0 ? 5 : l === 1 ? 8 : 3
  line(10.9, -10, 10.9, edge)
  for (const z of [-10, edge]) line(10.25, z, 11.22, z)
  txt(11.55, (edge - 10) / 2, (edge + 10).toFixed(1), 0.55)
  if (l === 1) txt(-12.5, 2.2, 'DECK', 0.65)
  for (const x of [-10, -2, 2, 10]) line(x, -11.4, x, -10.25)
  line(-10, -11, 10, -11)
  for (const [x, n] of [
    [-6, '8.00'],
    [0, '4.00'],
    [6, '8.00'],
  ])
    txt(x, -11.18, n, 0.6)
  txt(
    0,
    l === 1 ? 9.55 : 7.65,
    ['FFL   0.00', 'FFL   +3.60', 'FFL   +7.20', 'FFL   +10.80'][l],
    0.72,
    '#95d7d9',
  )
  s += '</g>'
}
panel(5, 'A   /   Longitudinal section', 21, 264, 445)
for (let i = 0; i < 4; i++) {
  let y = -3.6 * i
  box(-10, y, 4.95, 0.27, '#daecff')
  box(-5, y, [10, 13, 8, 8][i], 0.27, '#daecff')
  line(-10, y, -10, y - 3.6, 0.17)
  if (i < 3) {
    for (let j = 0; j < 10; j++) {
      line(-5 - j * 0.34, y - j * 0.18, -5 - (j + 1) * 0.34, y - j * 0.18, 0.12)
      line(-8.4 + j * 0.34, y - 1.8 - j * 0.18, -8.4 + (j + 1) * 0.34, y - 1.8 - j * 0.18, 0.12)
    }
    line(-10, y - 1.8, -8.4, y - 1.8, 0.14)
    line([5, 5, 3][i], y, [5, 5, 3][i], y - 3.6, 0.14)
  }
  txt(-1.4, y - 1.45, ['FOYER', 'VOID', 'LOUNGE', 'TERRACE'][i], 0.68)
  txt(10.8, y + 0.2, (3.6 * i).toFixed(2), 0.64)
}
line(-10, -14.4, -5, -14.4, 0.23)
line(-5, -14.4, -5, -10.8, 0.15)
txt(0, 3.3, 'Return stair   /   20 rises of 180 mm per storey', 0.77)
s += '</g>'
txt(
  42,
  1360,
  'Four residents     /     Four suites     /     Five baths     /     Three bays     /     Open roof terrace',
  20,
  '#d7ecf1',
  'start',
)
txt(1850, 1360, 'SCHEMATIC     /     NOT FOR CONSTRUCTION', 16, '#95d7d9', 'end')
fs.writeFileSync('design/Cascade.svg', s + '</svg>')
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1900, height: 1400 } })
  await page.setContent('<style>body{margin:0}</style>' + s + '</svg>')
  await page.screenshot({ path: 'design/Cascade.png' })
} finally {
  await browser.close()
}

// Relative cost tiers are estimates for this implementation, not a GPU rating.
export const renderers = [
  ['Silhouette', 'Low'],
  ['Pixel Art', 'Low'],
  ['Vector', 'Low'],
  ['Monochrome Anime', 'Low'],
  ['Anime Cel', 'Low'],
  ['Full Color', 'Low'],
  ['Chibi', 'Low'],
  ['Manga', 'Medium'],
  ['Sketch', 'Medium'],
  ['Hologram', 'Medium'],
  ['CRT', 'Medium'],
  ['Neon', 'High'],
  ['ASCII', 'High'],
]
export const noses = [
  'Minimal',
  'Dot',
  'Soft shadow',
  'Triangle',
  'Crescent',
  'Short bridge',
  'Highlight',
  'Defined',
  'Classic',
  'None',
]
export const portraitDefaults = {
  renderer: 'Monochrome Anime',
  nose: 'Minimal',
  noseSize: 100,
  noseY: 0,
  noseOpacity: 85,
  noseShadow: 55,
}

export function paintNose(
  c: CanvasRenderingContext2D,
  look: typeof portraitDefaults,
  ink: string,
  light: string,
) {
  const { nose, noseSize, noseY, noseOpacity, noseShadow } = look
  if (nose === 'None' || !noseOpacity) return
  c.save()
  c.translate(250, 266 + noseY)
  c.scale(noseSize / 100, noseSize / 100)
  c.globalAlpha *= noseOpacity / 100
  c.strokeStyle = ink
  c.fillStyle = ink
  c.lineWidth = 2.4
  const line = (d: string) => c.stroke(new Path2D(d))
  const shade = (d: string) => {
    c.save()
    c.globalAlpha *= noseShadow / 100
    c.fill(new Path2D(d))
    c.restore()
  }
  switch (nose) {
    case 'Dot':
      c.beginPath()
      c.ellipse(0, 0, 2.15, 2.5, 0, 0, 2 * Math.PI)
      c.fill()
      break
    case 'Soft shadow': {
      const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 10)
      shadow.addColorStop(0, ink)
      shadow.addColorStop(1, 'transparent')
      c.scale(1, 0.58)
      c.fillStyle = shadow
      c.globalAlpha *= noseShadow / 100
      c.fillRect(-10, -10, 20, 20)
      break
    }
    case 'Triangle':
      shade('M-5 3 L2 -6 Q1 0 6 3 Q1 6 -5 3')
      break
    case 'Crescent':
      c.fill(new Path2D('M-7 0 Q0 5 7 -1 Q1 9 -7 0'))
      break
    case 'Short bridge':
      line('M1 -10 Q-4 -1 -2 2')
      shade('M-3 2 L5 4 L-1 6Z')
      break
    case 'Highlight':
      shade('M-8 3 Q1 7 7 2 Q3 11 -8 3')
      c.strokeStyle = light
      c.lineWidth = 3.6
      line('M-1 -5 L0 -1')
      break
    case 'Defined':
      shade('M-1 -12 Q-2 -2 -8 2 Q0 8 8 2 Q2 4 -1 -12')
      c.lineWidth = 1.8
      line('M-9 3 Q-7 1 -5 3 M5 3 Q7 1 9 3')
      break
    case 'Classic':
      c.lineWidth = 2
      line('M-11 -17 L-13 2 L1 4 M-7 7 L-1 8')
      break
    default:
      c.fill(new Path2D('M0 -4 Q-4 0 0 4 Q2 1 0 -4'))
  }
  c.restore()
}

// Remap the existing tone ramp once per appearance, keeping the animated geometry shared.
export function stylePalette(style: string, base: string[]) {
  const stops: Record<string, string[]> = {
    'Full Color': [
      '#151326',
      '#2d2546',
      '#47406d',
      '#645d93',
      '#948ed0',
      '#b6b9ed',
      '#d2d6f6',
      '#eeeafa',
      '#fffaff',
    ],
    'Anime Cel': [
      '#0c1123',
      '#1b2845',
      '#2b4162',
      '#39567e',
      '#5283aa',
      '#7fc1d3',
      '#9bdbeb',
      '#cdf6ff',
      '#ffffff',
    ],
    'Monochrome Anime': [
      base[5],
      base[31],
      base[64],
      base[85],
      base[134],
      base[166],
      base[207],
      base[229],
      base[255],
    ],
    Manga: [
      '#08080c',
      '#0f1015',
      '#23242b',
      '#494955',
      '#73737c',
      '#bbbcc5',
      '#e1e1e6',
      '#fafafa',
      '#fff',
    ],
    Sketch: [
      '#1e1c23',
      '#37343d',
      '#514953',
      '#635c68',
      '#928784',
      '#baada5',
      '#d9cfc3',
      '#eee6d5',
      '#fffbf1',
    ],
    CRT: [
      '#061310',
      '#073629',
      '#125244',
      '#27705f',
      '#419673',
      '#67c898',
      '#8ff5ba',
      '#aaffca',
      '#e7fff0',
    ],
  }
  const range = stops[style]
  if (!range) return base
  return base.map((color, i) =>
    i < 256
      ? range[Math.round(i / 32)]
      : style === 'Manga' || style === 'Sketch' || style === 'CRT'
        ? range[i === 256 ? 7 : 3]
        : color,
  )
}

// Repeat a small texture across the visible parts of the portrait only.
export function texture(g: CanvasRenderingContext2D, style: string) {
  if (!['Manga', 'Sketch', 'Hologram', 'CRT'].includes(style)) return null
  const tile = document.createElement('canvas')
  const size = style === 'Sketch' ? 10 : style === 'Manga' ? 6 : 4
  tile.width = tile.height = size
  const pen = tile.getContext('2d')!
  if (style === 'Manga') {
    pen.fillStyle = '#08081152'
    for (const p of [1.5, 4.5]) {
      pen.beginPath()
      pen.arc(p, p, 0.9, 0, 2 * Math.PI)
      pen.fill()
    }
  } else if (style === 'Sketch') {
    pen.strokeStyle = '#271c2350'
    pen.stroke(new Path2D('M-1 6L6 -1 M-1 11L11 -1 M4 11L11 4'))
  } else {
    pen.fillStyle = style === 'CRT' ? '#01060699' : '#001d3959'
    pen.fillRect(0, 0, size, 1)
  }
  return g.createPattern(tile, 'repeat')
}

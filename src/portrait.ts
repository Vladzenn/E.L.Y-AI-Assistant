import { paintNose } from './renderStyles'
import { dress } from './wardrobe'
// Cache fixed outlines. Moving features have per-frame coordinates.
const outlines = new Map<string, Path2D>()
export function sketch(
  c: CanvasRenderingContext2D,
  phase: string,
  t: number,
  level: number,
  elapsed: number,
  look: Pick<
    import('./store').Settings,
    | keyof typeof import('./renderStyles').portraitDefaults
    | 'expression'
    | 'faceShape'
    | 'iris'
    | 'hair'
    | 'ahoge'
    | 'bangs'
    | 'locks'
    | 'glasses'
    | 'outfit'
    | 'pin'
    | 'trim'
    | 'charm'
    | 'earrings'
  > & { scanX?: number; scanY: number; scanHead: number },
  tilt: number,
  colors?: string[],
) {
  const {
    renderer,
    hair,
    ahoge,
    bangs,
    locks,
    faceShape,
    iris,
    expression,
    glasses,
    outfit,
    pin,
    trim,
    charm,
    earrings,
  } = look
  const full = renderer === 'Full Color'
  const cel = full || renderer === 'Anime Cel' || renderer === 'Monochrome Anime'
  const chibi = look.bodyType === 'Chibi'
  const silhouette = renderer === 'Silhouette'
  const neon = renderer === 'Neon'
  let face = false
  const sad = expression === 'Concern' || phase === 'Error' || phase === 'Disconnected'
  const ask = expression === 'Curious' || phase === 'Awaiting approval' || phase === 'Listening'
  const happy = expression === 'Joy' || phase === 'Completed'
  const blink = expression === 'Sleepy' || (t > 0 && (t % 4.91 < 0.22 || t % 12.83 < 0.18))
  const snap = Math.min(1, elapsed / 0.3)
  const gesture = phase === 'Speaking' && t ? Math.sin(elapsed * 4) * snap : 0
  const gaze =
    look.scanX !== undefined
      ? look.scanX * 11
      : phase === 'Thinking'
        ? -7
        : phase === 'Executing'
          ? 7
          : phase === 'Editing'
            ? 4
            : phase === 'Idle' && t % 9 > 6
              ? -7
              : gesture * 3
  const down =
    look.scanX !== undefined
      ? look.scanY
      : phase === 'Thinking'
        ? -5
        : phase === 'Editing' || phase === 'Executing'
          ? 6
          : 0
  const color = (v: number) => colors?.[v] ?? 'rgb(' + v + ',' + v + ',' + v + ')'
  function path(d: string, fill: number | null, stroke = 0, w = 3) {
    if (silhouette && !face && fill === null) return
    let p = outlines.get(d)
    if (!p) {
      p = new Path2D(d)
      if (!d.includes('.') && outlines.size < 256) outlines.set(d, p)
    }
    if (fill !== null) {
      c.fillStyle = silhouette && !face ? '#101829' : neon && !face ? color(15) : color(fill)
      c.fill(p)
    }
    if (stroke) {
      c.strokeStyle =
        silhouette && !face
          ? color(74)
          : neon
            ? color(225)
            : full && fill !== null && stroke >= 170
              ? '#221f3f'
              : color(stroke)
      c.lineWidth = w * (renderer === 'Sketch' ? 0.55 : neon ? 0.72 : cel ? 0.83 : 1)
      if (renderer === 'Sketch') {
        c.save()
        c.globalAlpha *= 0.45
        c.translate(1.6, -1.25)
        c.stroke(p)
        c.restore()
      }
      c.stroke(p)
    }
  }
  function oval(x: number, y: number, a: number, b: number, v: number) {
    c.beginPath()
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
    c.fillStyle = silhouette && !face ? color(68) : color(v)
    c.fill()
  }
  if (!colors) {
    c.fillStyle = 'black'
    c.fillRect(0, 0, 500, 500)
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  if (chibi) {
    c.translate(250, 0)
    c.scale(1.2, 1.2)
    c.translate(-250, 0)
  }
  const body = c.getTransform()
  c.save()
  c.translate(250, 362)
  c.rotate(look.scanHead * 0.034 + tilt + gesture * 0.028 + 0.008 * Math.sin(t * 1.3))
  const nod = happy ? 8 * Math.sin(Math.PI * Math.min(1, elapsed / 0.5)) : 0
  c.translate(-250, -362 + 2 * Math.sin(t * 1.7) + nod + Math.max(0, tilt) * 80)
  const head = c.getTransform()
  const bright = colors ? 256 : 230,
    shade = colors ? 257 : 95
  function badge(kind: string, x: number, y: number, r: number) {
    c.save()
    c.translate(x, y)
    c.scale(r / 20, r / 20)
    if (kind === 'Star')
      path('M0 -22 L6 -7 L22 -6 L10 5 L14 21 L0 12 L-14 21 L-10 5 L-22 -6 L-6 -7Z', bright, 255, 2)
    if (kind === 'Heart') path('M0 20 C-45 -9 -12 -30 0 -12 C12 -30 45 -9 0 20Z', bright, 255, 3)
    if (kind === 'Moon') path('M4 -20 A21 21 0 1 0 20 7 Q-10 15 4 -20Z', bright, 255, 2)
    if (kind === 'Bunny') {
      path(
        'M-14 -6 C-35 -42 -6 -45 -5 -11 L4 -11 C7 -48 31 -35 13 -5 C43 27 -42 25 -14 -6Z',
        bright,
        255,
        3,
      )
      oval(-7, 3, 3, 4, 10)
      oval(7, 3, 3, 4, 10)
    }
    c.restore()
  }

  if (hair !== 'Pixie')
    path('M140 182 Q90 320 169 366 L200 315 L310 310 L352 355 Q401 247 355 150Z', 29, 110, 4)
  const sway = Math.sin(t * 1.8) * 8 + gesture * 4
  if (hair === 'Ponytail' || hair === 'Twin tails' || hair === 'Double buns') {
    for (const side of hair === 'Ponytail' ? [1] : [-1, 1]) {
      c.save()
      c.translate(250, 0)
      c.scale(side, 1)
      if (hair === 'Double buns') {
        path('M85 84 C76 12 164 -7 188 53 Q211 111 141 132Z', 55, 205, 5)
        path('M106 69 Q150 -6 182 64 M129 84 Q165 28 182 79', null, 161, 5)
      } else {
        c.translate(112, 83)
        c.rotate(sway * 0.009)
        path(
          'M-36 22 Q23 -77 75 -28 C164 46 58 202 113 295 Q66 276 59 209 Q45 281 87 348 C-6 312 67 89 -14 60Z',
          59,
          210,
          5,
        )
        path('M4 3 Q84 -24 71 139 Q109 11 52 -17 M70 70 Q36 236 83 289', 134)
        path('M-12 0 L35 45', null, bright, 10)
      }
      c.restore()
    }
  } else if (['Shoulder length', 'Side part', 'Long straight', 'Soft curls'].includes(hair)) {
    mirror(() => {
      c.translate(0, 160)
      c.transform(1, 0, sway / 340, 1, 0, 0)
      c.translate(0, -160)
      if (hair === 'Soft curls') {
        path(
          'M40 55 Q154 27 159 161 Q209 196 174 247 Q215 279 183 323 Q235 383 174 411 Q184 449 104 459 L53 362Z',
          58,
          198,
          5,
        )
        path('M148 162 Q199 216 138 250 Q202 274 139 329 Q221 365 135 401', null, 142, 8)
      } else {
        const end = hair === 'Long straight' ? 525 : hair === 'Side part' ? 333 : 402
        c.translate(0, 90)
        c.scale(1, (end - 90) / 320)
        path('M40 0 Q154 -20 150 130 Q150 362 179 365 Q142 402 42 365Z', 53, 197, 5)
        path('M128 40 Q138 342 160 363 L134 351 L118 102', 126)
      }
    })
  } else if (hair === 'Long waves' || hair === 'Bob') {
    const long = hair === 'Long waves'
    for (const side of [-1, 1]) {
      c.save()
      c.translate(250, 0)
      c.scale(side, 1)
      c.translate(0, 145)
      c.transform(1, 0, (side * sway) / 210, 1, 0, 0)
      c.translate(0, -145)
      path(
        long
          ? 'M40 72 Q160 42 154 231 C141 337 249 328 183 462 Q193 401 145 426 L62 392 L42 263Z'
          : 'M45 65 Q176 74 158 243 Q153 293 176 321 Q123 354 60 330Z',
        47,
        202,
        5,
      )
      path(
        long
          ? 'M130 137 C103 334 225 340 184 425 Q190 355 145 320 Q86 278 130 137'
          : 'M130 132 Q128 268 159 316 L125 301 L110 332Z',
        145,
      )
      c.restore()
    }
  } else if (hair === 'Pinned bun') {
    path(
      'M284 81 C267 17 321 2 355 21 C421 -8 460 51 435 91 Q455 145 382 156 L340 115Z',
      56,
      213,
      5,
    )
    path('M310 81 Q331 11 395 30 Q351 37 340 98 M366 105 Q444 58 391 27 Q464 54 399 118', 151)
    path(
      'M330 68 C306 -23 439 14 423 72 M399 96 Q481 68 461 31 M390 111 Q463 119 448 184 M376 119 Q447 172 417 223',
      null,
      176,
      4,
    )
    path('M362 91 L455 22 M383 107 L468 58', null, 245, 5)
    oval(455, 22, 6, 6, 245)
  }
  // Anchor the neck to the shoulders. The jaw moves over its upper edge.
  c.save()
  c.setTransform(body)
  if (chibi) {
    c.translate(250, 350)
    c.scale(0.74, 0.77)
    c.translate(-250, -350)
  }
  path(
    'M210 310 C211 366 213 374 183 383 L117 409 Q248 535 383 409 L317 383 C287 374 289 366 290 310Z',
    full ? 258 : 168,
    195,
    3,
  )
  path('M212 322 Q250 354 288 322 L288 351 Q265 372 250 375 Q230 369 212 352Z', 14)
  path(
    'M181 399 Q218 397 236 409 M319 399 Q282 397 264 409 M229 380 L236 399 M271 380 L264 399',
    null,
    118,
    2,
  )
  c.restore()
  // Both cheeks use the same profile. All variants share eye, ear and temple anchors.
  const [cheek, jaw, corner, chin] =
    faceShape === 'Round'
      ? [119, 109, 67, 345]
      : faceShape === 'Heart'
        ? [117, 94, 29, 350]
        : faceShape === 'Oval'
          ? [106, 94, 58, 367]
          : faceShape === 'Angular'
            ? [115, 111, 39, 359]
            : faceShape === 'Petite'
              ? [102, 88, 40, 339]
              : [106, 99, 43, 356]
  const edge = (d: number) => 250 + d
  const contour =
    'M123 163 Q127 68 242 67 Q384 70 377 163 L' +
    edge(cheek) +
    ' 257 C' +
    edge(jaw) +
    ' 307 ' +
    edge(corner) +
    ' ' +
    (chin - 5) +
    ' 250 ' +
    chin +
    ' C' +
    edge(-corner) +
    ' ' +
    (chin - 5) +
    ' ' +
    edge(-jaw) +
    ' 307 ' +
    edge(-cheek) +
    ' 257Z'
  face = true
  path(contour, full ? 259 : silhouette || neon ? 19 : 203, silhouette ? 105 : 231, 3)
  c.save()
  c.clip(outlines.get(contour) ?? new Path2D(contour))
  path(
    'M123 165 L' +
      edge(-cheek + 14) +
      ' 259 Q' +
      edge(-jaw + 20) +
      ' 301 245 ' +
      chin +
      ' L115 346Z',
    full ? 258 : silhouette || neon ? 23 : 129,
  )
  if (cel) {
    path(
      'M120 129 L240 65 L376 125 L372 208 Q333 158 303 156 L323 191 Q294 173 276 146 L255 204 Q215 168 211 147 Q180 186 151 191 L179 152 L126 212Z',
      full ? 258 : 173,
    )
    c.save()
    c.globalAlpha *= 0.2
    oval(173, 252, 25, 9, full ? 260 : bright)
    oval(327, 252, 25, 9, full ? 260 : bright)
    c.restore()
  }
  c.restore()
  paintNose(c, look, full ? '#9c505a' : color(silhouette || neon ? 208 : 51), color(255))
  if (chin > 350) path('M242 325 L257 324', null, 124, 2)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(250, 0)
    c.scale(side, 1)
    if (chibi) {
      c.translate(60, 220)
      c.scale(1.09, 1.34)
      c.translate(-60, -220)
    }
    const lift = expression === 'Smug' && side === 1 ? -12 : ask && side === 1 ? -10 : sad ? 5 : 0
    path(
      'M23 ' +
        (191 + lift) +
        ' Q58 ' +
        (166 - lift) +
        ' 93 184 Q61 ' +
        (174 - lift) +
        ' 29 ' +
        (196 + lift) +
        'Z',
      silhouette || neon ? 200 : 42,
    )
    if (expression === 'Blush') {
      c.save()
      c.globalAlpha = 0.38
      oval(78, 258, 27, 10, bright)
      c.restore()
    }
    if (blink || phase === 'Disconnected') {
      path('M25 222 Q61 238 98 211 Q63 230 25 217Z', 40, 18)
    } else {
      c.save()
      c.translate(0, happy ? 6 : 0)
      path('M24 224 Q53 191 94 206 L105 198 L97 215 Q78 251 34 233Z', 253, 35)
      path('M22 224 Q43 190 91 201 L106 193 L98 205 L108 202 L94 214 Q59 196 22 224Z', 18, 20, 4)
      path('M33 231 Q65 242 87 222 Q75 248 33 231Z', 149)
      c.save()
      c.clip(new Path2D('M25 225 Q55 199 93 213 Q74 246 27 229Z'))
      const x = 58 + gaze * side,
        y = 220 + down
      oval(x, y, 20, 22, 32)
      oval(x, y - 3, 15, 15, iris === 'Trim' ? bright : iris === 'Ink' ? 63 : 140)
      oval(x, y - 3, 8, 12, 3)
      oval(x - side * 6, y - 9, 7, 6, 255)
      oval(x + side * 7, y + 6, 3, 3, 255)
      c.restore()
      c.restore()
    }
    path('M70 252 L76 246 M80 253 L86 246 M91 251 L96 244', null, 143, 2)
    c.restore()
  }
  const smile = expression === 'Smug' ? 7 : happy ? 9 : sad ? -5 : phase === 'Speaking' ? 1 : 4
  // Hold the corners steady while the lower lip opens into a rounded D.
  const open = Math.min(1, Math.max(0, (level - 0.025) * 1.9))
  if (open > 0.04) {
    const half = 14 + open * 3,
      depth = 3 + open * 14
    c.save()
    c.translate(250, 298 - 3 * open)
    const lip = new Path2D()
    lip.moveTo(-half, 0)
    lip.quadraticCurveTo(0, 2 * (1 - open), half, 0)
    lip.bezierCurveTo(half - 3, depth * 1.32, -half + 3, depth * 1.32, -half, 0)
    lip.closePath()
    c.fillStyle = color(7)
    c.fill(lip)
    c.strokeStyle = color(34)
    c.lineWidth = 4
    c.stroke(lip)
    c.restore()
  } else
    path(
      (phase === 'Speaking' ? 'M234 ' : 'M225 ') +
        (300 - smile) +
        ' Q250 ' +
        (303 + smile * 0.5) +
        (phase === 'Speaking' ? ' 266 ' : ' 275 ') +
        (300 - smile),
      null,
      silhouette || neon ? 216 : 32,
      3,
    )
  for (const side of [-1, 1]) {
    c.save()
    c.translate(250, 0)
    c.scale(side, 1)
    path('M106 211 Q152 179 127 252 L108 275', full ? 258 : 39, 177, 4)
    c.restore()
  }
  face = false
  const fringe =
    bangs === 'Natural'
      ? hair === 'Bob'
        ? 'Blunt'
        : ['Pixie', 'Ponytail', 'Side part'].includes(hair)
          ? 'Swept'
          : 'Wispy'
      : bangs
  // A single continuous crown keeps the silhouette round across all cuts.
  path(
    'M111 252 C71 151 104 31 244 31 C378 25 429 143 388 252 Q375 166 329 154 Q274 134 250 86 Q211 151 161 158 Q125 183 111 252Z',
    57,
    215,
    4,
  )
  mirror(() => {
    path('M1 48 C97 30 157 147 132 236 Q140 112 1 48', 100)
    path('M4 46 Q77 48 114 129 M16 47 Q85 74 101 157', null, 164, 2)
    path('M122 125 Q179 207 115 308 L119 279 L95 319 Q136 241 122 125', 54, 193, 3)
    path('M136 168 Q145 232 121 274', null, 121, 2)
  })
  if (fringe === 'Blunt') {
    path(
      'M133 175 Q138 60 244 48 Q340 42 367 172 L323 162 L314 131 L312 165 L267 162 L257 109 L251 166 L194 163 L194 146 L188 164Z',
      60,
      193,
      3,
    )
    mirror(() => path('M7 54 Q49 80 57 148 M15 55 Q84 91 89 149', null, 117, 2))
  } else if (fringe === 'Swept') {
    path(
      'M119 205 Q119 65 279 42 Q360 53 376 178 Q322 144 303 99 Q255 169 153 177 L185 152 Q136 169 119 205',
      56,
      201,
      3,
    )
    path('M144 149 Q181 72 280 54 M187 151 Q275 110 287 64 M312 75 Q327 118 356 144', null, 143, 3)
  } else {
    mirror(() => {
      path('M0 52 C45 43 57 144 98 178 Q50 155 32 118 L53 166 Q7 143 0 63', 58, 178, 2)
      path('M9 58 Q33 78 41 126 Q15 99 9 58 M34 68 Q72 93 74 137Z', 108)
    })
    if (fringe === 'Wispy') {
      path('M245 47 C205 62 192 153 255 193 L245 163 L262 183 Q305 90 251 48', 52, 189, 3)
      path(
        'M245 52 Q207 113 248 169 M261 61 Q278 124 258 160 M222 101 Q235 135 257 150',
        null,
        119,
        2,
      )
    }
  }
  if (ahoge !== 'None') {
    c.save()
    c.translate(249, 42)
    c.rotate(0.08 * Math.sin(t * 2.9) + gesture * 0.08)
    path(
      ahoge === 'Heart'
        ? 'M0 0 C-75 -52 -16 -72 0 -46 C19 -76 65 -43 0 0Z'
        : 'M0 0 C-72 -27 -4 -103 27 -42 C-8 -85 -45 -23 0 0',
      ahoge === 'Heart' ? null : 201,
      217,
      3,
    )
    if (ahoge === 'Double') path('M4 1 Q38 -61 75 -10 Q37 -47 4 1', 184, 222, 2)
    c.restore()
  }
  if (glasses !== 'None') {
    c.save()
    const adjust = phase === 'Thinking' || phase === 'Editing'
    c.translate(0, adjust ? -6 * snap : 0)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(250, 0)
      c.scale(side, 1)
      const rim =
        glasses === 'Square'
          ? 'M8 204 Q8 188 24 188 H104 Q120 188 118 204 L113 246 Q111 260 94 260 H32 Q13 260 12 243Z'
          : glasses === 'Cat-eye'
            ? 'M8 217 Q17 188 72 189 L132 173 L114 233 Q102 269 54 265 Q10 263 8 217Z'
            : 'M8 224 C8 161 116 159 118 220 C120 295 10 294 8 224Z'
      path(rim, null, 20, 4)

      path('M116 214 L137 207 M8 220 Q3 215 -1 216', null, 20, 4)
      path('M18 213 Q25 192 51 188 M89 255 L103 237', null, 160, 4)
      if (adjust && elapsed < 0.5) {
        c.globalAlpha = 0.55 * Math.sin(elapsed * Math.PI * 2)
        path('M34 250 L79 195 L91 195 L48 256Z', 175)
      }
      c.restore()
    }
    c.restore()
  }
  if (pin === 'Cross') path('M111 153 L156 116 M113 119 L154 151', null, bright, 7)
  else if (pin !== 'None') badge(pin, 133, 138, 22)
  c.restore()
  c.save()
  if (chibi) {
    c.translate(250, 350)
    c.scale(0.74, 0.77)
    c.translate(-250, -350)
  }
  c.translate(0, 3 * Math.sin(t * 1.7))
  function mirror(draw: () => void) {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(250, 0)
      c.scale(side, 1)
      draw()
      c.restore()
    }
  }
  const clasp = dress(outfit, path, oval, mirror, bright, shade) ?? 411
  if (charm !== 'None') {
    c.save()
    c.translate(250, clasp)
    c.rotate(sway * 0.018)
    badge(charm, 0, 0, 17)
    c.restore()
  }
  c.restore()
  // The temple locks follow the head, but fall in front of every collar.
  if (hair === 'Side braid') {
    c.save()
    c.setTransform(head)
    c.translate(124, 276)
    c.rotate(-0.19 + sway * 0.006)
    for (let j = 0; j < 7; j++) {
      c.translate(0, 26)
      c.scale(-0.96, 0.96)
      path('M-22 -31 Q-45 -6 12 26 Q38 4 -22 -31Z', 80, 199, 4)
      path('M-20 -20 L5 9', null, 148, 4)
    }
    path('M0 11 Q-30 45 9 78 L18 22Z', 56, 184, 4)
    path('M-11 19 H20', null, bright, 9)
    c.restore()
  }
  if (
    locks !== 'None' &&
    (locks !== 'Auto' || !['Bob', 'Pixie', 'Side braid', 'Ponytail', 'Side part'].includes(hair))
  ) {
    c.save()
    c.setTransform(head)
    mirror(() => {
      c.translate(0, 260)
      c.transform(1, 0, sway / 230, 1, 0, 0)
      c.translate(0, -260)
      if (
        locks === 'Long' ||
        (locks === 'Auto' && (hair === 'Long straight' || hair === 'Shoulder length'))
      ) {
        c.translate(0, 230)
        c.scale(1, locks === 'Long' || hair === 'Long straight' ? 1 : 0.64)
        path(
          'M-132 -33 C-145 115 -64 174 -119 296 Q-76 253 -87 207 Q-64 238 -77 270 C-38 199 -120 118 -108 9',
          56,
          186,
          4,
        )
        path('M-120 20 C-129 128 -70 189 -103 253', null, 131, 5)
      } else if (
        locks === 'Curl' ||
        (locks === 'Auto' && (hair === 'Long waves' || hair === 'Soft curls'))
      ) {
        path(
          'M-119 255 C-136 330 -60 353 -116 446 C-92 435 -81 421 -79 401 Q-77 421 -88 449 C-29 378 -104 326 -105 267',
          55,
          188,
          4,
        )
        path('M-113 275 C-104 322 -51 370 -99 427', null, 133, 5)
      } else {
        path('M-124 259 Q-133 327 -83 388 L-92 358 L-61 388 Q-107 304 -105 272', 55, 180, 4)
        path('M-115 281 Q-109 325 -86 352', null, 138, 4)
      }
    })
    c.restore()
  }
  if (earrings !== 'None') {
    c.save()
    c.setTransform(head)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(250, 0)
      c.scale(side, 1)
      oval(128, 262, 5, 5, bright)
      c.translate(128, 262)
      c.rotate(side * sway * 0.019)
      c.translate(-116, -266)
      if (earrings === 'Hoops')
        path('M116 267 C85 267 85 318 116 318 C147 318 147 267 116 267Z', null, 236, 6)
      if (earrings === 'Drops')
        path('M116 266 L116 290 L109 304 L116 315 L123 304 L116 290', bright, 243, 3)
      c.restore()
    }
    c.restore()
  }
}

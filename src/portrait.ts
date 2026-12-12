import { dress } from './wardrobe'
// Cache fixed outlines. Moving features have per-frame coordinates.
const outlines = new Map<string, Path2D>()
export function sketch(
  c: CanvasRenderingContext2D,
  phase: string,
  t: number,
  level: number,
  elapsed: number,
  {
    hair,
    glasses,
    outfit,
    pin,
    trim,
    charm,
    earrings,
  }: Pick<
    import('./store').Settings,
    'hair' | 'glasses' | 'outfit' | 'pin' | 'trim' | 'charm' | 'earrings'
  >,
  tilt: number,
  colors?: string[],
) {
  const sad = phase === 'Error' || phase === 'Disconnected'
  const ask = phase === 'Awaiting approval' || phase === 'Listening'
  const happy = phase === 'Completed'
  const blink = t > 0 && (t % 4.91 < 0.22 || t % 12.83 < 0.18)
  const snap = Math.min(1, elapsed / 0.3)
  const gesture = phase === 'Speaking' && t ? Math.sin(elapsed * 4) * snap : 0
  const gaze =
    phase === 'Thinking'
      ? -7
      : phase === 'Executing'
        ? 7
        : phase === 'Editing'
          ? 4
          : phase === 'Idle' && t % 9 > 6
            ? -7
            : gesture * 3
  const down = phase === 'Thinking' ? -5 : phase === 'Editing' || phase === 'Executing' ? 6 : 0
  const color = (v: number) => colors?.[v] ?? 'rgb(' + v + ',' + v + ',' + v + ')'
  function path(d: string, fill: number | null, stroke = 0, w = 3) {
    let p = outlines.get(d)
    if (!p) {
      p = new Path2D(d)
      if (!d.includes('.') && outlines.size < 256) outlines.set(d, p)
    }
    if (fill !== null) {
      c.fillStyle = color(fill)
      c.fill(p)
    }
    if (stroke) {
      c.strokeStyle = color(stroke)
      c.lineWidth = w
      c.stroke(p)
    }
  }
  function oval(x: number, y: number, a: number, b: number, v: number) {
    c.beginPath()
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
    c.fillStyle = color(v)
    c.fill()
  }
  if (!colors) {
    c.fillStyle = 'black'
    c.fillRect(0, 0, 500, 500)
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.save()
  c.translate(250, 362)
  c.rotate(tilt + gesture * 0.028 + 0.008 * Math.sin(t * 1.3))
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
  const modern = !['Blazer', 'Hoodie', 'Celestial', 'Sailor', 'Turtleneck'].includes(outfit)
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
  if (modern) {
    path(
      'M205 311 L199 361 Q199 387 131 405 L253 519 L367 405 Q300 387 300 361 L295 311Z',
      47,
      141,
      3,
    )
    path('M198 313 Q250 367 301 311 L300 351 L247 381 L199 352Z', 14)
    path('M173 407 L218 411 L232 417 M327 407 L282 411 L268 417', null, 115, 3)
  } else path('M196 310 L190 379 L119 414 L253 479 L383 415 L308 376 L300 299Z', 75, 161)
  if (!modern) path('M198 309 Q247 367 306 305 L304 350 L234 393 L195 369Z', 12)
  path(
    'M123 163 Q127 68 242 67 Q384 70 370 198 L356 266 Q349 304 272 350 Q251 364 229 351 Q154 309 144 264Z',
    28,
    231,
    6,
  )
  path('M148 175 L169 251 L180 294 L228 344 Q149 296 147 258Z', 96)
  path('M239 249 L237 268 L251 270', null, 159, 4)
  path('M243 273 L249 274', null, 203, 3)
  path('M242 325 L257 324', null, 124, 2)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(250, 0)
    c.scale(side, 1)
    const lift = ask && side === 1 ? -10 : sad ? 5 : 0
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
      165,
    )
    if (blink || phase === 'Disconnected') {
      path('M25 222 Q61 238 98 211 Q63 230 25 217Z', 234, 167)
    } else {
      c.save()
      c.translate(0, happy ? 6 : 0)
      path('M24 224 Q53 191 94 206 L105 198 L97 215 Q78 251 34 233Z', 6, 20)
      path('M22 224 Q43 190 91 201 L106 193 L98 205 L108 202 L94 214 Q59 196 22 224Z', 255, 232, 4)
      path('M33 231 Q65 242 87 222 Q75 248 33 231Z', 149)
      c.save()
      c.clip(new Path2D('M25 225 Q55 199 93 213 Q74 246 27 229Z'))
      const x = 58 + gaze * side,
        y = 220 + down
      oval(x, y, 20, 22, 255)
      oval(x, y - 3, 13, 14, 86)
      oval(x, y - 3, 8, 12, 3)
      oval(x - side * 6, y - 9, 7, 6, 255)
      oval(x + side * 7, y + 6, 3, 3, 255)
      c.restore()
      c.restore()
    }
    path('M70 252 L76 246 M80 253 L86 246 M91 251 L96 244', null, 143, 2)
    c.restore()
  }
  const smile = happy ? 9 : sad ? -5 : phase === 'Speaking' ? 1 : 4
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
    c.strokeStyle = color(244)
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
      240,
      5,
    )
  for (const side of [-1, 1]) {
    c.save()
    c.translate(250, 0)
    c.scale(side, 1)
    path('M106 211 Q152 179 127 252 L108 275', 39, 177, 4)
    c.restore()
  }
  if (['Pixie', 'Side part', 'Side braid', 'Ponytail'].includes(hair)) {
    path(
      'M114 225 L91 169 L105 171 Q83 86 160 68 L138 56 Q215 16 298 43 C372 28 419 126 388 199 L367 233 Q365 147 300 103 Q242 181 149 177 L181 154 Q131 165 114 225Z',
      58,
      218,
      5,
    )
    path(
      'M104 154 Q118 26 296 54 Q146 51 104 154 M137 143 Q187 84 286 68 Q240 123 137 143 M315 67 Q379 96 378 185 Q358 107 315 67',
      140,
    )
    path('M166 164 Q244 143 297 78 M125 121 Q196 43 277 59 M319 83 Q361 117 369 165', null, 208, 3)
  } else if (['Long straight', 'Shoulder length', 'Soft curls'].includes(hair)) {
    mirror(() => {
      path('M0 44 Q153 0 148 189 L134 266 Q120 202 95 168 Q34 157 0 90Z', 59, 219, 5)
      path('M9 57 Q126 41 138 174 Q113 83 9 57 M16 74 Q76 88 89 146 Q55 127 16 74', 139)
      path('M28 56 Q122 61 133 139', null, 202, 3)
    })
  } else if (hair === 'Bob') {
    path(
      'M104 257 C52 28 224 10 285 37 Q419 52 392 262 L366 198 L343 164 L282 164 L269 113 L254 164 L153 164 L128 214Z',
      58,
      226,
      5,
    )
    for (let i = -4; i <= 4; i++) {
      const x = 250 + i * 24
      path('M' + (250 + i * 12) + ' 60 Q' + x + ' 88 ' + x + ' 150', null, i % 2 ? 183 : 17, 5)
    }
    path('M107 193 Q105 86 215 49 M302 55 Q383 93 383 189', null, 164, 6)
  } else {
    path(
      'M106 215 C70 90 171 19 247 36 Q374 18 394 175 Q381 162 372 155 Q382 284 326 345 C359 238 348 168 294 118 Q297 147 325 175 Q280 160 258 100 Q238 166 158 196 Q193 161 200 137 Q141 192 155 280 L179 361 Q114 304 125 180Z',
      56,
      220,
      5,
    )
    path(
      'M108 208 Q88 98 181 61 Q118 105 108 208 M138 243 Q125 148 225 87 Q171 144 138 243 M174 178 Q221 122 230 69 Q252 133 174 178 M254 63 Q254 137 309 167 Q283 138 254 63 M301 101 Q364 142 356 253 Q386 150 301 101',
      139,
    )
    path('M145 220 Q114 262 182 370 Q150 346 135 316 L148 366 Q78 266 145 172Z', 50, 127)
    path('M133 201 Q99 267 159 346 M361 161 Q386 239 335 337', null, 192)
    for (let j = 0; j < 14; j++) {
      const a = 38 + j * 4
      path(
        'M249 ' +
          a +
          ' Q' +
          (100 + j * 8) +
          ' ' +
          (23 + j * 6) +
          ' ' +
          (102 + j * 3) +
          ' ' +
          (200 + j * 3),
        null,
        j % 3 === 0 ? 202 : 31,
        2,
      )
      path(
        'M259 ' +
          a +
          ' Q' +
          (383 - j * 7) +
          ' ' +
          (27 + j * 6) +
          ' ' +
          (389 - j * 3) +
          ' ' +
          (166 + j * 5),
        null,
        j % 4 === 0 ? 200 : 39,
        2,
      )
    }
    path(
      'M165 188 Q235 144 245 69 M203 165 Q258 135 251 79 M265 83 Q279 146 316 170 M162 77 Q206 44 239 53 M286 52 Q345 59 367 104',
      null,
      206,
      3,
    )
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
      path(rim, null, 1, 11)
      path(rim, null, 246, 5)
      path('M116 214 L137 207 M8 220 Q3 215 -1 216', null, 237, 6)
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
  let clasp = 411
  const collar = dress(outfit, path, oval, mirror, bright, shade)
  if (collar !== null) clasp = collar
  else if (outfit === 'Celestial') {
    path(
      'M8 505 Q42 410 160 386 L100 301 Q169 311 215 391 L250 414 L285 391 Q331 311 400 301 L340 386 Q458 410 492 505Z',
      43,
      bright,
      6,
    )
    mirror(() => {
      path(
        'M0 415 Q85 394 132 339 L90 388 Q135 413 215 435 L182 438 L221 482 Q99 478 0 415Z',
        78,
        198,
        5,
      )
      path(
        'M0 420 Q90 471 190 468 M104 400 L111 415 L127 421 L111 429 L104 443 L97 429 L81 421 L97 415Z',
        null,
        bright,
        4,
      )
      badge('Star', 154, 446, 8)
    })
    path('M183 353 Q250 383 317 353 L315 374 Q250 400 185 374Z', shade, bright, 4)
    oval(250, 415, 32, 33, bright)
    oval(250, 415, 26, 27, 24)
    clasp = 415
  } else if (outfit === 'Hoodie') {
    path(
      'M18 510 Q38 435 114 410 Q57 319 180 335 Q196 392 250 410 Q304 392 320 335 Q443 319 386 410 Q462 435 482 510Z',
      53,
      198,
      6,
    )
    mirror(() => {
      path('M47 376 L47 298 Q91 303 135 343Z', 64, 197, 5)
      path('M60 356 L61 314 L104 339Z', bright)
      path('M74 387 Q101 415 167 426', null, bright, 7)
      path('M128 449 l14 -10 l16 11 M116 464 l7 8 M154 464 l7 8', null, bright, 5)
    })
    clasp = 438
    path('M116 407 L250 451 L384 407 M141 359 Q157 407 250 421 Q343 407 359 359', null, 145, 7)
    for (const side of [-1, 1]) {
      const x = 250 + side * 42
      path('M' + x + ' 415 l' + sway + ' 51', null, 235, 5)
      oval(x + sway, 466, 5, 9, 241)
    }
  } else if (outfit === 'Turtleneck') {
    path('M32 510 Q38 429 168 393 L176 342 Q250 369 324 342 L332 393 Q462 429 468 510Z', 75, 194, 5)
    path('M168 393 Q250 428 332 393 M172 379 Q250 407 328 379', null, 215, 5)
    path('M51 456 L121 418 L161 430 L218 408 M449 456 L379 418 L339 430 L282 408', null, bright, 6)
    path('M224 366 H276 V400 H224Z', 15, bright, 4)
    clasp = 383
    for (let i = -6; i <= 6; i++) {
      const y = 368 - i * i * 0.4
      path('M' + (250 + i * 11) + ' ' + y + 'v17', null, 18, 5)
    }
  } else {
    const sailor = outfit === 'Sailor'
    path(
      'M25 510 Q44 425 143 398 L184 360 L250 398 L316 360 L357 398 Q456 425 475 510Z',
      sailor ? 141 : 43,
      205,
      5,
    )
    mirror(() => {
      if (sailor) {
        path('M0 427 L-67 350 L-154 410 L-81 452Z', 38, 222, 5)
        path('M-118 399 L-77 434 L-14 419 M-109 392 L-73 423 L-23 410', null, bright, 5)
      } else {
        path('M-63 360 L-129 407 L-98 416 L-121 438 L-32 501 L-12 417Z', 75, bright, 4)
        path('M0 398 L-62 352 L-81 399 L-39 427Z', 190, 244, 5)
        path('M-148 431 L-169 492 M-134 436 L-153 494', null, 135, 4)
      }
      c.translate(0, 413)
      c.rotate(sway * 0.006)
      path('M-4 0 L-53 76 L-21 65 L-8 86 L9 9Z', shade, bright, 4)
      path('M0 -4 Q-37 -41 -70 -31 Q-82 -5 -66 26 Q-41 31 0 5Z', shade, bright, 5)
      path('M-56 -15 Q-30 -13 -4 3 L-50 8 L-36 0Z', bright)
    })
    oval(250, 411, 23, 22, 23)
  }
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
  if (!['Bob', 'Pixie', 'Side braid', 'Ponytail', 'Side part'].includes(hair)) {
    c.save()
    c.setTransform(head)
    mirror(() => {
      c.translate(0, 260)
      c.transform(1, 0, sway / 230, 1, 0, 0)
      c.translate(0, -260)
      if (hair === 'Long straight' || hair === 'Shoulder length') {
        c.translate(0, 230)
        c.scale(1, hair === 'Long straight' ? 1 : 0.64)
        path('M-133 -52 Q-136 129 -104 250 L-100 208 L-82 253 Q-107 136 -108 9', 56, 186, 4)
        path('M-120 20 Q-116 172 -98 213', null, 131, 5)
      } else if (hair === 'Long waves' || hair === 'Soft curls') {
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

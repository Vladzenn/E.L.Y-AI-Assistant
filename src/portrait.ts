export function sketch(c: CanvasRenderingContext2D, phase: string, t: number, level: number) {
  const sad = phase === 'Error' || phase === 'Disconnected'
  const ask = phase === 'Awaiting approval' || phase === 'Listening'
  const happy = phase === 'Completed'
  const blink = t > 0 && (t % 4.91 < 0.15 || t % 12.83 < 0.1)
  const gaze =
    phase === 'Thinking'
      ? -7
      : phase === 'Executing'
        ? 7
        : phase === 'Editing'
          ? 4
          : Math.sin(t * 0.73) * 2
  const down = phase === 'Thinking' ? -5 : phase === 'Editing' ? 6 : 0
  const color = (v: number) => 'rgb(' + v + ',' + v + ',' + v + ')'
  function path(d: string, fill: number | null, stroke = 0, w = 3) {
    const p = new Path2D(d)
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
  c.fillStyle = 'black'
  c.fillRect(0, 0, 500, 500)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.save()
  c.translate(250, 362)
  c.rotate((ask ? 0.055 : phase === 'Thinking' ? -0.045 : 0) + 0.008 * Math.sin(t * 1.3))
  c.translate(-250, -362 + 2 * Math.sin(t * 1.7))
  path(
    'M234 39 Q335 13 391 131 C428 233 392 305 449 404 Q403 390 392 361 L410 416 L84 417 L106 333 Q80 388 37 405 C117 283 32 100 188 47Z',
    29,
    115,
    4,
  )
  for (const side of [-1, 1]) {
    c.save()
    if (side === -1) {
      c.translate(500, 0)
      c.scale(-1, 1)
    }
    for (let i = 0; i < 12; i++) {
      const j = i * 5
      path(
        'M355 160 Q' +
          (399 - j) +
          ' 235 ' +
          (394 - j) +
          ' 305 T' +
          (436 - j + Math.sin(t + i * 0.1) * 7) +
          ' 412',
        null,
        i % 3 === 0 ? 123 : 55,
        2,
      )
    }
    c.restore()
  }
  path('M196 310 L190 379 L119 414 L253 479 L383 415 L308 376 L300 299Z', 75, 161)
  path('M198 309 Q247 367 306 305 L304 350 L234 393 L195 369Z', 12)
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
  const smile = happy ? 13 : sad ? -5 : 5
  path('M221 ' + (300 - smile) + ' Q250 ' + (303 + smile * 0.5) + ' 278 ' + (300 - smile), null, 240, 5)
  if (level > 0.06 || ask) oval(250, 301, ask ? 7 : 12 + level * 5, ask ? 5 : 3 + level * 12, 9)
  path('M237 310 Q250 314 262 308', null, 110, 2)
  for (const side of [-1, 1]) {
    c.save()
    if (side < 0) {
      c.translate(500, 0)
      c.scale(-1, 1)
    }
    path('M344 112 Q420 193 375 295 L398 396 L347 334 L335 265 L367 211Z', 16, 150)
    path('M362 185 L393 170 L417 199 L412 263 L386 289 L362 271Z', 38, 198, 4)
    path('M376 196 L393 189 L402 207 L398 254 L380 270Z', 10, 157, 3)
    path('M391 206 L388 246', null, sad ? 88 : 255, 7)
    path('M393 167 L414 110 L407 177Z', 175)
    path('M364 285 L361 307 L355 319 L362 333 L369 319 L363 307Z', 235)
    c.restore()
  }
  path(
    'M106 215 C70 90 171 19 247 36 Q374 18 394 175 Q381 162 372 155 Q382 284 326 345 C359 238 348 168 294 118 Q297 147 325 175 Q280 160 258 100 Q238 166 158 196 Q193 161 200 137 Q141 192 155 280 L179 361 Q114 304 125 180Z',
    105,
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
  path('M111 153 L156 116 M113 170 L154 137', null, 4, 12)
  path('M111 153 L156 116 M113 170 L154 137', null, 244, 5)
  c.restore()
  path('M35 489 Q52 424 151 401 L178 369 L250 398 L321 369 L349 401 Q450 425 466 489Z', 48, 160, 5)
  path(
    'M177 362 L245 396 L239 444 L173 405 L151 388 M323 362 L255 396 L261 444 L327 405 L349 388',
    18,
    169,
    4,
  )
  path(
    'M178 380 L231 407 M322 380 L269 407 M79 471 L127 425 L172 419 L219 474 M421 471 L373 425 L328 419 L281 474',
    null,
    96,
    4,
  )
  path('M250 406 L261 421 L250 444 L239 421Z', 216, 244)
  path('M250 455 L250 482 M143 441 L156 457 M357 441 L344 457', null, 180, 4)
}

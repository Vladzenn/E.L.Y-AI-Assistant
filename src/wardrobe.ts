export const cuts = [
  'Pixie',
  'Side part',
  'Bob',
  'Shoulder length',
  'Long straight',
  'Long waves',
  'Soft curls',
  'Ponytail',
  'Pinned bun',
  'Side braid',
  'Twin tails',
  'Double buns',
]
export const clothes = [
  ['Crew neck'],
  ['V-neck'],
  ['Oxford shirt'],
  ['Polo'],
  ['Cardigan'],
  ['Cable sweater'],
  ['Roll neck'],
  ['Suit jacket'],
  ['Denim jacket'],
  ['Zip hoodie'],
  ['Track jacket'],
  ['Trench coat'],
  ['Blazer', 'Academy blazer'],
  ['Sailor', 'Sailor club'],
  ['Celestial', 'Moon mage'],
  ['Hoodie', 'Neko hoodie'],
  ['Turtleneck', 'Cyber knit'],
  ['Flight suit'],
  ['Haori'],
]
type Path = (d: string, fill: number | null, stroke?: number, w?: number) => void
type Oval = (x: number, y: number, a: number, b: number, v: number) => void
export function dress(
  outfit: string,
  path: Path,
  oval: Oval,
  mirror: (draw: () => void) => void,
  trim: number,
  shadow: number,
) {
  const light = 185,
    dark = 51
  // Neck and shoulder landmarks are shared across the concept sheet.
  const shell = (v: number) => {
    path(
      'M12 605 Q18 494 44 434 C60 405 123 412 174 386 Q250 471 326 386 C377 412 440 405 456 434 Q482 494 488 605Z',
      v,
      202,
      4,
    )
    mirror(() => {
      path(
        'M196 425 Q180 461 159 555 L161 508 L139 466 L155 541 L146 602 L162 602Z',
        v > 110 ? 119 : 22,
      )
      path('M196 425 Q183 451 172 486', null, v > 110 ? 119 : 149, 3)
    })
  }
  function crew(v: number) {
    shell(v)
    path('M164 391 Q250 488 336 391 L322 384 Q250 466 178 384Z', v, trim, 3)
  }
  function knit(cable: boolean) {
    shell(light)
    path(
      'M169 386 Q184 441 250 483 Q316 441 331 386 L311 379 Q290 428 250 448 Q210 428 189 379Z',
      161,
      69,
      4,
    )
    mirror(() => {
      for (let i = 0; i < 8; i++)
        path('M' + (8 + i * 9) + ' ' + (444 - i * 5 - i * i * 0.5) + ' l10 16', null, 90, 2)
      if (cable)
        for (let x = 44; x < 140; x += 32)
          path(
            'M' + x + ' 480 q-18 15 0 27 t0 27 t0 27 m0 -81 q18 15 0 27 t0 27 t0 27',
            null,
            130,
            4,
          )
    })
  }
  const shirt = (v: number) => {
    shell(v)
    path('M183 376 Q193 416 250 501 Q307 416 317 376Z', 45, 177, 3)
    mirror(() =>
      path('M56 347 Q74 349 87 378 L118 446 L79 409 L64 419 L48 431 Q69 373 56 347Z', v, trim, 4),
    )
    path('M248 493 Q266 457 286 441 M240 495 V600 M260 495 V600', null, 110, 3)
    oval(250, 510, 6, 6, 232)
    oval(250, 561, 6, 6, 232)
  }
  switch (outfit) {
    case 'Crew neck':
      crew(dark)
      return 449
    case 'V-neck':
    case 'Cable sweater':
      knit(outfit === 'Cable sweater')
      return 425
    case 'Oxford shirt':
      shirt(dark)
      return 426
    case 'Polo':
      shell(90)
      mirror(() => path('M62 354 L103 401 L66 439 L5 425 Q51 393 62 354Z', 49, trim, 4))
      path('M238 425 V495 H262 V425', null, 170, 3)
      oval(250, 444, 4, 4, 228)
      oval(250, 470, 4, 4, 228)
      return 420
    case 'Suit jacket':
    case 'Trench coat':
      const coat = outfit === 'Trench coat'
      if (coat) shell(light)
      else shirt(light)
      mirror(() => {
        path('M0 590 L76 377 Q113 399 191 415 Q226 424 237 603 H0Z', coat ? light : dark, 186, 4)
        path(
          coat
            ? 'M54 349 Q100 341 150 393 Q91 379 70 439 L96 416 L151 479 L-50 565 L51 421 Q72 384 54 349Z'
            : 'M0 577 Q74 448 59 352 L137 422 L96 438 L146 460 Q103 535 0 577Z',
          coat ? 178 : 51,
          coat ? 74 : trim,
          4,
        )
        if (coat) {
          path('M133 403 L204 422 L190 437 L115 411Z', 149, 70, 3)
          oval(139, 411, 7, 7, 30)
          oval(78, 545, 10, 10, 50)
        }
      })
      return 419
    case 'Cardigan':
    case 'Denim jacket':
    case 'Zip hoodie':
      const hood = outfit === 'Zip hoodie',
        denim = outfit === 'Denim jacket'
      crew(hood ? 181 : dark)
      mirror(() => {
        path(
          'M54 604 Q56 440 75 378 C121 415 186 397 207 437 Q228 485 238 604Z',
          hood ? dark : light,
          193,
          4,
        )
        if (hood) {
          path(
            'M50 591 Q42 449 60 349 Q115 346 141 375 C186 358 189 400 210 419 Q103 463 50 591Z',
            61,
            190,
            5,
          )
          path('M61 357 Q97 355 156 395 L119 389 L68 469Z', 24)
          path('M115 464 L112 558 M58 570 Q86 478 138 457', null, trim, 4)
          oval(112, 555, 5, 10, 241)
        } else if (denim) {
          path('M55 346 L95 369 L132 444 L78 422 L57 435Z', 174, 65, 4)
          path(
            'M82 482 L185 474 L181 510 L132 525 L82 514Z M88 517 V590 M176 513 V590 M61 460 V598',
            null,
            56,
            4,
          )
          oval(131, 501, 8, 8, 58)
        } else {
          path('M42 604 Q41 406 65 369 L89 384 Q73 430 82 605Z', 171, 96, 3)
          for (let y = 410; y < 596; y += 13)
            path('M' + (44 + Math.max(0, 470 - y) * 0.18) + ' ' + y + 'l25 4', null, 111, 2)
        }
      })
      return 449
    case 'Roll neck':
      shell(light)
      path('M181 345 Q250 377 319 345 L330 413 Q250 454 170 413Z', 185, 72, 4)
      for (let i = -5; i <= 5; i++)
        path('M' + (250 + i * 12) + ' ' + (365 - i * i * 0.65) + ' q4 22 0 56', null, 99, 3)
      path('M174 415 Q238 470 326 415 Q249 448 174 415', 98)
      return 439
    case 'Track jacket':
    case 'Flight suit':
      const sport = outfit === 'Track jacket'
      shell(sport ? dark : light)
      path(
        'M171 404 L174 345 L239 361 L250 403 L261 361 L326 345 L329 404 Q250 465 171 404Z',
        sport ? 60 : 171,
        sport ? trim : 75,
        4,
      )
      mirror(() => {
        path('M7 395 V599 M70 412 L170 470', null, sport ? 175 : 38, 4)
        path('M83 390 Q179 407 202 421 Q223 439 233 535', null, sport ? trim : 32, sport ? 7 : 17)
        if (sport) path('M94 407 Q187 422 198 439 Q215 470 222 535', null, trim, 6)
        else path('M49 488 L142 476 L146 495 L49 503Z', 146, 49, 3)
      })
      path('M242 400 H258 V441 H242Z', trim, 62, 3)
      return 446
    case 'Haori':
      shell(46)
      path('M189 359 L292 508 L251 539 L141 391Z', 76, 217, 5)
      path('M311 359 L149 600 H219 L359 391Z', 55, 198, 4)
      path('M302 365 L158 594 M198 365 L250 443', null, trim, 10)
      return 422
    default:
      return null
  }
}

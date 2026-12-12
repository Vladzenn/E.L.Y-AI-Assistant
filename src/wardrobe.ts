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
  ['Ribbon blazer'],
  ['Ribbed pullover'],
  ['Cloud hoodie'],
  ['Varsity'],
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
    case 'Hoodie':
    case 'Cloud hoodie': {
      const cat = outfit === 'Hoodie'
      shell(50)
      path('M174 381 Q250 465 326 381 L250 508Z', 156, 208, 3)
      path('M181 400 Q250 467 319 400', null, 75, 3)
      mirror(() => {
        if (cat) {
          path('M88 373 L132 308 Q168 336 164 394Z', 58, 208, 4)
          path('M113 366 L132 328 L150 374Z', shadow, trim, 2)
        }
        path(
          'M0 512 Q43 406 62 363 C139 335 202 357 199 407 Q226 432 198 479 Q126 448 0 526Z',
          63,
          211,
          4,
        )
        path('M64 366 Q132 345 187 379 Q133 375 66 431 L37 452Z', 29, 125, 2)
        path(
          'M199 406 Q125 399 52 456 M181 485 Q156 544 153 600 M176 503 L164 546 L141 525',
          null,
          135,
          3,
        )
        path('M0 523 Q89 440 186 467 M5 520 V606', null, trim, 3)
        oval(60, 480, 9, 9, trim)
        oval(60, 480, 6, 6, 17)
        path('M60 481 Q59 534 66 579', null, 225, 5)
        path('M62 565 L65 580', null, 118, 6)
        path('M87 607 Q99 582 126 572 L132 604', null, 144, 3)
      })
      path('M242 520 H258 V547 H242Z', 49, trim, 3)
      if (cat) {
        oval(363, 522, 11, 9, trim)
        for (let i = -1; i <= 1; i++) oval(363 + i * 10, 505 + Math.abs(i) * 4, 4, 5, trim)
      }
      return 435
    }
    case 'Ribbed pullover':
    case 'Turtleneck': {
      const cyber = outfit === 'Turtleneck'
      shell(cyber ? 71 : 54)
      mirror(() => {
        for (let i = 0; i < 9; i++) {
          const x = 9 + i * 18
          path('M' + x + ' ' + (445 - i * 3) + ' q-10 75 -1 171', null, cyber ? 101 : 86, 2)
        }
        path('M177 421 Q150 467 156 587 M185 430 Q161 477 165 541', null, 135, 2)
      })
      if (cyber) {
        path('M182 350 Q250 374 318 350 L329 407 Q250 451 171 407Z', 47, 200, 3)
        path('M180 365 Q250 391 320 365 M176 392 Q250 420 324 392', null, 125, 3)
        mirror(() =>
          path('M10 500 L68 454 L111 447 L148 402 M128 414 L115 431 L68 439', null, trim, 4),
        )
        path('M237 372 H263 L269 403 L250 416 L231 403Z M244 420 V596 H256 V420', 31, trim, 3)
        return 392
      }
      path('M185 375 L250 406 L315 375 L319 436 L250 465 L181 436Z', 164, 211, 3)
      mirror(() => {
        path('M0 436 Q66 425 78 378 L111 394 Q100 461 0 472Z', 46, trim, 3)
        for (let i = 0; i < 8; i++)
          path(
            'M' + (6 + i * 10) + ' ' + (438 - i * i) + ' l' + i * 2 + ' ' + (30 - i),
            null,
            118,
            2,
          )
        path('M44 358 Q45 381 5 409 L53 433 L78 382Z', 184, 232, 3)
        path('M16 416 L52 441 L66 421', null, 23, 3)
      })
      oval(250, 420, 5, 5, 58)
      return 423
    }
    case 'Blazer':
    case 'Ribbon blazer':
    case 'Sailor': {
      const sailor = outfit === 'Sailor',
        tie = outfit === 'Blazer'
      shell(sailor ? 163 : 47)
      path('M182 379 L250 406 L318 379 L250 567Z', sailor ? 55 : 164, 205, 3)
      mirror(() => {
        path('M178 422 Q156 466 155 601 M172 493 L161 562', null, sailor ? 93 : 123, 3)
        if (sailor) {
          path('M0 476 Q74 414 57 363 L158 404 L105 451 L82 445 L0 498Z', 42, 216, 3)
          path('M0 489 L82 435 L102 442 L146 400 M0 478 L80 426 L102 432 L137 397', null, trim, 3)
        } else {
          path(
            'M0 573 Q50 471 56 363 L133 406 L105 424 L128 446 Q76 510 0 579Z',
            tie ? 65 : 54,
            trim,
            3,
          )
          path('M59 380 L111 406 L93 417 M110 448 L36 535', null, 133, 2)
          path('M45 355 Q37 382 0 400 L41 434 L66 383Z', 181, 236, 3)
        }
      })
      if (tie) {
        path('M231 402 H269 L260 429 L275 511 L250 568 L225 511 L240 429Z', 66, trim, 3)
        path('M236 462 L265 447 M233 489 L269 471 M230 517 L273 497', null, trim, 4)
      } else {
        mirror(() => {
          path('M6 430 Q16 496 69 528 L49 499 L76 504 Q39 477 24 427Z', shadow, trim, 3)
          path('M3 427 C82 372 88 403 77 457 Q55 470 3 438Z', shadow, trim, 3)
          path('M12 433 Q39 414 62 425 Q36 425 20 437 L61 448 Q35 451 12 433', trim)
        })
        path('M237 418 Q250 414 263 418 L265 443 Q250 451 235 443Z', 51, trim, 3)
      }
      if (!sailor) {
        path('M336 511 L393 504 L394 517 L337 524Z', 56, trim, 3)
        oval(250, 578, 8, 8, trim)
      }
      return tie ? 412 : 432
    }
    case 'Celestial':
      shell(37)
      path('M189 359 Q250 385 311 359 L326 405 L250 464 L174 405Z', 57, trim, 3)
      mirror(() => {
        path(
          'M0 440 Q97 395 130 346 L113 397 Q195 410 227 496 L197 484 L215 514 Q119 496 0 452Z',
          64,
          201,
          4,
        )
        path(
          'M10 450 Q106 483 195 497 M103 416 L108 432 L123 438 L108 442 L103 460 L97 442 L82 438 L97 432Z',
          null,
          trim,
          3,
        )
        path('M0 464 L66 574 L84 495 M12 461 Q88 527 149 523', null, 136, 3)
        oval(150, 524, 5, 6, trim)
      })
      oval(250, 443, 29, 29, trim)
      oval(250, 443, 25, 25, 20)
      path('M260 426 A18 18 0 1 0 267 453 A17 17 0 0 1 260 426', trim)
      return 493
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
    case 'Varsity':
    case 'Track jacket':
    case 'Flight suit':
      const sport = outfit !== 'Flight suit'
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
        if (outfit === 'Varsity')
          path('M165 414 Q144 505 153 600 L237 600 Q228 429 165 414Z', 162, trim, 3)
        else if (sport) path('M94 407 Q187 422 198 439 Q215 470 222 535', null, trim, 6)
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

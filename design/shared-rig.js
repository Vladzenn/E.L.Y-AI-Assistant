// Coordinates here are in 256px source cells. Art-specific masks bind
// the hair and clothing once. Joint positions are shared across the cast.
function bakeCast(atlas, actor, canvas) {
  const out = canvas(2048, 3840),
    c = out.getContext('2d')
  c.imageSmoothingQuality = 'high'
  const source = (id) => {
    const pic = canvas(256, 256)
    pic
      .getContext('2d')
      .drawImage(atlas, (id % 8) * 256, Math.floor(id / 8) * 256, 256, 256, 0, 0, 256, 256)
    return pic
  }
  const [front, profile, turn, back] = [0, 1, 2, 3].map(source)
  const ely = actor === 0,
    neru = actor === 3
  const ink = '#1c1327'
  const [cloth, trim, boots] = [
    ['#45374d', '#d7beec', '#422e46'],
    ['#303444', '#32dedb', '#2d3141'],
    ['#41334a', '#e83754', '#441e30'],
    ['#34323b', '#ffd843', '#443648'],
  ][actor]
  const cell = (id, draw) => {
    c.save()
    c.translate((id % 8) * 256, Math.floor(id / 8) * 256)
    c.beginPath()
    c.rect(0, 0, 256, 256)
    c.clip()
    if (actor === 1 && id < 96) {
      c.translate(128, 236)
      c.scale(0.91, 0.91)
      c.translate(-128, -236)
    }
    draw()
    c.restore()
  }
  const reflect = () => {
    c.translate(256, 0)
    c.scale(-1, 1)
  }
  function layer(pic, path, x = 0, y = 0) {
    c.save()
    if (path) c.clip(new Path2D(path))
    c.drawImage(pic, x, y)
    c.restore()
  }
  const fore = [129, 132, 128, 117][actor],
    rear = [129, 130, 128, 130][actor]
  const roots = [
    [110, 111],
    [108, 111],
    [111, 119],
    [106, 121],
  ][actor]
  // Far-side views use crown art in place of the near-side clip or hair tie.
  function head(v, far, sway) {
    const pic = [front, profile, turn, back][v]
    const root = [fore, ...roots, rear][v]
    const side = v === 1 || v === 2
    c.save()
    c.translate(128 - root + sway, 0)
    if (!side && ely) {
      c.translate(2 * root, 0)
      c.scale(-1, 1)
    }
    if (!side) {
      const edge = v === 0 ? [173, 168, 174, 171][actor] : [211, 164, 167, 166][actor]
      const gap = [44, 47, 51, 44][actor]
      const x = root - gap,
        r = root + gap
      layer(pic, `M0 0H256V244H${r}V${edge}H${x}V244H0Z`)
      if (ely && v === 0) {
        layer(pic, 'M0 150H256V235H164L155 208L139 176H117L102 205L94 235H0Z')
        c.fillStyle = '#2f203b'
        for (const sign of [-1, 1]) {
          c.save()
          c.translate(root, 0)
          c.scale(sign, 1)
          c.fill(new Path2D('M14 176L42 169Q48 191 39 209L30 215L24 195Z'))
          c.restore()
        }
      }
    } else {
      let mask = [
        [
          'M0 0H256V240H144L128 212L131 183L124 172H0Z',
          'M0 0H256V240H146L108 214L106 177L83 171H0Z',
        ],
        ['M0 0H256V240H147L138 170H0Z', 'M0 0H256V240H170L166 192L139 158H90L73 165H0Z'],
        ['M0 0H256V190H143L123 168H0Z', 'M0 0H256V164H169L143 183L135 166H0Z'],
        ['M0 0H256V240H145L137 168H0Z', 'M0 0H256V164L153 168H0Z'],
      ][actor][v - 1]
      if (neru && far && v === 1) {
        layer(profile, 'M131 34H242V245H131L148 172Z', -10, 3)
        layer(profile, 'M0 0H122L141 51Q179 106 154 153L122 170H0Z')
      } else if (neru && far && v === 2) {
        // The ponytail is anchored behind the skull on this side.
        layer(profile, 'M138 39H227V237H142L151 174L137 145Z', 13, 0)
        layer(back, 'M119 0H256V170H114L110 57H119Z', -8, 0)
        c.save()
        c.translate(241, 0)
        c.scale(-1, 1)
        layer(back, 'M120 48Q153 48 165 75V170H120Z')
        c.restore()
        layer(turn, 'M0 74Q73 57 103 69Q112 121 99 158L80 170H0Z')
      } else layer(pic, mask)
      if (ely && far) {
        const dx = v === 1 ? 0 : -34
        c.save()
        c.translate(dx, 0)
        // Reuse an unobstructed strand of the same character's hair.
        layer(back, 'M102 60Q122 51 147 62L145 94Q126 108 104 94Z', -4, -21)
        c.restore()
      }
    }
    c.restore()
  }
  // Keep the illustrated pleats, tie, jacket and waistband.
  function torso(v) {
    const away = v >= 2,
      pic = away ? back : front,
      root = away ? rear : fore
    c.save()
    c.translate(128, 0)
    if (v === 1 || v === 2) c.scale(0.81, 1)
    c.translate(-root, 0)
    c.clip(new Path2D(`M${root - 17} 156h34l2 39 13 19 Q${root} 227 ${root - 32} 214l13-19Z`))
    c.drawImage(pic, 0, 0)
    c.restore()
  }
  function stroke(points, width, color) {
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(...points[0])
    for (const p of points.slice(1)) c.lineTo(...p)
    c.stroke()
  }
  function arm(x, y, dx, dy, shade) {
    const elbow = [x + dx * 0.43, y + dy * 0.6]
    const cuff = [x + dx * 0.82, y + dy * 0.83]
    const hand = [x + dx, y + dy]
    const bones = [[x, y], elbow, cuff]
    stroke(bones, 19, ink)
    stroke(bones, 14, shade ? '#30263a' : cloth)
    stroke([elbow, cuff], 11, trim)
    stroke([cuff, hand], 18, ink)
    stroke([cuff, hand], 13, cloth)
    stroke([hand, [hand[0], hand[1] + 0.3]], 16, ink)
    stroke([hand, [hand[0], hand[1] + 0.3]], 11, shade ? '#c99386' : '#ffdcc4')
    stroke(
      [
        [hand[0] - 2, hand[1] - 2],
        [hand[0] + 1, hand[1] - 2],
      ],
      2,
      '#fff1dc',
    )
  }
  function stride(d, k) {
    const v = Math.min(d, 6 - d),
      side = v === 1 || v === 2,
      right = d === 1 || d === 2
    const far = ely ? !right : right
    if (right) reflect()
    const phase = (k * Math.PI) / 4,
      swing = k < 0 ? 0 : Math.cos(phase) * (right ? -1 : 1),
      lift = k < 0 ? 0 : Math.sin(phase) * (right ? -1 : 1)
    const bob = -2.5 * lift * lift
    const facing = v >= 2 ? -1 : 1
    for (const s of [-1, 1]) {
      const advance = s * swing * facing
      const up = Math.max(0, -s * lift * facing)
      const hip = 128 + s * (side ? 4 : 10)
      const x = hip + (side ? -advance * 19 + up * 6 : s * 2 * Math.abs(swing))
      const y = 226 - 10 * up - (Math.abs(lift) < 0.01 ? Math.max(0, -advance) * (side ? 2 : 5) : 0)
      const knee = [(hip + x) / 2 - (side ? up * 6 : 0), 216 + bob - up * 3]
      const path = [[hip, 206 + bob], knee, [x, y]]
      stroke(path, 17, ink)
      stroke(path, 12, s < 0 ? '#43384d' : '#70657d')
      const toe = x - (side ? 5 : 0)
      stroke(
        [
          [x, y - 1],
          [toe, y],
        ],
        19,
        ink,
      )
      stroke(
        [
          [x, y - 2],
          [toe, y - 1],
        ],
        14,
        boots,
      )
      stroke(
        [
          [toe - 4, y - 4],
          [toe + 2, y - 5],
        ],
        2,
        trim,
      )
    }
    c.translate(0, bob)
    if (side) arm(119, 181, -5 - swing * facing * 20, 21 - 6 * Math.abs(swing), true)
    torso(v)
    head(v, far, k < 0 ? 0 : Math.sin(phase - 0.4) * 1.25)
    if (side) {
      arm(135, 181, -3 + swing * facing * 20, 21 - 6 * Math.abs(swing), false)
      if (v === 2 && actor === 1) {
        c.save()
        c.translate(128 - roots[1] + (k < 0 ? 0 : Math.sin(phase - 0.4) * 1.25), 0)
        layer(turn, 'M81 90H154L142 160Q171 184 167 211L161 241H108L119 217Q78 173 81 90Z')
        c.restore()
      } else if (v === 2 && neru && !far) {
        c.save()
        c.translate(128 - roots[1] + (k < 0 ? 0 : Math.sin(phase - 0.4) * 1.25), 0)
        layer(turn, 'M105 88H153L145 160L174 190V211H128L105 188Z')
        c.restore()
      } else if (v === 2 && ely) {
        c.save()
        c.clip(new Path2D('M135 142H237V240H165Q127 214 135 142Z'))
        head(v, far, k < 0 ? 0 : Math.sin(phase - 0.4) * 1.25)
        c.restore()
      }
    } else if (!(ely && v === 3)) {
      for (const s of [-1, 1]) {
        const reach = s * swing
        arm(128 + s * 20, 182, s * (12 - 3 * reach), 18 + reach * 7 - 4 * reach * reach, reach > 0)
      }
      if (neru && v === 3)
        layer(
          back,
          'M0 111H106L103 181L111 211L101 232H0Z',
          128 - rear + (k < 0 ? 0 : Math.sin(phase - 0.4) * 1.25),
        )
    }
  }
  for (let d = 0; d < 6; d++) {
    cell(d, () => stride(d, -1))
    for (let k = 0; k < 8; k++) cell(6 + 8 * d + k, () => stride(d, k))
    const v = Math.min(d, 6 - d),
      right = d === 1 || d === 2
    for (let a = 0; a < 7; a++)
      cell(54 + 7 * d + a, () => {
        const pic = source(20 + 7 * v + a)
        if (right || (ely && v === 0)) reflect()
        if (neru && right && v === 2) {
          torso(v)
          layer(pic, 'M86 157H127L135 193L141 208V245H91Z')
          head(v, true, 0)
          layer(pic, 'M0 128L81 131L96 163L129 170L129 199L93 210H0Z')
        } else if (neru && right && v === 1) {
          layer(profile, 'M137 32H234V239H144L151 169Z', -6, -3)
          layer(pic, 'M0 0H133Q206 79 176 144L150 171L161 252H0Z')
        } else if (ely && !right && v === 1) {
          layer(pic)
          c.save()
          c.globalCompositeOperation = 'source-atop'
          c.translate(246, 0)
          c.scale(-1, 1)
          layer(pic, 'M48 48Q92 41 126 54L118 96Q75 111 54 87Z')
          c.restore()
        } else if (ely && !right && v === 2) {
          layer(pic)
          c.save()
          c.globalCompositeOperation = 'source-atop'
          layer(back, 'M75 66Q100 40 143 60L142 95Q104 112 78 94Z', -16, -22)
          c.restore()
        } else layer(pic)
      })
  }

  cell(96, () => {
    if (ely) reflect()
    layer(source(48))
  })
  for (let d=0;d<6;d++) cell(112+d,()=>{
    if (d===1 || d===2 || (ely && !d)) reflect()
    layer(source(48+Math.min(d,6-d)))
  })
  cell(101, () => layer(source(53), null, 0, -10))
  const crown = source(4)
  function top(phase = 0) {
    c.save()
    c.translate(128 + Math.sin(phase) * 3, 118 + Math.cos(phase * 2) * 2)
    c.rotate(0.038 * Math.sin(phase))
    const scale = [0.89, 0.84, 0.86, 0.93][actor]
    c.scale(neru ? -scale : scale, scale)
    c.drawImage(crown, -128, -136)
    c.restore()
    if (ely) {
      c.save()
      c.translate(48 + Math.sin(phase) * 3, 85)
      c.clip(new Path2D('M6 3Q16 0 23 12Q36 -2 43 10L38 26Q41 45 23 45Q8 44 10 26Z'))
      c.drawImage(source(52), 55, 104, 54, 52, 0, 0, 48, 46)
      c.restore()
    }
  }
  cell(100, () => top())
  for (let k = 0; k < 8; k++) cell(104 + k, () => top((k * Math.PI) / 4))
  for (const id of [97, 98, 99, 102, 103])
    cell(id, () => {
      if (id === 103) layer(source(55), 'M63 156H193V250H63Z')
      if (id === 102) {
        c.fillStyle = '#fff3db'
        c.beginPath()
        c.ellipse(128, 202, 42, 37, 0, 0, 7)
        c.fill()
        c.lineWidth = 4
        c.strokeStyle = ink
        c.stroke()
        c.fillStyle = '#e9aa43'
        c.beginPath()
        c.arc(128, 203, 27, 0, 7)
        c.fill()
        c.fillStyle = '#e7584e'
        c.beginPath()
        c.arc(136, 207, 8, 0, 7)
        c.fill()
      }
      if (id === 97) {
        c.fillStyle = ink
        c.fillRect(7, 170, 242, 74)
        for (let i = 0; i < 17; i++) {
          const x = 10 + i * 14
          c.fillStyle = '#fff6eb'
          c.fillRect(x, 179, 13, 60)
          if (![2, 6].includes(i % 7) && i !== 16) {
            c.fillStyle = ink
            c.fillRect(x + 9, 179, 9, 35)
          }
        }
      }
      if (id === 98) {
        c.fillStyle = '#853545'
        c.fillRect(59, 157, 138, 83)
        for (const x of [64, 130]) {
          c.fillStyle = '#ffedcc'
          c.fillRect(x, 162, 62, 72)
          c.fillStyle = '#a48c72'
          for (let j = 0; j < 5; j++) c.fillRect(x + 8, 185 + j * 9, 44, 2)
        }
      }
      if (id === 99) {
        c.fillStyle = ink
        c.beginPath()
        c.roundRect(68, 167, 120, 62, 21)
        c.fill()
        c.fillStyle = trim
        c.fillRect(88, 188, 6, 24)
        c.fillRect(79, 197, 24, 6)
        c.fillRect(155, 197, 9, 9)
        c.fillRect(170, 185, 9, 9)
      }
      if (id < 100)
        for (const x of [78, 178]) {
          c.fillStyle = '#ffd9bd'
          c.beginPath()
          c.arc(x, 195, 13, 0, 7)
          c.fill()
          c.strokeStyle = ink
          c.lineWidth = 3
          c.stroke()
        }
      top()
    })
  return out.toDataURL()
}

import * as T from 'three'
import dog from './actorNano.png'
import { petSpots, pathBetween, type Point, type Station } from './residentRoutes'
import { estate, remember, today, household, milestone } from './life'
import { soundscape } from './soundscape'
export function lifeScene(
  scene: T.Scene,
  ground: T.Group,
  dining: T.Group,
  canvas: HTMLCanvasElement,
) {
  const audio = soundscape(canvas),
    tex = new T.TextureLoader().load(dog)
  tex.colorSpace = T.SRGBColorSpace
  const nano = new T.Sprite(new T.SpriteMaterial({ map: tex, alphaTest: 0.45, transparent: false }))
  ground.add(nano)
  let place = petSpots[0],
    index = 0,
    steps: Point[] = [],
    delay = 1,
    dir = 1,
    heading = 0,
    leap = 0,
    last = -1,
    old = '',
    distance = 0
  const sizes = [0.61, 0.06, 0.31, 0.06, 0.06]
  const pos = new T.Vector3(place.x, 0.61, place.z)
  let start = pos.clone(),
    end = pos.clone()
  const party = new T.Group()
  const colors = [0xef708e, 0x69d8cb, 0xffce68, 0xb788ed]
  const balloon = new T.SphereGeometry(0.24, 10, 8),
    box = new T.BoxGeometry(1, 1, 1),
    cake = new T.CylinderGeometry(0.34, 0.34, 0.31, 16)
  const mats = [...colors, 0xffebbe, 0x705053].map((color) => new T.MeshStandardMaterial({ color }))
  function prop(
    g: T.BufferGeometry,
    i: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
  ) {
    const m = new T.Mesh(g, mats[i])
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    party.add(m)
    return m
  }
  for (let j = 0; j < 12; j++) {
    const x = j < 6 ? -2.4 - j * 0.62 : 2.9 + (j - 6) * 0.62,
      y = 2.41 + 0.31 * Math.cos(j)
    prop(balloon, j % 4, x, y, 1.15, 1, 1.26, 1)
    prop(box, 4, x, y - 0.98, 1.15, 0.012, 1.46, 0.012)
  }
  for (let j = 0; j < 4; j++) {
    prop(box, j, 2.6 + j * 0.56, 0.23, 4.55, 0.49, 0.43, 0.48)
    prop(box, 4, 2.6 + j * 0.56, 0.236, 4.55, 0.09, 0.46, 0.5)
  }
  prop(cake, 0, 0.37, 1.15, 3.14)
  prop(cake, 4, 0.37, 1.3, 3.14, 1.04, 0.33, 1.04)
  for (const n of [-1, 0, 1]) prop(box, 2, 0.37 + n * 0.15, 1.5, 3.14, 0.044, 0.32, 0.044)
  // Share a single draw per decoration shape. Preserve individual colours.
  const batches = [box, balloon, cake].map((shape) => {
    const parts = party.children.filter(
      (m): m is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
        m instanceof T.Mesh && m.geometry === shape,
    )
    const instances = new T.InstancedMesh(shape, new T.MeshLambertMaterial(), parts.length)
    parts.forEach((part, index) => {
      part.updateMatrix()
      instances.setMatrixAt(index, part.matrix)
      instances.setColorAt(index, part.material.color)
    })
    return instances
  })
  party.clear()
  party.add(...batches)
  party.position.set(2.89, 0.07, -0.78)
  dining.add(party)
  // Event props stay in the world independently of any language-model work.
  const frameGeo = new T.PlaneGeometry(1.71, 0.94)
  const photoCanvas = document.createElement('canvas')
  photoCanvas.width = 384
  photoCanvas.height = 210
  const pen = photoCanvas.getContext('2d')!
  const photoMap = new T.CanvasTexture(photoCanvas)
  photoMap.colorSpace = T.SRGBColorSpace
  const photoMaterial = new T.MeshBasicMaterial({ map: photoMap })
  const frame = new T.Mesh(frameGeo, photoMaterial)
  frame.position.set(6.5, 1.69, -0.055)
  ground.add(frame)
  const cups = Array.from({ length: 4 }, (_, i) => {
    const mug = new T.Mesh(cake, mats[i])
    mug.scale.set(0.29, 0.64, 0.29)
    mug.position.set(i < 2 ? -0.32 : 1.04, 1.08, 2.26 + 1.65 * (i % 2))
    mug.visible = false
    mug.position.add(new T.Vector3(2.89, 0.07, -0.78))
    dining.add(mug)
    return mug
  })
  let card = '',
    lastChime = -10
  function showCard(title: string) {
    if (title === card) return
    card = title
    pen.fillStyle = '#202239'
    pen.fillRect(0, 0, 384, 210)
    pen.strokeStyle = '#e6b679'
    pen.lineWidth = 7
    pen.strokeRect(6, 6, 372, 198)
    for (let i = 0; i < 4; i++) {
      pen.fillStyle = ['#d2abef', '#73eded', '#ffa1a5', '#f7cb66'][i]
      pen.beginPath()
      pen.arc(85 + i * 72, 80 + 15 * Math.cos(i * 3), 29, 0, 7)
      pen.fill()
    }
    pen.textAlign = 'center'
    pen.fillStyle = '#ffe9d9'
    pen.font = 'bold 29px Georgia'
    pen.fillText(title, 192, 163, 345)
    photoMap.needsUpdate = true
  }
  const precipitation = new T.BufferGeometry()
  const xyz = new Float32Array(620 * 3)
  for (let j = 0; j < xyz.length; j += 3) {
    xyz[j] = Math.random() * 31 - 15.5
    xyz[j + 1] = Math.random() * 17
    xyz[j + 2] = Math.random() * 4 + 6.3
  }
  precipitation.setAttribute('position', new T.BufferAttribute(xyz, 3))
  const weather = new T.Points(
    precipitation,
    new T.PointsMaterial({ color: 0xe4f5ff, transparent: true, opacity: 0.67 }),
  )
  scene.add(weather)
  let day = today(),
    next = 0
  return {
    audio,
    get day() {
      return day
    },
    tick(
      dt: number,
      t: number,
      hour: number,
      angle: number,
      top: boolean,
      zoom: number,
      people: { loc: T.Vector3; home: Station; steps: Point[]; pose: string }[],
      reduced: boolean,
      front: boolean,
    ) {
      if (t > next) {
        day = today()
        next = t + 0.9
        party.visible = day.event.includes('birthday')
        showCard(day.event || 'E.L.Y   /   The Estate')
        for (const [i, p] of people.entries()) {
          if (!p.steps.length && p.pose === 'Eating') cups[i].visible = true
          if (!p.steps.length && ['Making tea', 'Kitchen', 'Baking'].includes(p.pose))
            cups.forEach((c) => (c.visible = false))
        }
        const phase = milestone(hour, day.event)
        if (day.event) remember(day.event + ' / ' + phase)
        if (
          day.event &&
          hour >= 17 &&
          hour < 22 &&
          t - lastChime > 120 &&
          people.filter((p) => p.pose === 'Eating').length > 2
        ) {
          audio.tone(720, 0.16, estate.sound, 0, 5)
          lastChime = t
        }
        if (people.some((p) => !p.steps.length && p.pose === 'Piano') && t - lastChime > 1) {
          audio.tone(
            [392, 440, 523, 659, 587, 523][Math.floor(t) % 6],
            0.62,
            estate.sound * 0.48,
            -0.6,
          )
          lastChime = t
        }
        if (party.visible) remember(day.event + ' · Decorations in the dining hall')
        scene.fog = day.weather === 'Mist' ? new T.Fog(0xb5bcca, 27, 60) : null
      }
      const rain = day.weather === 'Rain'
      audio.update(zoom, rain)
      weather.visible = rain || day.weather === 'Snow'
      if (weather.visible && !reduced) {
        weather.material.size = rain ? 0.042 : 0.088
        for (let j = 1; j < xyz.length; j += 3)
          xyz[j] = (xyz[j] + 17 - dt * (rain ? 11 : 1.07)) % 17
        precipitation.attributes.position.needsUpdate = true
      }
      const night = hour < 6 || hour >= 23
      if (household.greet && !night) delay = 0
      if (!steps.length && leap <= 0 && (delay -= dt) <= 0) {
        const choices = [1, 2, 1, 3, 4, 0, 3, 1]
        const next = night ? 0 : choices[index++ % choices.length]
        let dest = petSpots[next]
        if (next === 1 && people.some((p) => p.loc.distanceTo(new T.Vector3(-1, 0, 7.28)) < 0.56))
          dest = petSpots[3]
        if (!night && (index % 3 === 0 || household.greet)) {
          household.greet = false
          const friend = people.find(
            (p) => !p.steps.length && !p.loc.y && Math.abs(p.loc.x) < 7 && p.home.pose !== 'Eating',
          )
          if (friend)
            dest = {
              ...friend.home,
              x: friend.loc.x + 0.55,
              path: [...friend.home.path, { x: friend.loc.x + 0.55, y: 0, z: friend.loc.z }],
            }
        }
        steps = pathBetween(place, dest)
        if (!steps.length && place !== dest) steps = [dest]
        place = dest
        delay = night ? 4 : 3 + Math.random() * 6
      }
      if (steps.length) {
        const goal = steps[0],
          height =
            goal.x === 1.65 && goal.z === 3.7
              ? 0.56
              : steps.length === 1
                ? (sizes[petSpots.indexOf(place)] ?? 0.05)
                : 0.05
        if (
          !leap &&
          Math.abs(pos.y - height) > 0.32 &&
          Math.hypot(goal.x - pos.x, goal.z - pos.z) < 1.8
        ) {
          start.copy(pos)
          end.set(goal.x, height, goal.z)
          heading = Math.atan2(goal.x - pos.x, goal.z - pos.z)
          leap = 0.001
          audio.tone(480, 0.09, estate.sound * 0.42, 0, 2)
        }
        if (leap) {
          leap = Math.min(1, leap + dt * 2.6)
          pos.lerpVectors(start, end, leap)
          pos.y += 0.69 * 4 * leap * (1 - leap)
          if (leap >= 1) {
            steps.shift()
            leap = 0
          }
        } else {
          const dx = goal.x - pos.x,
            dz = goal.z - pos.z,
            r = Math.hypot(dx, dz),
            s = Math.min(dt * 3.4, r)
          if (r > 0.001) {
            heading = Math.atan2(dx, dz)
            pos.x += (dx * s) / r
            pos.z += (dz * s) / r
            distance += s
          }
          pos.y = height
          if (s >= r) steps.shift()
        }
      }
      dir = Math.sin(heading - angle)
      const frontward = Math.cos(heading - angle)
      const side = Math.abs(dir) > 0.52
      const walking = steps.length > 0 && !reduced
      const beat = Math.floor(distance * 3.2) % 4
      const frame =
        top
          ? 8
          : night && !steps.length
            ? 7
            : side
              ? leap
                ? 5
                : walking
                  ? [3, 1, 4, 1][beat]
                  : 1
              : frontward < 0
                ? 2
                : !walking && !steps.length
                  ? 6
                  : 0
      const flip = !top && side && frame !== 7 && dir > 0
      if (last !== frame * 2 + Number(flip)) {
        tex.repeat.set((flip ? -1 : 1) / 3, 1 / 3)
        tex.offset.set(((frame % 3) + Number(flip)) / 3, 1 - (Math.floor(frame / 3) + 1) / 3)
        last = frame * 2 + Number(flip)
      }
      nano.material.rotation = frame === 8 ? heading - angle : 0
      nano.scale.setScalar(frame === 7 ? 1.02 : 0.98)
      nano.position.copy(pos)
      nano.position.y += frame === 8 ? 0.42 : 0.39
      if (!reduced && !night && !leap)
        nano.position.y += walking
          ? 0.045 * Math.abs(Math.sin(distance * 5))
          : 0.012 * Math.sin(t * 3)
      const greet = people.findIndex((p) => !p.loc.y && p.loc.distanceTo(pos) < 1.13)
      if (greet !== -1 && old !== String(greet) && !night) {
        audio.tone(365, 0.085, estate.sound * 0.5, pos.x / 11, 2)
        old = String(greet)
      }
      if (greet === -1) old = ''
    },
    dispose() {
      for (const batch of batches) {
        batch.dispose()
        batch.material.dispose()
      }
      photoMaterial.dispose()
      photoMap.dispose()
      frameGeo.dispose()
      audio.dispose()
      tex.dispose()
      nano.material.dispose()
      weather.material.dispose()
      precipitation.dispose()
      for (const g of [balloon, cake, box, ...mats]) g.dispose()
    },
  }
}

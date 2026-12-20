import { state as appState, pref } from './store'
import { lifeScene } from './household'
import { estate, conversation, remember, household, previousActivity, checkpoint } from './life'
import * as T from 'three'
import { buildHouse } from './house'
import { names, team } from './team'
import { sheets } from './sprites'
import { atlasRows, phase, spriteFrame, sleepTransform } from './animation'
import { initial, desk, bed, destination, pathBetween, facing, type Point } from './residentRoutes'
function isActive(i: number) {
  return team.jobs.some(
    (j) => j.agent === names[i] && ['Starting', 'Working', 'Waiting'].includes(j.status),
  )
}
export type CameraControls = {
  settings: (floor: number, walls: number, chatter: boolean) => void
  top: () => void
  exterior: () => void
  reset: () => void
  rotate: (d: number) => void
  zoom: (s: number) => void
  clock: (h: number) => void
}
export function openHouse(
  canvas: HTMLCanvasElement,
  labels: HTMLButtonElement[],
  initialHour = -1,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: pref.performanceMode !== 'Gaming',
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(Math.min(pref.performanceMode === 'Gaming' ? 0.75 : 1, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-10, 10, 8, -8, 4, 74)
  const world = buildHouse(scene),
    clock = new T.Clock()
  const life = lifeScene(scene, world.floors[0], world.floors[1], canvas)
  const ray = new T.Raycaster()
  const loader = new T.TextureLoader()
  const textures = sheets.map((uri) => {
    const tex = loader.load(uri)
    tex.generateMipmaps = true
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.colorSpace = T.SRGBColorSpace
    return tex
  })
  const dot = new T.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2)
  const shade = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.22,
    color: 0x321929,
    depthWrite: false,
  })
  const previous = previousActivity()
  const away = previous ? Math.max(0, Date.now() - previous.time) : 0
  const jump = Math.min(1500, Math.floor(away / 90000))
  const localHour = initialHour < 0 ? new Date().getHours() : initialHour
  let saved = 0
  const people = names.map((n, i) => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: textures[i],
        alphaTest: 0.36,
        transparent: false,
        depthTest: true,
        depthWrite: true,
      }),
    )
    // Keep the painted camera projection but test depth along the mattress.
    // A vertical billboard would slice the lower half off at the duvet.
    const bedSlope = { value: new T.Vector2() }
    sprite.material.onBeforeCompile = (shader) => {
      shader.uniforms.bedSlope = bedSlope
      shader.vertexShader =
        'uniform vec2 bedSlope;\n' +
        shader.vertexShader.replace(
          'mvPosition.xy += rotatedPosition;',
          'mvPosition.xy += rotatedPosition; mvPosition.z += bedSlope.y - rotatedPosition.y * bedSlope.x;',
        )
    }
    // Blend only the hidden pixels of the focused resident over the occluder.
    // A child shares the parent's scale, position and atlas, including on stairs.
    const reveal = new T.Sprite(sprite.material.clone())
    reveal.material.onBeforeCompile = sprite.material.onBeforeCompile
    reveal.material.transparent = true
    reveal.material.depthWrite = false
    reveal.material.depthFunc = T.GreaterDepth
    reveal.material.alphaTest = 0.005
    reveal.material.opacity = 0
    reveal.renderOrder = 2
    reveal.visible = false
    sprite.add(reveal)
    const shadow = new T.Mesh(dot, shade)
    const turn = (previous?.turns[i] ?? i + 1) + jump
    const home =
      localHour < 6 || localHour >= 23
        ? bed(i)
        : previous
          ? destination(i, turn, localHour, life.day.event, life.day.weather === 'Rain')
          : initial[i]
    const loc = new T.Vector3(home.x, home.y, home.z)
    scene.add(sprite, shadow)
    return {
      loc,
      sprite,
      reveal,
      bedSlope,
      shadow,
      home,
      pose: home.pose,
      steps: [] as Point[],
      heading: home.heading,
      travel: 0,
      linger: 6 + i * 3,
      turn,
      working: false,

      frame: -1,
      foot: -1,
      label: '',
    }
  })
  let floor = 1,
    walls = 0,
    chatter = true,
    nextChat = 2 + Math.random() * 3,
    chatIndex = 0
  let exchange: { start: number; pair: number[]; lines: string[] } | null = null
  let w = 0,
    h = 0,
    angle = 0.26,
    pitch = 0.625,
    zoom = 1,
    focus = -1,
    requestedHour = initialHour,
    light = -1,
    lastTime = 0,
    raf = 0
  const aim = new T.Vector3(),
    target = new T.Vector3(),
    projected = new T.Vector3()
  let restoreZoom = 1,
    restorePitch = 0.625,
    restoreX = 0,
    restoreZ = 0
  let targetAngle = angle,
    targetPitch = pitch,
    targetZoom = 1,
    panX = 0,
    panZ = 0
  const cameraKey = 'ely.house.camera'
  try {
    const saved = JSON.parse(localStorage.getItem(cameraKey) || 'null')
    if (Array.isArray(saved) && saved.length === 5 && saved.every(Number.isFinite)) {
      targetAngle = angle = saved[0] % (Math.PI * 2)
      targetPitch = pitch = T.MathUtils.clamp(saved[1], 0.18, Math.PI / 2 - 0.00001)
      targetZoom = zoom = T.MathUtils.clamp(saved[2], 0.55, 9)
      panX = T.MathUtils.clamp(saved[3], -22, 22)
      panZ = T.MathUtils.clamp(saved[4], -20, 20)
    }
  } catch {}
  let restoreAngle = targetAngle
  let lastCamera = ''
  function saveCamera() {
    const data = JSON.stringify(
      focus < 0
        ? [targetAngle, targetPitch, targetZoom, panX, panZ]
        : [restoreAngle, restorePitch, restoreZoom, restoreX, restoreZ],
    )
    if (data === lastCamera) return
    try {
      localStorage.setItem(cameraKey, data)
      lastCamera = data
    } catch {}
  }
  const cameraTimer = window.setInterval(saveCamera, 750)
  window.addEventListener('pagehide', saveCamera)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const reset = () => {
    household.follow = -1
    targetAngle = 0.26
    targetPitch = 0.625
    targetZoom = 1
    panX = panZ = 0
  }
  const controls: CameraControls = {
    reset,
    exterior: () => {
      reset()
      targetPitch = 0.275
      targetAngle = -0.23
    },
    top: () => {
      targetPitch = Math.PI / 2 - 0.00001
      targetAngle = 0
    },
    settings: (f, m, b) => {
      floor = f
      walls = m
      chatter = b
      light = -1
      renderer.shadowMap.needsUpdate = true
    },
    rotate: (d) => (targetAngle += (d * Math.PI) / 3),
    zoom: (s) => (targetZoom = T.MathUtils.clamp(targetZoom * s, 0.55, 9)),
    clock: (h) => (requestedHour = h),
  }
  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (w && h) renderer.setSize(w, h, false)
  })
  resize.observe(canvas)
  let drag: { x: number; y: number; pan: boolean } | undefined
  canvas.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button > 0 }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (drag.pan) {
      const scale = (2 * camera.top) / h
      panX -= scale * (dx * Math.cos(angle) + dy * Math.sin(angle))
      panZ += scale * (dx * Math.sin(angle) - dy * Math.cos(angle))
    } else {
      targetAngle -= dx * 0.009
      targetPitch = T.MathUtils.clamp(targetPitch + dy * 0.006, 0.22, Math.PI / 2 - 0.00001)
    }
    drag.x = e.clientX
    drag.y = e.clientY
  }
  canvas.onlostpointercapture = () => {
    drag = undefined
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onwheel = (e) => {
    e.preventDefault()
    controls.zoom(Math.exp(-e.deltaY * 0.0012))
  }
  canvas.ondblclick = (e) => {
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - rect.left) / w) * 2 - 1, 1 - ((e.clientY - rect.top) / h) * 2),
      camera,
    )
    const hit = ray
      .intersectObjects(
        world.floors.filter((g) => g.visible),
        true,
      )
      .find((x) => x.object.visible)
    if (!hit || zoom > 3) {
      reset()
      return
    }
    panX = hit.point.x
    panZ = hit.point.z - (floor <= 1 || estate.below ? 1 : floor === 2 ? -1 : -3)
    if (floor === 2 && !estate.below) panX += 2.5
    targetZoom = 3.1
  }
  const keys = new Set<string>()
  const typing = () =>
    document.activeElement?.matches('input,textarea,select,[contenteditable=true]') ||
    !!document.querySelector('.settings,.modal')
  const keydown = (e: KeyboardEvent) => {
    if (document.activeElement === canvas && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (e.code === 'Home') {
        e.preventDefault()
        reset()
        return
      }
      if (e.code === 'KeyT') {
        controls.top()
        return
      }
    }
    if (
      !['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code) ||
      typing() ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      team.page !== 'House'
    )
      return
    e.preventDefault()
    keys.add(e.code)
  }
  const keyup = (e: KeyboardEvent) => keys.delete(e.code)
  const clear = () => keys.clear()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', clear)
  canvas.tabIndex = 0
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }))
  let wake = 0
  const frame = (now: number) => {
    if (
      !w ||
      !h ||
      document.hidden ||
      (pref.gameSaver && !appState.foreground) ||
      team.playerOpen ||
      team.page !== 'House'
    ) {
      life.audio.quiet()
      wake = window.setTimeout(() => {
        raf = requestAnimationFrame(frame)
      }, 250)
      return
    }
    raf = requestAnimationFrame(frame)
    const still =
      Math.abs(angle - targetAngle) + Math.abs(pitch - targetPitch) + Math.abs(zoom - targetZoom) <
        0.001 &&
      !drag &&
      !keys.size
    if (now - lastTime < (still ? (people.some((p) => p.steps.length) ? 42 : 100) : 32)) return
    lastTime = now
    const dt = Math.min(0.1, clock.getDelta()),
      time = clock.elapsedTime
    const date = new Date(),
      hour = requestedHour === -1 ? date.getHours() + date.getMinutes() / 60 : requestedHour
    const sun = T.MathUtils.smoothstep(Math.sin(((hour - 6) * Math.PI) / 12), -0.22, 0.45)
    if (Math.abs(light - sun) > 0.003) {
      world.daylight(sun)
      light = sun
      canvas.style.background =
        'radial-gradient(ellipse at center,' +
        (sun > 0.7 ? '#bacfc9' : sun > 0.18 ? '#bd807c' : '#47416f') +
        ', ' +
        (sun > 0.7 ? '#60828d' : sun > 0.18 ? '#633d68' : '#17162e') +
        ' 85%)'
    }
    if (time - saved > 20) {
      saved = time
      if (requestedHour < 0) checkpoint(people.map((p) => p.turn))
    }
    const watching = team.group ? household.follow : -1
    const selected = team.group ? watching : names.indexOf(team.target)
    if (focus !== selected) {
      if (focus < 0) {
        restoreAngle = targetAngle
        restoreZoom = targetZoom
        restorePitch = targetPitch
        restoreX = panX
        restoreZ = panZ
      }
      if (selected < 0) targetAngle = restoreAngle
      focus = selected
      targetZoom = focus < 0 ? restoreZoom : watching >= 0 ? 2.75 : 5.3
      targetPitch = focus < 0 ? restorePitch : 0.48
      panX = focus < 0 ? restoreX : 0
      panZ = focus < 0 ? restoreZ : 0
    }
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 7)
    angle += (targetAngle - angle) * ease
    pitch += (targetPitch - pitch) * ease
    zoom += (targetZoom - zoom) * ease
    const sn = Math.sin(angle),
      cs = Math.cos(angle)
    if (keys.size && !typing()) {
      const x = +keys.has('KeyD') - +keys.has('KeyA'),
        z = +keys.has('KeyS') - +keys.has('KeyW')
      const speed = (dt * 13) / Math.sqrt(zoom)
      panX = T.MathUtils.clamp(panX + (x * cs + z * sn) * speed, -22, 22)
      panZ = T.MathUtils.clamp(panZ + (z * cs - x * sn) * speed, -20, 20)
    }

    const spread = estate.spread && !floor && focus < 0 ? 3.5 : 0
    const roof =
      focus < 0 && !floor && !spread && (estate.roof === 1 || (estate.roof === 0 && walls === 1))
    const style = focus >= 0 ? 0 : roof ? 1 : walls
    const displayFloor = focus >= 0 ? Math.round(people[focus].loc.y / 3.6) + 1 : floor
    if (
      world.orientation(sn, cs, displayFloor, style, roof, spread, estate.below || focus >= 0) ||
      time < 0.2
    )
      renderer.shadowMap.needsUpdate = true
    world.doors(people, dt)
    world.water(reduced ? 0 : time)
    life.tick(
      dt,
      time,
      hour,
      angle,
      pitch > 1.19,
      zoom,
      people,
      reduced,
      style === 1 || (style === 0 && cs < -0.06),
    )
    const day = life.day
    const party = day.event
    const height = 14.45 + spread * 3
    const site = floor <= 1 || estate.below
    const sx = site ? 37 : floor === 2 ? 27 : 21.2,
      sz = site ? 31 : floor === 2 ? 19 : 16.1
    const span = Math.max(
      ((sx * Math.abs(cs) + sz * Math.abs(sn)) * h) / w,
      (sx * Math.abs(sn) + sz * Math.abs(cs)) * Math.sin(pitch) +
        (floor === 0 ? height : estate.below ? floor * 3.6 : 3.8) * Math.cos(pitch),
    )
    camera.top = (span * 0.524) / zoom
    camera.right = (camera.top * w) / h
    camera.left = -camera.right
    camera.bottom = -camera.top
    target.set(
      panX + (floor === 2 && !site ? -2.5 : 0),
      floor ? (floor - 1) * (estate.below ? 1.8 : 3.6) + 1.45 : height * 0.43,
      panZ + (site ? 1 : floor === 2 ? -1 : -3),
    )
    if (focus >= 0) {
      target.add(people[focus].loc)
      target.y = people[focus].loc.y + 0.73 - (watching >= 0 ? 0 : camera.top * 0.32)
      target.z = panZ + people[focus].loc.z
    }
    aim.lerp(target, ease)
    camera.position
      .set(sn * Math.cos(pitch), Math.sin(pitch), cs * Math.cos(pitch))
      .multiplyScalar(35)
      .add(aim)
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const eligible = (p: (typeof people)[number], i: number) =>
      !isActive(i) &&
      p.pose !== 'Sleeping' &&
      (!p.steps.length || Math.abs(p.steps[0].y - p.loc.y) < 0.001) &&
      Math.abs(p.loc.y / 3.6 - Math.round(p.loc.y / 3.6)) < 0.001
    const visible = (y: number) => world.floors[Math.round(y / 3.6)].visible
    if (
      !chatter ||
      !team.group ||
      hour < 6 ||
      hour >= 23 ||
      (exchange &&
        (time - exchange.start >= 3.4 * exchange.lines.length ||
          exchange.pair.some((i) => !eligible(people[i], i) || !visible(people[i].loc.y))))
    )
      exchange = null
    if (chatter && team.group && time > nextChat && !exchange && hour >= 6 && hour < 23) {
      for (let j = 0; j < people.length && !exchange; j++)
        for (let k = 1; k < people.length; k++) {
          const a = (j + chatIndex) % people.length,
            b = (a + k) % people.length
          const p = people[a],
            q = people[b]
          if (
            (watching >= 0 && a !== watching && b !== watching) ||
            !eligible(p, a) ||
            !eligible(q, b) ||
            !visible(p.loc.y) ||
            Math.abs(p.loc.y - q.loc.y) > 0.4 ||
            p.loc.distanceTo(q.loc) > 5
          )
            continue
          const lines = conversation(a, b, p.pose, q.pose, chatIndex, day)
          if (!lines.length) {
            nextChat = time + 60
            break
          }
          chatIndex++
          exchange = { start: time, pair: [a, b], lines }
          remember(names[a] + ' and ' + names[b] + ' / ' + lines.join(' '))
          nextChat = time + 17 + Math.random() * 8
          break
        }
    }
    people.forEach((p, i) => {
      const selected = i === focus && watching < 0,
        busy = isActive(i),
        sleeping = (hour < 6 || hour >= 23) && !busy
      const { loc, sprite, shadow } = p
      const chatting = exchange?.pair.includes(i) ?? false
      const turn = exchange ? Math.floor((time - exchange.start) / 3.4) : 0
      const speaking = exchange && exchange.pair[turn % 2] === i
      const line = speaking && exchange ? exchange.lines[turn] : ''
      const balloon = labels[i].querySelector('em')!
      const newLine = balloon.textContent !== line
      if (newLine) {
        balloon.textContent = line
      }
      if (!selected && !chatting) {
        if (!p.steps.length) p.linger -= dt
        const change =
          p.working !== busy ||
          sleeping !== (p.home.pose === 'Sleeping') ||
          (!busy && !sleeping && p.linger <= 0)
        if (change && !p.steps.length) {
          let next = busy
            ? desk(i)
            : sleeping
              ? bed(i)
              : destination(i, p.turn++, hour, party, day.weather === 'Rain')
          if (!busy && !sleeping && next.pose === p.home.pose)
            next = destination(i, p.turn++, hour, party, day.weather === 'Rain')
          p.working = busy
          p.steps = pathBetween(p.home, next)
          if (!p.steps.length) {
            p.pose = next.pose
            p.heading = next.heading
          }
          p.home = next
          p.linger =
            next.pose === 'Eating'
              ? 13 + Math.random() * 7
              : next.pose === 'Watching TV'
                ? 23 + Math.random() * 19
                : 15 + Math.random() * 16
        }
      }
      const point = p.steps[0],
        walking = !!point && !selected && !chatting
      if (walking) {
        const dx = point.x - loc.x,
          dz = point.z - loc.z,
          dy = point.y - loc.y
        const distance = Math.hypot(dx, dz, dy)
        const step = Math.min(distance, reduced ? Infinity : dt * (busy || sleeping ? 1.92 : 1.36))
        p.travel += step
        if (distance > 0.01) p.heading = Math.atan2(dx, dz)
        if (distance <= step) {
          loc.set(point.x, point.y, point.z)
          p.steps.shift()
          if (!p.steps.length) {
            p.pose = p.home.pose
            p.heading = p.home.heading
            p.travel = 0
          }
        } else {
          loc.x += (dx * step) / distance
          loc.z += (dz * step) / distance
          loc.y += (dy * step) / distance
        }
      }
      let heading = p.heading
      if (chatting && exchange && chatIndex % 3 && p.steps.length) {
        const partner = people[exchange.pair[0] === i ? exchange.pair[1] : exchange.pair[0]].loc
        heading = Math.atan2(partner.x - loc.x, partner.z - loc.z)
      }
      const atRest = !point && !walking && (!selected || pitch > 1.19)
      const asleep = atRest && p.pose === 'Sleeping'
      const overhead = pitch > 1.19
      const dir = selected && !walking && !asleep ? 0 : facing(asleep ? p.home.heading : heading, angle)
      const action =
        (selected || (speaking && !overhead)) && !walking && !asleep
          ? 0
          : walking || point
            ? -1
            : asleep
              ? 1
              : p.pose === 'Eating'
                ? 2
                : p.pose === 'Working' && busy
                  ? 3
                  : ['Library', 'Reading'].includes(p.pose)
                    ? 4
                    : ['Gaming', 'In room'].includes(p.pose) && i === 3
                      ? 5
                      : ['Making tea', 'Kitchen', 'Tea', 'Baking'].includes(p.pose)
                        ? 6
                        : ['Piano', 'Composing'].includes(p.pose)
                          ? 7
                          : -1
      const stride = walking && !reduced ? phase(p.travel) : -1
      const id = spriteFrame(dir, overhead, stride, action)
      const foot = Math.floor(p.travel / 0.43)
      if (walking && p.foot !== foot && visible(loc.y)) {
        p.foot = foot
        life.audio.tone(126, 0.076, estate.sound * Math.min(0.32, zoom * 0.068), loc.x / 12)
      }
      if (busy && !walking && visible(loc.y) && Math.random() < 0.29)
        life.audio.tone(970, 0.024, estate.sound * 0.16, loc.x / 12)
      const map = textures[i]
      if (p.frame !== id) {
        map.repeat.set(1 / 8, 1 / atlasRows)
        map.offset.set((id % 8) / 8, 1 - (Math.floor(id / 8) + 1) / atlasRows)
        p.frame = id
      }
      const shown = visible(loc.y) && !!map.image
      sprite.visible = shown
      p.bedSlope.value.set(0, 0)
      sprite.material.rotation = overhead ? heading - angle : 0
      sprite.center.set(0.5, 0.5)
      const size = 1.55
      sprite.scale.setScalar(size)
      const seat =
        atRest &&
        ['Eating', 'Working', 'Piano', 'Meeting', 'Watching TV', 'Relaxing'].includes(p.pose)
          ? 0.44
          : 0.055
      const rise = reduced
        ? 0
        : walking
          ? 0.012 * (1 - Math.cos((p.travel * Math.PI) / 0.215))
          : (action > 1 ? 0.017 : action === 0 ? 0.024 : 0.008) *
            Math.sin(time * (action === 3 || action === 7 ? 7 : 3) + i)
      sprite.position.set(loc.x, loc.y + seat + size * (overhead ? 0.5 : 108 / 256) + rise, loc.z)
      if (asleep) {
        // Wide hair lies across the mattress in profile. Ease off the
        // depth ramp at the headboard to keep the crown behind it.
        const facingBed = Math.cos(p.home.heading - angle)
        const forward = Math.max(0, facingBed)
        const slope = (0.78 + 0.52 * Math.min(0, facingBed)) / Math.tan(pitch)
        p.bedSlope.value.set(slope, 0.06 + forward * 0.68)
        const pose = sleepTransform(i, overhead, p.home.heading - angle, pitch, dir)
        sprite.center.set(pose.x, pose.y)
        sprite.material.rotation = pose.rotation
        sprite.scale.setScalar(pose.size)
        sprite.position.set(
          loc.x + Math.sign(loc.x) * 0.56,
          loc.y + 1.02 + 0.39 * Math.cos(pitch) + (reduced ? 0 : 0.009 * Math.sin(time * 1.65 + i)),
          loc.z,
        )
      }
      const reveal = p.reveal
      const opacity = i === focus ? 1 : 0
      reveal.material.opacity += (opacity - reveal.material.opacity) * ease
      reveal.visible = shown && reveal.material.opacity > 0.005
      reveal.center.copy(sprite.center)
      reveal.material.rotation = sprite.material.rotation
      const offset = (spread * loc.y) / 3.6
      sprite.position.y += offset
      shadow.position.set(loc.x, loc.y + offset + 0.075, loc.z)
      shadow.visible = sprite.visible && !asleep
      const label = labels[i]
      projected.copy(sprite.position).project(camera)
      label.style.transform =
        'translate(-50%,-50%) translate(' +
        Math.round(((projected.x + 1) * w) / 2) +
        'px,' +
        Math.round(((1 - projected.y) * h) / 2) +
        'px)'
      label.style.height = Math.round((size * h) / (2 * camera.top)) + 'px'
      label.style.width = Math.max(34, (size * 0.65 * h) / (2 * camera.top)) + 'px'
      let blocked = false
      if (shown && team.group && i !== focus && (style === 1 || roof || !floor || estate.below)) {
        ray.setFromCamera(new T.Vector2(projected.x, projected.y), camera)
        ray.far = ray.ray.origin.distanceTo(sprite.position) - 0.08
        blocked = world.obscured(ray)
        ray.far = Infinity
      }
      label.hidden = estate.clean || blocked || !shown || (!team.group && !selected)
      if (
        newLine &&
        line &&
        !label.hidden &&
        zoom >= 2 &&
        Math.abs(projected.x) < 1 &&
        Math.abs(projected.y) < 1
      )
        life.audio.babble(line, projected.x)
      const state = selected
        ? 'Talking'
        : walking
          ? 'Walking'
          : p.pose === 'Working' && !busy
            ? 'Idle'
            : p.pose
      if (p.label !== state) {
        team.activities[i] = state
        team.refresh()
        p.label = state
        label.title = names[i] + ' / ' + state
        label.dataset.pose = state
      }
    })
    // A nearby resident can otherwise cover the face in the private chat.
    if (!team.group && focus >= 0) {
      const center = people[focus].sprite.position.clone().project(camera)
      for (const other of people) {
        if (other === people[focus] || !other.sprite.visible) continue
        projected.copy(other.sprite.position).project(camera)
        if (
          Math.abs(projected.x - center.x) * camera.right < 0.98 &&
          Math.abs(projected.y - center.y) * camera.top < 1.1
        ) {
          other.sprite.visible = false
          other.shadow.visible = false
        }
      }
    }
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)
  return {
    controls,
    dispose: () => {
      saveCamera()
      clearInterval(cameraTimer)
      window.removeEventListener('pagehide', saveCamera)
      if (requestedHour < 0) checkpoint(people.map((p) => p.turn))
      household.follow = -1

      clearTimeout(wake)
      cancelAnimationFrame(raf)
      resize.disconnect()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', clear)
      life.dispose()
      world.dispose()
      for (const p of people) {
        p.reveal.material.dispose()
        p.sprite.material.dispose()
      }
      textures.forEach((t) => t.dispose())
      dot.dispose()
      shade.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

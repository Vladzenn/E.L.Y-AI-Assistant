import cascade from './cascade.json'
import * as T from 'three'
// X spans the frontage, Z runs from the bedroom windows to the garden.
export function buildHouse(scene: T.Scene) {
  const solid = new T.MeshLambertMaterial({ vertexColors: true })
  const light = new T.MeshBasicMaterial({ color: 0xffde97 })
  const panes = new T.MeshBasicMaterial({
    color: 0x99cee4,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  })
  const dusk = { value: 0 }
  for (const mat of [solid, panes, light]) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.dusk = dusk
      shader.vertexShader =
        'varying vec3 roomPosition;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nroomPosition=position;',
        )
      shader.fragmentShader =
        'uniform float dusk;varying vec3 roomPosition;\n' +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
        vec2 q=roomPosition.xz;
        // Soft pools of warm light at the reading lights, foyer and window bays.
        vec2 dist=vec2(abs(q.x)-8.85,abs(q.y+3.45)-3.68);
        float lightZone=1.-smoothstep(0.,3.,length(dist));
        lightZone+=.68*(1.-smoothstep(0.,3.4,length(q-vec2(-1.,5.))));
        lightZone+=.4*(1.-smoothstep(0.,3.6,length(vec2(abs(q.x)-5.8,q.y-3.))));
        gl_FragColor.rgb+=dusk*lightZone*vec3(.34,.174,.045);
        #include <dithering_fragment>
      `,
        )
    }
  }
  const floors = Array.from({ length: 4 }, () => new T.Group())
  scene.add(...floors)
  const color = new T.Color()
  const normals: Record<string, number[]> = {
    north: [0, -1],
    south: [0, 1],
    west: [-1, 0],
    east: [1, 0],
  }
  const parts = cascade.map(({ level, key, p, t }) => {
    const geometry = new T.BufferGeometry()
    const positions = new Float32Array((t.length / 4) * 9)
    const colors = new Float32Array(positions.length)
    let n = 0
    for (let a = 0; a < t.length; a += 4) {
      color.setHex(t[a + 3])
      for (let j = 0; j < 3; j++) {
        const idx = t[a + j] * 3
        positions[n] = p[idx]
        positions[n + 1] = p[idx + 1]
        positions[n + 2] = p[idx + 2]
        color.toArray(colors, n)
        n += 3
      }
    }
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    const kind = key.toLowerCase()
    const material = kind.endsWith('glass') ? panes : kind.endsWith('light') ? light : solid
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = material === solid
    mesh.name = key
    floors[level].add(mesh)
    geometry.computeBoundingBox()
    const center = geometry.boundingBox!.getCenter(new T.Vector3())
    const normal = normals[key.replace(/Glass|Light/, '')]
    return { level, key, mesh, normal, center }
  })
  const jets = parts.find((p) => p.key === 'water')!.mesh
  const doors = parts.filter((p) => p.key.startsWith('door'))
  const wallsAndStairs = parts.filter(
    (p) =>
      p.normal ||
      p.key === 'stairs' ||
      p.key === 'partition' ||
      p.key === 'deck' ||
      p.key === 'cap',
  )
  const hemi = new T.HemisphereLight(0xfff6ee, 0xe1dad0, 1.7)
  const sun = new T.DirectionalLight(0xffecd5, 2.1)
  sun.position.set(9, 24, 11)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -25,
    right: 25,
    top: 25,
    bottom: -25,
    near: 0.1,
    far: 60,
  })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.025
  scene.add(hemi, sun)
  const lamps = [-3.6, 3.6].map((x) => {
    const lamp = new T.PointLight(0xffb163, 0, 9, 1.55)
    lamp.position.set(x, 3.11, 1)
    scene.add(lamp)
    return lamp
  })
  const dayColor = new T.Color(0xfff8ea)
  const tint = new T.Color(0x537c95)
  return {
    floors,
    water(time: number) {
      jets.scale.y = 1 + 0.037 * Math.sin(time * 4) + 0.021 * Math.sin(time * 7)
    },
    doors(people: { loc: T.Vector3 }[], dt: number) {
      for (const { mesh, center, level, key } of doors) {
        const near = people.some(
          ({ loc: p }) =>
            Math.abs(p.y - level * 3.6) < 0.2 &&
            Math.abs(p.x - center.x) < 1 &&
            Math.abs(p.z - center.z) < 1.3,
        )
        const axis = key.startsWith('doorZ') ? 'z' : 'x'
        const width = mesh.geometry.boundingBox!.max[axis] - mesh.geometry.boundingBox!.min[axis]
        mesh.position[axis] += ((near ? -width : 0) - mesh.position[axis]) * Math.min(1, dt * 12)
      }
    },
    obscured(ray: T.Raycaster) {
      return wallsAndStairs.some(
        ({ mesh }) =>
          mesh.visible &&
          mesh.parent?.visible &&
          mesh.material !== panes &&
          ray.intersectObject(mesh, false).length > 0,
      )
    },
    orientation(
      dx: number,
      dz: number,
      floor: number,
      walls: number,
      roof: boolean,
      spread: number,
      below: boolean,
    ) {
      let changed = false
      floors.forEach((group, i) => {
        const v = floor === 0 || floor === i + 1 || (below && i < floor)
        const y = i * (3.6 + spread)
        if (group.position.y !== y) {
          group.position.y = y
          changed = true
        }
        if (group.visible !== v) {
          changed = true
          group.visible = v
        }
      })
      for (const { mesh, key, normal, level } of parts) {
        let visible = true
        if (normal)
          visible = walls === 1 || (walls === 0 && normal[0] * dx + normal[1] * dz < -0.06)
        if (key === 'partition' || key.startsWith('door')) visible = walls === 1
        if (key === 'sill') visible = walls === 3 || walls === 0
        if (key === 'support') visible = (floor === 0 || below) && !spread
        if (key === 'cap') visible = roof
        if (key === 'well') visible = floor === level + 1 && !below
        if (key === 'stairs') visible = walls !== 2
        if (mesh.visible !== visible) {
          mesh.visible = visible
          changed = true
        }
      }
      const lightFloor = floor === 0 ? 0 : floor - 1
      for (const lamp of lamps) lamp.position.y = floors[lightFloor].position.y + 2.56
      return changed
    },
    daylight(day: number) {
      dusk.value = 1 - day
      hemi.color.setHex(0x9c9dda).lerp(dayColor, day)
      hemi.intensity = 1.28 + day * 0.68
      sun.intensity = 0.68 + day * 1.36
      sun.color.setHex(0xa4b6ff).lerp(dayColor, day)
      panes.opacity = 0.54 + 0.22 * day
      panes.color.setHex(0x665865).lerp(tint, day)
      for (const l of lamps) l.intensity = 0.32 + (1 - day) * 6.8
    },
    dispose() {
      for (const { mesh } of parts) mesh.geometry.dispose()

      solid.dispose()
      light.dispose()
      panes.dispose()
      sun.shadow.dispose()
    },
  }
}

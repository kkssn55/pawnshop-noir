import * as T from 'three'
import { box, clamp, cylinder, group, halo, lathe, mesh, metal, oval, painted, ring, surface, thread, unlit, vec } from './craft.js'
import { developed, later, print } from './evidence.js'
import { renew } from './pictures.js'

// Align sites on the fitted object, not the viewport. The front view is
// locked only while an instrument is out. A narrow replacement may have a
// hole (a mask or ring), so probe successively closer to the centre.
export function contacts(model, sites) {
  model.updateMatrixWorld(true)
  const box = model.userData.bounds ? new T.Box3().setFromArray(model.userData.bounds) : new T.Box3().setFromObject(model)
  const ray = new T.Raycaster()
  const forward = vec(0, 0, -1)
  return sites.map(({ x, y }) => {
    const start = vec(0, 0, 0)
    for (const k of [1, 0.94, 0.86, 0.72, 0.45, 0]) {
      start.lerpVectors(box.min, box.max, .5 + (x - .5) * k)
      start.y = box.min.y + (.5 + (y - .5) * k) * (box.max.y - box.min.y)
      start.z = box.max.z + 1
      ray.set(start, forward)
      const hit = ray.intersectObject(model, true)[0]
      if (hit) return { position: hit.point.add(vec(0, 0, 0.025)), surface: true }
    }
    return { position: vec(0, 0, box.max.z), surface: false }
  })
}

function magnet(parent) {
  const root = group(parent)
  const red = surface(0xb42219, 0.23, 0.48)
  const steel = metal(0xcfe6ee, 0.19)
  const seam = metal(0x36211a)
  thread(root, red, [[0, .15, 0], [0, .47, 0], [.051, .62, 0], [.218, .69, 0],
    [.38, .62, 0], [.437, .47, 0], [.437, .15, 0]], .095, 44, 18)
  for (const x of [0, .437]) {
    cylinder(root, steel, x, .087, 0, .094, .098, .177, 24)
    cylinder(root, seam, x, .172, 0, .096, .096, .023, 24)
    ring(root, metal(0xf2c36a), x, .203, 0, .094, .009).rotation.x = Math.PI / 2
  }
  box(root, steel, .437, .064, .097, .073, .01, .01)
  box(root, steel, 0, .064, .097, .073, .01, .01)
  box(root, steel, 0, .064, .097, .01, .073, .01)
  return root
}

function pipette(parent) {
  const root = group(parent)
  const brass = metal(0xe4ae55)
  const glass = surface(0xc9ffed, 0.15, 0.19, { transparent: true, opacity: 0.39, depthWrite: false })
  const liquid = surface(0x73e81d, 0.13, 0.04, { emissive: 0x246a0a })
  lathe(root, glass, [[.017, 0], [.025, .11], [.062, .21], [.062, .61], [0, .63]])
  lathe(root, liquid, [[.009, .03], [.017, .118], [.047, .21], [.047, .44], [0, .441]])
  for (let i = 0; i < 5; i++) box(root, brass, .029, .26 + .054 * i, .057, i % 2 ? .029 : .054, .009, .009)
  cylinder(root, brass, 0, .64, 0, .103, .106, .11)
  cylinder(root, metal(0x25160c), 0, .631, 0, .108, .108, .019)
  oval(root, surface(0x300e11, .43), 0, .797, 0, .118, .202, .118)
  return root
}

// A picture that moves with the test. Several frames share one picture, in rows
// and columns.
function effect(parent, name, w, h, grid = 1) {
  const picture = print(name)
  const map = painted(256 * grid, 256 * grid, (ctx, width, height) => {
    if (developed(picture)) ctx.drawImage(picture, 0, 0, width, height)
  })
  later(picture, () => renew(map.image))
  map.repeat.setScalar(1 / grid)
  return mesh(parent, new T.PlaneGeometry(w, h), unlit(0xffffff, { map, transparent: true, depthWrite: false }))
}

export function instruments(parent) {
  const root = group(parent)
  const irons = magnet(root)
  const glass = pipette(root)
  const drop = effect(root, 'drop', .16, .16)
  const foam = group(root)
  halo(foam, 0, .05, .09, .92, .62, 0x92ff3b, .5, true)
  const fumes = Array.from({ length: 5 }, () => effect(foam, 'fumes', .62, .62))
  const boil = effect(foam, 'foam', .86, .86, 4)
  const sparks = effect(root, 'sparks', 1, 1)
  sparks.material.blending = T.AdditiveBlending
  const projected = new T.Vector3()
  return {
    root,
    place(contact, tool, outcome, progress = 0) {
      root.position.copy(contact)
      const side = contact.x > .04 ? -1 : 1
      const applied = !!outcome
      const hit = !!outcome?.hit
      const t = progress
      const approach = applied ? Math.min(1, t * 7) : 0
      const release = applied ? clamp((t - .76) / .24, 0, 1) : 0
      root.scale.setScalar(1 - release ** 2)
      irons.visible = tool === 'magnet'
      glass.visible = !irons.visible
      const gap = applied && !hit ? .19 * (1 - Math.exp(-7 * t)) : 0
      irons.position.set(side * gap, .22 * (1 - approach ** 2) + gap, .14 + .34 * (1 - approach))
      irons.rotation.set(.41, side < 0 ? .42 : -.24, -side * (.63 - .32 * approach))
      glass.position.set(.095 * side, .36 + .09 * (1 - approach), .21)
      glass.rotation.z = -.46 * side
      drop.visible = glass.visible && t < .222
      drop.position.set(.095 * side, .34 - .31 * (t / .222) ** 2, .3)
      foam.visible = glass.visible && hit && t >= .2
      const u = clamp((t - .2) / .8, 0, 1)
      if (foam.visible) {
        // It boils up at once, goes on, and settles.
        const swell = Math.min(1, u * 5) ** .6 * (1 - .35 * u ** 3)
        boil.scale.setScalar(swell)
        boil.position.set(.083 * side, .02 + .3 * swell, .3)
        boil.material.opacity = Math.min(1, (1 - u) * 5)
        const frame = Math.floor(u * 38) % 16
        boil.material.map.offset.set(frame % 4 / 4, .75 - Math.floor(frame / 4) / 4)
        fumes.forEach((mist, i) => {
          const life = (u * 1.4 + i * .2) % 1
          mist.position.set(.083 * side + Math.sin(i * 2 + life * 3) * .13, .2 + life * .72, .2 + .02 * i)
          mist.rotation.z = i * 2.4 + life * (i % 2 ? .7 : -.7)
          mist.scale.setScalar(.55 + .75 * life)
          mist.material.opacity = .6 * Math.sin(life * Math.PI) * Math.sin(u * Math.PI)
        })
      }
      sparks.visible = irons.visible && hit && t > .1 && t < .48
      sparks.position.set(0, .03, .4)
      sparks.scale.setScalar(.45 + 1.1 * clamp((t - .1) / .2, 0, 1) ** .5)
      sparks.material.opacity = clamp((.48 - t) / .26, 0, 1)
    },
    points(sites, camera) {
      return sites.map(({ position }) => {
        projected.copy(position).applyMatrix4(parent.matrixWorld).project(camera)
        return { x: (1 + projected.x) / 2, y: (1 - projected.y) / 2 }
      })
    }
  }
}

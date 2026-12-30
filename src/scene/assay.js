import { firstSurface } from './surface.js'
import * as T from 'three'
import { probe } from './props.js'
import { box, clamp, cylinder, group, halo, lathe, metal, oval, ring, surface, thread, unlit, vec } from './craft.js'

// The shipped cases have a wider chain, base trim or glass floor than
// the generic front elevation. Never apply these offsets to a new export.
const scanSites = {
  watch: { original: [.4314, .3904], acid: [.41, .052], magnet: [.707, .641] },
  camera: { acid: [.812, .048] },
  perfume: { original: [.49, .068] },
  chalice: { acid: [.296, .972] }
}

// Align sites on the fitted object, not the viewport. The front view is
// locked only while an instrument is out. A narrow replacement may have a
// hole (a mask or ring), so probe successively closer to the centre.
export function contacts(model, sites) {
  model.updateMatrixWorld(true)
  const box = model.userData.bounds ? new T.Box3().setFromArray(model.userData.bounds) : new T.Box3().setFromObject(model)
  const ray = new T.Raycaster()
  const forward = vec(0, 0, -1)
  return sites.map(({ x, y, kind }) => {
    const start = vec(0, 0, 0)
    // Optional artist control for replacements. Project the named empty
    // onto the actual front face. A missing or misplaced empty falls
    // through to the same calibrated ray as the original Tripo files.
    const socket = model.getObjectByName('site_' + kind)
    if (socket) {
      socket.getWorldPosition(start)
      start.z = box.max.z + 1
      ray.set(start, forward)
      const hit = firstSurface(model, ray)
      if (hit) return { position: hit.point.add(vec(0, 0, .025)), surface: true, socket: socket.name }
    }
    const offset = model.userData.calibrated && scanSites[model.name]?.[kind]
    if (offset) [x, y] = offset
    for (const k of [1, 0.94, 0.86, 0.72, 0.45, 0]) {
      start.lerpVectors(box.min, box.max, .5 + (x - .5) * k)
      start.y = box.min.y + (.5 + (y - .5) * k) * (box.max.y - box.min.y)
      start.z = box.max.z + 1
      ray.set(start, forward)
      const hit = firstSurface(model, ray)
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

export function instruments(parent, kit) {
  const root = group(parent)
  const irons = probe(kit,root,true) || magnet(root)
  const glass = probe(kit,root,false) || pipette(root)
  const green = surface(0x96ff42, .18, .13, { emissive: 0x3c8a18 })
  const drop = oval(root, green, 0, 0, .06, .05)
  const foam = group(root)
  halo(foam, 0, .05, .09, .92, .62, 0x92ff3b, .89, true)
  const bubbles = Array.from({ length: 19 }, () => oval(foam, green, 0, 0, 0, .05, .05, .05, 10))
  const vapor = Array.from({ length: 7 }, () => halo(foam, 0, 0, 0, .52, .49, 0xd1ffae, .32))
  const impact = group(root)
  const arc = ring(impact, unlit(0xffdb84, { transparent: true }), 0, 0, .19, .31, .014)
  for (const s of [-1, 1]) {
    box(impact, unlit(0xfff4b6), .28 * s, .089, .19, .12, .023, .028).rotation.z = s * .53
  }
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
      glass.position.set(0, .36 + .09 * (1 - approach), .21)
      glass.rotation.z = -.46 * side
      drop.visible = glass.visible && t < .222
      drop.position.set(0, .34 - .31 * (t / .222) ** 2, .211)
      drop.scale.set(.041, .071, .041)
      foam.visible = glass.visible && hit && t >= .2
      const u = clamp((t - .2) / .8, 0, 1)
      if (foam.visible) {
        bubbles.forEach((bubble, i) => {
          const life = (u * 2.1 + i * .131) % 1
          const r = (.036 + .046 * (i % 5) / 4) * Math.sin(life * Math.PI)
          bubble.position.set(Math.cos(i * 2.24) * (.12 + life * .15),
            .045 + life ** 2 * (.13 + (i % 6) * .068), .18 + .07 * Math.sin(i))
          bubble.scale.setScalar(r)
        })
        vapor.forEach((mist, i) => {
          const life = (u + i * .147) % 1
          mist.position.set(Math.sin(i + life * 5) * .18, life * .91, .13)
          mist.material.opacity = .37 * Math.sin(life * Math.PI) * Math.sin(u * Math.PI)
        })
      }
      impact.visible = irons.visible && hit && t > .1 && t < .48
      arc.scale.setScalar(.42 + t * 2.2)
      arc.material.opacity = 1 - t * 1.9
    },
    points(sites, camera) {
      return sites.map(({ position }) => {
        // The live kit travels with the current lot. Coordinates are in
        // its local frame, before any animated movement of the probe.
        projected.copy(position).applyMatrix4(root.parent.matrixWorld).project(camera)
        return { x: (1 + projected.x) / 2, y: (1 - projected.y) / 2 }
      })
    }
  }
}

import * as T from 'three'
import {
  group, surface, metal, ring, oval, lathe, rod, cylinder, disc, plaque, thread, batch,
  disposeObject, TAU
} from './craft.js'

function pan(parent, side, gold, bronze) {
  const pivot = group(parent, side * 1.41, 0, 0)
  const dish = group(pivot, 0, -1.523, 0)
  lathe(dish, bronze, [[0, -0.117], [0.353, -0.1], [0.513, -0.061], [0.616, 0.045],
    [0.65, 0.097], [0.638, 0.133], [0.583, 0.063], [0.438, -0.021], [0, -0.048]])
  for (const [r, y] of [[0.635, 0.105], [0.527, -0.036], [0.318, -0.112]]) {
    ring(dish, gold, 0, y, 0, r, 0.023).rotation.x = Math.PI / 2
  }
  ring(pivot, gold, 0, -0.081, 0, 0.081, 0.019)
  for (let i = 0; i < 3; i++) {
    const angle = TAU * i / 3
    const x = Math.sin(angle) * 0.616, z = -Math.cos(angle) * 0.616
    rod(pivot, bronze, [0, -0.148, 0], [x, -1.412, z], 0.009)
    for (let j = 1; j <= 21; j++) {
      const t = j / 21
      const link = ring(pivot, gold, t * x, -0.13 - t * 1.278, t * z, 0.023, 0.0082, 10, 4)
      link.scale.y = 1.68
      link.rotation.z = Math.atan2(x, 1.278)
      link.rotation.y = 0.74 + (j % 2) * 1.57
    }
    oval(pivot, gold, x, -1.42, z, 0.042)
  }
  batch(pivot)
  batch(dish)
  return { pivot, dish }
}

function bag(dish, gold) {
  const velvet = surface(0x841c2a, 0.92)
  const bag = group(dish)
  const shape = lathe(bag, velvet, [[0.002, -0.021], [0.32, 0.004], [0.411, 0.108],
    [0.394, 0.268], [0.282, 0.457], [0.133, 0.557], [0.139, 0.641], [0.221, 0.773],
    [0.215, 0.8], [0.031, 0.686], [0, 0.59]])
  const p = shape.geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const theta = Math.atan2(p.getX(i), p.getZ(i))
    const ripple = Math.sin(theta * 10) * 0.129 * p.getY(i)
    p.setXYZ(i, (1 + ripple) * p.getX(i), p.getY(i) * (1 + ripple * 0.3), (1 + ripple) * p.getZ(i))
  }
  shape.geometry.computeVertexNormals()
  ring(bag, gold, 0, 0.584, 0, 0.142, 0.025).rotation.x = Math.PI / 2
  ring(bag, gold, 0, 0.231, 0.412, 0.121, 0.014)
  plaque(bag, gold, [[0, 0.321], [0.052, 0.232], [0, 0.141], [-0.052, 0.232]], 0.021).position.z = 0.416
  for (const s of [-1, 1]) {
    thread(bag, gold, [[0.12, 0.587, 0], [0.191, 0.511, 0.122 * s], [0.329, 0.367, 0.175 * s]], 0.012)
    oval(bag, gold, 0.329, 0.367, 0.175 * s, 0.034)
  }
  batch(bag)
}

function weightSet(parent, weights) {
  const set = group(parent)
  const brass = metal(0xdba052, 0.35)
  const finish = metal(0xffdb87, 0.23)
  const dark = metal(0x61391a, 0.49)
  // Stack counts in four columns. Tall stacks flatten slightly to fit the pan.
  for (const [index, grams] of [10, 5, 2, 1].entries()) {
    const count = weights.filter(w => w === grams).length
    if (count === 0) continue
    const x = [-0.175, 0.16, -0.127, 0.122][index], z = [-0.161, -0.127, 0.188, 0.171][index]
    const r = [0.183, 0.14, 0.115, 0.094][index]
    const h = Math.min(0.24 + grams * 0.014, 0.72 / count)
    for (let j = 0; j < count; j++) {
      const y = j * h
      cylinder(set, brass, x, y + h * 0.49, z, r * 0.91, r, h * 0.96, 28)
      cylinder(set, dark, x, y + h * 0.08, z, r * 1.014, r * 1.035, h * 0.13, 28)
      cylinder(set, finish, x, y + h * 0.91, z, r * 0.917, r * 0.926, h * 0.12, 28)
    }
    cylinder(set, dark, x, count * h + 0.031, z, r * 0.27, r * 0.34, 0.086)
    oval(set, finish, x, count * h + 0.09, z, r * 0.54, 0.048, r * 0.54)
  }
  return batch(set)
}

function mountWeights(dish) {
  let weights = null, key = ''
  return values => {
    const nextKey = values.join()
    if (key === nextKey) return
    if (weights) disposeObject(weights)
    weights = values.length ? weightSet(dish, values) : null
    key = nextKey
  }
}

export function makeScale() {
  const root = new T.Group()
  const base = group(root, 0, -0.1, 0)
  base.rotation.x = 0.171
  const gold = metal(0xfad079, 0.256, { envMapIntensity: 1.44 })
  const bronze = metal(0xbd8338, 0.32)
  const dark = metal(0x503621, 0.417)
  const onyx = surface(0x16262a, 0.3, 0.32)
  const ruby = metal(0xc72528, 0.27, { emissive: 0x70100b })
  lathe(base, onyx, [[0.001, -1.208], [0.735, -1.192], [0.764, -1.121], [0.704, -1.06],
    [0.599, -1.034], [0.493, -0.939], [0.214, -0.901], [0.086, -0.82], [0, -0.824]])
  lathe(base, bronze, [[0.003, -1.071], [0.377, -0.961], [0.313, -0.857], [0.2, -0.814],
    [0.132, -0.657], [0.107, 0.502], [0.17, 0.56], [0.171, 0.73], [0.08, 0.929],
    [0.071, 1.247], [0.046, 1.392], [0, 1.452]])
  for (const [r, h, t] of [[0.718, -1.162, 0.039], [0.67, -1.052, 0.026], [0.499, -0.945, 0.021],
    [0.247, -0.819, 0.028], [0.152, -0.655, 0.026], [0.134, -0.561, 0.018], [0.127, 0.37, 0.029],
    [0.141, 0.433, 0.019], [0.105, 1.238, 0.026]]) {
    ring(base, gold, 0, h, 0, r, t).rotation.x = Math.PI / 2
  }
  for (let i = 0; i < 14; i++) {
    const theta = TAU * i / 14
    rod(base, gold, [Math.sin(theta) * 0.121, -0.55, Math.cos(theta) * 0.121],
      [Math.sin(theta) * 0.108, 0.366, Math.cos(theta) * 0.108], 0.013)
  }
  oval(base, ruby, 0, 1.394, 0, 0.116, 0.165, 0.116)
  const beam = group(base, 0, 0.768, 0.093)
  disc(base, dark, 0, 0.765, 0, 0.333, 0.256)
  ring(base, gold, 0, 0.765, 0.118, 0.322, 0.036)
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.1
    rod(base, gold, [0.39 * Math.sin(a), 0.768 + 0.39 * Math.cos(a), 0.083],
      [0.514 * Math.sin(a), 0.768 + 0.514 * Math.cos(a), 0.083], i ? 0.008 : 0.025)
  }
  for (const s of [-1, 1]) {
    const arm = group(beam)
    arm.scale.x = s
    plaque(arm, bronze, [[0, 0.111], [0.423, 0.074], [1.11, 0.046], [1.402, 0.127],
      [1.487, 0.013], [1.387, -0.052], [0.261, -0.092], [0, -0.142]], 0.068, 0.019)
    thread(arm, gold, [[0.054, 0.139, 0.052], [0.37, 0.323, 0.029], [0.97, 0.128, 0.042],
      [1.275, 0.077, 0.056], [1.387, 0.109, 0.055]], 0.024)
    ring(arm, gold, 0.462, 0.205, 0.055, 0.095, 0.02)
    ring(arm, gold, 1.411, 0, 0.114, 0.089, 0.027)
    rod(arm, gold, [0.2, 0, 0.091], [1.22, 0, 0.091], 0.016)
    batch(arm)
  }
  plaque(beam, gold, [[-0.055, 0.06], [0, 0.56], [0.055, 0.06]], 0.031).position.z = 0.148
  disc(beam, bronze, 0, 0, 0.132, 0.21, 0.118)
  ring(beam, gold, 0, 0, 0.189, 0.166, 0.03)
  oval(beam, ruby, 0, 0, 0.192, 0.121, 0.121, 0.072)
  const left = pan(beam, -1, gold, bronze)
  const right = pan(beam, 1, gold, bronze)
  bag(left.dish, gold)
  batch(base)
  const updateWeights = mountWeights(right.dish)
  return {
    root,
    update(state) {
      beam.rotation.z = state.angle
      left.pivot.rotation.z = right.pivot.rotation.z = -state.angle - state.speed * 0.043
      ruby.emissive.set(state.difference ? 0x70100b : 0x27c593)
      updateWeights(state.weights)
    }
  }
}

export function externalScale(root) {
  const beam = root.getObjectByName('Beam') || root
  const dishes = ['Pan_L', 'Pan_R'].map(name => root.getObjectByName(name)).filter(Boolean)
  const rest = [beam, ...dishes].map(node => node.rotation.z)
  const box = new T.Box3().setFromObject(root)
  const size = box.getSize(new T.Vector3())
  const center = box.getCenter(new T.Vector3())
  // Artists can supply empty sockets on the pans. Otherwise cast down from
  // beneath the crossbar, looking for an upward-facing plate on each side.
  function anchor(side) {
    const socket = root.getObjectByName(side < 0 ? 'CargoAnchor' : 'WeightAnchor')
    const pan = root.getObjectByName(side < 0 ? 'Pan_L' : 'Pan_R')
    const parent = socket || pan || beam
    let point
    if (!socket) {
      const origin = center.clone()
      origin.x += side * size.x * 0.34
      const hit = new T.Raycaster(origin, new T.Vector3(0, -1, 0)).intersectObject(pan || root, true)[0]
      if (!hit) return null
      point = parent.worldToLocal(hit.point)
    }
    const mount = group(parent)
    if (point) mount.position.copy(point)
    // Undo the imported file's units, including non-uniform parent scales.
    const units = parent.getWorldScale(new T.Vector3())
    mount.scale.setScalar(Math.min(1, size.x / 4.1)).divide(units)
    return mount
  }
  const cargo = anchor(-1)
  const weights = anchor(1)
  if (cargo) bag(cargo, metal(0xfad079, 0.256))
  const updateWeights = weights && mountWeights(weights)
  return {
    root,
    update(state) {
      beam.rotation.z = rest[0] + state.angle
      dishes.forEach((dish, i) => { dish.rotation.z = rest[i + 1] - state.angle })
      updateWeights?.(state.weights)
    }
  }
}

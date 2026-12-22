import * as T from 'three'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { coats, makeFur, irisTexture } from './fur.js'
import {
  group, vec, mesh, surface, metal, unlit, painted, oval, ring, rod, thread, plaque, lathe,
  cylinder, halo, batch, seeded, TAU
} from './craft.js'

function catEyes(head, index) {
  const ink = surface(0x150e0a, 0.57)
  const iris = unlit(0xffffff, { map: irisTexture(index), side: T.DoubleSide })
  const sockets = []
  for (const side of [-1, 1]) {
    const socket = group(head, side * 0.46, 0.01, 0.785)
    sockets.push(socket)
    const points = [], uv = [], indices = [], upper = [], lower = []
    for (let i = 0; i <= 32; i++) {
      const u = i / 32
      const x = u * 2 - 1
      const tilt = x * side
      const opening = Math.sin(u * Math.PI) ** 0.83
      const top = opening * 0.121 + tilt * 0.088
      const bottom = -opening * 0.161 + tilt * 0.088
      const z = 0.01 - tilt * 0.111 - x * x * 0.045
      upper.push([x * 0.314, top, z])
      lower.push([x * 0.314, bottom, z])
      for (let j = 0; j <= 8; j++) {
        const y = T.MathUtils.lerp(bottom, top, j / 8)
        points.push(x * 0.314, y, z + opening * 0.077 * Math.sin(j * Math.PI / 8))
        uv.push(u, (y + 0.157) / 0.314)
        if (i && j) {
          const k = i * 9 + j
          indices.push(k - 10, k - 1, k, k - 10, k, k - 9)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    mesh(socket, geo, iris)
    thread(socket, ink, upper, 0.043, 26)
    thread(socket, ink, lower, 0.026, 26)
    thread(socket, ink, [[side * 0.24, 0.11, -0.1], [side * 0.37, 0.13, -0.19],
      [side * 0.441, 0.196, -0.29]], 0.036)
  }
  return sockets
}

function ears(head, index, brass) {
  const fur = surface(coats[index].fur, 0.91)
  const inside = surface([0x70463d, 0xbb6c4e, 0xb77a6a, 0x935951][index])
  const tips = surface(coats[index].light)
  const rng = seeded(45)
  for (const s of [-1, 1]) {
    const ear = group(head, s * 0.84, 0.61, 0.12)
    ear.scale.x = s
    ear.rotation.y = 0.34
    ear.rotation.z = -0.13
    const shell = plaque(ear, fur, [[-0.38, 0.13], [-0.13, 0.39], [0.34, 0.73], [0.35, 0.13],
      [0.27, -0.26], [-0.06, -0.33]], 0.21, 0.052)
    shell.rotation.x = -0.12
    plaque(ear, inside, [[-0.17, 0.18], [0.294, 0.605], [0.264, 0.13], [0.21, -0.096]],
      0.012).position.z = 0.223
    thread(ear, tips, [[0.256, -0.19, 0.22], [0.328, 0.13, 0.223], [0.334, 0.684, 0.185]], 0.024)
    for (let i = 0; i < 32; i++) {
      const y = rng() * 0.37
      rod(ear, tips, [0.288, y, 0.237], [rng() * 0.21 - 0.01, y + rng() * 0.16, 0.27], 0.012, 0.0005, 4)
    }
    if (s === 1 && index < 2) {
      ring(ear, brass, 0.309, 0.06, 0.29, 0.111, 0.026).rotation.y = 0.62
      if (index === 1) ring(ear, brass, 0.346, 0.22, 0.23, 0.08, 0.019).rotation.y = 0.41
    }
    batch(ear)
  }
}

function muzzle(head, index) {
  const fur = fabric(coats[index].muzzle)
  const dark = surface(0x180f12, 0.76)
  const nose = surface(index === 0 ? 0x352325 : 0x965047, 0.43)
  const whisker = surface(0xe9dac3, 0.47, 0.02, { emissive: 0x3d3121 })
  const snout = group(head, 0, -0.313, 0.84)
  oval(snout, fur, 0, -0.249, -0.117, 0.378, 0.208, 0.21)
  for (const side of [-1, 1]) {
    oval(snout, fur, side * 0.203, -0.078, -0.009, 0.356, 0.205, 0.225).rotation.z = -side * 0.1
    const lip = [[0, -0.141, 0.18], [0.08 * side, -0.214, 0.158], [0.27 * side, -0.255, 0.101],
      [0.42 * side, -0.236, 0.003]]
    thread(snout, dark, lip, 0.018)
    for (let i = 0; i < 4; i++) {
      const y = -i * 0.044
      const x = side * (0.248 + (i % 2) * 0.06)
      oval(snout, dark, x, y, 0.21, 0.017, 0.011, 0.011, 10)
      thread(snout, whisker, [[x, y, 0.21], [0.64 * side, y + 0.036 - i * 0.018, 0.294],
        [side * 1.06, y + 0.09 - i * 0.079, 0.293], [side * (1.44 - i * 0.05), 0.106 - i * 0.212, 0.01]],
      0.0054 - i * 0.00024, 15, 5)
    }
    for (let i = 0; i < 2; i++) {
      thread(head, whisker, [[0.47 * side, 0.23, 0.79], [0.72 * side, 0.42 - 0.077 * i, 0.751],
        [side * 0.97, 0.548 - 0.132 * i, 0.532]], 0.0042)
    }
  }
  const leather = plaque(snout, nose, [[-0.145, 0.084], [-0.11, 0.12], [0.11, 0.12], [0.145, 0.084],
    [0.056, -0.018], [0, -0.044], [-0.06, -0.018]], 0.053, 0.028)
  leather.position.z = 0.201
  for (const s of [-1, 1]) oval(snout, dark, 0.094 * s, 0.042, 0.282, 0.039, 0.018, 0.006).rotation.z = 0.4 * s
  thread(snout, dark, [[0, -0.041, 0.24], [0, -0.091, 0.19], [0, -0.154, 0.181]], 0.015)
  batch(snout)
}

function fabric(base, stripe = false) {
  const map = painted(256, 256, (ctx, w, h) => {
    const random = seeded(41)
    ctx.fillStyle = stripe ? '#aaa9a5' : '#e7e7e7'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 9400; i++) {
      ctx.fillStyle = random() < 0.66 ? '#261e1563' : '#ffffff72'
      ctx.fillRect(random() * w, random() * h, 1, 2)
    }
    if (stripe) {
      ctx.fillStyle = '#fffffff0'
      for (let x = 0; x < w; x += 12.8) ctx.fillRect(x, 0, 1.24, h)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(3, 2)
  return surface(base, 0.91, 0.015, { map, bumpMap: map, bumpScale: 0.005, envMapIntensity: 0.34 })
}

function fedora(head, index, accent, brass) {
  const hat = group(head, 0, 0.516, -0.018)
  hat.rotation.set(0.135, -0.07, [-0.072, 0.124, -0.034][index])
  const felt = fabric([0x26262a, 0x5b392a, 0x201d1b][index])
  const brim = lathe(hat, felt, [[0, -0.03], [0.85, -0.03], [1.49, -0.04], [1.62, -0.015],
    [1.66, 0.012], [1.63, 0.045], [1.54, 0.044], [0.87, 0.024], [0, 0.02]], 0, 0, 0, 88)
  const pos = brim.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    pos.setXYZ(i, x, pos.getY(i) + 0.093 * x * x * x * x / 6 - 0.051 * z, z * 0.874)
  }
  brim.geometry.computeVertexNormals()
  const crown = lathe(hat, felt, [[0, 0], [0.912, 0], [0.936, 0.1], [0.921, 0.34], [0.895, 0.49],
    [0.854, 0.722], [0.822, 0.833], [0.778, 0.875], [0.751, 0.884], [0.68, 0.873],
    [0.572, 0.82], [0.472, 0.71], [0.22, 0.68], [0.001, 0.69]], 0, 0, 0, 84)
  crown.scale.z = 0.931
  const c = crown.geometry.attributes.position
  for (let i = 0; i < c.count; i++) {
    const x = c.getX(i), y = c.getY(i), z = c.getZ(i)
    const dent = Math.exp(-((Math.abs(x) - 0.51) ** 2) * 15) * Math.max(0, z) * Math.max(y - 0.26, 0)
    c.setXYZ(i, x * (1 - dent * 0.45), y + z * 0.046, z * (1 - dent * 0.44))
  }
  crown.geometry.computeVertexNormals()
  const band = lathe(hat, accent, [[0.942, 0.041], [0.947, 0.06], [0.931, 0.283], [0.925, 0.29]])
  band.scale.z = 0.934
  for (const h of [0.079, 0.268]) {
    const welt = ring(hat, accent, 0, h, 0, 0.947 - h * 0.054, 0.012)
    welt.rotation.x = Math.PI / 2
    welt.scale.y = 0.937
  }
  const pin = group(hat, 0.609, 0.172, 0.693)
  pin.rotation.y = 0.7
  plaque(pin, brass, [[0, 0.102], [0.072, 0], [0, -0.106], [-0.072, 0]], 0.02)
  oval(pin, accent, 0, 0, 0.034, 0.034, 0.052, 0.02)
  return hat
}

// Curve the cut shirt, tie and lapels over the chest together. Applying the
// inverse-transpose of the bend to each normal keeps the tailored edges sharp.
function tailorPanels(bib) {
  const subdivide = new TessellateModifier(0.147, 6)
  bib.updateWorldMatrix(true, true)
  const inverse = bib.matrixWorld.clone().invert()
  const n = new T.Vector3()
  bib.traverse(node => {
    if (!node.isMesh) return
    const matrix = new T.Matrix4().multiplyMatrices(inverse, node.matrixWorld)
    if (node.geometry.isExtrudeGeometry || node.geometry.type === 'ExtrudeGeometry') {
      node.geometry = subdivide.modify(node.geometry)
    }
    node.geometry.applyMatrix4(matrix)
    const { position, normal } = node.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i)
      const sweep = Math.cos(x * 5.7) * 0.041
      const z = 0.175 - 0.155 * x * x - 0.081 * y + sweep
      position.setZ(i, position.getZ(i) + z)
      n.fromBufferAttribute(normal, i)
      n.x += (0.31 * x + Math.sin(x * 5.7) * 0.234) * n.z
      n.y += 0.081 * n.z
      n.normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
    node.geometry.applyMatrix4(matrix.invert())
  })
}

function sleeve(arm, wool) {
  const curve = new T.CatmullRomCurve3([
    vec(1.148, 1.546, 0), vec(1.419, 1.342, 0), vec(1.682, 0.99, 0.072),
    vec(1.853, 0.412, 0.356), vec(1.863, 0.231, 0.634), vec(1.717, 0.184, 0.984),
    vec(1.55, 0.121, 1.246)
  ])
  const steps = 53, sides = 32
  const geo = new T.TubeGeometry(curve, steps, 1, sides)
  const points = geo.getAttribute('position')
  for (let i = 0; i <= steps; i++) {
    const f = i / steps
    const center = curve.getPointAt(f)
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j
      const a = j / sides * TAU
      const r = 0.493 - 0.114 * f + Math.sin(4.05 * f) * 0.049
        + 0.034 * Math.sin(f * 64 + Math.cos(a - 0.13) * 2.7) * Math.exp(-((f - 0.611) ** 2) * 23)
      const radius = r * (0.48 + 0.52 * Math.min(f * 10, 1))
      const p = vec().fromBufferAttribute(points, k).sub(center).multiplyScalar(radius).add(center)
      points.setXYZ(k, p.x, p.y, p.z)
    }
  }
  geo.computeVertexNormals()
  mesh(arm, geo, wool)
}

// The jacket is built from shaped panels over the shoulders. The sleeves
// run forward from the elbows so the paws sit on the customer's side.
function coat(body, index, accent, brass) {
  const suiting = fabric([0x394654, 0x50372c, 0x302d38, 0x1b382f][index], index !== 1)
  const lapel = surface([0x243441, 0x694532, 0x281e28, 0x163c32][index], 0.49, 0.08)
  const welt = surface([0x485663, 0xa98362, 0x4e4b4e, 0x668370][index])
  const shirt = fabric(0xfff1d5)
  const paw = surface(coats[index].fur, 0.87)
  const pawTip = surface([0x55565a, 0xe8b77d, 0xd5c6ad, 0xa7a494][index])
  const jacket = lathe(body, suiting, [[0, -0.8], [1.46, -0.8], [1.58, 0.55], [1.794, 1.1],
    [1.72, 1.47], [1.59, 1.72], [1.42, 1.849], [0.675, 2.05], [0.31, 2.16], [0, 2.16]])
  jacket.scale.z = 0.414
  cylinder(body, paw, 0, 2.21, -0.08, 0.64, 0.48, 0.91)
  const bib = group(body, 0, 0, 0.725)
  plaque(bib, shirt, [[-0.67, 1.8], [-0.419, 2.1], [0.403, 2.1], [0.66, 1.83],
    [0.44, 1.05], [0, 0.19], [-0.44, 1.05]], 0.04)
  plaque(bib, accent, [[-0.063, 1.497], [0.063, 1.497], [0.236, 0.676], [0.022, 0.21],
    [-0.216, 0.675]], 0.055, 0.025).position.z = 0.065
  plaque(bib, accent, [[-0.19, 1.837], [0.19, 1.837], [0.109, 1.527], [-0.076, 1.527]],
    0.055, 0.042).position.z = 0.087
  rod(bib, brass, [-0.128, 0.975, 0.165], [0.13, 0.997, 0.165], 0.021)
  for (const s of [-1, 1]) {
    const flap = group(bib)
    flap.scale.x = s
    plaque(flap, shirt, [[0.08, 1.839], [0.473, 2.154], [0.694, 1.831],
      [0.342, 1.358]], 0.088, 0.029).position.z = 0.051
    plaque(flap, lapel, [[0.474, 2.154], [0.762, 2.082], [1.205, 1.806], [0.896, 1.592],
      [1.25, 1.526], [-0.014, -0.08], [0, 0.33], [0.46, 1.36]], 0.064, 0.021).position.z = 0.17
    thread(flap, welt, [[0.515, 2.055, 0.257], [0.482, 1.36, 0.258], [0.073, 0.386, 0.257]], 0.013)
    rod(flap, welt, [0.057, 0.051, 0.26], [1.169, 1.49, 0.26], 0.0094)
    if (index === 1) {
      const fur = fabric(0xb58b60)
      for (let i = 0; i < 23; i++) {
        const f = i / 22
        const x = 0.624 + Math.sin(f * Math.PI * 0.87) * 0.204
        oval(flap, fur, x, 2.041 - 0.702 * f, 0.236, 0.131 - f * 0.063, 0.098, 0.086, 12)
      }
    }
    // Sleeves and cuff buttons.
    const arm = group(body)
    arm.scale.x = s
    const tilt = s === 1 ? 0.05 : 0
    sleeve(arm, suiting)
    rod(arm, lapel, [1.737, 0.157, 1.016], [1.536, 0.119, 1.216], 0.368, 0.351, 32)
    rod(arm, shirt, [1.539, 0.131, 1.193], [1.422, 0.12, 1.361], 0.362, 0.319, 32)
    oval(arm, brass, 1.859, 0.295, 1.168, 0.067, 0.074, 0.037)
    for (let i = 0; i < 3; i++) {
      oval(arm, brass, 1.959 + i * 0.064, 0.298 + 0.037 * i, 1.085 - 0.083 * i, 0.031, 0.036, 0.026, 12)
    }
    const hand = group(arm, 1.31 + tilt, 0.041, 1.639)
    hand.rotation.y = -0.319
    oval(hand, paw, 0, 0.016, 0, 0.422, 0.274, 0.469)
    for (let i = -1; i <= 1; i++) {
      oval(hand, pawTip, 0.213 * i, -0.069, 0.274 - 0.06 * Math.abs(i), 0.161, 0.181, 0.234)
    }
    if (s === 1) {
      ring(hand, brass, 0, -0.016, 0.329, 0.201, 0.033)
      oval(hand, brass, 0, 0.19, 0.337, 0.097, 0.054, 0.098)
      oval(hand, accent, 0, 0.231, 0.337, 0.068, 0.031, 0.064)
    }
    batch(arm)
    batch(hand)
  }
  const pin = group(bib, 0.787, 1.297, 0.3)
  if (index === 2) {
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * TAU
      oval(pin, accent, Math.cos(a) * 0.126, Math.sin(a) * 0.119, 0, 0.078, 0.097, 0.081, 14).rotation.z = a
    }
    oval(pin, accent, 0, 0, 0.061, 0.126, 0.134, 0.109)
  } else {
    ring(pin, brass, 0, 0, 0, 0.087, 0.018)
    plaque(pin, brass, [[0, 0.107], [0.048, 0], [0, -0.107], [-0.048, 0]], 0.029)
  }
  tailorPanels(bib)
  batch(bib)
  halo(bib, -0.109, 1.997, 0.42, 2.69, 1.37, 0x0a0505, 0.96)
  const pocket = group(body, 1.129, 0.879, 0.536)
  pocket.rotation.y = 0.511
  pocket.rotation.z = 0.07
  plaque(pocket, accent, [[-0.252, 0], [-0.153, 0.181], [0.017, 0.034],
    [0.119, 0.144], [0.253, 0]], 0.054)
  plaque(pocket, lapel, [[-0.307, 0.033], [-0.302, -0.084], [0.282, -0.079], [0.281, 0.036]], 0.063).position.z = 0.027
  rod(pocket, welt, [-0.316, 0.031, 0.121], [0.287, 0.035, 0.117], 0.008)
  halo(body, 0, 0.034, 2.358, 5.68, 0.724, 0x060404, 0.36)
}

function spectacles(head, brass) {
  const band = fabric(0x211716)
  const green = surface(0x106552, 0.18, 0.12, { transparent: true, opacity: 0.86 })
  const visor = group(head, 0, 0.463, 0.4)
  visor.rotation.x = 0.154
  const strap = ring(visor, band, 0, 0.04, -0.378, 0.882, 0.113)
  strap.rotation.x = Math.PI / 2
  strap.scale.x = 1.15
  oval(visor, green, 0, 0, 0.35, 1.164, 0.037, 0.851)
  ring(visor, brass, 0, 0, 0.35, 0.851, 0.017).rotateX(Math.PI / 2).scale.x = 1.365
  const lens = unlit(0x95d3ce, { transparent: true, opacity: 0.13, depthWrite: false })
  for (const side of [-1, 1]) {
    const frame = group(head, 0.468 * side, -0.029, 0.977)
    frame.rotation.y = side * 0.355
    ring(frame, brass, 0, 0, 0, 0.35, 0.029)
    oval(frame, lens, 0, 0, 0, 0.341, 0.341, 0.032)
    thread(frame, brass, [[0.34 * side, 0.035, 0], [0.5 * side, 0.12, -0.25],
      [0.779 * side, 0.14, -0.619]], 0.024)
  }
  thread(head, brass, [[-0.142, 0.002, 1.083], [0, 0.076, 1.111], [0.142, 0.002, 1.083]], 0.026)
}

export function makeCustomer(index) {
  const root = new T.Group()
  const figure = group(root)
  const head = group(figure, 0, 2.841, 0.495)
  const brass = metal(0xecbb64)
  const accent = surface([0x891a24, 0x10615b, 0x861323, 0xc89949][index], 0.48, 0.09)
  makeFur(head, index)
  ears(head, index, brass)
  const eyes = catEyes(head, index)
  muzzle(head, index)
  head.name = 'Head'
  if (index === 3) spectacles(head, brass)
  else fedora(head, index, accent, brass)
  coat(figure, index, accent, brass)
  if (index === 1) {
    const leather = surface(0x2f1a12)
    const patch = group(head, -0.464, 0.043, 0.875)
    patch.rotation.y = -0.37
    oval(patch, leather, 0, 0, 0, 0.394, 0.298, 0.098)
    thread(head, leather, [[-1.053, -0.02, 0.23], [-0.82, 0.051, 0.63],
      [-0.454, 0.15, 0.89], [0.05, 0.448, 0.841], [0.407, 0.581, 0.771]], 0.033)
    rod(patch, brass, [-0.127, 0.11, 0.103], [0.128, -0.1, 0.103], 0.016)
    rod(patch, brass, [0.127, 0.11, 0.103], [-0.128, -0.1, 0.103], 0.016)
  }
  if (index === 2) {
    const glass = group(head, 0.498, 0.021, 0.925)
    glass.rotation.y = 0.379
    ring(glass, brass, 0, 0, 0, 0.361, 0.022)
    oval(glass, unlit(0xbdd8d4, { transparent: true, opacity: 0.112, depthWrite: false }),
      0, 0, 0, 0.357, 0.357, 0.039)
    const watchChain = group(figure)
    for (let i = 0; i < 39; i++) {
      const t = i / 38
      ring(watchChain, brass, 0.832 + Math.sin(t * 3.88) * 0.44, 2.845 - 1.68 * t,
        1.296 - 0.42 * t, 0.032, 0.009, 10, 5).rotation.y = i % 2 * 1.09
    }
    batch(watchChain)
    thread(head, surface(0x985653), [[-0.704, 0.312, 0.681], [-0.62, 0.208, 0.707],
      [-0.596, 0.123, 0.71]], 0.018)
    thread(head, surface(0x985653), [[-0.526, -0.126, 0.731], [-0.436, -0.304, 0.812],
      [-0.358, -0.551, 0.784]], 0.017)
  }
  // The silhouette moves independently of the item, which is in the player's hands.
  return {
    root, eyes,
    update(time, mood, turn = 0) {
      const breath = Math.sin(time * 1.73 + index)
      head.position.y = 2.84 + breath * 0.018 + mood * 0.037
      head.rotation.set(-0.006 + Math.sin(time * 0.91) * 0.016 - mood * 0.046,
        0.135 + Math.sin(time * 0.65) * 0.037 - turn * 1.56, -0.025 + breath * 0.009 + mood * 0.063)
      const phase = ((time + index * 1.11) % 5.13) - 4.41
      const blink = 1 - Math.exp(-phase * phase * 226) * 0.965
      for (const eye of eyes) eye.scale.y = blink
    }
  }
}

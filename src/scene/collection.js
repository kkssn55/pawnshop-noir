import * as T from 'three'
import { batch, box, cylinder, disc, group, lathe, mesh, metal, oval, painted, plaque, ring, rod, seeded, surface, TAU, thread } from './craft.js'
import { cutStone } from './goods.js'
import { makeWatch } from './watch.js'
import { makeCasket, makeChalice } from './relics.js'

function stone(parent, color, x, y, z, w, h, depth) {
  const gem = cutStone(color)
  gem.rotation.x = Math.PI / 2
  gem.position.set(x, y, z)
  gem.scale.set(w, depth, h)
  parent.add(gem)
  return gem
}

function grain(color, scratches = false) {
  const pattern = painted(512, 512, ctx => {
    const rng = seeded(8102)
    ctx.fillStyle = '#c6c5bc'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 35000; i++) {
      ctx.fillStyle = i % 2 ? '#12121339' : '#fff7e844'
      ctx.fillRect(rng() * 512, rng() * 512, scratches ? rng() ** 2 * 46 : rng() * 7, scratches ? 0.75 : rng() * 5)
    }
  })
  return surface(color, scratches ? 0.31 : 0.56, scratches ? 0.84 : 0.08,
    { map: pattern, bumpMap: pattern, bumpScale: scratches ? 0.003 : 0.035, envMapIntensity: 1.6 })
}

function lighter() {
  const root = new T.Group()
  const gold = metal(0xffcd72, 0.22), brass = grain(0xfccc7b, true)
  const black = surface(0x102128, 0.19, 0.48), hinge = metal(0x9e581a)
  box(root, brass, 0, -0.31, 0, 1.43, 1.49, 0.515, 0.116)
  box(root, brass, 0, 0.767, 0, 1.43, 0.64, 0.515, 0.124)
  box(root, black, 0, 0.444, 0, 1.392, 0.052, 0.483, 0.025)
  for (let i = 0; i < 5; i++) {
    cylinder(root, i % 2 ? hinge : gold, -0.72, 0.19 + i * 0.12, 0, 0.082, 0.082, 0.114)
  }
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const h = 1.131 - i * 0.062
        box(root, i % 2 ? black : gold, (0.437 + i * 0.045) * s, -0.306, 0.26 * z, 0.033, h, 0.011)
        box(root, gold, s * (0.436 + i * 0.045), 0.765, 0.26 * z, 0.025, 0.365 - 0.04 * i, 0.013)
      }
    }
    for (let i = 0; i < 3; i++) {
      rod(root, gold, [s * 0.02, -0.56 + 0.13 * i, 0.28], [s * 0.405, -0.163 + 0.13 * i, 0.28], 0.012)
    }
  }
  box(root, black, 0, -0.304, 0.251, 0.808, 1.222, 0.042, 0.014)
  box(root, black, 0, 0.767, 0.249, 0.808, 0.4, 0.042, 0.014)
  const emblem = [[0, 0.13], [-0.185, -0.14], [0, -0.411], [0.185, -0.14]]
  plaque(root, gold, emblem, 0.03).position.z = 0.28
  stone(root, 0xf22739, 0, -0.135, 0.32, 0.148, 0.21, 0.096)
  for (let i = -4; i <= 4; i++) {
    rod(root, gold, [0, 0.57, 0.28], [0.093 * i, 0.945 - 0.009 * i * i, 0.28], 0.008)
  }
  for (const x of [-0.499, 0.499]) {
    cylinder(root, hinge, x, -1.054, 0, 0.085, 0.084, 0.022)
    box(root, black, x, -1.067, 0, 0.123, 0.012, 0.023).rotation.y = 0.59
  }
  return batch(root)
}

function camera() {
  const root = new T.Group()
  const nickel = grain(0xc3d5dd, true), dark = metal(0x303537, 0.38), edge = metal(0xffdfa2, 0.26)
  const glass = surface(0x09283c, 0.092, 0.55, { envMapIntensity: 1.9 })
  const black = grain(0x242428)
  box(root, black, 0, -0.083, 0, 2.291, 1.171, 0.72, 0.168)
  box(root, nickel, 0, 0.482, 0, 2.312, 0.372, 0.726, 0.099)
  box(root, nickel, 0, -0.623, 0, 2.312, 0.178, 0.726, 0.064)
  box(root, dark, -0.246, 0.673, 0, 1.25, 0.09, 0.565, 0.034)
  for (const x of [-0.687, 0.39, 0.728]) {
    box(root, dark, x, 0.479, 0.369, 0.279, 0.193, 0.034, 0.016)
    box(root, glass, x, 0.479, 0.392, 0.23, 0.144, 0.02)
  }
  box(root, dark, -0.702, 0.499, -0.361, 0.316, 0.219, 0.069, 0.024)
  box(root, glass, -0.702, 0.499, -0.402, 0.231, 0.135, 0.022)
  box(root, dark, 0.273, -0.105, -0.362, 0.988, 0.662, 0.054, 0.025)
  box(root, nickel, 0.273, -0.105, -0.395, 0.87, 0.56, 0.022)
  for (const x of [-0.865, -0.27, 0.817]) {
    const radius = x > 0 ? 0.215 : 0.157
    cylinder(root, dark, x, 0.704, 0, radius, radius, 0.16)
    cylinder(root, nickel, x, 0.778, 0, radius, radius, 0.055)
    cylinder(root, edge, x, 0.812, 0, radius * 0.61, radius * 0.65, 0.019)
    for (let i = 0; i < 34; i++) {
      const a = i * TAU / 34
      cylinder(root, nickel, x + radius * Math.cos(a), 0.746, radius * Math.sin(a), 0.009, 0.009, 0.11, 6)
    }
  }
  const lens = group(root, 0.088, -0.162, 0.366)
  for (const [r, d, z, m] of [[0.522, 0.076, 0, nickel], [0.481, 0.24, 0.144, dark],
    [0.469, 0.076, 0.216, edge], [0.442, 0.162, 0.33, dark], [0.428, 0.096, 0.38, nickel],
    [0.397, 0.018, 0.429, dark], [0.288, 0.018, 0.447, glass]]) {
    disc(lens, m, 0, 0, z, r, d)
  }
  oval(lens, glass, 0, 0, 0.45, 0.276, 0.276, 0.077)
  for (const r of [0.41, 0.304, 0.28]) ring(lens, edge, 0, 0, 0.449, r, 0.009)
  for (let i = 0; i < 72; i++) {
    const a = i * TAU / 72
    box(lens, i % 6 ? nickel : edge, Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0.119, 0.013, 0.016, 0.128).rotation.z = -a
    if (i % 2) box(lens, edge, Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0.441, 0.009, i % 5 ? 0.021 : 0.041, 0.01).rotation.z = -a
  }
  disc(root, metal(0xc22616), -0.735, 0.099, 0.374, 0.113, 0.024)
  ring(root, edge, -0.735, 0.099, 0.386, 0.116, 0.006)
  for (const s of [-1, 1]) ring(root, nickel, 1.159 * s, 0.183, 0, 0.102, 0.018)
  batch(lens)
  return batch(root)
}

function dagger() {
  const root = new T.Group()
  const bright = metal(0xe3efff, 0.19), steel = grain(0xaab7cb, true)
  const gold = metal(0xf0bd6c), rev = metal(0x885022)
  const handle = surface(0x281a1c, 0.32, 0.38)
  // Two ground bevels meet along a real central spine.
  for (const s of [-1, 1]) {
    const geo = new T.BufferGeometry()
    const pts = [0, 1.386, 0, 0.224 * s, 0.802, 0, 0.209 * s, -0.184, 0, 0, -0.246, 0, 0, -0.197, 0.102, 0, 0.843, 0.073, 0, -0.197, -0.102, 0, 0.843, -0.073]
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geo.setIndex([0, 1, 5, 5, 1, 2, 2, 4, 5, 2, 3, 4, 0, 7, 1, 7, 2, 1, 2, 7, 6, 2, 6, 3])
    const blade = geo.toNonIndexed()
    blade.computeVertexNormals()
    geo.dispose()
    const finish = s > 0 ? bright : steel
    finish.side = T.DoubleSide
    mesh(root, blade, finish)
    for (const z of [-1, 1]) rod(root, rev, [0.088 * s, -0.195, 0.063 * z], [0.073 * s, 0.83, 0.052 * z], 0.009, 0.003)
    thread(root, gold, [[0, -0.251, 0], [0.239 * s, -0.295, 0], [0.468 * s, -0.254, 0],
      [0.59 * s, -0.125, 0], [0.56 * s, -0.064, 0]], 0.048)
    thread(root, rev, [[0.049 * s, -0.335, 0], [0.215 * s, -0.401, 0], [0.446 * s, -0.284, 0]], 0.023)
    oval(root, gold, 0.556 * s, -0.067, 0, 0.071)
    ring(root, gold, s * 0.325, -0.218, 0, 0.067, 0.016)
  }
  cylinder(root, handle, 0, -0.712, 0, 0.159, 0.124, 0.828)
  for (let i = 0; i < 8; i++) {
    const hoop = ring(root, i % 2 ? rev : gold, 0, -0.451 - i * 0.078, 0, 0.151 - 0.003 * i, 0.011)
    hoop.rotation.x = Math.PI / 2
    hoop.rotation.y = 0.265
  }
  for (const y of [-0.35, -1.107]) cylinder(root, gold, 0, y, 0, 0.192, 0.181, 0.108)
  oval(root, gold, 0, -1.207, 0, 0.164, 0.17, 0.164)
  ring(root, gold, 0, -0.294, 0.09, 0.18, 0.049)
  stone(root, 0xf71839, 0, -0.294, 0.109, 0.153, 0.157, 0.172)
  stone(root, 0xf71839, 0, -1.196, 0.146, 0.09, 0.1, 0.071)
  return batch(root)
}

function perfume() {
  const root = new T.Group()
  const amber = new T.MeshPhysicalMaterial({
    color: 0x781529, metalness: 0.34, roughness: 0.126, clearcoat: 1, clearcoatRoughness: 0.091,
    emissive: 0x290306, flatShading: true, envMapIntensity: 1.48
  })
  const crystal = metal(0xf4ccc6, 0.152), gold = metal(0xfccb6e, 0.24)
  const label = surface(0x15252c, 0.19, 0.4)
  const body = group(root)
  body.scale.z = 0.59
  lathe(body, amber, [[0, -0.984], [0.592, -0.962], [0.887, -0.69], [0.997, -0.247], [0.933, 0.186],
    [0.694, 0.457], [0.312, 0.569], [0.214, 0.636], [0, 0.681]], 0, 0, 0, 12)
  cylinder(body, crystal, 0, -1, 0, 0.606, 0.643, 0.122, 12)
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12
    const edge = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]
    thread(body, gold, [edge(0.575, -0.963), edge(0.891, -0.687), edge(1, -0.249), edge(0.941, 0.186), edge(0.702, 0.457), edge(0.312, 0.582)], 0.011)
  }
  for (const y of [-1.049, -0.94]) ring(body, gold, 0, y, 0, 0.62, 0.029).rotation.x = Math.PI / 2
  for (const z of [1, -1]) {
    const medallion = group(root, 0, -0.193, 0.569 * z)
    medallion.rotation.y = z < 0 ? Math.PI : 0
    box(medallion, gold, 0, 0, 0, 0.783, 0.792, 0.056, 0.025).rotation.z = 0.7854
    box(medallion, label, 0, 0, 0.03, 0.713, 0.714, 0.025, 0.011).rotation.z = 0.7854
    ring(medallion, gold, 0, 0, 0.06, 0.322, 0.012)
    for (let j = 0; j < 4; j++) {
      const a = j * TAU / 4
      box(medallion, gold, 0.393 * Math.cos(a), 0.393 * Math.sin(a), 0.056, 0.072, 0.072, 0.016).rotation.z = 0.7854
    }
    batch(medallion)
  }
  cylinder(root, gold, 0, 0.643, 0, 0.226, 0.326, 0.19)
  for (let i = 0; i < 5; i++) cylinder(root, i % 2 ? label : gold, 0, 0.749 + 0.037 * i, 0, 0.267, 0.267, 0.037)
  lathe(root, amber, [[0, 0.921], [0.338, 0.941], [0.524, 1.194], [0.284, 1.313], [0, 1.324]], 0, 0, 0, 10).scale.z = 0.616
  const lip = ring(root, gold, 0, 1.188, 0, 0.518, 0.024, 10)
  lip.rotation.x = Math.PI / 2
  lip.scale.y = 0.618
  batch(body)
  return batch(root)
}

function signet() {
  const root = new T.Group()
  const gold = metal(0xf7c162, 0.209, { envMapIntensity: 1.49 })
  const antique = grain(0xc78332, true)
  const onyx = surface(0x091920, 0.128, 0.32)
  // A hollow shank flares into the octagonal seal, facing the player.
  const band = group(root, 0, -0.177, -0.14)
  band.rotation.x = 0.98
  lathe(band, gold, [[0.716, 0.256], [0.655, 0.223], [0.654, -0.217], [0.697, -0.262],
    [0.865, -0.268], [0.902, -0.208], [0.943, -0.064], [0.943, 0.065], [0.899, 0.21], [0.849, 0.261], [0.716, 0.256]])
  for (const y of [-0.186, 0.186]) ring(band, antique, 0, y, 0, 0.914, 0.026).rotation.x = Math.PI / 2
  for (const s of [-1, 1]) {
    const body = group(root, s * 0.712, 0.141, 0.264)
    body.rotation.z = s * 0.389
    oval(body, antique, 0, 0, 0, 0.31, 0.56, 0.325)
    for (let i = -1; i <= 1; i++) {
      thread(body, gold, [[i * 0.068, -0.561, -0.091], [i * 0.149, -0.202, 0.269],
        [i * 0.165, 0.214, 0.275], [i * 0.128, 0.441, 0.12]], 0.028)
    }
    stone(body, 0x42b9ac, 0, -0.145, 0.309, 0.106, 0.166, 0.089)
    batch(body)
  }
  const top = group(root, 0, 0.394, 0.544)
  top.rotation.x = -0.161
  for (const [r, depth, z, mat] of [[0.748, 0.315, -0.049, antique], [0.782, 0.13, 0.059, gold],
    [0.69, 0.096, 0.134, onyx], [0.644, 0.082, 0.169, gold], [0.593, 0.072, 0.196, onyx]]) {
    disc(top, mat, 0, 0, z, r, depth, 8).rotation.y = Math.PI / 8
  }
  ring(top, gold, 0, 0, 0.231, 0.489, 0.01)
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32
    const r = 0.727 - (i % 4 === 0 ? 0.032 : 0)
    oval(top, gold, Math.sin(a) * r, Math.cos(a) * r, 0.13, 0.02, 0.02, 0.017, 8)
  }
  batch(top)
  batch(band)
  return batch(root)
}

function mask() {
  const root = new T.Group()
  const gold = metal(0xffcb71, 0.24), bronze = metal(0xc88033, 0.37)
  const black = surface(0x0a2531, 0.219, 0.418)
  const shape = new T.Shape()
  shape.moveTo(0, 0.597)
  shape.bezierCurveTo(0.382, 0.317, 0.884, 0.586, 1.342, 0.79)
  shape.bezierCurveTo(1.165, -0.532, 0.669, -0.83, 0.149, -0.317)
  shape.lineTo(0, -0.703)
  shape.lineTo(-0.149, -0.317)
  shape.bezierCurveTo(-0.669, -0.83, -1.165, -0.532, -1.342, 0.79)
  shape.bezierCurveTo(-0.884, 0.586, -0.382, 0.317, 0, 0.597)
  const bend = (x, y, z) => [x, y, z + 0.243 - 0.282 * x * x + Math.exp(-36 * x * x) * (0.169 - 0.141 * y)]
  for (const s of [1, -1]) {
    const hole = new T.Path()
    hole.moveTo(s * 0.223, -0.116)
    hole.bezierCurveTo(s * 0.32, 0.196, s * 0.628, 0.216, s * 0.969, 0.179)
    hole.bezierCurveTo(s * 0.826, -0.151, s * 0.546, -0.248, s * 0.223, -0.116)
    shape.holes.push(hole)
    const brow = hole.getSpacedPoints(46).slice(0, -1)
    thread(root, gold, brow.map(p => bend(p.x, p.y, 0.088)), 0.031, 80, 8, true)
    for (const p of brow.slice(23).filter((_, i) => i % 2)) oval(root, bronze, ...bend(p.x, p.y - 0.081, 0.089), 0.021)
    for (let j = 0; j < 4; j++) {
      thread(root, j % 2 ? bronze : gold, [[0.192, -0.01 + j * 0.081], [0.391, 0.221 + 0.047 * j],
        [0.857, 0.275 + 0.054 * j], [1.249, 0.606 + 0.023 * j]].map(([x, y]) => bend(x * s, y, 0.092)), 0.012)
    }
    thread(root, gold, [[0.101, -0.222], [0.416, -0.416], [0.676, -0.408],
      [0.777, -0.324], [0.673, -0.302]].map(([x, y]) => bend(x * s, y, 0.093)), 0.016)
    ring(root, bronze, 1.244 * s, 0.089, -0.163, 0.11, 0.026)
    oval(root, gold, ...bend(s * 1.115, 0.163, 0.101), 0.051)
  }
  const plate = new T.ExtrudeGeometry(shape, { depth: 0.079, bevelSize: 0.014, bevelThickness: 0.011, bevelSegments: 2 })
  const p = plate.attributes.position
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...bend(p.getX(i), p.getY(i), p.getZ(i)))
  plate.computeVertexNormals()
  mesh(root, plate, black)
  thread(root, gold, shape.getSpacedPoints(117).slice(0, -1).map(p => bend(p.x, p.y, 0.082)), 0.03, 164, 9, true)
  for (const s of [-1, 1]) {
    thread(root, gold, [[0.006, 0.6], [0.175 * s, 0.349], [0.123 * s, 0.103], [0, -0.559]]
      .map(([x, y]) => bend(x, y, 0.099)), 0.016)
  }
  stone(root, 0xe82a4b, 0, 0.339, 0.481, 0.125, 0.219, 0.146)
  return batch(root)
}

export const pieces = {
  watch: makeWatch, lighter, camera,
  jewel_box: makeCasket, dagger, perfume,
  chalice: makeChalice, ring: signet, mask
}

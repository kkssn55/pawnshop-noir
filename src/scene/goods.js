import * as T from 'three'
import { batch, box, cylinder, group, mesh, metal, painted, ring, rod, seeded, surface, TAU, vec } from './craft.js'

// Actual cut facets with alternating dark and bright internal reflections.
// Use a solid core so the stone stays legible over the metal pan on mobile.
export function cutStone(color = 0xe92248) {
  const vertices = [], colors = []
  const around = (i, r, y) => {
    const ang = (i + 0.5) * TAU / 8
    return [Math.sin(ang) * r, y, Math.cos(ang) * r]
  }
  const facet = (a, b, c, value) => {
    vertices.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(value, value * 0.72, value * 0.9)
  }
  for (let j = 0; j < 8; j++) {
    const a = around(j, 1, 0), b = around(j + 1, 1, 0)
    const c = around(j, 0.61, 0.42), d = around(j + 1, 0.61, 0.42)
    const e = around(j, 1, -0.067), f = around(j + 1, 1, -0.067)
    facet(a, b, c, j % 2 ? 0.28 : 1.03)
    facet(b, d, c, j % 2 ? 0.78 : 0.17)
    facet(c, d, [0, 0.42, 0], 0.64)
    facet(e, f, a, 1.38)
    facet(f, b, a, 1.38)
    facet(f, e, [0, -0.77, 0], [0.92, 0.26, 0.51][j % 3])
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return new T.Mesh(geo, new T.MeshPhysicalMaterial({
    color, vertexColors: true, roughness: 0.115, metalness: 0.23, clearcoat: 1,
    clearcoatRoughness: 0.062, envMapIntensity: 1.4, emissive: 0x290113, ior: 1.73
  }))
}

function imitation() {
  const root = new T.Group()
  const gem = cutStone()
  gem.scale.set(0.265, 0.223, 0.249)
  gem.position.y = 0.157
  gem.rotation.set(0.4, 0.28, -0.17)
  root.add(gem)
  return root
}

function iron() {
  const root = new T.Group()
  const grain = painted(256, 192, ctx => {
    const random = seeded(987)
    ctx.fillStyle = '#838b94'
    ctx.fillRect(0, 0, 256, 192)
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = i % 4 ? '#28201929' : '#d4f2ff39'
      ctx.fillRect(random() * 256, random() * 192, random() * 144 + 1, random() * 1.3)
    }
    for (let i = 0; i < 23; i++) {
      const x = random() * 256, y = random() * 192
      for (let j = 0; j < 130; j++) {
        ctx.fillStyle = j % 3 === 0 ? '#a74b1dc9' : '#3820129f'
        ctx.fillRect(x + random() ** 2 * 43, y + random() ** 2 * 21, random() * 4, random() * 3)
      }
    }
  })
  const steel = metal(0xdce1e6, 0.41, { map: grain, bumpMap: grain, bumpScale: 0.007, envMapIntensity: 1.8 })
  const edge = metal(0xb4c0c6, 0.28)
  const bar = box(root, steel, 0, 0.107, 0, 0.52, 0.214, 0.313, 0.014)
  const pos = bar.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const k = 0.9 - pos.getY(i) * 0.92
    pos.setX(i, pos.getX(i) * k)
    pos.setZ(i, pos.getZ(i) * k)
  }
  bar.geometry.computeVertexNormals()
  for (let side of [-1, 1]) {
    rod(root, edge, [-0.19, 0.209, side * 0.119], [0.186, 0.209, side * 0.119], 0.003)
  }
  for (let i = 0; i < 3; i++) {
    const x = 0.057 * i - 0.05
    rod(root, edge, [x, 0.214, 0.067], [x + 0.036, 0.214, -0.043], 0.004)
  }
  return batch(root)
}

function wreck() {
  const root = new T.Group()
  const silver = metal(0xcbd0cf, 0.22)
  const patina = metal(0x51442e, 0.44)
  const gilt = metal(0xffba50, 0.26)
  const shell = group(root, 0, 0.128, 0)
  shell.rotation.x = 0.45
  shell.rotation.y = -0.24
  const dial = painted(512, 512, ctx => {
    ctx.translate(256, 256)
    ctx.fillStyle = '#08373d'
    ctx.fillRect(-256, -256, 512, 512)
    ctx.fillStyle = '#f2d69a'
    for (let i = 0; i < 60; i++) {
      ctx.fillRect(-4, -233, i % 5 ? 4 : 11, i % 5 ? 17 : 37)
      ctx.rotate(Math.PI / 30)
    }
    ctx.strokeStyle = '#e3f8fe'
    ctx.lineWidth = 4
    ctx.stroke(new Path2D('M-219 -132L-167 -106L-125 -28L-52 5L-19 77L129 154L148 214 M-52 5L26 -23L69 12L208 -13 M26 -23L84 -119L66 -186L118 -238'))
  })
  box(shell, silver, 0, 0, 0, 0.37, 0.104, 0.36, 0.035)
  for (const s of [-1, 1]) {
    for (const r of [-1, 1]) box(shell, patina, r * 0.121, -0.013, s * 0.185, 0.057, 0.055, 0.106, 0.009)
    rod(shell, silver, [-0.121, -0.012, s * 0.211], [0.121, -0.012, s * 0.211], 0.011)
  }
  cylinder(shell, surface(0xffffff, 0.36, 0.14, { map: dial }), 0, 0.051, 0, 0.16, 0.16, 0.006)
  ring(shell, silver, 0, 0.052, 0, 0.163, 0.012).rotation.x = Math.PI / 2
  const cog = group(shell, 0.059, 0.059, 0.061)
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12
    box(cog, gilt, Math.sin(a) * 0.045, 0, Math.cos(a) * 0.045, 0.011, 0.014, 0.024).rotation.y = a
  }
  ring(cog, gilt, 0, 0, 0, 0.035, 0.011).rotation.x = Math.PI / 2
  cylinder(cog, gilt, 0, 0, 0, 0.012, 0.012, 0.021)
  batch(cog)
  rod(shell, gilt, [0, 0.063, 0], [-0.078, 0.063, -0.053], 0.006)
  rod(shell, silver, [0.161, 0, 0], [0.214, 0, 0], 0.034)
  batch(shell)
  return root
}

export function makeGood(id) {
  return { fake_gem: imitation, broken_watch: wreck, scrap_iron: iron }[id]()
}

// Instances share their templates' geometry. Their bases sit on the pan
// surface or on the previous layer and follow its swing in world space.
export function pile(dish) {
  const stack = group(dish)
  let key = ''
  return (goods, library) => {
    const next = goods.map(id => library[id].uuid).join()
    if (next === key) return
    key = next
    stack.clear()
    const levels = Math.ceil(goods.length / 4)
    for (const [i, id] of goods.entries()) {
      const obj = library[id].clone()
      const n = Math.min(4, goods.length - Math.floor(i / 4) * 4)
      // Stagger depth in the orthographic view so the watch cannot hide
      // the iron directly behind it when all three kinds are on the pan.
      const offset = n === 3 ? Math.PI / 6 : n === 4 ? Math.PI / 8 : 0
      const angle = (i % 4) * TAU / n + offset + (Math.floor(i / 4) % 2 ? Math.PI : 0)
      const r = n === 1 ? 0 : n === 2 ? 0.215 : 0.324
      const factor = n < 3 ? 1.12 : 0.81
      obj.scale.multiplyScalar(factor)
      obj.rotation.y = (i % 2 ? 0.28 : -0.26) + i * 0.11
      obj.position.copy(vec(r * Math.cos(angle), Math.floor(i / 4) * 0.193, r * Math.sin(angle)))
      stack.add(obj)
    }
    stack.scale.y = levels > 2 ? 0.9 : 1
  }
}

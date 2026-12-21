import * as T from 'three'
import { clamp, vec, mesh, seeded, painted, TAU } from './craft.js'

// The head is a deformed sphere. Reuse the same surface function for the
// sockets, coat markings and the roots of the fine guard hairs.
export function skull(x, y, z) {
  const depth = (z > 0 ? 1 : 0)
  const cheek = Math.exp(-((y + 0.20) ** 2) * 8)
  const jaw = Math.max(0, -y - 0.21)
  const width = 1.043 + cheek * 0.103 - jaw * 0.33
  const socket = Math.exp(-((Math.abs(x) - 0.41) ** 2) * 26 - ((y - 0.036) ** 2) * 30)
  const bridge = Math.exp(-x * x * 27 - ((y + 0.18) ** 2) * 6)
  const brow = Math.exp(-((y - 0.08 - 0.26 * Math.abs(x)) ** 2) * 65)
  return vec(x * width, y * 0.973, z * 0.867 + depth * (0.127 * bridge - 0.105 * socket + 0.068 * brow))
}

export const coats = [
  { fur: 0x383d45, dark: 0x10151d, light: 0x706961, muzzle: 0x8a8580, brow: 0x443e3b },
  { fur: 0xbb6b34, dark: 0x39231d, light: 0xfcbd75, muzzle: 0xffdfb0, brow: 0x884622 },
  { fur: 0xd9cbbb, dark: 0x877967, light: 0xfff0d8, muzzle: 0xffefcf, brow: 0xb8a998 },
  { fur: 0x858786, dark: 0x272c32, light: 0xe8e0c5, muzzle: 0xf0edde, brow: 0xe7ddc6 }
]

function furMaterial() {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float glancing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      vec3 rim = mix(vec3(0.018,0.109,0.13),vec3(0.27,0.101,0.019),smoothstep(-0.4,0.7,normal.x));
      outgoingLight += rim * pow(max(0.0, glancing), 3.0) * (0.55 + normal.y * 0.33);
      #include <opaque_fragment>
    `)
  }
  return material
}

function coatColor(palette, index, x, y) {
  const color = palette.fur.clone()
  const a = Math.abs(x)
  const cheek = Math.exp(-((a - 0.49) ** 2) * 11 - ((y + 0.23) ** 2) * 48)
  const ridge = Math.exp(-x * x * 75 - ((y + 0.13) ** 2) * 6)
  const eye = Math.exp(-((a - 0.43) ** 2) * 20 - ((y - 0.02) ** 2) * 50)
  const stripe = Math.pow(0.5 + 0.5 * Math.cos(31 * a - 5.5 * y), 6) * clamp((y - 0.1) * 4, 0, 1)
  const bars = Math.pow(0.5 + 0.5 * Math.sin(y * 31 - a * 9 + 2), 5) * clamp((a - 0.5) * 2.8, 0, 1)
  color.lerp(palette.brow, 0.3 * clamp(y * 2, 0, 1))
  color.lerp(palette.light, 0.37 * cheek + 0.19 * ridge)
  color.lerp(palette.dark, clamp(eye * 0.89 + (bars + stripe) * (index === 2 ? 0.14 : 0.85), 0, 1))
  color.lerp(palette.muzzle, clamp((-y - Math.abs(x) * 0.52 - 0.29) * 4.7, 0, 1) * (index ? 0.9 : 0.58))
  // Soft shadow from the felt brim.
  return color.multiplyScalar(1 - clamp((y - 0.02) * 1.42, 0, 0.82))
}

export function makeFur(head, index) {
  const palette = Object.fromEntries(Object.entries(coats[index]).map(([k, v]) => [k, new T.Color(v)]))
  const material = furMaterial()
  const geometry = new T.SphereGeometry(1, 100, 70)
  const positions = geometry.getAttribute('position')
  const colors = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const p = skull(x, y, z)
    positions.setXYZ(i, p.x, p.y, p.z)
    colors.push(...coatColor(palette, index, x, y).toArray())
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  mesh(head, geometry, material)

  const random = seeded(237 + index)
  const hairs = [], normals = [], shades = []
  for (let i = 0; i < 23000; i++) {
    const a = (random() - 0.5) * 3.65
    const y = random() * 1.6 - 0.98
    const r = Math.sqrt(1 - y * y)
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    const start = skull(x, y, z)
    const side = Math.sign(x)
    const n = vec(x, y, z).normalize()
    const cheek = Math.max(0, Math.abs(x) - 0.65) * (1 - Math.abs(y + 0.3))
    const direction = vec(x * 1.6 + (random() - 0.5) * 0.21,
      Math.tanh((y + 0.018) * 8) - 0.35 + random() * 0.5, -0.2)
    direction.addScaledVector(n, -direction.dot(n)).normalize()
    direction.x += side * cheek * 2
    direction.addScaledVector(n, 0.21 + random() * 0.34).normalize()
    const width = vec(direction.y, -direction.x, 0).normalize().multiplyScalar(0.002 + random() * 0.006)
    const len = (0.032 + random() * 0.08) * (0.52 + Math.abs(x) * 0.5 + cheek * 2.8)
    const tip = start.clone().addScaledVector(direction, len)
    const col = coatColor(palette, index, x, y).multiplyScalar(0.74 + random() ** 2 * 0.94)
    hairs.push(...start.clone().sub(width).toArray(), ...start.add(width).toArray(), ...tip.toArray())
    for (let j = 0; j < 3; j++) {
      normals.push(...n.toArray())
      shades.push(...col.toArray())
    }
  }
  const strands = new T.BufferGeometry()
  strands.setAttribute('position', new T.Float32BufferAttribute(hairs, 3))
  strands.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  strands.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  mesh(head, strands, material)
}

// Hand-painted radial striations inside a curved, almond-shaped cornea.
// The glints are shop window and banker's lamp reflections.
export function irisTexture(index) {
  return painted(512, 256, (ctx, w, h) => {
    const random = seeded(93)
    const c = [
      ['#663205', '#ffbb37', '#ffdc7c', '#a3490a'],
      ['#144333', '#79d8a1', '#c8ffb6', '#1c6450'],
      ['#4b2f10', '#b8a15b', '#fde699', '#79591d'],
      ['#164637', '#83f2ae', '#bdf58e', '#226649']
    ][index]
    ctx.translate(w / 2, h / 2)
    const g = ctx.createRadialGradient(0, 0, 24, 0, 0, 260)
    g.addColorStop(0, c[0])
    g.addColorStop(0.21, c[1])
    g.addColorStop(0.5, c[2])
    g.addColorStop(0.88, c[3])
    g.addColorStop(1, '#1b0e04')
    ctx.fillStyle = g
    ctx.fillRect(-256, -128, w, h)
    for (let i = 0; i < 1200; i++) {
      ctx.save()
      ctx.rotate(random() * TAU)
      ctx.beginPath()
      ctx.lineWidth = 0.4 + random() * 2
      ctx.strokeStyle = random() < 0.5 ? '#40240939' : '#fffad854'
      ctx.moveTo(20 + random() * 160, 0)
      ctx.lineTo(155 + random() * 120, 1 + random() * 8)
      ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = '#080a08'
    ctx.beginPath()
    ctx.moveTo(0, -198)
    ctx.bezierCurveTo(90, -84, 80, 62, 0, 188)
    ctx.bezierCurveTo(-82, 64, -90, -91, 0, -198)
    ctx.fill()
    const shade = ctx.createLinearGradient(0, -128, 0, 100)
    shade.addColorStop(0, '#0d0805ef')
    shade.addColorStop(0.48, '#1d0e0738')
    shade.addColorStop(1, '#1c100400')
    ctx.fillStyle = shade
    ctx.fillRect(-256, -128, w, h)
    ctx.fillStyle = '#ffffe8f5'
    ctx.beginPath()
    ctx.ellipse(44, -23, 17, 14, -0.3, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#d9faff9c'
    ctx.fillRect(-139, -27, 41, 12)
    ctx.fillRect(-93, -27, 14, 12)
    ctx.fillStyle = '#fff5cfcc'
    ctx.beginPath()
    ctx.arc(85, 3, 6, 0, TAU)
    ctx.fill()
  })
}

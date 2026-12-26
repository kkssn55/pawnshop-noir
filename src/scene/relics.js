import * as T from 'three'
import { cutStone } from './goods.js'
import {
  TAU, group, mesh, surface, metal, painted, box, ring, lathe, cylinder, oval, rod, thread, batch, plaque
} from './craft.js'

function finishes() {
  return {
    gold: metal(0xfad078, 0.247, { envMapIntensity: 1.34 }),
    brass: metal(0xc38638, 0.355),
    bronze: metal(0x6a3817, 0.39),
    obsidian: surface(0x152732, 0.21, 0.53),
    ruby: metal(0xb30e2f, 0.214, { emissive: 0x460209 }),
    lacquer: surface(0x144447, 0.308, 0.21)
  }
}

function inlay() {
  return painted(768, 384, (ctx, w, h) => {
    ctx.fillStyle = '#133c3a'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#cca35d'
    ctx.lineWidth = 3.8
    for (let i = 9; i < 39; i += 12) ctx.strokeRect(i, i, w - i * 2, h - i * 2)
    ctx.translate(w / 2, h / 2)
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.scale(s, 1)
      for (let i = 0; i < 16; i++) {
        ctx.beginPath()
        ctx.ellipse(176, 0, 127, 24 + 18 * Math.cos(i), i * Math.PI / 16, 0, TAU)
        ctx.stroke()
      }
      ctx.fillStyle = '#d8a255'
      ctx.beginPath()
      ctx.moveTo(176, -60)
      ctx.lineTo(194, 0)
      ctx.lineTo(176, 60)
      ctx.lineTo(158, 0)
      ctx.fill()
      ctx.restore()
    }
  })
}

function jewel(parent, finish, x, y, z, w, h, d) {
  const stone = mesh(parent, new T.OctahedronGeometry(1, 1), finish, x, y, z)
  stone.scale.set(w, h, d)
  stone.rotation.z = Math.PI / 8
  return stone
}

export function makeCasket() {
  const root = new T.Group()
  const { gold, brass, bronze, obsidian, ruby, lacquer } = finishes()
  const texture = inlay()
  const art = surface(0xffffff, 0.37, 0.38, { map: texture, bumpMap: texture, bumpScale: 0.006 })
  box(root, lacquer, 0, -0.213, 0, 2.16, 0.846, 1.22, 0.071)
  box(root, bronze, 0, 0.216, 0, 2.207, 0.077, 1.247, 0.036)
  box(root, obsidian, 0, 0.401, 0, 2.204, 0.338, 1.256, 0.041)
  box(root, lacquer, 0, 0.601, 0, 2.037, 0.166, 1.119, 0.077)
  box(root, brass, 0, 0.681, 0, 1.901, 0.041, 0.981, 0.019)
  box(root, art, 0, 0.704, 0, 1.824, 0.021, 0.915)
  for (const [y, t, mat] of [[-0.625, 0.085, brass], [-0.555, 0.035, gold], [0.152, 0.043, gold],
    [0.188, 0.038, brass], [0.277, 0.038, gold], [0.533, 0.038, brass], [0.572, 0.03, gold]]) {
    box(root, mat, 0, y, 0, 2.265, t, 1.288, 0.016)
  }
  for (const s of [-1, 1]) {
    box(root, art, 0, -0.185, s * 0.611, 1.985, 0.626, 0.015)
    for (const x of [-0.79, -0.478, -0.156, 0.156, 0.478, 0.79]) {
      const tile = box(root, brass, x, 0.401, s * 0.633, 0.122, 0.122, 0.026)
      tile.rotation.z = Math.PI / 4
      oval(root, gold, x, 0.401, s * 0.651, 0.046, 0.046, 0.023, 12)
    }
    for (const z of [-1, 1]) {
      const corner = group(root, s * 1.028, 0, z * 0.574)
      cylinder(corner, gold, 0, -0.214, 0, 0.081, 0.081, 0.768, 12)
      for (const h of [-0.51, -0.433, 0.058, 0.116, 0.353, 0.455]) {
        cylinder(corner, brass, 0, h, 0, 0.099, 0.099, 0.046, 16)
      }
      cylinder(corner, gold, 0, 0.401, 0, 0.076, 0.076, 0.234, 16)
      oval(corner, brass, -s * 0.08, -0.702, -z * 0.094, 0.112, 0.113, 0.112, 18)
      batch(corner)
    }
    // Hinges, rings and inlaid sunbursts.
    box(root, brass, 0.772 * s, 0.156, -0.654, 0.256, 0.421, 0.047, 0.023)
    rod(root, gold, [s * 0.605, 0.226, -0.701], [s * 0.923, 0.226, -0.701], 0.059)
    box(root, art, s * 1.082, -0.184, 0, 0.02, 0.6, 0.977)
    ring(root, brass, s * 1.165, -0.209, 0, 0.202, 0.033).rotation.y = Math.PI / 2
    oval(root, gold, 1.146 * s, -0.033, 0, 0.093, 0.103, 0.093)
    const rim = ring(root, gold, s * 0.441, 0.732, 0, 0.076, 0.019, 20)
    rim.rotation.x = Math.PI / 2
    jewel(root, ruby, s * 0.441, 0.731, 0, 0.064, 0.045, 0.064)
  }
  const lock = group(root, 0, 0.153, 0.651)
  plaque(lock, brass, [[-0.229, 0.231], [0.229, 0.231], [0.165, -0.271], [0, -0.426],
    [-0.165, -0.271]], 0.068, 0.037)
  ring(lock, gold, 0, 0.115, 0.122, 0.156, 0.029)
  jewel(lock, ruby, 0, 0.115, 0.13, 0.142, 0.139, 0.082)
  oval(lock, bronze, 0, -0.149, 0.115, 0.057, 0.051, 0.012)
  plaque(lock, bronze, [[0, -0.145], [0.044, -0.262], [-0.044, -0.262]], 0.011).position.z = 0.109
  batch(lock)
  return batch(root)
}

export function makeChalice() {
  const root = new T.Group()
  const { gold, brass, bronze, obsidian, ruby } = finishes()
  lathe(root, obsidian, [[0, -1.14], [0.611, -1.14], [0.625, -1.083], [0.51, -0.99], [0.29, -0.913],
    [0.127, -0.826], [0.119, -0.44], [0.225, -0.31], [0.341, -0.258], [0.36, -0.2], [0, -0.148]])
  lathe(root, brass, [[0, -0.293], [0.281, -0.286], [0.413, -0.211], [0.63, 0.032],
    [0.651, 0.15], [0.65, 0.53], [0.674, 0.842], [0.765, 1.014], [0.746, 1.084],
    [0.67, 1.07], [0.64, 0.896], [0.501, 0.218], [0.325, -0.027], [0, -0.065]], 0, 0, 0, 88)
  lathe(root, obsidian, [[0.637, 0.071], [0.672, 0.151], [0.675, 0.79], [0.694, 0.86]])
  lathe(root, bronze, [[0.651, 0.903], [0.481, 0.163], [0, -0.047]])
  for (const [y, r, t] of [[-1.115, 0.611, 0.036], [-1.032, 0.557, 0.041], [-0.962, 0.447, 0.021],
    [-0.84, 0.187, 0.055], [-0.745, 0.155, 0.016], [-0.582, 0.157, 0.053], [-0.355, 0.204, 0.044],
    [-0.225, 0.371, 0.039], [0.091, 0.626, 0.043], [0.163, 0.673, 0.032],
    [0.764, 0.681, 0.024], [0.84, 0.691, 0.039], [0.973, 0.741, 0.021], [1.065, 0.747, 0.046]]) {
    ring(root, gold, 0, y, 0, r, t).rotation.x = Math.PI / 2
  }
  oval(root, ruby, 0, -0.573, 0, 0.201, 0.137, 0.201)
  for (let i = 0; i < 24; i++) {
    const angle = i * TAU / 24
    const x = Math.sin(angle), z = Math.cos(angle)
    const leaf = oval(root, i % 2 ? gold : brass, x * 0.514, -0.065, z * 0.514,
      0.068, 0.216, 0.054, 14)
    leaf.rotation.order = 'YXZ'
    leaf.rotation.set(0.672, angle, 0, 'YXZ')
    jewel(root, i % 3 ? gold : ruby, x * 0.714, 0.907, z * 0.714, 0.042, 0.045, 0.042)
    oval(root, gold, x * 0.49, -0.991, z * 0.49, 0.032, 0.029, 0.033, 10)
    if (i % 2 === 0) {
      const a = angle + TAU / 12
      const mid = angle + TAU / 24
      thread(root, brass, [[x * 0.678, 0.746, z * 0.678],
        [Math.sin(mid) * 0.689, 0.256, Math.cos(mid) * 0.689],
        [Math.sin(a) * 0.678, 0.746, Math.cos(a) * 0.678]], 0.014)
      jewel(root, gold, Math.sin(mid) * 0.688, 0.29, Math.cos(mid) * 0.688, 0.032, 0.082, 0.033)
    }
  }
  for (const s of [-1, 1]) {
    thread(root, gold, [[0.634 * s, 0.198, 0], [0.972 * s, 0.46, 0], [1.098 * s, 0.824, 0],
      [1.003 * s, 1.014, 0], [0.861 * s, 1.006, 0], [0.822 * s, 0.847, 0], [s * 0.676, 0.746, 0]], 0.065, 42, 12)
    ring(root, brass, s * 0.882, 0.723, 0, 0.136, 0.028)
    jewel(root, ruby, s * 0.865, 0.756, 0, 0.086, 0.124, 0.069)
    const bezel = ring(root, gold, 0, 0.488, s * 0.702, 0.167, 0.024)
    bezel.scale.y = 1.35
    if (s === 1) {
      const ruby = cutStone()
      ruby.position.set(0, 0.49, 0.727)
      ruby.rotation.x = Math.PI / 2
      ruby.scale.set(0.15, 0.17, 0.204)
      root.add(ruby)
    }
    else oval(root, brass, 0, 0.49, -0.707, 0.165, 0.218, 0.017)
  }
  cylinder(root, brass, 0, -1.147, 0, 0.5, 0.496, 0.018)
  ring(root, gold, 0, -1.151, 0, 0.453, 0.028).rotation.x = Math.PI / 2
  return batch(root)
}

import * as T from 'three'
import {
  clamp, group, vec, mesh, oval, surface, metal, unlit, painted, ring, rod, lathe, box, cylinder,
  halo, batch, seeded, TAU
} from './craft.js'

function woodgrain() {
  return painted(1536, 768, (ctx, w, h) => {
    const random = seeded(44)
    ctx.fillStyle = '#733a21'
    ctx.fillRect(0, 0, w, h)
    const pixels = ctx.getImageData(0, 0, w, h)
    const { data } = pixels
    for (let y = 0; y < h; y++) {
      const strip = Math.floor(y / 128)
      for (let x = 0; x < w; x++) {
        const line = y % 128
        const wave = y + Math.sin(x * 0.013 + strip * 3) * Math.sin(y * 0.09) * 4 + 1.3 * Math.sin(y * 0.1 + x * 0.046)
        const grain = Math.sin(wave * 4.1) + Math.sin(wave * 1.3) * Math.sin(x * 0.015 + y * 0.07)
        const n = (random() - 0.5) * 29 + 9 * grain + Math.sin(wave * 0.4) * 11 + Math.sin(wave * 0.06) * 9
        const k = 4 * (w * y + x)
        const seam = line < 2 ? 0.34 : line === 3 ? 1.5 : 1
        data[k] = (114 + n) * seam
        data[k + 1] = (59 + n * 0.77) * seam
        data[k + 2] = (31 + n * 0.53) * seam
      }
    }
    ctx.putImageData(pixels, 0, 0)
    for (let i = 0; i < 3500; i++) {
      const x = random() * w, y = random() * h
      ctx.strokeStyle = random() > 0.62 ? '#edc17d45' : '#2306023d'
      ctx.lineWidth = 0.3 + random() * 1.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + random() * 130, y + random() * 3 + (i < 300 ? (random() - 0.5) * 60 : 0))
      ctx.stroke()
    }
  })
}

function leather() {
  return painted(1024, 896, (ctx, w, h) => {
    const random = seeded(63)
    const pixels = ctx.createImageData(w, h)
    const { data } = pixels
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = (x + y * w) * 4
        const n = 24 * random() + 4 * Math.sin(x / 5) * Math.sin(y / 6) + Math.sin(y * 2) * 4
        data[k] = 10 + n
        data[k + 1] = 36 + n
        data[k + 2] = 35 + n
        data[k + 3] = 255
      }
    }
    ctx.putImageData(pixels, 0, 0)
    ctx.strokeStyle = '#0e0c09'
    ctx.lineWidth = 22
    ctx.strokeRect(0, 0, w, h)
    ctx.strokeStyle = '#a97e43'
    ctx.lineWidth = 3
    ctx.strokeRect(40, 40, w - 80, h - 80)
    ctx.lineWidth = 1.5
    ctx.strokeRect(48, 48, w - 96, h - 96)
    ctx.strokeStyle = '#cdac71'
    ctx.setLineDash([7, 5])
    ctx.strokeRect(20, 20, w - 40, h - 40)
    ctx.setLineDash([])
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      ctx.save()
      ctx.translate(sx === 1 ? 40 : w - 40, sy === 1 ? 40 : h - 40)
      ctx.scale(sx, sy)
      ctx.strokeStyle = '#b98d51'
      for (const t of [0, 10]) {
        ctx.beginPath()
        ctx.moveTo(0, 160 - t)
        ctx.lineTo(35, 125 - t)
        ctx.lineTo(35, 35)
        ctx.lineTo(125 - t, 35)
        ctx.lineTo(160 - t, 0)
        ctx.stroke()
      }
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = '#bb9452'
      ctx.beginPath()
      ctx.moveTo(5, 0)
      ctx.lineTo(55, -10)
      ctx.lineTo(104, 0)
      ctx.lineTo(55, 10)
      ctx.fill()
      ctx.restore()
    }
    ctx.translate(w / 2, h / 2)
    ctx.strokeStyle = '#93794866'
    for (const radius of [303, 312, 332]) {
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, TAU)
      ctx.stroke()
    }
    for (let i = 0; i < 120; i++) {
      ctx.rotate(TAU / 120)
      ctx.fillStyle = '#b99b5c55'
      ctx.fillRect(-1, 312, 2, i % 5 === 4 ? 20 : 9)
    }
  })
}

export function makeDesk(parent) {
  const desk = group(parent)
  desk.rotation.x = 0.455
  const board = surface(0xffeee0, 0.55, 0.09, { map: woodgrain(), envMapIntensity: 0.21 })
  board.bumpMap = board.map
  board.bumpScale = 0.014
  const counter = mesh(desk, new T.PlaneGeometry(1, 15), board, 0, 0, 7.5)
  counter.rotation.x = -Math.PI / 2
  const rail = box(desk, surface(0x442317, 0.5), 0, 0, 0.045, 1, 0.18, 0.23, 0.08)
  const trim = box(desk, metal(0xb28d52), 0, 0.092, 0.115, 1, 0.012, 0.026)
  const pad = group(desk, 0, 0.056, 5.92)
  const hide = leather()
  box(pad, surface(0x271914), 0, -0.02, 0, 8.2, 0.092, 8.6, 0.045)
  const mat = mesh(pad, new T.PlaneGeometry(8.18, 8.57),
    surface(0xffffff, 0.85, 0.015, { map: hide, bumpMap: hide, bumpScale: 0.018, envMapIntensity: 0.18 }), 0, 0.033, 0)
  mat.rotation.x = -Math.PI / 2
  pad.rotation.y = -0.046

  const clutter = group(desk, 0, 0, 1.4)
  const brass = metal(0xc79043)
  const bronze = metal(0x654020, 0.45)
  const dark = surface(0x201512, 0.5)
  const coins = group(clutter, 1, 0, 0.7)
  const rng = seeded(123)
  for (const [x, z, count] of [[0, 0, 6], [-0.58, 0.3, 3], [-0.74, 0.93, 1], [0.28, 0.66, 2], [-1.33, 0.7, 1]]) {
    for (let i = 0; i < count; i++) {
      const cx = x + (rng() - 0.5) * 0.056
      cylinder(coins, i % 2 ? bronze : brass, cx, i * 0.069 + 0.032, z, 0.256, 0.256, 0.061, 24)
      ring(coins, brass, cx, i * 0.069 + 0.067, z, 0.22, 0.012, 24, 5).rotation.x = Math.PI / 2
    }
    cylinder(coins, brass, x, count * 0.069, z, 0.087, 0.091, 0.022, 5)
  }
  batch(coins)
  const shadow = halo(clutter, 0.7, 0.012, 1, 3.4, 2.4, 0x0f0100, 0.93)
  shadow.rotation.x = -Math.PI / 2

  // Heavy brass service bell standing at the left edge of the counter.
  const bell = group(desk, 0, 0, 1.43)
  lathe(bell, dark, [[0, 0], [0.69, 0], [0.7, 0.1], [0.65, 0.17], [0.54, 0.2], [0, 0.21]])
  lathe(bell, brass, [[0, 0.2], [0.6, 0.2], [0.62, 0.24], [0.6, 0.29], [0.55, 0.32], [0.52, 0.44],
    [0.46, 0.54], [0.34, 0.64], [0.21, 0.68], [0.1, 0.7], [0, 0.7]])
  cylinder(bell, bronze, 0, 0.76, 0, 0.05, 0.04, 0.14)
  oval(bell, brass, 0, 0.84, 0, 0.14, 0.055, 0.14)
  ring(bell, bronze, 0, 0.31, 0, 0.565, 0.018).rotation.x = Math.PI / 2
  halo(bell, -0.08, 0.013, 0.055, 2.4, 2.15, 0x050300, 1).rotation.x = -Math.PI / 2

  const pool = new T.PointLight(0xffbf69, 26, 12, 2)
  desk.add(pool)
  // Raised mahogany & dark-emerald velvet appraisal plinth cushion for crisp relic grounding in HD mode
  const plinth = group(desk)
  box(plinth, surface(0x2a160e, 0.52, 0.06), 0, 0.055, 0, 2.75, 0.09, 1.85, 0.03)
  box(plinth, metal(0xb88c46, 0.28), 0, 0.098, 0, 2.58, 0.025, 1.68)
  box(plinth, surface(0x112b26, 0.92, 0.02), 0, 0.122, 0, 2.46, 0.042, 1.56, 0.02)
  // Low velvet jeweler's bolster bar at the back of the cushion cradling angled watches & relics
  box(plinth, surface(0x15352f, 0.94, 0.01), 0, 0.165, -0.24, 1.48, 0.065, 0.24, 0.025)
  box(plinth, metal(0xc29349, 0.3), 0, 0.155, -0.37, 1.54, 0.04, 0.04)
  plinth.visible = false

  const shadowPad = halo(desk, 0, 0.105, 5.12, 4.1, 2.7, 0x080402, 0.93)
  shadowPad.rotation.x = -Math.PI / 2
  const contactCore = halo(desk, 0, 0.148, 0.0, 2.05, 1.25, 0x020100, 0.98)
  contactCore.rotation.x = -Math.PI / 2
  contactCore.visible = false
  const reflection = halo(desk, 0, 0.112, 4.65, 5.6, 5, 0xffb43d, 0.23, true)
  reflection.rotation.x = -Math.PI / 2
  const uvColor = new T.Color(0x8950ff)
  const warm = new T.Color(0xffbe64)
  let hdMode = false
  let lastLayout = [16, -0.853, 0, 1, false]
  let counterTop = -2.0
  const applyLayout = () => {
    const [w, y, x, factor, compact] = lastLayout
    if (hdMode) {
      desk.rotation.x = 0
      desk.position.set(0, counterTop, 0)
      counter.visible = rail.visible = trim.visible = clutter.visible = bell.visible = false
      plinth.visible = contactCore.visible = true
      const zPad = 0.0
      pad.position.set(x, 0.032, zPad)
      const px = clamp(w * (compact ? 0.052 : 0.031), 0.36, 0.56)
      pad.scale.set(px, 0.65, compact ? 0.23 : 0.22)
      plinth.position.set(x, 0, zPad)
      plinth.scale.set(compact ? 0.82 : 1.0, 1, compact ? 0.84 : 1.0)
      pool.position.set(x + 0.85, 3.85, 2.25)
      reflection.position.set(x, 0.147, zPad + 0.04)
      shadowPad.position.set(x, 0.146, zPad + 0.02)
      contactCore.position.set(x, 0.149, zPad + 0.04)
      shadowPad.scale.set(factor * 0.68, factor * 0.48, 1)
      contactCore.scale.set(factor * 0.96, factor * 0.74, 1)
      reflection.scale.setScalar(factor * 0.64)
    } else {
      desk.rotation.x = 0.38
      desk.position.set(0, y - 0.35, -1.2)
      counter.visible = rail.visible = trim.visible = clutter.visible = bell.visible = true
      plinth.visible = contactCore.visible = false
      counter.scale.x = rail.scale.x = trim.scale.x = w * 1.32
      pad.position.set(x, 0.056, compact ? 5.8 : 5.62)
      pad.scale.set(Math.min(1.14, w * (compact ? 0.112 : 0.057)), 1, 1)
      clutter.position.x = x + (compact ? w * 0.35 : pad.scale.x * 4.7)
      clutter.scale.setScalar(factor * (compact ? 0.57 : 1))
      bell.position.x = -w * 0.421
      bell.scale.setScalar(factor * (compact ? 0.65 : 1))
      pool.position.set(x + 0.9, 3.25, 3.8)
      reflection.position.x = shadowPad.position.x = x
      reflection.position.y = 0.112
      reflection.position.z = 4.65
      shadowPad.position.y = 0.105
      shadowPad.scale.setScalar(factor)
      shadowPad.position.z = compact ? 6.8 : 5.25
      reflection.scale.setScalar(factor)
    }
  }
  return {
    setHD(active, topY = -2.0) {
      hdMode = active
      counterTop = topY
      applyLayout()
    },
    layout(w, y, x, factor, compact) {
      lastLayout = [w, y, x, factor, compact]
      applyLayout()
    },
    update(uv, lift, contactX, footprint = 1) {
      pool.color.copy(warm).lerp(uvColor, uv)
      pool.intensity = (hdMode ? 20 : 26) - uv * 12
      reflection.material.color.copy(pool.color)
      if (hdMode) {
        if (contactX !== undefined) {
          contactCore.position.x = contactX
          shadowPad.position.x = contactX
        }
        const spread = (0.72 + (1 - lift) * 0.55) * footprint
        contactCore.scale.set(spread * 0.95, spread * 0.72, 1)
        contactCore.material.opacity = (0.22 + lift * 0.74) * (1 - uv * 0.12)
        shadowPad.material.opacity = 0.38 + lift * 0.48
      } else {
        shadowPad.material.opacity = 0.95 - lift * 0.34
      }
    }
  }
}

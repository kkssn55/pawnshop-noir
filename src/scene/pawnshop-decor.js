import * as T from 'three'
import {
  batch, box, cylinder, disc, group, halo, lathe, mesh, metal, oval,
  painted, ring, rod, seeded, surface, unlit, TAU
} from './craft.js'
import { cutStone } from './goods.js'

// Pre-build deterministic procedural textures at Counter creation time so
// WebGL context-loss recovery (pictures.js) tracks and repaints them cleanly.
export function createDecorTextures() {
  const clockDial = painted(256, 256, ctx => {
    ctx.fillStyle = '#efe3c6'
    ctx.beginPath()
    ctx.arc(128, 128, 120, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#3a2214'
    ctx.lineWidth = 8
    ctx.stroke()
    ctx.strokeStyle = '#7a5534'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(128, 128, 104, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = '#24150c'
    ctx.font = 'bold 24px serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU - Math.PI / 2
      ctx.fillText(numerals[i], 128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84)
    }
    // 10:10 noir clock hands
    ctx.strokeStyle = '#1b0f08'
    ctx.lineCap = 'round'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(128, 128)
    ctx.lineTo(82, 98)
    ctx.stroke()
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(128, 128)
    ctx.lineTo(182, 90)
    ctx.stroke()
    ctx.fillStyle = '#8b5e2b'
    ctx.beginPath()
    ctx.arc(128, 128, 7, 0, TAU)
    ctx.fill()
  })

  const licenseDoc = painted(256, 192, ctx => {
    ctx.fillStyle = '#e7d7b4'
    ctx.fillRect(0, 0, 256, 192)
    ctx.strokeStyle = '#5c3b1e'
    ctx.lineWidth = 8
    ctx.strokeRect(10, 10, 236, 172)
    ctx.strokeStyle = '#9c7338'
    ctx.lineWidth = 2
    ctx.strokeRect(18, 18, 220, 156)
    ctx.fillStyle = '#2a1a0e'
    ctx.textAlign = 'center'
    ctx.font = 'bold 17px serif'
    ctx.fillText('MUNICIPAL LICENSE', 128, 42)
    ctx.font = 'bold 24px serif'
    ctx.fillText('PAWNBROKER', 128, 72)
    ctx.font = '13px monospace'
    ctx.fillText('HARBOR PRECINCT · NO. 1938', 128, 98)
    ctx.fillStyle = '#543c26'
    for (let y = 116; y <= 144; y += 9) ctx.fillRect(42, y, 172, 3)
    // Crimson wax municipal seal
    ctx.fillStyle = '#8f1d1d'
    ctx.beginPath()
    ctx.arc(194, 144, 18, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#d8a648'
    ctx.lineWidth = 2
    ctx.stroke()
  })

  const noirPoster = painted(192, 256, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#18242a')
    g.addColorStop(0.55, '#2b1c17')
    g.addColorStop(1, '#120d0c')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 192, 256)
    ctx.strokeStyle = '#d4a359'
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, 172, 236)
    ctx.fillStyle = '#e0b05c'
    ctx.textAlign = 'center'
    ctx.font = 'bold 20px serif'
    ctx.fillText('PIER NINE', 96, 42)
    ctx.fillStyle = '#c94a38'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText('MIDNIGHT QUARTET', 96, 66)
    // Stylized brass saxophone / spotlight silhouette
    ctx.fillStyle = '#e8c47a44'
    ctx.beginPath()
    ctx.moveTo(96, 80)
    ctx.lineTo(36, 212)
    ctx.lineTo(156, 212)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#e2b15b'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(96, 152, 28, 0.2, 2.9)
    ctx.stroke()
    ctx.fillStyle = '#d9c6a3'
    ctx.font = '12px monospace'
    ctx.fillText('LOANS · GOLD · WATCHES', 96, 228)
  })

  const noticeBoard = painted(192, 256, ctx => {
    ctx.fillStyle = '#dfd0b2'
    ctx.fillRect(0, 0, 192, 256)
    ctx.strokeStyle = '#332116'
    ctx.lineWidth = 6
    ctx.strokeRect(8, 8, 176, 240)
    ctx.fillStyle = '#7a1c18'
    ctx.textAlign = 'center'
    ctx.font = 'bold 22px serif'
    ctx.fillText('NOTICE', 96, 40)
    ctx.fillStyle = '#261911'
    ctx.font = 'bold 13px monospace'
    ctx.fillText('STOLEN PROPERTY', 96, 64)
    ctx.fillText('LEDGER REQUIRED', 96, 82)
    for (let y = 104; y <= 214; y += 14) {
      ctx.fillStyle = y % 28 === 0 ? '#3a2619' : '#6a513a'
      ctx.fillRect(26, y, 140, 4)
    }
  })

  const rainGlass = painted(256, 256, ctx => {
    const rng = seeded(904)
    const g = ctx.createLinearGradient(0, 0, 256, 256)
    g.addColorStop(0, '#72f5dc26')
    g.addColorStop(0.45, '#1b3a3e14')
    g.addColorStop(1, '#4ce8d02e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = '#bffcf044'
    for (let i = 0; i < 85; i++) {
      const x = rng() * 256
      const y = rng() * 230
      const len = 10 + rng() * 32
      ctx.lineWidth = 0.7 + rng() * 1.4
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - len * 0.16, y + len)
      ctx.stroke()
    }
    ctx.fillStyle = '#d9fff866'
    for (let i = 0; i < 110; i++) {
      ctx.beginPath()
      ctx.arc(rng() * 256, rng() * 256, 0.8 + rng() * 1.8, 0, TAU)
      ctx.fill()
    }
  })

  return { clockDial, licenseDoc, noirPoster, noticeBoard, rainGlass }
}

// Build a miniature pawnshop treasure kit (watches, gems, coins, spectacles,
// camera, lighter, chalice, keys, rings) for inside glass showcases & cabinets.
function populateTreasureRow(parent, mats, width = 3.2, seed = 41) {
  const rng = seeded(seed)
  const items = group(parent)

  // 1. Velvet ring & watch pads
  box(items, mats.velvet, -width * 0.34, 0.025, 0.02, width * 0.24, 0.05, 0.56, 0.015)
  box(items, mats.velvet, 0, 0.025, 0.02, width * 0.26, 0.05, 0.58, 0.015)
  box(items, mats.velvet, width * 0.34, 0.025, 0.02, width * 0.24, 0.05, 0.56, 0.015)

  // 2. Miniature gold & silver pocket watches + chains on left velvet pad
  for (const [dx, dz, mat] of [[-0.2, 0.05, mats.gold], [0.16, -0.04, mats.silver]]) {
    const wx = -width * 0.34 + dx
    cylinder(items, mat, wx, 0.075, dz, 0.15, 0.15, 0.038, 24)
    cylinder(items, mats.ivory, wx, 0.096, dz, 0.12, 0.12, 0.008, 20)
    ring(items, mat, wx, 0.08, dz - 0.17, 0.04, 0.008, 16, 6).rotation.x = Math.PI / 2
  }

  // 3. Wire-rimmed vintage brass spectacles (안경) beside watches
  const gx = -width * 0.16, gz = 0.22
  ring(items, mats.brass, gx - 0.09, 0.06, gz, 0.068, 0.009, 18, 6).rotation.x = -Math.PI / 2 + 0.18
  ring(items, mats.brass, gx + 0.09, 0.06, gz, 0.068, 0.009, 18, 6).rotation.x = -Math.PI / 2 + 0.18
  rod(items, mats.brass, [gx - 0.02, 0.065, gz], [gx + 0.02, 0.065, gz], 0.007)
  rod(items, mats.brass, [gx - 0.155, 0.065, gz], [gx - 0.17, 0.06, gz - 0.22], 0.006)
  rod(items, mats.brass, [gx + 0.155, 0.065, gz], [gx + 0.17, 0.06, gz - 0.22], 0.006)

  // 4. Center pad: faceted gemstones (diamond, ruby, emerald, sapphire) + signet rings on cones
  const gemSpecs = [
    [-0.22, 0.08, 0xe8f9ff, 0.095],
    [-0.06, -0.06, 0xf02446, 0.088],
    [0.10, 0.09, 0x22e596, 0.092],
    [0.24, -0.04, 0x3b88ff, 0.085]
  ]
  for (const [dx, dz, col, s] of gemSpecs) {
    const gem = cutStone(col)
    gem.scale.set(s, s * 0.82, s)
    gem.position.set(dx, 0.11, dz)
    gem.rotation.set(0.25, rng() * 2, -0.15)
    items.add(gem)
  }
  for (const rx of [-0.14, 0.16]) {
    cylinder(items, mats.darkWood, rx, 0.09, -0.17, 0.015, 0.05, 0.11, 14)
    ring(items, mats.gold, rx, 0.095, -0.17, 0.042, 0.011, 16, 6).rotation.x = 1.15
  }

  // 5. Right pad: miniature rangefinder camera, engraved brass lighter, stacked coins & skeleton keys
  const cx = width * 0.30
  box(items, mats.ebony, cx - 0.12, 0.13, -0.05, 0.34, 0.2, 0.14, 0.02)
  box(items, mats.silver, cx - 0.12, 0.22, -0.05, 0.345, 0.045, 0.145)
  cylinder(items, mats.silver, cx - 0.12, 0.125, 0.05, 0.075, 0.082, 0.09, 18).rotation.x = Math.PI / 2
  // Brass petrol lighter
  box(items, mats.gold, cx + 0.19, 0.13, -0.02, 0.14, 0.2, 0.065, 0.015)
  // Stacks of gold & silver coins
  for (const [sx, sz, n, m] of [[width * 0.18, 0.21, 5, mats.gold], [width * 0.28, 0.24, 3, mats.silver]]) {
    for (let i = 0; i < n; i++) {
      cylinder(items, m, sx, 0.055 + i * 0.018, sz, 0.052, 0.052, 0.015, 16)
    }
  }
  // Skeleton keys
  for (const [kx, rot] of [[width * 0.42, 0.35], [width * 0.46, -0.22]]) {
    ring(items, mats.brass, kx, 0.062, 0.12, 0.036, 0.008, 14, 6).rotation.x = Math.PI / 2
    rod(items, mats.brass, [kx, 0.062, 0.155], [kx + Math.sin(rot) * 0.16, 0.062, 0.155 + Math.cos(rot) * 0.16], 0.008)
  }

  return batch(items)
}

function makeFramedPicture(parent, mats, tex, w, h) {
  const frame = group(parent)
  box(frame, mats.mahogany, 0, 0, 0, w + 0.22, h + 0.22, 0.09, 0.02)
  box(frame, mats.brass, 0, 0, 0.025, w + 0.08, h + 0.08, 0.06)
  mesh(frame, new T.PlaneGeometry(w, h), surface(0xffffff, 0.55, 0.04, { map: tex }), 0, 0, 0.058)
  return frame
}

function makeWallClock(parent, mats, clockDial) {
  const clock = group(parent)
  // Octagonal / regulator mahogany case + pendulum box
  box(clock, mats.mahogany, 0, -0.68, 0, 0.86, 1.35, 0.22, 0.04)
  box(clock, mats.darkWood, 0, -0.75, 0.03, 0.62, 0.96, 0.18)
  // Brass pendulum rod & bob behind clear glass aperture
  rod(clock, mats.brass, [0, -0.25, 0.13], [0.06, -0.96, 0.13], 0.016)
  cylinder(clock, mats.gold, 0.07, -1.0, 0.14, 0.16, 0.16, 0.04, 24).rotation.x = Math.PI / 2
  // Upper round dial bezel
  cylinder(clock, mats.mahogany, 0, 0.18, 0.04, 0.62, 0.66, 0.24, 28).rotation.x = Math.PI / 2
  ring(clock, mats.brass, 0, 0.18, 0.16, 0.55, 0.038, 32, 8)
  mesh(clock, new T.CircleGeometry(0.53, 32), surface(0xffffff, 0.48, 0.02, { map: clockDial }), 0, 0.18, 0.165)
  // Top pediment finial
  box(clock, mats.mahogany, 0, 0.88, 0.02, 0.92, 0.16, 0.24, 0.03)
  oval(clock, mats.brass, 0, 1.04, 0.04, 0.07, 0.11, 0.07, 16)
  return batch(clock)
}

function makeHangingGuitar(parent, mats) {
  const g = group(parent)
  // Wall peg mount
  box(g, mats.mahogany, 0, 1.08, -0.05, 0.26, 0.32, 0.08, 0.02)
  rod(g, mats.brass, [0, 1.08, -0.02], [0, 1.08, 0.16], 0.022)
  // Acoustic parlor guitar body (figure-8 bouts)
  cylinder(g, mats.amberWood, 0, -0.18, 0.09, 0.42, 0.42, 0.16, 24).rotation.x = Math.PI / 2
  cylinder(g, mats.amberWood, 0, -0.62, 0.09, 0.56, 0.56, 0.17, 28).rotation.x = Math.PI / 2
  cylinder(g, mats.ebony, 0, -0.34, 0.18, 0.16, 0.16, 0.02, 20).rotation.x = Math.PI / 2
  ring(g, mats.ivory, 0, -0.34, 0.185, 0.175, 0.014, 24, 6)
  box(g, mats.darkWood, 0, -0.72, 0.185, 0.32, 0.07, 0.03)
  // Neck & headstock
  box(g, mats.darkWood, 0, 0.48, 0.10, 0.13, 1.05, 0.07)
  box(g, mats.mahogany, 0, 1.12, 0.09, 0.18, 0.30, 0.06, 0.015)
  return batch(g)
}

function makeHangingSatchel(parent, mats) {
  const s = group(parent)
  box(s, mats.mahogany, 0, 0.72, -0.04, 0.22, 0.22, 0.07, 0.015)
  cylinder(s, mats.brass, 0, 0.72, 0.04, 0.03, 0.03, 0.12, 12).rotation.x = Math.PI / 2
  // Leather shoulder strap hanging from peg
  rod(s, mats.leatherBrown, [-0.34, 0.05, 0.08], [0, 0.72, 0.07], 0.024)
  rod(s, mats.leatherBrown, [0.34, 0.05, 0.08], [0, 0.72, 0.07], 0.024)
  // Doctor/broker leather satchel body + brass clasps
  box(s, mats.leatherBrown, 0, -0.14, 0.12, 0.88, 0.62, 0.28, 0.06)
  box(s, mats.darkWood, 0, 0.04, 0.14, 0.90, 0.24, 0.29, 0.05)
  box(s, mats.brass, -0.24, -0.08, 0.27, 0.06, 0.16, 0.04)
  box(s, mats.brass, 0.24, -0.08, 0.27, 0.06, 0.16, 0.04)
  return batch(s)
}

function makeStockedWallShelf(parent, mats, length = 3.6, seed = 77) {
  const rng = seeded(seed)
  const sh = group(parent)
  // Plank + 2 carved corbel brackets underneath so shelf never floats
  box(sh, mats.mahogany, 0, 0, 0.34, length, 0.11, 0.68, 0.02)
  for (const bx of [-length * 0.36, length * 0.36]) {
    box(sh, mats.darkWood, bx, -0.24, 0.16, 0.12, 0.42, 0.32, 0.02)
    rod(sh, mats.darkWood, [bx, -0.38, 0.08], [bx, -0.04, 0.52], 0.045)
  }
  // Stacked pawn boxes, brass canisters, and amber/emerald apothecary bottles
  box(sh, mats.leatherBrown, -length * 0.30, 0.22, 0.32, 0.76, 0.32, 0.46, 0.02)
  box(sh, mats.brass, -length * 0.30, 0.22, 0.56, 0.12, 0.08, 0.03)
  box(sh, mats.amberWood, -length * 0.28, 0.49, 0.30, 0.58, 0.22, 0.38, 0.02)

  const bottleMats = [mats.amberGlass, mats.emeraldGlass, mats.cobaltGlass, mats.brass]
  for (let i = 0; i < 5; i++) {
    const x = -0.25 + i * 0.34 + (rng() - 0.5) * 0.05
    const h = 0.36 + rng() * 0.24
    const r = 0.085 + rng() * 0.035
    const bm = bottleMats[i % bottleMats.length]
    cylinder(sh, bm, x, 0.055 + h / 2, 0.34, r * 0.92, r, h, 16)
    cylinder(sh, bm, x, 0.055 + h + 0.07, 0.34, r * 0.36, r * 0.42, 0.14, 12)
    cylinder(sh, mats.ivory, x, 0.055 + h + 0.15, 0.34, r * 0.38, r * 0.32, 0.05, 12)
  }
  return batch(sh)
}

function makeWallSconce(parent, mats) {
  const sc = group(parent)
  disc(sc, mats.brass, 0, 0, 0.03, 0.18, 0.05, 20)
  rod(sc, mats.brass, [0, -0.04, 0.04], [0, -0.04, 0.32], 0.028)
  rod(sc, mats.brass, [0, -0.04, 0.32], [0, 0.16, 0.32], 0.026)
  // Warm amber frosted glass tulip shade
  cylinder(sc, mats.warmShade, 0, 0.28, 0.32, 0.19, 0.09, 0.28, 18)
  halo(sc, 0, 0.28, 0.36, 1.35, 1.35, 0xffbe6b, 0.26, true)
  return sc
}

export function buildArchitecturalDecor(hdGroup, textures, { floorY, ceilingY, counterTopY }) {
  const decor = group(hdGroup)
  decor.name = 'pawnshop-architectural-decor'

  const mats = {
    mahogany: surface(0x361d13, 0.58, 0.06),
    darkWood: surface(0x22130d, 0.72, 0.04),
    amberWood: surface(0x6e3b1e, 0.48, 0.07),
    ceilingPlank: surface(0x1b120e, 0.85, 0.03),
    emeraldWall: surface(0x122724, 0.84, 0.03),
    leatherBrown: surface(0x4a2918, 0.66, 0.05),
    velvet: surface(0x471019, 0.9, 0.02),
    ebony: surface(0x18171a, 0.38, 0.22),
    ivory: surface(0xefe4c8, 0.45, 0.02),
    gold: metal(0xebc067, 0.23),
    brass: metal(0xc59347, 0.3),
    silver: metal(0xd3dce2, 0.22),
    ventIron: metal(0x4d5659, 0.48),
    amberGlass: surface(0xb86b1e, 0.16, 0.12, { envMapIntensity: 1.6 }),
    emeraldGlass: surface(0x197256, 0.16, 0.12, { envMapIntensity: 1.6 }),
    cobaltGlass: surface(0x1e4b8a, 0.16, 0.12, { envMapIntensity: 1.6 }),
    warmShade: unlit(0xffcf86),
    clearGlass: surface(0x9ee8dc, 0.08, 0.15, {
      transparent: true, opacity: 0.085, depthWrite: false, envMapIntensity: 1.4
    })
  }

  // 1. Coffered timber ceiling, mahogany cross-beams, crown moldings & corner pilasters.
  const arch = group(decor)
  const plank = mesh(arch, new T.PlaneGeometry(25.2, 34), mats.ceilingPlank, 0, ceilingY, 5.5)
  plank.rotation.x = Math.PI / 2

  for (const bz of [-8.75, -4.4, 0.0, 4.4, 8.8, 13.4, 18.0]) {
    box(arch, mats.mahogany, 0, ceilingY - 0.22, bz, 23.6, 0.44, 0.48)
    box(arch, mats.brass, 0, ceilingY - 0.45, bz, 23.5, 0.04, 0.18)
    // Carved wall corbels supporting each cross-beam
    for (const sx of [-1, 1]) {
      box(arch, mats.darkWood, sx * 11.15, ceilingY - 0.62, bz, 0.55, 0.42, 0.42)
    }
  }
  // Longitudinal side crown moldings & baseboards sealing wall-panel tops
  for (const sx of [-1, 1]) {
    box(arch, mats.mahogany, sx * 11.35, ceilingY - 0.26, 5.5, 0.55, 0.56, 32)
    box(arch, mats.darkWood, sx * 11.42, ceilingY - 0.62, 5.5, 0.36, 0.22, 32)
    // Back corner pilasters sealing back-to-side wall seams
    box(arch, mats.mahogany, sx * 11.35, (floorY + ceilingY) / 2, -8.85, 0.68, ceilingY - floorY, 0.68)
  }
  // Back wall crown molding & upper header sealing above the storefront window & door
  box(arch, mats.mahogany, 0, ceilingY - 0.26, -8.88, 23.4, 0.56, 0.52)

  // 2. Interior Storefront Window Frame (NO indoor awning! Clean mahogany mullions, blinds & wet glass).
  // Window opening spans x = [-1.35 .. +5.85], y = [-2.05 .. +4.55] at z = -9.02.
  const winLeft = -1.35, winRight = 5.85, winW = winRight - winLeft, winCx = (winLeft + winRight) / 2
  const winBottom = -2.05, winTop = 4.55, winH = winTop - winBottom, winCy = (winBottom + winTop) / 2
  const wz = -9.02

  // Upper transom solid emerald wall above window (y = 4.55 .. ceilingY) + wainscoting apron below sill (floorY .. -2.05)
  box(arch, mats.emeraldWall, winCx, (winTop + ceilingY) / 2, wz - 0.08, winW + 0.6, ceilingY - winTop, 0.36)
  box(arch, mats.darkWood, winCx, (floorY + winBottom) / 2, wz - 0.06, winW + 0.6, winBottom - floorY, 0.42)
  // Deep interior mahogany window sill, top header & vertical jambs/mullions
  box(arch, mats.mahogany, winCx, winBottom, wz + 0.12, winW + 0.48, 0.22, 0.56, 0.03)
  box(arch, mats.mahogany, winCx, winTop, wz + 0.06, winW + 0.48, 0.28, 0.44, 0.03)
  for (const mx of [winLeft, winLeft + winW * 0.33, winLeft + winW * 0.67, winRight]) {
    const outer = mx === winLeft || mx === winRight
    box(arch, mats.mahogany, mx, winCy, wz + 0.02, outer ? 0.28 : 0.14, winH + 0.1, outer ? 0.38 : 0.24)
  }
  // Transom horizontal bar + partially raised Venetian blind slats at top of window
  box(arch, mats.mahogany, winCx, 2.95, wz + 0.02, winW, 0.14, 0.24)
  for (let i = 0; i < 9; i++) {
    const by = 4.38 - i * 0.15
    const slat = box(arch, mats.amberWood, winCx, by, wz + 0.10, winW - 0.32, 0.035, 0.14)
    slat.rotation.x = 0.38
  }
  batch(arch)

  // Rain-streaked interior window glass + cool cyan neon wet-sill reflection
  const glassMat = unlit(0xbffcf2, {
    map: textures.rainGlass, transparent: true, opacity: 0.24, depthWrite: false
  })
  mesh(decor, new T.PlaneGeometry(winW - 0.2, winH - 0.2), glassMat, winCx, winCy, wz + 0.01)
  const sillSheen = halo(decor, winCx, winBottom + 0.13, wz + 0.22, winW * 0.9, 0.48, 0x3bf5d4, 0.34, true)
  sillSheen.rotation.x = -Math.PI / 2

  // 3. Ceiling Pendant Downrods & Canopy Roses (anchoring hd_ceiling_lamp without overlapping top HUD)
  for (const [lx, lz] of [[-0.15, -2.4], [0.15, 7.2], [0.15, 14.6]]) {
    cylinder(decor, mats.brass, lx, ceilingY - 0.08, lz, 0.24, 0.32, 0.14, 20)
    rod(decor, mats.brass, [lx, ceilingY - 0.12, lz], [lx, ceilingY - 0.85, lz], 0.032)
    halo(decor, lx, ceilingY - 1.45, lz, 2.0, 1.3, 0xffc878, 0.22, true)
  }

  // 4. Industrial Aged-Metal Ventilation Duct & Brass Louvered Grilles along upper right cornice
  const vent = group(decor)
  box(vent, mats.ventIron, 10.65, ceilingY - 0.92, 4.5, 0.78, 0.62, 24.5, 0.04)
  for (const gz of [-4.2, 2.4, 9.0, 14.8]) {
    box(vent, mats.brass, 10.24, ceilingY - 0.92, gz, 0.06, 0.44, 1.15)
    for (let s = -2; s <= 2; s++) {
      box(vent, mats.ebony, 10.20, ceilingY - 0.92 + s * 0.07, gz, 0.03, 0.03, 0.98)
    }
  }
  batch(vent)

  // 5. Wall Fixtures & Pawnshop Memorabilia (filling left, right & back walls)
  // Back wall regulator pendulum clock between left curio shelf and window
  const wallClock = makeWallClock(decor, mats, textures.clockDial)
  wallClock.position.set(-2.15, 2.45, -8.82)

  // Municipal Pawnbroker License beside entrance door / back right
  const license = makeFramedPicture(decor, mats, textures.licenseDoc, 1.45, 1.08)
  license.position.set(6.48, 1.95, -8.82)

  // Left corridor wall: Noir jazz poster, framed notice, hanging acoustic guitar, stocked bottle/box shelf
  const posterL = makeFramedPicture(decor, mats, textures.noirPoster, 1.55, 2.05)
  posterL.position.set(-11.22, 1.55, 0.45)
  posterL.rotation.y = Math.PI / 2

  const guitarL = makeHangingGuitar(decor, mats)
  guitarL.position.set(-11.18, 1.55, 6.85)
  guitarL.rotation.y = Math.PI / 2

  const noticeL = makeFramedPicture(decor, mats, textures.noticeBoard, 1.35, 1.78)
  noticeL.position.set(-11.22, 1.65, 9.65)
  noticeL.rotation.y = Math.PI / 2

  const shelfL = makeStockedWallShelf(decor, mats, 3.4, 51)
  shelfL.position.set(-11.25, 0.65, 13.2)
  shelfL.rotation.y = Math.PI / 2

  // Right corridor wall: Stocked pawn shelf, hanging leather satchel, framed license/poster & notice
  const shelfR1 = makeStockedWallShelf(decor, mats, 3.5, 83)
  shelfR1.position.set(11.25, 1.25, -2.4)
  shelfR1.rotation.y = -Math.PI / 2

  const satchelR = makeHangingSatchel(decor, mats)
  satchelR.position.set(11.18, 1.35, 6.95)
  satchelR.rotation.y = -Math.PI / 2

  const posterR = makeFramedPicture(decor, mats, textures.noirPoster, 1.5, 1.98)
  posterR.position.set(11.22, 1.65, 9.55)
  posterR.rotation.y = -Math.PI / 2

  const shelfR2 = makeStockedWallShelf(decor, mats, 3.4, 119)
  shelfR2.position.set(11.25, 0.55, 13.1)
  shelfR2.rotation.y = -Math.PI / 2

  // Warm brass wall sconces illuminating both side walls
  for (const sz of [-4.5, 2.2, 8.4, 14.4]) {
    const sl = makeWallSconce(decor, mats)
    sl.position.set(-11.25, 2.85, sz)
    sl.rotation.y = Math.PI / 2
    const sr = makeWallSconce(decor, mats)
    sr.position.set(11.25, 2.85, sz)
    sr.rotation.y = -Math.PI / 2
  }

  // Indoor brass umbrella stand beside the entrance door (replaces outdoor hd_rain_props)
  const stand = group(decor, 9.65, floorY, -7.25)
  cylinder(stand, mats.brass, 0, 0.65, 0, 0.34, 0.28, 1.3, 18)
  ring(stand, mats.gold, 0, 1.3, 0, 0.35, 0.025, 20, 6).rotation.x = Math.PI / 2
  for (const [ux, uz, rx, rz] of [[-0.08, 0.04, 0.14, -0.1], [0.1, -0.05, -0.12, 0.14]]) {
    rod(stand, mats.ebony, [ux, 0.2, uz], [ux + rz * 1.4, 1.85, uz + rx * 1.4], 0.038, 0.018)
    ring(stand, mats.amberWood, ux + rz * 1.5, 1.92, uz + rx * 1.5, 0.08, 0.02, 12, 6)
  }
  batch(stand)

  // 6. Counter Interior Back-Apron + Stocked Front Glass Showcase Treasures
  // hd_counter is 15.6 wide × 3.95 tall × 3.55 deep at (0, floorY, -0.05), counterTopY = floorY + 3.95 = -2.00.
  // Its hollow front glass showcase shelf sits at ~56.5% height (y = floorY + 2.24 = -3.71).
  const showcaseY = floorY + 2.26
  // Solid dark mahogany interior backboard behind the glass display bay so visitor torso cutoffs never show through
  box(decor, mats.darkWood, 0, counterTopY - 1.35, -0.78, 13.8, 2.55, 0.18)
  // Full-width burgundy velvet display liner + two rich rows of pawned treasures inside the glass bay
  box(decor, mats.velvet, 0, showcaseY, 0.26, 12.6, 0.06, 1.15)
  for (const [tx, scale, seed] of [[-3.85, 1.12, 17], [0, 1.18, 29], [3.85, 1.12, 43]]) {
    const tray = populateTreasureRow(decor, mats, 3.1, seed)
    tray.position.set(tx, showcaseY + 0.03, 0.34)
    tray.scale.setScalar(scale)
  }
  // Subtle warm interior showcase strip glow + non-obscuring front glass specular plane
  halo(decor, 0, counterTopY - 0.55, 0.52, 11.5, 1.25, 0xffcc7a, 0.18, true)
  mesh(decor, new T.PlaneGeometry(12.8, 1.22), mats.clearGlass, 0, showcaseY + 0.62, 1.04)

  // 7. Stocked Multi-Tier Vitrine Inserts on Both Curio Cabinets (hd_back_shelf)
  const buildCabinetVitrine = (cx, cz, ry, seedBase) => {
    const cab = group(decor, cx, floorY, cz)
    cab.rotation.y = ry
    for (const [tier, ty] of [1.55, 2.95, 4.35, 5.72].entries()) {
      box(cab, mats.darkWood, 0, ty, 0.92, 3.85, 0.09, 0.48)
      const row = populateTreasureRow(cab, mats, 3.2, seedBase + tier * 13)
      row.position.set(0, ty + 0.045, 0.94)
      row.scale.setScalar(0.86)
      // Upright hero silhouettes per shelf (golden chalice, jewel casket, brass candlestick, bottles)
      const tall = group(cab, 0, ty + 0.05, 0.92)
      // Golden chalice
      cylinder(tall, mats.gold, -1.15, 0.06, 0, 0.14, 0.17, 0.06, 16)
      cylinder(tall, mats.gold, -1.15, 0.22, 0, 0.04, 0.05, 0.26, 12)
      cylinder(tall, mats.gold, -1.15, 0.42, 0, 0.19, 0.08, 0.22, 18)
      // Ornate mahogany & brass jewel casket
      box(tall, mats.amberWood, -0.15, 0.15, 0, 0.52, 0.26, 0.30, 0.02)
      box(tall, mats.gold, -0.15, 0.16, 0.155, 0.12, 0.10, 0.02)
      // Emerald & amber apothecary bottles + brass trophy/candlestick
      cylinder(tall, tier % 2 ? mats.emeraldGlass : mats.amberGlass, 0.62, 0.22, 0, 0.11, 0.12, 0.38, 14)
      cylinder(tall, mats.ivory, 0.62, 0.45, 0, 0.045, 0.04, 0.08, 10)
      cylinder(tall, mats.brass, 1.22, 0.24, 0, 0.05, 0.15, 0.44, 14)
      oval(tall, mats.gold, 1.22, 0.50, 0, 0.11, 0.14, 0.11, 14)
      batch(tall)
    }
    // Slim brass cabinet door frame & clear non-obscuring glass front
    box(cab, mats.mahogany, -1.96, 3.8, 1.14, 0.12, 5.8, 0.08)
    box(cab, mats.mahogany, 1.96, 3.8, 1.14, 0.12, 5.8, 0.08)
    box(cab, mats.brass, 0, 3.8, 1.15, 0.05, 5.7, 0.05)
    mesh(cab, new T.PlaneGeometry(3.82, 5.65), mats.clearGlass, 0, 3.8, 1.16)
    halo(cab, 0, 4.1, 1.05, 3.6, 4.8, 0xffc472, 0.15, true)
  }
  buildCabinetVitrine(-7.75, -8.05, 0.06, 201)
  buildCabinetVitrine(-10.55, 3.65, Math.PI / 2, 307)

  // 8. Clean Countertop Pawnshop Details (replacing disembodied hd_hand_closeup):
  // Pawn ticket pad, brass fountain pen, brass service bell & coin dishes on the counter top.
  const counterTopItems = group(decor)
  // Pawn ticket pad + brass pen at (-2.05, counterTopY, 0.58)
  box(counterTopItems, mats.darkWood, -2.05, counterTopY + 0.025, 0.58, 0.82, 0.04, 0.58, 0.01)
  box(counterTopItems, mats.ivory, -2.05, counterTopY + 0.052, 0.58, 0.72, 0.022, 0.48)
  rod(counterTopItems, mats.gold, [-2.28, counterTopY + 0.08, 0.44], [-1.76, counterTopY + 0.08, 0.68], 0.018, 0.008)
  // Brass counter service bell on left counter wing
  lathe(counterTopItems, mats.ebony, [[0, 0], [0.24, 0], [0.25, 0.04], [0.2, 0.07], [0, 0.08]], -4.85, counterTopY, 0.46, 24)
  lathe(counterTopItems, mats.gold, [[0, 0.07], [0.21, 0.07], [0.2, 0.16], [0.14, 0.23], [0.04, 0.26], [0, 0.26]], -4.85, counterTopY, 0.46, 24)
  cylinder(counterTopItems, mats.brass, -4.85, counterTopY + 0.28, 0.46, 0.025, 0.02, 0.05, 12)
  batch(counterTopItems)

  return { decor, counterTopItems }
}

import * as T from 'three'
import {
  TAU, group, vec, surface, metal, painted, box, disc, oval, ring, cylinder, plaque, seeded, batch
} from './craft.js'

function circle(ctx, radius, width, color) {
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, TAU)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}

function ticks(ctx, count, radius, minor, major, color) {
  ctx.fillStyle = color
  for (let i = 0; i < count; i++) {
    const long = i % 5 === 0
    ctx.fillRect(long ? -2.8 : -1.5, -radius, long ? 5.6 : 3, long ? major : minor)
    ctx.rotate(TAU / count)
  }
}

function dialTexture() {
  return painted(1024, 1024, (ctx, w, h) => {
    const rng = seeded(991)
    ctx.translate(w / 2, h / 2)
    const ivory = ctx.createRadialGradient(-54, -78, 56, 0, 0, 512)
    for (const [p, c] of [[0, '#fdeaca'], [0.51, '#f4dab0'], [0.57, '#c4a469'],
      [0.59, '#f1d4a1'], [0.75, '#fceac2'], [0.92, '#ebca91'], [1, '#6a421d']]) ivory.addColorStop(p, c)
    ctx.fillStyle = ivory
    ctx.fillRect(-512, -512, w, h)
    // Fine engine-turning marks cut into the inner chapter ring.
    for (let i = 0; i < 185; i++) {
      ctx.strokeStyle = '#78552c38'
      ctx.beginPath()
      ctx.ellipse(0, -134, 70, 143, 0.274, 0, TAU)
      ctx.stroke()
      ctx.rotate(TAU / 185)
    }
    for (let i = 0; i < 33000; i++) {
      ctx.fillStyle = rng() < 0.45 ? '#8753252c' : '#ffecc564'
      ctx.fillRect(rng() * w - 512, rng() * h - 512, rng() * 4.5, rng() * 3.7)
    }
    for (const [r, size] of [[494, 3], [474, 4], [446, 3], [439, 1], [316, 2], [304, 4], [299, 2], [281, 3]]) {
      circle(ctx, r, size, '#49301c')
    }
    ticks(ctx, 60, 474, 27, 34, '#27180f')
    ctx.font = 'bold 105px "Times New Roman", serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    for (const numeral of ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']) {
      ctx.save()
      ctx.scale(0.77, 1)
      ctx.fillStyle = '#2b1a13'
      ctx.fillText(numeral, 0, -375)
      ctx.restore()
      ctx.fillRect(-5, -469, 10, 21)
      ctx.rotate(TAU / 12)
    }
    ctx.fillStyle = '#392518'
    ctx.font = 'bold 35px "Times New Roman", serif'
    ctx.fillText('NOCTURNE', 0, -144)
    ctx.font = '21px "Times New Roman", serif'
    ctx.fillText('G E N È V E', 0, -105)
    ctx.font = '42px serif'
    ctx.fillText('✦', 0, -201)
    ctx.translate(0, 183)
    ctx.fillStyle = '#bea16b'
    ctx.beginPath()
    ctx.arc(0, 0, 112, 0, TAU)
    ctx.fill()
    circle(ctx, 109, 4, '#382614')
    circle(ctx, 103, 3, '#ffe6b8')
    circle(ctx, 82, 159 / 160, '#31231a')
    ticks(ctx, 60, 102, 12, 21, '#31221a')
    ctx.font = 'bold 28px serif'
    for (const n of ['60', '15', '30', '45']) {
      ctx.fillText(n, 0, -59)
      ctx.rotate(Math.PI / 2)
    }
    ctx.rotate(-0.903)
    ctx.fillStyle = '#7d160e'
    ctx.fillRect(-3, -91, 6, 120)
    ctx.beginPath()
    ctx.arc(0, 0, 9, 0, TAU)
    ctx.fill()
  })
}

function rearTexture() {
  return painted(1024, 1024, ctx => {
    ctx.translate(512, 512)
    const gradient = ctx.createRadialGradient(-158, -241, 0, 0, 0, 510)
    gradient.addColorStop(0, '#fff2c7')
    gradient.addColorStop(1, '#b27632')
    ctx.fillStyle = gradient
    ctx.fillRect(-512, -512, 1024, 1024)
    for (let i = 0; i < 160; i++) {
      ctx.beginPath()
      ctx.ellipse(0, -223, 117, 236, -0.1, 0, TAU)
      ctx.lineWidth = 1.25
      ctx.strokeStyle = i % 2 === 0 ? '#5e2b0c' : '#fff3a4'
      ctx.stroke()
      ctx.rotate(TAU / 160)
    }
    for (const r of [470, 457, 440, 242, 226]) circle(ctx, r, 5, '#653112')
    ctx.fillStyle = '#ce9d4f'
    ctx.beginPath()
    ctx.arc(0, 0, 222, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#72390f'
    ctx.lineWidth = 7
    ctx.beginPath()
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 66 : i % 4 ? 131 : 194
      ctx.lineTo(Math.sin(TAU * i / 16) * r, -Math.cos(TAU * i / 16) * r)
    }
    ctx.closePath()
    ctx.stroke()
    circle(ctx, 43, 4, '#653112')
    ctx.fillRect(-275, 208, 550, 112)
    ctx.strokeRect(-275, 208, 550, 112)
    ctx.fillStyle = '#2e1a10'
    ctx.textAlign = 'center'
    ctx.font = 'bold 58px "Times New Roman", serif'
    ctx.fillText('N°  1 8 4 7  ·  1 7', 0, 284)
    // Deep gouges across the stamped digits.
    const random = seeded(58)
    for (let i = 0; i < 39; i++) {
      const x = random() * 340 - 186, y = 256 + random() * 31
      ctx.beginPath()
      ctx.moveTo(x - 83, y - 7 - 33 * random())
      ctx.lineTo(x + 128, y + 33 * random())
      ctx.strokeStyle = i % 3 === 0 ? '#391d08ed' : '#ffe3a3db'
      ctx.lineWidth = random() * 6 + 2
      ctx.stroke()
    }
  })
}

function hand(parent, dark, gold, length, width, angle) {
  const p = group(parent)
  p.rotation.z = -angle
  const shaft = length * 0.6
  const w = width
  const hairpin = [[0, length], [w * 0.6, length * 0.83], [w * 0.21, length * 0.86],
    [w * 0.18, shaft + w * 0.49], [-w * 0.18, shaft + w * 0.49],
    [-w * 0.21, length * 0.86], [-w * 0.6, length * 0.83]]
  plaque(p, dark, hairpin, 0.009, 0.002)
  ring(p, dark, 0, shaft, 0.005, w * 0.69, w * 0.166, 36)
  ring(p, gold, 0, shaft, 0.01, w * 0.49, 0.004, 24)
  plaque(p, dark, [[-w * 0.45, -0.059], [w * 0.45, -0.059], [w * 0.24, shaft - w * 0.66],
    [-w * 0.24, shaft - w * 0.66]], 0.009, 0.002)
  batch(p)
  return p
}

export function makeWatch() {
  const root = new T.Group()
  const gold = metal(0xffbe51, 0.223, { envMapIntensity: 1.78 })
  const bevel = metal(0xffdc84, 0.199, { envMapIntensity: 1.88 })
  const tarnish = metal(0x8d4c17, 0.38)
  const ebony = surface(0x171513, 0.42, 0.23)
  const red = metal(0x941a0a, 0.25)
  disc(root, tarnish, 0, 0, 0, 0.987, 0.208)
  ring(root, gold, 0, 0, 0, 0.903, 0.106, 94, 14)
  for (let i = 0; i < 120; i++) {
    const angle = TAU * i / 120
    const x = Math.sin(angle), y = Math.cos(angle)
    const knurl = box(root, gold, 0.995 * x, 0.995 * y, 0, 0.018, 0.039, 0.116)
    knurl.rotation.z = -angle
    oval(root, bevel, 0.935 * x, 0.935 * y, 0.137, 0.017, 0.017, 0.015, 6)
  }
  for (const s of [-1, 1]) {
    for (const [r, t, z, mat] of [[0.966, 0.034, 0.089, gold], [0.921, 0.039, 0.112, tarnish],
      [0.902, 0.018, 0.138, bevel], [0.872, 0.033, 0.142, gold], [0.844, 0.01, 0.149, ebony],
      [0.833, 0.012, 0.14, bevel]]) {
      ring(root, mat, 0, 0, z * s, r, t, 92, 7)
    }
  }
  const face = surface(0xffffff, 0.72, 0.035, { map: dialTexture(), envMapIntensity: 0.19 })
  disc(root, face, 0, 0, 0.117, 0.847, 0.012).rotateY(Math.PI / 2)
  const pattern = rearTexture()
  const rear = metal(0xffffff, 0.38, { map: pattern, bumpMap: pattern, bumpScale: 0.005, envMapIntensity: 1.6 })
  const back = disc(root, rear, 0, 0, -0.122, 0.849, 0.018)
  back.rotation.x = -Math.PI / 2
  back.rotation.y = -Math.PI / 2
  for (const side of [-1, 1]) {
    for (const y of [-0.475, 0.475]) {
      disc(root, gold, 0.569 * side, y, -0.134, 0.04, 0.014, 24)
      box(root, tarnish, 0.569 * side, y, -0.143, 0.065, 0.008, 0.005).rotation.z = side * 0.81
    }
  }
  // The hands are frozen at the time of the break-in.
  hand(root, ebony, bevel, 0.484, 0.066, TAU * (10 + 10 / 60) / 12).position.z = 0.134
  hand(root, ebony, bevel, 0.712, 0.048, TAU * 10 / 60).position.z = 0.153
  disc(root, ebony, 0, 0, 0.165, 0.068, 0.026)
  ring(root, gold, 0, 0, 0.182, 0.049, 0.012)
  oval(root, red, 0, 0, 0.189, 0.038, 0.038, 0.024)

  // Bow, milled crown and fluted stem.
  cylinder(root, gold, 0, 1.011, 0, 0.078, 0.142, 0.136)
  ring(root, gold, 0, 1.217, 0, 0.189, 0.042).scale.set(1.16, 1.03, 1)
  cylinder(root, tarnish, 0, 1.106, 0, 0.091, 0.106, 0.212)
  oval(root, gold, 0, 1.162, 0, 0.119, 0.093, 0.119)
  for (let i = 0; i < 8; i++) {
    const r = i > 5 ? 0.082 : 0.124 - Math.abs(i - 2.5) * 0.006
    cylinder(root, i % 2 ? bevel : gold, 0, 1.111 + i * 0.019, 0, r, r, 0.012, 32)
  }
  batch(root)
  return root
}

// The loose links stay on the counter. A second run follows the rotating
// bow, curving behind the watch so it never covers the dial or the evidence.
export function makeChain() {
  const root = new T.Group()
  const gold = metal(0xe9a343, 0.29, { envMapIntensity: 1.39 })
  const link = new T.TorusGeometry(0.039, 0.0116, 5, 12)
  const form = new T.Object3D()
  const axis = vec(1, 0, 0)
  form.scale.x = 1.35

  function run(curve) {
    const links = new T.InstancedMesh(link, gold, 78)
    links.frustumCulled = false
    root.add(links)
    return () => {
      curve.updateArcLengths()
      const n = Math.min(77, Math.ceil(curve.getLength() / 0.063))
      for (let i = 0; i <= n; i++) {
        curve.getPointAt(i / n, form.position)
        form.quaternion.setFromUnitVectors(axis, curve.getTangentAt(i / n))
        form.rotateX(i % 2 ? 0.67 : -0.68)
        form.updateMatrix()
        links.setMatrixAt(i, form.matrix)
      }
      links.count = n + 1
      links.instanceMatrix.needsUpdate = true
    }
  }

  const end = vec(-0.81, -0.33, -0.32)
  const bed = new T.CatmullRomCurve3([
    end, vec(-1.16, -0.52, -0.5), vec(-1.27, -0.845, -0.4),
    vec(-1.217, -1.102, -0.38), vec(-1.39, -1.35, -0.35), vec(-1.681, -1.301, -0.29),
    vec(-1.723, -1.142, -0.34), vec(-1.502, -1.036, -0.46), vec(-1.16, -1.094, -0.65),
    vec(-0.52, -1.237, -0.7), vec(-0.16, -1.212, -0.61)
  ])
  run(bed)()
  ring(root, gold, -0.132, -1.22, -0.6, 0.065, 0.016)
  const curve = new T.CubicBezierCurve3(vec(), vec(), vec(), end)
  curve.arcLengthDivisions = 60
  const drape = run(curve)
  const last = new T.Quaternion(0, 0, 0, 0)
  return {
    root,
    update(rotation) {
      if (last.equals(rotation)) return
      last.copy(rotation)
      curve.v0.set(-0.173, 1.344, 0).applyQuaternion(rotation)
      curve.v1.copy(curve.v0).add(vec(-0.466, -0.123, -0.337))
      curve.v2.set(-1.047, 0.38 * curve.v0.y, -0.858)
      drape()
    }
  }
}

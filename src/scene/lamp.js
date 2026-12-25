import * as T from 'three'
import { group, mesh, surface, metal, unlit, cylinder, rod, oval, ring, lathe, halo, painted, seeded, batch } from './craft.js'

export function makeLamp(parent) {
  const lamp = group(parent)
  const body = group(lamp)
  const shade = group(body)
  shade.rotation.z = -0.46
  shade.rotation.x = -0.33
  const brass = metal(0xcd9144, 0.32)
  const dark = metal(0x553320, 0.37)
  const enamel = surface(0x153c35, 0.26, 0.47)
  const ivory = unlit(0xffc766)
  const light = unlit(0xfff4bc)
  const profile = [
    [1.18, -0.04], [1.16, 0.06], [1.015, 0.18], [0.91, 0.36], [0.78, 0.61],
    [0.68, 0.74], [0.52, 0.86], [0.38, 0.901], [0.16, 0.93], [0.03, 0.93]
  ]
  lathe(shade, enamel, profile)
  ivory.side = T.BackSide
  lathe(shade, ivory, profile.map(([r, y]) => [r * 0.995, y - 0.02]))
  for (const [r, h, t] of [[1.18, -0.04, 0.045], [1.16, 0.05, 0.019], [0.71, 0.71, 0.026], [0.325, 0.919, 0.048]]) {
    ring(shade, brass, 0, h, 0, r, t).rotation.x = Math.PI / 2
  }
  oval(shade, light, 0, 0.055, 0, 0.45, 0.29, 0.45)
  cylinder(shade, brass, 0, 1.079, 0, 0.195, 0.277, 0.28)
  for (let i = 0; i < 6; i++) cylinder(shade, dark, 0, 1 + 0.041 * i, 0, 0.24, 0.24, 0.019)
  lathe(body, dark, [[0,-4.01],[0.74,-4.01],[0.768,-3.94],[0.674,-3.852],[0.35,-3.79],[0.13,-3.697],[0.004,-3.69]],1.97,0,-0.78)
  ring(body, brass,1.97,-3.913,-0.78,0.724,0.041).rotation.x = Math.PI / 2
  const elbow = [2.37, 1.43, -0.9]
  for (const y of [-0.075, 0.075]) {
    rod(body, brass, [0.55, 1.2 + y, -0.4], [2.37, 1.43 + y, -0.9], 0.052)
    rod(body, brass, [2.37, 1.43 + y, -0.9], [1.96 + y, -3.87, -0.95], 0.09)
  }
  for (const [x, y, z] of [[0.55, 1.2, -0.4], elbow]) {
    oval(body, dark, x, y, z, 0.23, 0.23, 0.12)
    ring(body, brass, x, y, z + 0.076, 0.166, 0.033)
    oval(body, brass, x, y, z + 0.121, 0.094, 0.094, 0.034)
  }
  const chain = group(shade, 0.84, -0.035, 0.12)
  chain.rotation.set(0.31, 0, 0.47)
  for (let i = 0; i < 18; i++) oval(chain, brass, 0, -i * 0.066, 0, 0.033, 0.036, 0.033, 8)
  oval(chain, brass, 0, -1.28, 0, 0.089, 0.16, 0.089)
  batch(chain)
  const glow = halo(shade, 0, -0.15, 0.26, 4.28, 2.05, 0xffbc58, 0.53, true)

  const shaftTexture = painted(256, 512, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, '#ffffffa8')
    g.addColorStop(0.18, '#ffffff65')
    g.addColorStop(0.86, '#ffffff17')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 512)
    ctx.globalCompositeOperation = 'destination-in'
    for (let y = 0; y < 512; y++) {
      const d = 39 + y * 0.18
      const fade = ctx.createLinearGradient(128 - d, 0, 128 + d, 0)
      fade.addColorStop(0, 'transparent')
      fade.addColorStop(0.34, '#fff')
      fade.addColorStop(0.66, '#fff')
      fade.addColorStop(1, 'transparent')
      ctx.fillStyle = fade
      ctx.fillRect(0, y, 256, 1)
    }
  })
  const beam = mesh(lamp, new T.PlaneGeometry(6.5, 7.8), unlit(0xffcf8a, {
    map: shaftTexture, opacity: 0.37, depthWrite: false, transparent: true, blending: T.AdditiveBlending
  }), -2.48, -3.15, -0.51)
  beam.rotation.z = -0.67
  beam.rotation.y = -0.08

  const random = seeded(55)
  const coords = new Float32Array(98 * 3)
  for (let i = 0; i < coords.length; i += 3) {
    const h = random() * 4.5
    coords[i] = 0.8 - h * 0.8 - random() * (1.8 + h * 0.7)
    coords[i + 1] = -0.24 - h
    coords[i + 2] = random() * 0.2
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(coords, 3))
  const dust = new T.Points(geo, new T.PointsMaterial({
    color: 0xffdfa5, transparent: true, depthWrite: false, opacity: 0.46, size: 1.45,
    sizeAttenuation: false, blending: T.AdditiveBlending
  }))
  lamp.add(dust)
  const warm = new T.Color(0xffb54d)
  const ultraviolet = new T.Color(0xb176ff)
  const core = new T.Color(0xfff4bf)
  const blue = new T.Color(0xe1d6ff)
  let hdMode = false
  let counterTop = -2.0
  let lastLayout = [16, 1, false]
  const applyLayout = () => {
    const [w, factor, compact] = lastLayout
    body.visible = !hdMode
    if (hdMode) {
      lamp.position.set(compact ? w * 0.34 : 3.65, counterTop + 2.35, -0.15)
      lamp.scale.setScalar(factor * (compact ? 0.55 : 0.82))
    } else {
      lamp.position.set(w * (compact ? 0.37 : 0.309), compact ? 1.63 : 2.13, 3.2)
      lamp.scale.setScalar(factor * (compact ? 0.44 : 1.0))
    }
  }
  return {
    setHD(active, topY = -2.0) {
      hdMode = active
      counterTop = topY
      applyLayout()
    },
    layout(w, factor, compact) {
      lastLayout = [w, factor, compact]
      applyLayout()
    },
    update(t, uv) {
      chain.rotation.z = 0.47 + Math.sin(t * 1.64) * 0.012
      dust.position.set(Math.sin(t * 0.36) * 0.21, Math.sin(t * 0.49 + 1) * 0.18, 0)
      dust.rotation.z = Math.sin(t * 0.33) * 0.05
      light.color.copy(core).lerp(blue, uv)
      ivory.color.copy(warm).lerp(ultraviolet, uv)
      glow.material.color.copy(ivory.color)
      beam.material.color.copy(ivory.color)
      dust.material.color.copy(light.color)
    }
  }
}

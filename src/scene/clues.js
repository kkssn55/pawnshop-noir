import * as T from 'three'
import { vec, mesh, painted, unlit, halo, seeded, TAU } from './craft.js'
import { locateClue } from './models.js'

function artwork(clue) {
  return painted(512, 512, ctx => {
    const rng = seeded(76)
    const ink = clue.uv ? '#72ffda' : '#2a1006'
    const stroke = (path, width = 12, color = ink) => {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke(new Path2D(path))
    }
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    if (clue.uv) {
      ctx.shadowColor = '#37ffdf'
      ctx.shadowBlur = 24
    }
    switch (clue.id) {
      case 'crack': {
        const paths = [
          'M54 21 L89 119 L187 176 L201 262 L317 320 L370 439 L399 456',
          'M202 261 L130 292 L107 372 L18 405',
          'M201 258 L264 211 L345 216 L428 91 L480 79',
          'M317 320 L351 304 L399 329 L481 294',
          'M187 176 L206 122 L200 58 L259 24',
          'M130 293 L123 246 L96 239 L69 181'
        ]
        for (const [i, path] of paths.entries()) {
          ctx.save()
          ctx.translate(4, -5)
          stroke(path, i < 2 ? 12 : 6, '#ffe4a9')
          ctx.restore()
          stroke(path, i === 0 ? 14 : i < 3 ? 9 : 6)
        }
        ctx.fill(new Path2D('M180 168 L213 189 L251 229 L211 245 L206 288 L185 246 Z'))
        break
      }
      case 'serial':
        ctx.font = 'bold 233px monospace'
        ctx.fillText('Nº 17', 256, 258, 479)
        stroke('M18 41 H490 V473 H18 Z', 9)
        break
      case 'lock':
        for (let i = 0; i < 11; i++) {
          const a = rng() * 328 + 52, b = rng() * 155 + 70
          const path = 'M' + a + ' ' + b + 'l' + (-43 - 57 * rng()) + ' ' + (76 + 130 * rng())
          stroke(path, 15, '#ffdb9a')
          stroke(path, 9, '#361809')
        }
        break
      case 'crest':
        stroke('M88 310 L40 115 L172 197 L256 47 L345 197 L472 115 L427 310 Z', 21)
        stroke('M105 362 H410 M154 429 H358', 16)
        stroke('M256 173 L298 226 L256 281 L214 226 Z')
        break
      case 'stolen':
        ctx.save()
        ctx.translate(256, 256)
        ctx.rotate(-0.16)
        ctx.font = '900 179px monospace'
        ctx.fillText('17', 0, 39)
        stroke('M-202 -119 H202 V141 H-202 Z M-170 141 L171 -119', 15)
        ctx.font = 'bold 58px monospace'
        ctx.fillText('STOLEN', 0, -165)
        ctx.restore()
        break
      case 'vault':
        stroke('M44 181 L25 58 L146 138 L148 38 L215 118 L256 18 L298 118 L366 38 L366 138 L488 58 L468 181 Z', 15)
        stroke('M67 219 H446 M142 469 H370', 13)
        ctx.font = 'bold 221px serif'
        ctx.fillText('17', 256, 346)
        break
      case 'blood':
        ctx.fillStyle = ctx.shadowColor = '#ff3871'
        ctx.fill(new Path2D('M63 120 Q62 52 171 75 T370 61 L410 122 Q322 97 312 211 T268 376 Q253 358 257 318 Q265 156 207 187 Q170 188 191 288 Q156 322 148 251 Q161 133 63 120'))
        for (let i = 0; i < 45; i++) {
          ctx.beginPath()
          ctx.arc(41 + rng() * 423, 83 + rng() * 361, rng() ** 2 * 18 + 2, 0, TAU)
          ctx.fill()
        }
        break
      case 'time':
        ctx.font = 'bold 133px monospace'
        ctx.fillText('22:10', 256, 261, 425)
        stroke('M124 141 H390 M124 383 H390', 15)
    }
  })
}

export function makeMark(parent, model, clue, external) {
  const { point, normal } = external ? locateClue(model, clue) :
    { point: vec(...clue.p), normal: vec(...clue.n).normalize() }
  const texture = artwork(clue)
  const mat = unlit(0xffffff, {
    map: texture, transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -2, polygonOffsetUnits: -1
  })
  const object = mesh(parent, new T.PlaneGeometry(...clue.size), mat, ...point.toArray())
  object.quaternion.setFromUnitVectors(vec(0, 0, 1), normal)
  const glow = clue.uv ? halo(object, 0, 0, -0.002, clue.size[0] * 1.85, clue.size[1] * 1.85,
    clue.id === 'blood' ? 0xff286c : 0x31ffdf, 0.39, true) : null
  if (glow) glow.renderOrder = 1

  const outward = new T.Vector3(), position = new T.Vector3()
  return {
    id: clue.id, normal: normal.toArray(),
    update(camera, uv, time) {
      outward.copy(normal).transformDirection(parent.matrixWorld)
      const facing = outward.z
      mat.opacity = clue.uv ? uv : 1
      object.visible = facing > 0.035 && mat.opacity > 0.01
      if (glow) glow.material.opacity = uv * (0.29 + 0.082 * Math.sin(time * 3))
      if (facing < 0.36 || mat.opacity < 0.78) return null
      object.getWorldPosition(position).project(camera)
      return { x: (position.x + 1) / 2, y: (1 - position.y) / 2 }
    }
  }
}

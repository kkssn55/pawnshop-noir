import * as T from 'three'
import { vec, mesh, painted, unlit, halo, seeded, TAU } from './craft.js'
import { locateClue } from './models.js'
import { projectInk } from './decal.js'

function artwork(clue) {
  return painted(512, 512, ctx => {
    const rng = seeded(76)
    const ink = clue.uv ? '#5cffdf' : '#2a1006'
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
      ctx.shadowColor = '#19ffd8'
      ctx.shadowBlur = 32
    }
    const art = clue.art || clue.id
    switch (art) {
      case 'seconds':
        stroke('M112 172L160 129L277 258L383 96 M267 212L301 417', 13, '#924726')
        break
      case 'powder':
      case 'brine':
      case 'spill':
        if (art === 'spill') ctx.fill(new Path2D('M100 367Q53 209 187 172T351 89Q498 221 342 309T100 367'))
        if (clue.uv && art === 'powder') {
          // Spread fluorescent safety-glass splinters & gunpowder streaks across the full decal patch
          // so glowing traces extend well outside the center HTML clue marker onto the crystal & bezel.
          stroke('M28 438 Q186 284 476 62 M64 478 Q256 322 486 154 M24 298 L412 38 M152 484 L482 268', 13, '#22ffd2')
          stroke('M28 438 Q186 284 476 62 M64 478 Q256 322 486 154', 5, '#eafffb')
          const shards = [
            [72, 396, 36], [134, 342, 32], [366, 146, 38], [432, 98, 34],
            [92, 268, 30], [398, 242, 34], [218, 424, 32], [298, 92, 30],
            [184, 276, 28], [318, 206, 30]
          ]
          for (const [sx, sy, r] of shards) {
            ctx.fillStyle = '#1fffd0d9'
            ctx.beginPath()
            ctx.moveTo(sx - r, sy + r * 0.42)
            ctx.lineTo(sx - r * 0.18, sy - r)
            ctx.lineTo(sx + r, sy - r * 0.28)
            ctx.lineTo(sx + r * 0.36, sy + r * 0.92)
            ctx.closePath()
            ctx.fill()
            ctx.strokeStyle = '#ebfffb'
            ctx.lineWidth = 5
            ctx.stroke()
          }
          ctx.fillStyle = '#e2fff9'
        }
        for (let i = 0; i < 115; i++) {
          const x = (clue.uv ? 24 : 60) + rng() * (clue.uv ? 460 : 370)
          const y = (clue.uv ? 430 - x * 0.72 : 284 - x * 0.44) + (rng() - 0.3) * (clue.uv ? 190 : 137)
          if (art === 'brine') ctx.fillRect(x, y, 25 * rng(), 21 * rng())
          else {
            ctx.beginPath()
            ctx.arc(x, Math.max(18, Math.min(494, y)), (clue.uv ? 5.5 : 2) + 20 * rng() ** 2, 0, TAU)
            ctx.fill()
          }
        }
        break
      case 'bubbles':
        ctx.fillStyle = '#991315'
        ctx.fill(new Path2D('M25 233 L158 44 L361 44 L482 233 L257 466Z'))
        stroke('M25 233 L158 44 L361 44 L482 233 L257 466Z',19,'#f4c56e')
        stroke('M27 232 H479 M153 45 L257 465 363 44', 11, '#ec6270')
        for (const [x, y, r] of [[71, 260, 34], [193, 224, 58], [286, 158, 28], [372, 119, 42]]) {
          ctx.beginPath()
          ctx.arc(x, y, r, 0, TAU)
          ctx.lineWidth = 9
          ctx.strokeStyle = '#ffefaa'
          ctx.stroke()
        }
        break
      case 'fiber':
        stroke('M128 22C470 99 26 158 258 241S106 377 311 488M149 86Q0 177 211 214', 10, '#ffefd1')
        break
      case 'sign':
        stroke('M59 68L248 422 427 72M127 84L244 305 363 91', 26, clue.uv ? '#ff4272' : '#eac473')
        break
      case 'port':
      case 'wax': {
        const wax = art === 'wax'
        ctx.beginPath()
        ctx.arc(256, 256, 213, 0, TAU)
        ctx.fillStyle = wax ? '#8e2415' : '#092e60'
        ctx.fill()
        ctx.lineWidth = 12
        ctx.strokeStyle = ctx.fillStyle = '#ffd898'
        ctx.stroke()
        ctx.font = 'bold 255px serif'
        ctx.fillText(wax ? '9' : '4', 256, 249)
        stroke('M122 321Q243 480 391 321M256 356V420', 12, '#ffd898')
        break
      }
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
        if (clue.uv) {
          ctx.strokeStyle = '#e8fffb'
          ctx.lineWidth = 5
          ctx.strokeText('Nº 17', 256, 258, 479)
        }
        stroke('M18 41 H490 V473 H18 Z', 12)
        break
      case 'scratch':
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
      case 'vault': {
        const seal = clue.uv ? ink : '#f7cf7c'
        ctx.fillStyle = seal
        ctx.shadowColor = clue.uv ? '#19ffd8' : '#381502'
        ctx.shadowBlur = clue.uv ? 28 : 15
        stroke('M44 181 L25 58 L146 138 L148 38 L215 118 L256 18 L298 118 L366 38 L366 138 L488 58 L468 181 Z', 17, seal)
        stroke('M67 219 H446 M142 469 H370', 14, seal)
        ctx.font = 'bold 221px serif'
        ctx.fillText('17', 256, 346)
        break
      }
      case 'makeup':
        ctx.fillStyle = ctx.shadowColor = '#ff628b'
        for (let i = 0; i < 35; i++) {
          stroke('M60 ' + (80 + i * 6) + ' Q245 486 461 ' + (96 + rng() * 188), 5, '#ff6684')
        }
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
        break
      default:
        ctx.font = 'bold 258px monospace'
        ctx.fillText(art, 256, 267, 450)
        stroke('M66 83H446 M66 429H446', 12)
    }
    ctx.clearRect(0, 0, 512, 7)
    ctx.clearRect(0, 505, 512, 7)
    ctx.clearRect(0, 0, 7, 512)
    ctx.clearRect(505, 0, 7, 512)
  })
}

export function makeMark(parent, model, clue, external) {
  const { point, normal, size = clue.size, surface } = external ? locateClue(model, clue) :
    { point: vec(...clue.p), normal: vec(...clue.n).normalize() }
  const texture = artwork(clue)
  const mat = unlit(0xffffff, {
    map: texture, transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -4, polygonOffsetUnits: -4
  })
  const rotation = new T.Quaternion().setFromUnitVectors(vec(0, 0, 1), normal)
  const projected = surface && projectInk(surface, point, rotation, size)
  const object = mesh(parent, projected || new T.PlaneGeometry(...size), mat, ...point.toArray())
  object.quaternion.copy(rotation)
  object.renderOrder = 2
  const crimson = ['blood', 'sign', 'makeup'].includes(clue.art || clue.id)
  const glowColor = crimson ? 0xff2c74 : 0x2cffdf
  // Co-registered curved surface bloom mesh shares the exact projected BufferGeometry so the
  // fluorescent emission follows every 3D curve as the item rotates or moves without drift.
  const bloom = clue.uv ? new T.Mesh(object.geometry, unlit(glowColor, {
    map: texture, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5
  })) : null
  if (bloom) {
    bloom.position.z = 0.0007
    bloom.renderOrder = 3
    object.add(bloom)
  }
  const glow = clue.uv ? halo(object, 0, 0, -0.001, size[0] * 2.1, size[1] * 2.1,
    glowColor, 0.52, true) : null
  if (glow) glow.renderOrder = 1

  const outward = new T.Vector3(), position = new T.Vector3()
  return {
    id: clue.id, normal: normal.toArray(), image: texture.image, ink: object,
    update(camera, uv, time) {
      outward.copy(normal).transformDirection(parent.matrixWorld)
      const facing = outward.z
      mat.opacity = clue.uv ? uv : 1
      object.visible = facing > 0.035 && mat.opacity > 0.01
      if (bloom) bloom.material.opacity = uv * (0.78 + 0.14 * Math.sin(time * 3.2))
      if (glow) glow.material.opacity = uv * (0.44 + 0.10 * Math.sin(time * 3))
      if (facing < 0.67 || mat.opacity < 0.78) return null
      object.getWorldPosition(position).project(camera)
      return { x: (position.x + 1) / 2, y: (1 - position.y) / 2, facing }
    }
  }
}

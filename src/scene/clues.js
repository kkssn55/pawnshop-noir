import * as T from 'three'
import { vec, mesh, painted, unlit, halo, seeded, TAU } from './craft.js'
import { locateClue } from './models.js'
import { projectInk } from './decal.js'

function artwork(clue, mounted) {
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
    const art = clue.art || clue.id
    switch (art) {
      case 'registry': {
        // Worn fluorescent numerals. A rubbing recovers the missing strokes.
        ctx.shadowBlur = 9
        ctx.font = 'bold 230px monospace'
        ctx.fillText(clue.ink, 256, 262, 390)
        stroke('M76 135 H435 M76 376 H435 M48 197 V315 M464 197 V315',13)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.shadowBlur = 0
        // The physical stamp is incomplete until developed on paper.
        ctx.fillRect(46,223,420,63)
        for (let i=0;i<40;i++) {
          const y = 114+rng()*282
          stroke(`M26 ${y} l470 ${-74+rng()*132}`,1+rng()*6)
        }
        break
      }
      case 'seconds':
        if (mounted) {
          // Bent tail and counterpoise with a blued pivot, coaxial with
          // the GLB's hour and minute hands. Keep the original hit area.
          const stem='M196 390 L252 271 L256 256 L333 148 L374 139 L407 71'
          stroke(stem,21,'#381306')
          stroke(stem,14,'#ae321e')
          stroke('M259 255 L334 150 L375 140 L407 72',4,'#f6bc76')
          stroke('M157 408 a31 31 0 1 0 62 0 a31 31 0 1 0 -62 0',19,'#502214')
          stroke('M157 408 a31 31 0 1 0 62 0 a31 31 0 1 0 -62 0',11,'#c04326')
          for(const [r,shade] of [[48,'#321706'],[42,'#d19a51'],[33,'#061827'],[24,'#265275']]){
            ctx.fillStyle=shade
            ctx.beginPath()
            ctx.arc(256,256,r,0,TAU)
            ctx.fill()
          }
          stroke('M232 243 L274 266',9,'#051620')
          stroke('M239 255 L267 270',4,'#dbf3fa')
          break
        }
        stroke('M66 311L133 174L260 259L396 61 M267 217L339 491', 42, '#fff3bb')
        stroke('M66 311L133 174L260 259L396 61 M267 217L339 491', 27, '#902310')
        ctx.fillStyle='#ba3826'
        ctx.beginPath()
        ctx.arc(259,257,53,0,TAU)
        ctx.fill()
        break
      case 'powder':
      case 'brine':
      case 'spill':
        if (art === 'spill') ctx.fill(new Path2D('M100 367Q53 209 187 172T351 89Q498 221 342 309T100 367'))
        for (let i = 0; i < 95; i++) {
          const x = 60 + rng() * 370
          const y = 284 - x * 0.44 + rng() * 137
          if (art === 'brine') ctx.fillRect(x, y, 25 * rng(), 21 * rng())
          else {
            ctx.beginPath()
            ctx.arc(x, y, 2 + 17 * rng() ** 2, 0, TAU)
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
        stroke('M18 41 H490 V473 H18 Z', 9)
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
        ctx.shadowColor = '#381502'
        ctx.shadowBlur = 15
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

function project(model, clue, external) {
  const { point, normal, size = clue.size, surface } = external ? locateClue(model, clue) :
    { point: vec(...clue.p), normal: vec(...clue.n).normalize() }
  const texture = artwork(clue, model.userData?.calibrated && model.name==='watch')
  const rotation = new T.Quaternion().setFromUnitVectors(vec(0, 0, 1), normal)
  const projected = surface && projectInk(surface, point, rotation, size)
  // Remember the unrotated projection, not the live matrix of the hand.
  const plane = projected && surface.matrixWorld.clone()
  return { point, normal, size, texture, rotation, projected, plane }
}

// A ray and a decal each visit the original triangles. Spread that work
// across idle title/receipt frames instead of blocking the first movie.
// No GPU resource or extra model is retained if a visit is abandoned.
const prepared = new WeakMap()
export function prepareClues(model, clues, pending) {
  if (!model?.userData.calibrated || prepared.has(model)) return
  const queue = new Map()
  prepared.set(model,queue)
  const step = () => {
    if (model.parent || !pending() || document.hidden) return
    const clue = clues[queue.size]
    queue.set(clue,project(model,clue,true))
    if (queue.size < clues.length) requestAnimationFrame(step)
  }
  if (clues.length) requestAnimationFrame(step)
}

// Keep picking, ink opacity and redraw decisions on one falloff curve.
// Both the centre of the beam and the felt outside it have flat regions.
function inkExposure(x, y, beam) {
  if (!beam) return 1
  const distance = Math.hypot(x*beam.w-beam.x, y*beam.h-beam.y) / beam.radius
  return 1 - .89*T.MathUtils.smoothstep(distance, .48, 1.22)
}

export function makeMark(parent, model, clue, external) {
  const queue = prepared.get(model)
  const { point, normal, size, texture, rotation, projected, plane } = queue?.get(clue) || project(model,clue,external)
  queue?.delete(clue)
  const mat = unlit(0xffffff, {
    map: texture, transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -2, polygonOffsetUnits: -1
  })
  const object = mesh(parent, projected || new T.PlaneGeometry(...size), mat, ...point.toArray())
  object.quaternion.copy(rotation)
  const glow = clue.uv ? halo(object, 0, 0, -0.002, size[0] * 1.85, size[1] * 1.85,
    ['blood', 'sign'].includes(clue.art || clue.id) ? 0xff286c : 0x31ffdf, 0.39, true) : null
  if (glow) glow.renderOrder = 1

  const levels = new WeakMap()
  const outward = new T.Vector3(), position = new T.Vector3()
  let x, y, exposure, litSide
  return {
    id: clue.id, uv: !!clue.uv, normal: normal.toArray(), image: texture.image, ink: object,
    // Ink drawn on a moving LOD has to follow that surface as well.
    // Keep the anchor, light, normal and pick threshold on the full scan.
    detail(geometry) {
      if (!plane) return
      if (!levels.has(geometry)) {
        const patch = projectInk({geometry,matrixWorld:plane},point,rotation,size)
        if (patch) projected.addEventListener('dispose',()=>patch.dispose())
        levels.set(geometry,patch)
      }
      const patch = levels.get(geometry)
      if (patch) object.geometry = patch
    },
    restore() {
      if (projected) object.geometry = projected
    },
    relit(beam) {
      return litSide && exposure !== inkExposure(x,y,beam)
    },
    update(camera, uv, time, beam) {
      outward.copy(normal).transformDirection(parent.matrixWorld)
      const facing = outward.z
      // Glancing light reveals texture first. A mark comes into focus as
      // its actual surface turns to the lens. No always-on beacon or halo.
      const light = clue.uv ? uv : 1-uv
      const sharpness = T.MathUtils.smoothstep(facing,.48,clue.micro ? .91 : .80)
      object.getWorldPosition(position).project(camera)
      x = (position.x+1)/2
      y = (1-position.y)/2
      // Test even a faint oblique mark before it becomes selectable.
      litSide = clue.uv && light > 0 && facing > .1
      exposure = clue.uv ? inkExposure(x,y,beam) : 1
      mat.opacity = light*exposure*(.12+.88*sharpness)
      object.visible = facing > .1 && mat.opacity > .02
      if (glow) glow.material.opacity = mat.opacity*(.096 + .022*Math.sin(time*3))
      if (facing < .51 || light < .74) return null
      return { x, y, facing, exposure }
    }
  }
}

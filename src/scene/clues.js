import * as T from 'three'
import { vec, mesh, painted, unlit, halo } from './craft.js'
import { developed, later, print } from './evidence.js'
import { renew } from './pictures.js'
import { locateClue } from './models.js'
import { projectInk } from './decal.js'

// Ultraviolet light makes most traces shine turquoise, but not all of them.
const GLOW = { blood: 0xff286c, sign: 0xff286c, makeup: 0xff286c, crest: 0x7d43ff }

// The print of a clue covers its place on the scan. A built-in item may give it a
// place of another shape, and shows as large a print as fits there.
function artwork(clue, place) {
  const picture = print(clue.id)
  const texture = painted(512, 512, (ctx, w, h) => {
    if (!developed(picture)) return
    let x = w, y = h
    if (place) {
      const ratio = picture.naturalWidth / picture.naturalHeight * place[1] / place[0]
      if (ratio > 1) y /= ratio
      else x *= ratio
    }
    ctx.drawImage(picture, (w - x) / 2, (h - y) / 2, x, y)
  })
  later(picture, () => renew(texture.image))
  return texture
}

export function makeMark(parent, model, clue, external) {
  const { point, normal, size = clue.size, surface } = external ? locateClue(model, clue) :
    { point: vec(...clue.p), normal: vec(...clue.n).normalize() }
  const texture = artwork(clue, !external && size)
  const mat = unlit(0xffffff, {
    map: texture, transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -2, polygonOffsetUnits: -1
  })
  const rotation = new T.Quaternion().setFromUnitVectors(vec(0, 0, 1), normal)
  const projected = surface && projectInk(surface, point, rotation, size)
  const object = mesh(parent, projected || new T.PlaneGeometry(...size), mat, ...point.toArray())
  object.quaternion.copy(rotation)
  const glow = clue.uv ? halo(object, 0, 0, -0.002, size[0] * 1.85, size[1] * 1.85,
    GLOW[clue.art || clue.id] || 0x31ffdf, 0.39, true) : null
  if (glow) {
    glow.renderOrder = 1
    // The light lies over a curved surface, which would cut it along a line.
    glow.material.depthTest = false
  }

  const outward = new T.Vector3(), position = new T.Vector3()
  return {
    id: clue.id, normal: normal.toArray(), ink: object,
    update(camera, uv, time) {
      outward.copy(normal).transformDirection(parent.matrixWorld)
      const facing = outward.z
      mat.opacity = clue.uv ? uv : 1
      object.visible = facing > 0.035 && mat.opacity > 0.01
      if (glow) glow.material.opacity = uv * (0.29 + 0.082 * Math.sin(time * 3))
      if (facing < 0.67 || mat.opacity < 0.78) return null
      object.getWorldPosition(position).project(camera)
      return { x: (position.x + 1) / 2, y: (1 - position.y) / 2, facing }
    }
  }
}

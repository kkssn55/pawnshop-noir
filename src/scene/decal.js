import * as T from 'three'
import { surfaceRuns } from './surface.js'

// Project a clue onto the actual front-facing triangles of a scanned prop.
// Work in the decal's local frame so the glint, highlight and curved ink
// rotate together. Reject triangles outside the six sides of the projector
// before allocating any geometry. The ink texture has a transparent border.
export function projectInk(mesh, point, rotation, [width, height]) {
  const frame = new T.Matrix4().makeRotationFromQuaternion(rotation).setPosition(point)
  const transform = frame.invert().multiply(mesh.matrixWorld)
  const input = mesh.geometry.getAttribute('position')
  const triangles = mesh.geometry.index?.array
  if (!input || !triangles || !(width > 0 && height > 0 && Number.isFinite(width + height))) return null
  const coords = new Float32Array(input.count * 3)
  const sides = new Uint8Array(input.count)
  const depth = Math.min(0.31, Math.max(width, height) * 0.65)
  // Reuse one vector for the mesh-to-decal transform. An invalid X used
  // to pass both side tests and the winding check, poisoning the entire
  // position/U stream on WebKit. Check the actual float32 coordinates
  // before building triangles. makeMark keeps the anchored plane on failure.
  const local = new T.Vector3()
  const w = width / 2, h = height / 2
  function project(i) {
    if (sides[i]) return true
    const offset = 3 * i
    local.fromBufferAttribute(input, i).applyMatrix4(transform).toArray(coords, offset)
    const x = coords[offset], y = coords[offset + 1], z = coords[offset + 2]
    if (!Number.isFinite(x + y + z)) return null
    // Bit 6 distinguishes a projected vertex inside all six planes.
    sides[i] = 64 | (x < -w ? 1 : x > w ? 2 : 0) |
      (y < -h ? 4 : y > h ? 8 : 0) |
      (z < -depth ? 16 : z > depth ? 32 : 0)
    return true
  }
  // Adjacent ink triangles share the same projected coordinates and UV.
  // Intern them once for the GPU, preserving all source edges and winding.
  const positions = [], uvs = [], indices = []
  const mapped = new Uint32Array(input.count)
  function push(index) {
    const v = index / 3
    if (mapped[v]) {
      indices.push(mapped[v] - 1)
      return
    }
    const id = positions.length / 3
    mapped[v] = id + 1
    indices.push(id)
    const x = coords[index], y = coords[index + 1]
    positions.push(x, y, coords[index + 2] + 0.001)
    uvs.push(0.5 + x / width, 0.5 + y / height)
  }
  let valid = true
  function stamp(start, end) {
    for (let i = start; i < end; i += 3) {
      const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2]
      if (!project(a) || !project(b) || !project(c)) {
        valid = false
        return
      }
      if (sides[a] & sides[b] & sides[c] & 63) continue
      const ai = 3 * a, bi = 3 * b, ci = 3 * c
      const area = (coords[bi] - coords[ai]) * (coords[ci + 1] - coords[ai + 1]) -
        (coords[bi + 1] - coords[ai + 1]) * (coords[ci] - coords[ai])
      if (!(area > 0)) continue
      push(ai)
      push(bi)
      push(ci)
    }
  }
  const visit = surfaceRuns(mesh)
  if (visit) {
    // Pad the coarse test only, to cover rounding in Float32Array above.
    const volume = new T.Box3(new T.Vector3(-w,-h,-depth), new T.Vector3(w,h,depth)).expandByScalar(1e-5)
    visit(box => box.applyMatrix4(transform).intersectsBox(volume), stamp)
  } else stamp(0, triangles.length)
  if (!valid || !positions.length) return null
  return new T.BufferGeometry()
    .setIndex(indices)
    .setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    .setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
}

import * as T from 'three'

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
  for (let i = 0; i < input.count; i++) {
    const offset = 3 * i
    local.fromBufferAttribute(input, i).applyMatrix4(transform).toArray(coords, offset)
    const x = coords[offset], y = coords[offset + 1], z = coords[offset + 2]
    if (!Number.isFinite(x + y + z)) return null
    sides[i] = (x < -w ? 1 : x > w ? 2 : 0) |
      (y < -h ? 4 : y > h ? 8 : 0) |
      (z < -depth ? 16 : z > depth ? 32 : 0)
  }
  const positions = [], uvs = []
  function push(index) {
    const x = coords[index], y = coords[index + 1]
    positions.push(x, y, coords[index + 2] + 0.001)
    uvs.push(0.5 + x / width, 0.5 + y / height)
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2]
    if (sides[a] & sides[b] & sides[c]) continue
    const ai = 3 * a, bi = 3 * b, ci = 3 * c
    const area = (coords[bi] - coords[ai]) * (coords[ci + 1] - coords[ai + 1]) -
      (coords[bi + 1] - coords[ai + 1]) * (coords[ci] - coords[ai])
    if (!(area > 0)) continue
    push(ai)
    push(bi)
    push(ci)
  }
  if (!positions.length) return null
  return new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    .setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
}

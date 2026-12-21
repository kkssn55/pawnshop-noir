import * as T from 'three'

// Project a clue onto the actual front-facing triangles of a scanned prop.
// Work in the decal's local frame so the glint, highlight and curved ink
// rotate together. Reject triangles outside the six sides of the projector
// before allocating any geometry. The ink texture has a transparent border.
export function projectInk(mesh, point, rotation, [width, height]) {
  const frame = new T.Matrix4().makeRotationFromQuaternion(rotation).setPosition(point)
  const transform = frame.invert().multiply(mesh.matrixWorld)
  const input = mesh.geometry.getAttribute('position')
  const triangles = mesh.geometry.index.array
  const coords = new Float32Array(input.count * 3)
  const sides = new Uint8Array(input.count)
  const v = new T.Vector3()
  const depth = Math.min(0.31, Math.max(width, height) * 0.65)
  for (let i = 0; i < input.count; i++) {
    v.fromBufferAttribute(input, i).applyMatrix4(transform).toArray(coords, 3 * i)
    sides[i] = (v.x < -width / 2 ? 1 : v.x > width / 2 ? 2 : 0) |
      (v.y < -height / 2 ? 4 : v.y > height / 2 ? 8 : 0) |
      (v.z < -depth ? 16 : v.z > depth ? 32 : 0)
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
    if (area <= 0) continue
    push(ai)
    push(bi)
    push(ci)
  }
  if (!positions.length) return null
  return new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    .setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
}

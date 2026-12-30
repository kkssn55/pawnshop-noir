import { Box3, Matrix4 } from 'three'

// Draco places nearby triangles next to one another. Bound short runs in
// source order once, then ask Three to test only the runs a ray can reach.
// No simplified mesh, duplicate position buffer or alternate hit test.
const ranges = new WeakMap()
const span = 64 * 3

export function surfaceRuns(mesh) {
  const g = mesh.geometry, index = g.index, position = g.attributes.position
  if (!index || index.count < 8192 || index.count % 3 || !position ||
      position.isInterleavedBufferAttribute || position.itemSize !== 3 ||
      !(position.array instanceof Float32Array) || position.normalized ||
      mesh.isSkinnedMesh || mesh.isInstancedMesh || g.morphAttributes.position) return null
  const last = ranges.get(g)
  if (last && last.index === index && last.position === position &&
      last.i === index.version && last.p === position.version) return last.visit

  const indices = index.array, data = position.array
  const bounds = new Float32Array(Math.ceil(index.count / span) * 6)
  for (let start = 0, b = 0; start < index.count; start += span) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
    const end = Math.min(start + span, index.count)
    for (let j = start; j < end; j++) {
      const k = 3 * indices[j]
      const x = data[k], y = data[k+1], z = data[k+2]
      x0 = Math.min(x0,x)
      y0 = Math.min(y0,y)
      z0 = Math.min(z0,z)
      x1 = Math.max(x1,x)
      y1 = Math.max(y1,y)
      z1 = Math.max(z1,z)
    }
    if (!Number.isFinite(x0+y0+z0+x1+y1+z1)) return null
    bounds[b++] = x0
    bounds[b++] = y0
    bounds[b++] = z0
    bounds[b++] = x1
    bounds[b++] = y1
    bounds[b++] = z1
  }
  function visit(overlaps, read) {
    const box = new Box3()
    for (let start = 0, b = 0; b < bounds.length; start += span, b += 6) {
      box.min.fromArray(bounds,b)
      box.max.fromArray(bounds,b+3)
      if (overlaps(box)) read(start, Math.min(index.count, start + span))
    }
  }
  ranges.set(g, { index, position, i:index.version, p:position.version, visit })
  return visit
}

export function firstSurface(model, raycaster) {
  const scene = model.userData.calibrated && model.children.length === 1 && model.children[0]
  const mesh = scene && scene.children.length === 1 && scene.children[0]
  const g = mesh?.geometry
  const visit = mesh?.isMesh && !mesh.children.length && g.drawRange.start === 0 &&
    g.drawRange.count === Infinity && mesh.layers.test(raycaster.layers) && surfaceRuns(mesh)
  if (!visit) return raycaster.intersectObject(model, true)[0]

  const local = raycaster.ray.clone().applyMatrix4(new Matrix4().copy(mesh.matrixWorld).invert())
  const hits = []
  try {
    visit(box => local.intersectsBox(box), (start, end) => {
      g.setDrawRange(start, end - start)
      mesh.raycast(raycaster, hits)
    })
  } finally {
    g.setDrawRange(0, Infinity)
  }
  let nearest
  for (const hit of hits) if (!nearest || hit.distance < nearest.distance) nearest = hit
  return nearest
}

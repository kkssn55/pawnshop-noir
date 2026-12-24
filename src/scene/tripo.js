import * as T from 'three'

// Some exports include a non-standard 3-vector TANGENT with NaNs. Let
// Three derive a tangent frame from the UVs while keeping the normal map.
export function repairTangents(scene) {
  scene.traverse(node => {
    const attr = node.geometry?.getAttribute('tangent')
    if (attr && (attr.itemSize !== 4 || !attr.array.every(Number.isFinite))) {
      node.geometry.deleteAttribute('tangent')
    }
  })
}

// Apply these poses only to the 17 delivered Tripo nodes. A replacement
// in the same slot keeps its artist's transform and uses generic fitting.
const scans = {
  luca: { id: '3171517f', height: 7.82, crop: 0.473 },
  mara: { id: 'f663a18b', height: 6.17, crop: 0.331 },
  vito: { id: 'c1034588', height: 6.99, crop: 0.411 },
  boss: { id: '9853e587', height: 6.2, crop: 0.328 },
  watch: { id: 'd7acdb17', rotation: [0.205, 0.436, 0.094, 'ZXY'], pivot: [-0.091, 0.411, 0.082], size: 2.2 },
  lighter: { id: '2b7a4dc1', pivot: [0.076, 0.36, 0], size: 2.3 },
  camera: { id: 'b8486e8b', pivot: [0, 0.319, -0.048], size: 2.42 },
  jewel_box: { id: '6b4374d5', rotation: [0, -Math.PI / 2, 0] },
  dagger: { id: 'd7417411', rotation: [0, 0, Math.PI], size: 2.96 },
  perfume: { id: 'd5ab9f73' },
  chalice: { id: '5b7fbf8e' },
  ring: { id: '9a11f31d' },
  mask: { id: '07e6a8ac', pivot: [0, 0.456, 0.038], size: 2.65 },
  scale: { id: 'c744e225' },
  fake_gem: { id: '2020fb28' },
  broken_watch: { id: 'ce3bc368' },
  scrap_iron: { id: '30ef1e8e' }
}

export function alignScan(scene, slot) {
  const scan = scans[slot], mesh = scene.children[0]
  if (!scan || !mesh?.isMesh || !mesh.name.startsWith('tripo_node_' + scan.id)) return null
  if (scan.rotation) scene.rotation.set(...scan.rotation)
  return scan
}

// A new full-body export sits behind the counter. Measure down from the
// hat so a different origin or unit system cannot put its feet on the desk.
// Broad busts keep enough of their jacket above the counter.
export function visitorFit(size) {
  const scale = Math.min(7.36 / size.y, 5.18 / size.x, 4.45 / size.z)
  return { scale, visible: Math.min(4.11 / scale, .72 * size.y) }
}

// Keep each source mesh, its surface detail and all UV seams intact.
// The scale and proprietor were both supplied as single static meshes.
function bone(parent, name, x = 0, y = 0, z = 0) {
  const node = new T.Bone()
  node.name = name
  node.position.set(x, y, z)
  parent?.add(node)
  return node
}

function skin(source, joints, bind) {
  const geo = source.geometry
  const p = geo.getAttribute('position')
  const indices = new Uint16Array(p.count * 4)
  const weights = new Float32Array(indices.length)
  for (let i = 0; i < p.count; i++) {
    const [joint, weight = 1, other = 0] = bind(p.getX(i), p.getY(i), p.getZ(i), i)
    indices[i * 4] = joint
    indices[i * 4 + 1] = other
    weights[i * 4] = weight
    weights[i * 4 + 1] = 1 - weight
  }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  const skinned = new T.SkinnedMesh(geo, source.material)
  source.parent.add(skinned)
  source.removeFromParent()
  skinned.add(joints[0])
  skinned.bind(new T.Skeleton(joints))
  skinned.frustumCulled = false
  skinned.name = source.name
}

function rigScale(mesh) {
  const base = bone(null, 'Pedestal')
  const beam = bone(base, 'Beam', 0, 0.748)
  const left = bone(beam, 'Pan_L', -0.343, -0.045)
  const right = bone(beam, 'Pan_R', 0.343, -0.045)
  bone(left, 'CargoAnchor', 0, -0.462)
  bone(right, 'WeightAnchor', 0, -0.442)
  skin(mesh, [base, beam, left, right], (x, y) => {
    if (Math.abs(x) > 0.18 && y > 0.14 && y < 0.704) return [x > 0 ? 3 : 2]
    if (y < 0.692 || y > 0.789) return [0]
    return [1, T.MathUtils.smoothstep(Math.abs(x), 0.028, 0.053)]
  })
}

// Separate the head from the loupe and raised paw. Above the collar the
// loupe is disconnected from the head, even where they overlap on screen.
// Union coincident points at UV seams before tracing connected triangles.
function headIsland(geo, collar) {
  const points = geo.getAttribute('position')
  const parents = new Int32Array(points.count).fill(-1)
  const seams = new Map()
  let top = 0
  for (let i = 0; i < points.count; i++) {
    if (points.getY(i) <= collar) continue
    if (points.getY(i) > points.getY(top)) top = i
    const key = Math.round(points.getX(i) * 1e5) * 1e10 +
      Math.round(points.getY(i) * 1e5) * 1e5 + Math.round(points.getZ(i) * 1e5)
    if (!seams.has(key)) seams.set(key, i)
    parents[i] = seams.get(key)
  }
  const root = i => {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]]
      i = parents[i]
    }
    return i
  }
  const indices = geo.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2]
    if (parents[a] < 0 || parents[b] < 0 || parents[c] < 0) continue
    const id = root(a)
    parents[root(b)] = id
    parents[root(c)] = id
  }
  const head = root(top)
  return i => parents[i] >= 0 && root(i) === head
}

function rigBoss(mesh) {
  const body = bone(null, 'Jacket')
  const head = bone(body, 'Head', 0, 0.407, -0.014)
  const belongs = headIsland(mesh.geometry, 0.389)
  skin(mesh, [body, head], (x, y, z, i) =>
    belongs(i) ? [1, T.MathUtils.smoothstep(y, 0.389, 0.431)] : [0])
}

// Measured collar, shoulder pivot and eye centres in the original scans.
// Blend into the jacket at the neck. Only the frontal eye patches receive
// a few millimetres of sideways motion, leaving whiskers and hat intact.
const visitors = {
  luca: [0.614, 0.46, 0.754, -0.079, 0.084, 0.056],
  mara: [0.469, 0.32, 0.671, -0.123, 0.113, 0.073],
  vito: [0.514, 0.39, 0.709, -0.131, 0.065, 0.061]
}

function rigVisitor(mesh, [neck, shoulder, eyeY, left, right, radius]) {
  const base = bone(null, 'Hips')
  const body = bone(base, 'Jacket', 0, shoulder)
  const head = bone(body, 'Head', 0, neck - shoulder)
  const eyes = bone(head, 'Gaze', 0, eyeY - neck)
  skin(mesh, [base, body, head, eyes], (x, y, z) => {
    if (y < neck - 0.035) return [1, T.MathUtils.smoothstep(y, shoulder - 0.07, shoulder + 0.064)]
    if (y < neck + 0.035) return [2, T.MathUtils.smoothstep(y, neck - 0.035, neck + 0.035), 1]
    if (z > 0.056 && Math.abs(y - eyeY) < radius) {
      const distance = Math.hypot(x - (x < 0 ? left : right), y - eyeY)
      if (distance < radius) return [3, 1 - T.MathUtils.smoothstep(distance, radius * 0.45, radius), 2]
    }
    return [2]
  })
}

export function calibrate(scene, slot) {
  const scan = alignScan(scene, slot)
  if (!scan) return null
  const mesh = scene.children[0]
  if (slot === 'scale') rigScale(mesh)
  if (slot === 'boss') rigBoss(mesh)
  if (visitors[slot]) rigVisitor(mesh, visitors[slot])
  return scan
}

// Fractions of the aligned bounding box, measured from left, bottom, back.
// Only the transverse coordinates matter. Cast inward along the given
// normal to find the exact contact point, even on curved or recessed faces.
const probes = {
  seconds: [0.429, 0.414], powder: [0.653, 0.566],
  crack: [0.358, 0.52], serial: [0.431, 0.267],
  glass: [0.735, 0.29], wick: [0, 0.56, 0.51], lamp_oil: [0.737, 0, 0.49], rota: [0.74, 0.31],
  lens: [0.579, 0.399], bulb: [0.755, 0, 0.316], film: [0.55, 0.41], flash: [0.195, 0.381],
  lock: [0.501, 0.373], crest: [0.5, 0.728, 0, [0, 0, 1]],
  port: [0, 0.228, 0.645], wax: [0.49, 0, 0.644], stolen: [0.502, 0.742],
  plate: [0.511, 0.76], cord: [0.5, 0.212], blade_crown: [0.5, 0.555],
  manifest: [0.5, 0.21], blade_dye: [0.5, 0.374],
  label: [0.5, 0.386], stopper: [0.5], violet: [0, 0.416, 0.51], lot: [0.5, 0.334], bottle_dye: [0.5],
  vault: [0.5], blood: [0.7, 0.89, 0.905, [0.42, 0, 0.907]],
  brine: [0.5], fiber: [0, 0.803, 0.5], sign: [0, 0.803, 0.5], time: [0.5, 0.767],
  monogram: [0.5, 0.502, 1, [0, 0, 1]], jade: [0, 0.5, 0.717], glove: [0, 0.51, 0.72],
  pass: [0.5, 0.56], ring_dye: [0.25, 0.48], ring_blood: [0.742, 0.533],
  ruby_seal: [0.5, 0.699], rouge: [0.661, 0.339], cord_end: [0.141, 0.612],
  ball_time: [0.694, 0.694], pass_dye: [0.269, 0.702], silk_cut: [0.5, 0.409]
}

const sizes = {
  seconds: [0.223, 0.223], glass: [0.3, 0.295], port: [0.286, 0.25],
  plate: [0.135, 0.342], cord: [0.185, 0.268], blade_crown: [0.192, 0.234],
  manifest: [0.188, 0.187], blade_dye: [0.228, 0.147], monogram: [0.512, 0.532],
  ring_dye: [0.327, 0.241], ring_blood: [0.215, 0.216], silk_cut: [0.12, 0.191],
  ruby_seal: [0.14, 0.175], ball_time: [0.358, 0.185], pass_dye: [0.314, 0.196]
}

export function calibratedProbe(root, id, box) {
  if (!root.userData.calibrated || !probes[id]) return null
  const [x = 0.5, y = 0.5, z = 0.5, n] = probes[id]
  const point = box.getSize(new T.Vector3()).multiply(new T.Vector3(x, y, z)).add(box.min)
  return { point, n, size: sizes[id] }
}

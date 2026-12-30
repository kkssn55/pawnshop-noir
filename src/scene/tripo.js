import * as T from 'three'
import { rigScan } from '../live/rig.js'
import { fittings, bindPortrait } from './silhouette.js'

// The non-standard VEC3 TANGENT in some Tripo exports can include NaNs.
// After parsing one, r180 has *already* chosen its normal-map convention.
// Match GLTFParser.assignFinalMaterial for derivative tangents, as when
// the offline packer discards the invalid channel before loading the GLB.
// Preserve valid meshes sharing the original material, and fix every
// instance of a shared geometry exactly once, including clearcoat.
export function repairTangents(scene) {
  const changed = new Set()
  const repaired = new Map()
  function derivative(source) {
    if (!source?.normalScale && !source?.clearcoatNormalScale) return source
    if (!repaired.has(source)) {
      const material = source.clone()
      if (material.normalScale) material.normalScale.y *= -1
      if (material.clearcoatNormalScale) material.clearcoatNormalScale.y *= -1
      repaired.set(source, material)
    }
    return repaired.get(source)
  }
  scene.traverse(node => {
    const geometry = node.geometry
    const attr = geometry?.getAttribute('tangent')
    if (attr && (attr.itemSize !== 4 || !attr.array.every(Number.isFinite))) {
      geometry.deleteAttribute('tangent')
      changed.add(geometry)
    }
    if (!changed.has(geometry)) return
    const material = node.material
    node.material = Array.isArray(material) ? material.map(derivative) : derivative(material)
  })
}

// Apply these poses only to the 17 delivered Tripo nodes. A replacement
// in the same slot keeps its artist's transform and uses generic fitting.
const scans = {
  // Full-body scans have off-centre tails. Anchor at the collar axis.
  luca: { id: 'ae1643f9', portrait: 'hd_gangster_cat', height: 13.4, crop: .694, x: -.014, z: .058,
    neck: .764, chin: .785, shoulder: .548, eyes: [.863, .13] },
  mara: { id: '3093bbc3', portrait: 'hd_black_cat_female', height: 14.45, crop: .717, x: -.037, z: .074,
    neck: .788, chin: .800, shoulder: .564, eyes: [.879, .146] },
  ...fittings,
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
  // A retake carries its own measured collar and eye line. Do not apply
  // the previous actor's sleeve cuts, surface warp or painted whiskers.
  const m = slot === 'vito' && mesh?.isMesh && mesh.userData.noirVito
  if (m && Array.isArray(m.eyes) && m.eyes.length === 2 &&
      [m.height,m.crop,m.x,m.z,m.neck,m.chin,m.shoulder,m.span,m.arms,...m.eyes].every(Number.isFinite) &&
      m.height > 0 && m.span > 0 && m.shoulder < m.neck && m.neck < m.chin && m.chin < m.eyes[0]) {
    return { ...m, id:mesh.name, portrait:'hd_vito', retake:true }
  }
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

// Measured collar and shoulder pivots. The gaze socket tracks the acting
// cue, but owns no skin. Eyes, lids and pupils are one painted surface.
function rigVisitor(mesh, {x, z, neck, chin, shoulder, eyes: [eyeY, eyeZ], arms=0, span=1}) {
  const base = bone(null, 'Hips')
  const body = bone(base, 'Jacket', x, shoulder, z)
  const head = bone(body, 'Head', 0, neck - shoulder)
  const eyes = bone(head, 'Gaze', 0, eyeY - neck, eyeZ - z)
  const joints = [base,body,head,eyes]
  // The rigid portions of each sleeve rotate from the shoulder. Keep the
  // paws, key and jacket separate from the neck even in a wide T-pose.
  if (arms) joints.push(bone(body,'SleeveL',-arms,0),bone(body,'SleeveR',arms,0))
  skin(mesh, joints, (px, y) => {
    const distance = Math.abs(px-x)
    if (arms && y < neck && y > shoulder-.21*span && distance > arms*.77) {
      const weight = T.MathUtils.smoothstep(distance,arms*.77,arms*1.58)
      return [px<x?4:5,weight,1]
    }
    if (y >= chin) return [2]
    if (y > neck - .029) return [2, T.MathUtils.smoothstep(y, neck - .029, chin), 1]
    return [1, T.MathUtils.smoothstep(y, shoulder - .07, shoulder + .064)]
  })
  if (arms) {
    joints[4].rotation.z = 1.31
    joints[5].rotation.z = -1.31
  }
}

export function calibrate(scene, slot, live = false) {
  const scan = alignScan(scene, slot)
  if (!scan) return null
  const mesh = scene.children[0]
  if (live && scan.eyes && !scan.retake) rigScan(mesh,scan)
  else if (scan.eyes) rigVisitor(mesh, scan)
  else if (scan.portrait) bindPortrait(mesh,scan,bone,skin)
  else if (slot === 'scale') rigScale(mesh)
  return scan
}

// Fractions of the aligned bounding box, measured from left, bottom, back.
// Only the transverse coordinates matter. Cast inward along the given
// normal to find the exact contact point, even on curved or recessed faces.
const probes = {
  seconds: [0.4314, 0.3904], powder: [0.653, 0.566],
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
  seconds: [0.315, 0.315], glass: [0.3, 0.295], port: [0.286, 0.25],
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

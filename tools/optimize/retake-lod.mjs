import { MeshoptSimplifier as meshopt } from 'meshoptimizer'
import { portraitMetric } from './portrait-metric.mjs'

// High budgets for close inspection. A second stream for motion is optional.
// Leave fine controls, cable, whiskers and the edge of the cuff intact.
export const settings = {
  vito: [136000, 2048, 1536, 1024],
  hd_safe: [58500, 1536, 1024, 768],
  hd_telephone: [69000, 1536, 1024, 768],
  cash_bundle: [44000, 1536, 1024, 768],
  hd_receipt_paw: [56000, 1536, 1024, 768]
}

export function geometry(doc) {
  const root = doc.getRoot()
  const parts = root.listMeshes().flatMap(m=>m.listPrimitives())
  if (parts.length !== 1 || root.listMaterials().length !== 1) throw Error('Expected one Tripo mesh with a PBR material')
  const [p] = parts
  return { name:root.listNodes().find(n=>n.getMesh()).getName(), indices:p.getIndices().getArray(),
    pos:p.getAttribute('POSITION').getArray(), normal:p.getAttribute('NORMAL').getArray(),
    uv:p.getAttribute('TEXCOORD_0').getArray() }
}

// The simplifier changes connectivity only. The retained positions, normals
// and UV seam pairs come from the scan, never an interpolated replacement.
export function simplify(doc, role, target) {
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0]
  const { indices, pos, normal, uv } = geometry(doc)
  const tangent = p.getAttribute('TANGENT')
  if (tangent && (tangent.getType() !== 'VEC4' || !tangent.getArray().every(Number.isFinite))) {
    p.setAttribute('TANGENT',null)
    tangent.dispose()
  }
  if (indices.length <= target*3) return 0
  const count = pos.length/3
  const attributes = new Float32Array(count*5)
  for (let i=0; i<count; ++i) {
    attributes[5*i] = uv[2*i]
    attributes[5*i+1] = uv[2*i+1]
    for (let k=0; k<3; ++k) attributes[5*i+k+2] = normal[3*i+k]
  }
  const portrait = role === 'vito'
  const metric = portrait ? portraitMetric(pos,2.25) : pos
  const weight = portrait ? .53 : .32
  const [lod,error] = meshopt.simplifyWithAttributes(new Uint32Array(indices),metric,3,attributes,5,
    [weight,weight,.018,.018,.018],null,target*3,.00085)
  if (!lod.length || !Number.isFinite(error) || error > .000851) throw Error('Check simplification of '+role)
  const [remap,size] = meshopt.compactMesh(lod)
  p.getIndices().setArray(lod)
  for (const a of p.listAttributes()) {
    const data = a.getArray(), width = a.getElementSize()
    const result = new data.constructor(size*width)
    for (let i=0; i<count; ++i) if (remap[i]<size) {
      for (let k=0; k<width; ++k) result[remap[i]*width+k] = data[i*width+k]
    }
    a.setArray(result)
  }
  return error
}

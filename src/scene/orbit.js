import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { subset } from './compact.js'

// Only authored meshes have a second index stream. Keep artist replacements
// untouched and never substitute this mesh for CPU raycasts or projected ink.
const subjects = new Set(['watch','camera','lighter','jewel_box','dagger','perfume','chalice','mask','ring','luca','mara'])
const packets = new Map()
const motion = new WeakMap()
const table = new WeakMap()

export function prepareOrbit(slot) {
  if (!subjects.has(slot) || !MeshoptDecoder.supported || packets.has(slot)) return
  packets.set(slot, null)
  const script = document.createElement('script')
  script.src = './assets/detail/'+slot+'.js?v=4.2.3'
  script.fetchPriority = 'low'
  script.onload = script.onerror = () => {
    script.remove()
    const record = script.orbit
    if (!Array.isArray(record)) return
    MeshoptDecoder.ready.then(() => packets.set(slot,record), () => {})
  }
  document.head.append(script)
}

function geometryFor(root, mesh, desk) {
  const src = mesh.geometry
  const record = packets.get(root.name)
  if (!record || !src?.index) return
  const [name, vertices, count] = record
  const size = record[desk ? 5 : 3], encoded = record[desk ? 6 : 4]
  const copies = desk ? table : motion
  if (name !== mesh.name || src.attributes.position.count !== vertices ||
      src.index.count !== count || !(size > 0 && size < count && size % 3 === 0)) return
  const stored = copies.get(src)
  if (stored?.version === src.attributes.position.version) return stored.geometry
  try {
    const raw = atob(encoded)
    const bytes = new Uint8Array(raw.length)
    for (let i=0; i<bytes.length; i++) bytes[i]=raw.charCodeAt(i)
    const indices = new Uint32Array(size)
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),size,4,bytes)
    if (indices.some(i => i >= vertices)) throw Error('Invalid orbit')
    const geometry = subset(src,indices)
    if (stored) stored.geometry.dispose()
    else src.addEventListener('dispose', () => {
      copies.get(src)?.geometry.dispose()
      copies.delete(src)
    })
    copies.set(src,{ geometry, version:src.attributes.position.version })
    return geometry
  } catch {
    packets.delete(root.name)
  }
}

// Restore the calibrated mesh before any input handler, evidence query,
// clone or disposal can see the motion geometry.
export function drawOrbit(root, enabled, draw) {
  const mesh = enabled && root?.userData.calibrated && root.children[0]?.children[0]
  const reduced = mesh && geometryFor(root,mesh,enabled === 'desk')
  // Tell the caller whether a full-resolution follow-up is needed.
  // If a packet is missing the original mesh is already on screen.
  if (!reduced) return draw(false)
  const full = mesh.geometry
  mesh.geometry = reduced
  try { return draw(true,reduced) }
  finally { mesh.geometry = full }
}

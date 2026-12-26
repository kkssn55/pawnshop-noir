import * as T from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import embedded from '../motion.bin'

// The compact camera mesh refers only to vertices of the original decoded
// Tripo scan. Copy the fitted positions, skin weights and UVs on first use.
// Compacting referenced vertices also keeps software GL from transforming
// hundreds of thousands of unreferenced vertices for each moving shot.
let length, streams, requested, records = {}
function install(bytes) {
  length = new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true)
  records = JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length)))
  streams = bytes
}
if (embedded) install(embedded)

// This optional index stream uses the same local script path on both
// file: and HTTP. Missing data leaves the original mesh intact.
export function warmMotion() {
  if (streams || requested) return
  requested = true
  const script = document.createElement('script')
  script.src = './assets/motion.js?v=3.3.2'
  script.fetchPriority = 'low'
  script.onload = script.onerror = () => {
    try {
      if (script.motionBytes) install(Uint8Array.from(atob(script.motionBytes), c=>c.charCodeAt(0)))
    } catch { /* The full geometry is still usable. */ }
    script.remove()
  }
  document.head.appendChild(script)
}
const loaded = new WeakMap()
let ready = false
if (MeshoptDecoder.supported) MeshoptDecoder.ready.then(()=>{ready=true},()=>{})

export function compact(mesh) {
  // Guard every camera, including artist previews loading an older stream.
  // The painted catchlights and whisker roots need their original contours.
  if (mesh.skeleton?.getBoneByName('Head')) return
  const src = mesh.geometry
  const entry = records[mesh.name.slice(0,19)]
  if (!ready || !entry || !src.index) return
  const [vertices,full,count,start,size] = entry
  if (vertices!==src.attributes.position.count || full!==(src.userData.pan?.full ?? src.index.count)) return
  if (loaded.has(src)) return loaded.get(src)
  const bytes = streams.subarray(4+length+start,4+length+start+size)
  const indices = new Uint32Array(count)
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),count,4,bytes)
  if (indices.some(v=>v>=vertices)) return
  const used = new Uint32Array(vertices)
  let next = 0
  for (let i=0;i<count;i++) {
    const v = indices[i]
    if (!used[v]) used[v] = ++next
    indices[i] = used[v]-1
  }
  const copy = new T.BufferGeometry()
  for (const [name,attr] of Object.entries(src.attributes)) {
    const n = attr.itemSize
    const array = new attr.array.constructor(n*next)
    for (let i=0;i<vertices;i++) if (used[i]) {
      const dest = (used[i]-1)*n
      for (let j=0;j<n;j++) array[dest+j] = attr.array[i*n+j]
    }
    copy.setAttribute(name,new T.BufferAttribute(array,n,attr.normalized))
  }
  copy.setIndex(new T.BufferAttribute(next<65535 ? new Uint16Array(indices) : indices,1))
  copy.userData.source = src.userData.source || src.uuid
  loaded.set(src,copy)
  src.addEventListener('dispose',()=>{
    copy.dispose()
    loaded.delete(src)
  })
  return copy
}

export function motionDetail(root) {
  const rest = new Map()
  root.traverse(mesh=>{
    if (!mesh.isMesh) return
    const lite = compact(mesh)
    if (!lite) return
    rest.set(mesh,mesh.geometry)
    mesh.geometry = lite
  })
  return () => {
    for (const [mesh,geo] of rest) mesh.geometry = geo
    rest.clear()
  }
}

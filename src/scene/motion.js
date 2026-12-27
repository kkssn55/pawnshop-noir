import { subset } from './compact.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import embedded from '../motion.bin'

// The compact camera mesh refers only to vertices of the original decoded
// Tripo scan. Copy the fitted positions, skin weights and UVs on first use.
// Compacting referenced vertices also keeps software GL from transforming
// hundreds of thousands of unreferenced vertices for each moving shot.
// Only offline artist tools import this stream.
const streams = embedded
const length = new DataView(streams.buffer,streams.byteOffset).getUint32(0,true)
const records = JSON.parse(new TextDecoder().decode(streams.subarray(4,4+length)))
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
  const copy = subset(src,indices)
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

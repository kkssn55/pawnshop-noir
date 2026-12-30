import { WebIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions'
import { markVito } from '../optimize/mark-vito.mjs'
import { geometry, preserveScan } from '../optimize/retake-geometry.mjs'
import config from '../retake-slots.json' with {type:'json'}
const progress = detail => self.postMessage({detail})
const retired=new Set(config.retired)
const digest=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('')
async function processFile({slot,label,raw}) {
  const sha256=await digest(raw)
  const view=new DataView(raw)
  if(view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2 || view.getUint32(8,true)!==raw.byteLength) throw Error('GLB 2.0 파일을 확인해 주세요.')
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,view.getUint32(12,true))))
  const name=meta.nodes.find(n=>n.mesh!==undefined)?.name
  const id=name?.slice(11,19)
  if (!/^tripo_node_[a-zA-Z0-9_-]+$/.test(name) || retired.has(id) || stock.has(id)) throw Error('기존 모델이거나 Tripo 원본이 아닙니다. 새 파일을 확인해 주세요.')
  if([...meta.buffers,...(meta.images||[])].some(r=>r.uri)) throw Error('외부 링크 없이 텍스처가 포함된 GLB를 넣어 주세요.')
  if(meta.meshes.length!==1 || meta.meshes[0].primitives.length!==1 || meta.materials.length!==1) throw Error('단일 Tripo 메시와 PBR 재질이 필요합니다.')
  const io=new WebIO().registerExtensions([Draco]).registerDependencies({
    'draco3d.encoder':await DracoEncoderModule({wasmBinary:encoderWasm}),
    'draco3d.decoder':await DracoDecoderModule({wasmBinary:decoderWasm})
  })
  const doc=await io.readBinary(new Uint8Array(raw))
  const original=geometry(doc)
  const node=doc.getRoot().listNodes().find(n=>n.getMesh())
  const sourceTriangles=original.indices.length/3
  const marks=slot==='vito'?markVito(original.pos):null
  if(marks)node.setExtras({...node.getExtras(),noirVito:marks})
  const {data,...audit}=await preserveScan(doc,io,Draco,digest,progress)
  return {data,report:{slot,file:label,node:name,sourceTriangles,
    original:{bytes:raw.byteLength,sha256},marks,...audit}}
}
onmessage=async e=>{
  try{
    const out=await processFile(e.data)
    postMessage(out,[out.data.buffer])
  }catch(e){postMessage({error:e.message,stack:e.stack})}
}

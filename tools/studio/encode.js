import { WebIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions'
import { MeshoptSimplifier as meshopt } from 'meshoptimizer'
import { markVito } from '../optimize/mark-vito.mjs'
import { geometry, simplify, settings } from '../optimize/retake-lod.mjs'
import config from '../retake-slots.json' with {type:'json'}
import { verify } from '../optimize/check-faces.mjs'
const progress = detail => self.postMessage({detail})
// file: WebKit workers cannot always read blob: image URLs. Request
// the texture from the document's data URI decoder on those hosts.
let mainPixels=false
const output = async (image,size,i,preserveAlpha) => {
  if(mainPixels){
    const bytes=image.slice()
    return new Promise((ok,fail)=>{
      function receive({data}) {
        if(!data.decoded)return
        self.removeEventListener('message',receive)
        if(data.error)fail(Error(data.error))
        else ok(data.result)
      }
      self.addEventListener('message',receive)
      self.postMessage({pixels:bytes,size,i,preserveAlpha},[bytes.buffer])
    })
  }
  const bitmap = await createImageBitmap(new Blob([image]), {colorSpaceConversion:'none'})
  const factor=Math.min(1,size/Math.max(bitmap.width,bitmap.height))
  const w=Math.round(bitmap.width*factor),h=Math.round(bitmap.height*factor)
  if(factor===1) {
    bitmap.close()
    return {data:image,width:w}
  }
  const c=new OffscreenCanvas(w,h),ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(bitmap,0,0,w,h)
  bitmap.close()
  const blob=await c.convertToBlob({type:preserveAlpha?'image/png':'image/jpeg',quality:i===0?.957:.985})
  return {data:new Uint8Array(await blob.arrayBuffer()),width:w}
}
const retired=new Set(config.retired)
const digest=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('')
async function processFile({slot,label,raw,filming}) {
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
  meshopt.useExperimentalFeatures=true
  await meshopt.ready
  const doc=await io.readBinary(new Uint8Array(raw))
  const original=geometry(doc)
  const node=doc.getRoot().listNodes().find(n=>n.getMesh())
  const sourceTriangles=original.indices.length/3
  const marks=slot==='vito'?markVito(original.pos):null
  if(marks)node.setExtras({...node.getExtras(),noirVito:marks})
  const [budget,...widths]=settings[slot]
  progress('UV · NORMAL · LOD')
  const target=filming ? Math.max(budget*5,650000) : budget
  const error=simplify(doc,slot,target)
  const mat=doc.getRoot().listMaterials()[0]
  const textures=[mat.getBaseColorTexture(),mat.getNormalTexture(),mat.getMetallicRoughnessTexture()]
  if(textures.some(t=>!t))throw Error('색상, 법선 또는 금속성 맵이 비어 있습니다.')
  const mapWidths=[]
  if(!filming) {
    for(const [i,t] of textures.entries()){
      const packed=await output(t.getImage(),widths[i],i,i===0&&mat.getAlphaMode()!=='OPAQUE')
      mapWidths.push(packed.width)
      t.setImage(packed.data).setMimeType(packed.data[0]===137?'image/png':'image/jpeg')
    }
  }
  const ref=geometry(doc)
  const compression=doc.createExtension(Draco).setRequired(true)
  progress('DRACO')
  for(const method of [Draco.EncoderMethod.EDGEBREAKER,Draco.EncoderMethod.SEQUENTIAL]){
    compression.setEncoderOptions({method,encodeSpeed:4,decodeSpeed:5,quantizationBits:{POSITION:16,NORMAL:13,TEX_COORD:16}})
    const data=await io.writeBinary(doc)
    const actual=geometry(await io.readBinary(data))
    if(actual.indices.length!==ref.indices.length)continue
    progress('VERIFY')
    const proof=verify(ref,actual,{splitSeams:true})
    const web={sha256:await digest(data),bytes:data.length}
    const report={slot,file:label,node:name,sourceTriangles,original:{bytes:raw.byteLength,sha256},mapWidths,web,error,marks,proof}
    return {data,report}
  }
  throw Error('압축 전후 메시가 일치하지 않습니다.')
}
onmessage=async e=>{
  if(e.data.decoded)return
  mainPixels=!!e.data.mainPixels
  try{
    const out=await processFile(e.data)
    postMessage(out,[out.data.buffer])
  }catch(e){postMessage({error:e.message,stack:e.stack})}
}

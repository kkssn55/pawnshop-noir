// One HD conversion for both the local archive tool and Node intake.
// Re-open the encoded GLB and compare source images, winding and seams.
import { verify } from './check-faces.mjs'

export function geometry(doc) {
  const root = doc.getRoot()
  const parts = root.listMeshes().flatMap(m=>m.listPrimitives())
  if (parts.length !== 1 || root.listMaterials().length !== 1 || parts[0].getMode()!==4)
    throw Error('Expected one Tripo triangle mesh with a PBR material')
  const [p] = parts
  return { name:root.listNodes().find(n=>n.getMesh()).getName(), indices:p.getIndices().getArray(),
    pos:p.getAttribute('POSITION').getArray(), normal:p.getAttribute('NORMAL').getArray(),
    uv:p.getAttribute('TEXCOORD_0').getArray() }
}

function maps(doc) {
  const root=doc.getRoot()
  const [material]=root.listMaterials()
  const channels=[material.getBaseColorTexture(),material.getNormalTexture(),material.getMetallicRoughnessTexture()]
  if(root.listTextures().length!==3 || channels.some(t=>!t?.getImage()?.length) || new Set(channels).size!==3)
    throw Error('Expected three Tripo PBR maps')
  return channels
}

export async function preserveScan(doc, io, Draco, digest, progress=()=>{}) {
  const primitive=doc.getRoot().listMeshes()[0].listPrimitives()[0]
  const tangent=primitive.getAttribute('TANGENT')
  if (tangent && (tangent.getType() !== 'VEC4' || !tangent.getArray().every(Number.isFinite))) {
    primitive.setAttribute('TANGENT',null)
    tangent.dispose()
  }
  const ref=geometry(doc)
  const original=maps(doc)
  // Header-only dimensions. Never round-trip original pixels through canvas.
  const mapWidths=original.map(t=>t.getSize()?.[0])
  if(!mapWidths.every(w=>w>0))throw Error('Unknown texture size')
  const hashes=channels=>Promise.all(channels.map(t=>digest(t.getImage())))
  const imageDigests=await hashes(original)
  const compression=doc.createExtension(Draco).setRequired(true)
  for(const method of [Draco.EncoderMethod.EDGEBREAKER,Draco.EncoderMethod.SEQUENTIAL]) {
    progress('DRACO')
    compression.setEncoderOptions({method,encodeSpeed:4,decodeSpeed:5,
      quantizationBits:{POSITION:18,NORMAL:14,TEX_COORD:16}})
    const data=await io.writeBinary(doc)
    const check=await io.readBinary(data)
    const actual=geometry(check)
    if(actual.indices.length!==ref.indices.length || actual.pos.length<ref.pos.length)continue
    progress('VERIFY')
    const after=await hashes(maps(check))
    if(after.some((id,i)=>id!==imageDigests[i]))throw Error('Changed source PBR maps')
    const proof=verify(ref,actual,{splitSeams:true})
    const web={sha256:await digest(data),bytes:data.length}
    return {data,web,proof,mapWidths,imageDigests,error:0}
  }
  throw Error('Draco changed topology in '+ref.name)
}

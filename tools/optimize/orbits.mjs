// Build additional index streams for the inspection turntable. The GLBs,
// UV coordinates, colour, normals and material maps remain byte-identical.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const assets = new URL('../../assets/', import.meta.url)
const out = new URL('detail/',assets)
const targets = {
  watch:9500, lighter:7200, camera:10500,
  jewel_box:11000, dagger:8200, perfume:7400,
  chalice:10500, ring:9200, mask:14200,
  luca:27500, mara:31000
}
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.decoder':await draco.createDecoderModule()
})
MeshoptSimplifier.useExperimentalFeatures = true
await Promise.all([MeshoptSimplifier.ready,MeshoptEncoder.ready])
await mkdir(out,{recursive:true})
for (const [slot,target] of Object.entries(targets)) {
  const doc = await io.readBinary(await readFile(new URL('models/'+slot+'.glb',assets)))
  const node = doc.getRoot().listNodes().find(n=>n.getMesh())
  const [p] = node.getMesh().listPrimitives()
  const pos = p.getAttribute('POSITION').getArray()
  const uv = p.getAttribute('TEXCOORD_0').getArray()
  const base = new Uint32Array(p.getIndices().getArray())
  const [lod,error] = MeshoptSimplifier.simplifyWithAttributes(base,pos,3,uv,2,[.075,.075],null,target*3,.021)
  const data = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(lod.buffer),lod.length,4)
  const name = node.getName()
  if(!name.startsWith('tripo_node_') || !lod.length || lod.length%3 || lod.length>=base.length) throw Error(slot)
  // A script payload also works when a player opens the offline ZIP over file://.
  const packet = [name,pos.length/3,base.length,lod.length,Buffer.from(data).toString('base64')]
  await writeFile(new URL(slot+'.js',out),'document.currentScript.orbit='+JSON.stringify(packet)+'\n')
  console.log(slot,base.length/3,'→',lod.length/3,'err',error.toFixed(5),data.length,'bytes')
}

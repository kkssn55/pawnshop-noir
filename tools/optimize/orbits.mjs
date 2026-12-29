// Build additional index streams for the inspection turntable. The GLBs,
// UV coordinates, colour, normals and material maps remain byte-identical.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { callers, portraitMetric } from './callers.mjs'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const assets = new URL('../../assets/', import.meta.url)
const out = new URL('detail/',assets)
const targets = {
  watch:9500, lighter:7200, camera:10500,
  jewel_box:11000, dagger:8200, perfume:7400,
  chalice:10500, ring:9200, mask:14200,
  luca:27500, mara:31000
}
// Pin the eyes and muzzle on the two authored callers. The same pupils and eyelids
// then catch light in a close-up, in motion and on a low-power display.
function landmarks(slot, pos) {
  const luca = slot === 'luca'
  const center = luca ? -.014 : -.0268
  const low = luca ? .849 : .86
  const high = luca ? .881 : .899
  const locks = new Uint8Array(pos.length / 3)
  for (let i = 0; i < locks.length; i++) {
    const x = Math.abs(pos[i*3]-center), y = pos[i*3+1], z = pos[i*3+2]
    if (x < .027 && z > .126 && y >= low-.061 && y < low) locks[i] = 1
    if (x < .06 && z > .115 && y >= low && y <= high) locks[i] = 1
  }
  return locks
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
  const scan = callers[slot]
  const portrait = scan && node.getName().startsWith('tripo_node_'+scan.node)
  const metric = portrait ? portraitMetric(pos, slot==='luca' ? 2 : 1.4) : pos
  const locks = portrait ? landmarks(slot,pos) : null
  // Smooth geometric error alone can destroy tiny metal reflections.
  // Minimize the error of the scanned normals and UVs as well.
  const normal = p.getAttribute('NORMAL').getArray()
  const attr = portrait ? uv : new Float32Array(5*pos.length/3)
  if (!portrait) for (let i=0; i<pos.length/3; i++) {
    attr.set(uv.subarray(2*i,2*i+2),5*i)
    attr.set(normal.subarray(3*i,3*i+3),5*i+2)
  }
  const weights = portrait ? [.8,.8] : [.18,.18,.052,.052,.052]
  const simplify = (faces,error) => MeshoptSimplifier.simplifyWithAttributes(
    base,metric,3,attr,weights.length,weights,locks,faces*3,error)
  const [lod,error] = simplify(target,portrait ? .021 : .12)
  const data = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(lod.buffer),lod.length,4)
  const name = node.getName()
  if(!name.startsWith('tripo_node_') || !lod.length || lod.length%3 || lod.length>=base.length) throw Error(slot)
  // A script payload also works when a player opens the offline ZIP over file://.
  const packet = [name,pos.length/3,base.length,lod.length,Buffer.from(data).toString('base64')]
  if (!portrait && !scan) {
    // A second, finer stream for a desk-sized lot. The display error cap
    // takes priority over the target count. Close-ups keep every triangle.
    const [desk, bound] = simplify(target*3,.024)
    if (desk.length > lod.length && desk.length < base.length) {
      const full = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(desk.buffer),desk.length,4)
      packet.push(desk.length,Buffer.from(full).toString('base64'))
      console.log(slot,'desk',desk.length/3,'err',bound.toFixed(6),full.length,'bytes')
    }
  }
  await writeFile(new URL(slot+'.js',out),'document.currentScript.orbit='+JSON.stringify(packet)+'\n')
  console.log(slot,base.length/3,'→',lod.length/3,'err',error.toFixed(5),data.length,'bytes')
}

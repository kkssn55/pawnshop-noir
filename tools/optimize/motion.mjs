// Optional index lists for camera moves. These address decoded vertices of
// the checked-in scans, including the original UV and skin bind positions.
// No model, texture or high-detail index in assets/models is rewritten.
import { writeFile, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import shots from '../retake-slots.json' with { type:'json' }

const source = new URL('../../assets/models/',import.meta.url)
const manifest = new URL('../../docs/retakes-manifest.json',import.meta.url)
const retakes = existsSync(manifest) ? JSON.parse(await readFile(manifest)) : {}
const retakeNames=Object.values(shots.models).map(([slot])=>slot)
if (existsSync(manifest) && (Object.keys(retakes).length !== retakeNames.length ||
    !retakeNames.every(slot=>retakes[slot+'.glb']?.web?.sha256))) {
  throw Error('Expected the five retake models together')
}
const budgets = JSON.parse(await readFile(new URL('../../src/dressing.json',import.meta.url)))
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule()
})
MeshoptSimplifier.useExperimentalFeatures = true
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready])
const limits = {
  // Preserve all four cats in motion. Small changes to the eye contours
  // remain visible even when most of the suit is behind the counter.
  scale:25700, fake_gem:1360, broken_watch:2700, scrap_iron:1800,
  hd_counter:3100, hd_window_rain:5300, hd_shelf_goods_a:9200, hd_door:3100, hd_hand_closeup:3800, hd_neon_sign:1650,
  hd_balance_scale:32600, hd_treasure_pile:14300, hd_fake_treasure:11200,
  hd_debt_ledger:3730, hd_contract_set:5870, hd_telephone_book:4930,
  hd_ashtray_cigar:1550, hd_ledger:2600, hd_desk_lamp:2360, hd_key_board:2900
}
// Only the optional artist preview uses motion.bin. The shooting negatives
// and the full-resolution resting mesh never pass through this reduction.
// Do not reuse the small distant-set budgets for the four new close-ups.
for (const [file,record] of Object.entries(retakes)) {
  if (file === 'vito.glb') continue
  limits[file.slice(0,-4)] = Math.ceil(record.triangles * .35)
}
const records = {}
const payload = []
let offset = 0
for (const slot of new Set([...Object.keys(limits), ...Object.keys(budgets)])) {
  const name = slot+'.glb'
  const data = await readFile(new URL(name,source))
  const retake = retakes[name]
  if (retake && createHash('sha256').update(data).digest('hex') !== retake.web.sha256) {
    throw Error('Retake manifest mismatch for '+name)
  }
  const doc = await io.readBinary(data)
  const n = doc.getRoot().listNodes().find(n=>n.getMesh())
  const p = n.getMesh().listPrimitives()[0]
  const pos = p.getAttribute('POSITION').getArray()
  const uv = p.getAttribute('TEXCOORD_0').getArray()
  const base = new Uint32Array(p.getIndices().getArray())
  const target = limits[slot] ?? Math.round(budgets[slot][0]*.078)
  // The scale's column is also bent into scrollwork, the dial and needle.
  // Preserve longitudinal samples even on straight runs. Otherwise a flat
  // column saves triangles in the shop but kinks when wrapped into an arc.
  const column = slot === 'scale'
  const attributes = column ? new Float32Array(uv.length*2) : uv
  if (column) for(let i=0;i<pos.length/3;i++){
    const x=pos[i*3],y=pos[i*3+1]
    const post=Math.abs(x)<.051 && (y>.115 && y<.615 || y>.793)
    const phase=y*136.
    attributes.set([uv[i*2],uv[i*2+1],post ? Math.cos(phase) : 0, post ? Math.sin(phase) : 0],i*4)
  }
  const weights = column ? [.051,.051,.053,.053] : [.051,.051]
  const [lod, error] = target*3 >= base.length ? [base,0] :
    MeshoptSimplifier.simplifyWithAttributes(base,pos,3,attributes,weights.length,weights,null,target*3,retake ? .0015 : .026)
  const encoded = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(lod.buffer),lod.length,4)
  const key = n.getName().slice(0,19)
  if (records[key] || !key.startsWith('tripo_node_') || !lod.length || lod.length%3) throw Error(slot)
  records[key] = [pos.length/3,base.length,lod.length,offset,encoded.length]
  payload.push(encoded)
  offset+=encoded.length
  console.log(slot,base.length/3,'->',lod.length/3,'err',error.toFixed(5),encoded.length)
}
const header = Buffer.from(JSON.stringify(records))
const length = Buffer.alloc(4)
length.writeUInt32LE(header.length)
const binary = Buffer.concat([length,header,...payload])
console.log(binary.length,'bytes')
await writeFile(process.argv[2] ?? new URL('../../src/motion.bin',import.meta.url),binary)

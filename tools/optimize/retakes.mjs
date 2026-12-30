// Preserve all source triangles and images. Only compress the geometry stream.
// Run after tools/retakes.py. No file inside assets/ is changed by this command.
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { markVito } from './mark-vito.mjs'
import { geometry,preserveScan } from './retake-geometry.mjs'

const [, , source, output] = process.argv
if (!source || !output) throw Error('Usage: node tools/optimize/retakes.mjs ORIGINALS NEW_WEB_DIRECTORY')
const table = JSON.parse(await readFile(join(source,'retakes.json'), 'utf8'))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule()
})
async function encode(file, entry) {
  const {slot,node,sha256,bytes,triangles} = entry
  const input = await readFile(join(source,file))
  if (hash(input) !== sha256 || input.length !== bytes) throw Error('Source changed since intake '+file)
  const doc = await io.readBinary(input)
  const before = geometry(doc)
  if (before.name !== node || before.indices.length !== triangles * 3) throw Error('Unexpected scan '+file)
  const marks = slot === 'vito' ? markVito(before.pos) : undefined
  if (marks) {
    const n = doc.getRoot().listNodes().find(n=>n.getMesh())
    n.setExtras({...n.getExtras(),noirVito:marks})
  }
  const {data,web,proof,mapWidths,imageDigests,error}=await preserveScan(doc,io,Draco,hash)
  if (imageDigests.some((id,i)=>id!==entry.imageDigests[i]))throw Error('Source maps changed in '+file)
  await writeFile(join(output,slot+'.glb'),data,{flag:'wx'})
  return {original:{file,sha256,bytes},web,node,marks,sourceTriangles:triangles,
    triangles:proof.triangles,mapWidths,imageDigests,error,draco:proof}
}

const slots = Object.values(table).map(r=>r.slot)
if (slots.length!==5 || !['vito','hd_telephone','hd_safe','hd_receipt_paw','cash_bundle'].every(k=>slots.includes(k))) throw Error('Expected five retake slots')
await mkdir(output)
const manifest = {}
for (const [file, entry] of Object.entries(table)) {
  if (file !== (entry.slot==='vito' ? 'hd_vito' : entry.slot)+'.glb') throw Error('Incorrect filename '+file)
  const row = await encode(file,entry)
  manifest[entry.slot+'.glb'] = row
  console.log(entry.slot, row.sourceTriangles, '→', row.triangles, 'triangles,', row.web.bytes, 'bytes')
}
await writeFile(join(output,'manifest.json'), JSON.stringify(manifest,null,2)+'\n')

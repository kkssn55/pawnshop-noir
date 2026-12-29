// Preserve all source triangles and images. Only compress the geometry stream.
// Run after tools/retakes.py. No file inside assets/ is changed by this command.
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import sharp from 'sharp'
import { markVito } from './mark-vito.mjs'
import { verify } from './verify-cast.mjs'
import { geometry } from './retake-lod.mjs'

const [, , source, output] = process.argv
if (!source || !output) throw Error('Usage: node tools/optimize/retakes.mjs ORIGINALS NEW_WEB_DIRECTORY')
const table = JSON.parse(await readFile(join(source,'retakes.json'), 'utf8'))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule()
})
sharp.concurrency(2)
sharp.cache(false)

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
  const primitive = doc.getRoot().listMeshes()[0].listPrimitives()[0]
  const tangent = primitive.getAttribute('TANGENT')
  if (tangent && (tangent.getType() !== 'VEC4' || !tangent.getArray().every(Number.isFinite))) {
    primitive.setAttribute('TANGENT',null)
    tangent.dispose()
  }
  const mat = doc.getRoot().listMaterials()[0]
  const textures = [mat.getBaseColorTexture(),mat.getNormalTexture(),mat.getMetallicRoughnessTexture()]
  const mapWidths = await Promise.all(textures.map(async tex => (await sharp(tex.getImage()).metadata()).width))
  const imageDigests = textures.map(t=>hash(t.getImage()))
  const compression = doc.createExtension(Draco).setRequired(true)
  const reference = geometry(doc)
  for (const method of [Draco.EncoderMethod.EDGEBREAKER,Draco.EncoderMethod.SEQUENTIAL]) {
    compression.setEncoderOptions({method,encodeSpeed:4,decodeSpeed:5,
      quantizationBits:{POSITION:18,NORMAL:14,TEX_COORD:16}})
    const packed = await io.writeBinary(doc)
    const check = await io.readBinary(packed)
    const actual = geometry(check)
    if (actual.indices.length !== reference.indices.length) continue
    const stats = verify(reference,actual,{splitSeams:true})
    const material = check.getRoot().listMaterials()[0]
    const after = [material.getBaseColorTexture(),material.getNormalTexture(),material.getMetallicRoughnessTexture()]
    if (actual.pos.length < reference.pos.length || after.some((tex,i)=>hash(tex.getImage())!==imageDigests[i]))
      throw Error('Geometry or PBR mismatch '+file)
    await writeFile(join(output,slot+'.glb'),packed,{flag:'wx'})
    return {original:{file,sha256,bytes},web:{bytes:packed.length,sha256:hash(packed)},
      node,marks,sourceTriangles:triangles,triangles:stats.triangles,mapWidths,imageDigests,error:0,draco:stats}
  }
  throw Error('Draco changed topology in '+file)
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

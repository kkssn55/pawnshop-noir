// Exercise the offline worker's actual encoder on a named source or an
// installed master. No GLB is saved.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { geometry,preserveScan } from './retake-geometry.mjs'

const hash=b=>createHash('sha256').update(b).digest('hex')
const io=new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.encoder':await draco.createEncoderModule(),
  'draco3d.decoder':await draco.createDecoderModule()
})
const audits=JSON.parse(await readFile(new URL('../../docs/masters.json',import.meta.url)))
const files=process.argv.slice(2)
if(!files.length)files.push('assets/models/camera.glb')
for (const file of files) {
  const id=basename(file)
  const input=await readFile(file)
  const audit=audits[id]
  assert.ok([audit.artist.sha256,audit.master.sha256].includes(hash(input)),id+' hash')
  const doc=await io.readBinary(input)
  const triangles=geometry(doc).indices.length/3
  const {data,proof,mapWidths,imageDigests,error,web}=await preserveScan(doc,io,Draco,hash)
  assert.equal(proof.triangles,triangles)
  assert.equal(triangles,audit.geometry.triangles)
  assert.equal(error,0)
  assert.deepEqual([...imageDigests].sort(),[...audit.imageDigests].sort())
  assert.equal(web.sha256,hash(data))
  console.log(id,triangles,mapWidths.join('/'),imageDigests.length,'maps verified')
}

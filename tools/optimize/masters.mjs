// Reversible image transport, full topology. Use a clean separate staging directory.
// node --max-old-space-size=8192 masters.mjs SOURCE_BY_SLOT DESTINATION [slot ...]
import { readFile, writeFile, mkdir, readdir, realpath, rename } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { scanGeometry, verifyGeometry } from './geometry-check.mjs'
const [, , source, output, ...filter] = process.argv
if (!source || !output || resolve(source) === resolve(output)) throw Error('Expected distinct source and output directories')
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(), 'draco3d.decoder': await draco.createDecoderModule()
})
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const files = filter.length ? filter.map(k => k + '.glb') : (await readdir(source)).filter(p => p.endsWith('.glb')).sort()
await mkdir(output, { recursive: true })
if ((await realpath(source)) === (await realpath(output))) throw Error('Output resolves to the original directory')
for (const file of files) {
  if (basename(file)!==file) throw Error('Expected a slot name without directories')
  const src = await readFile(join(source, file))
  const doc = await io.readBinary(src)
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const tangent = primitive.getAttribute('TANGENT')
      // Some exports have a non-conformant tangent. Derive TBN from the real UV map in the shader.
      if (tangent && (tangent.getType() !== 'VEC4' || !tangent.getArray().every(Number.isFinite))) {
        primitive.setAttribute('TANGENT', null)
        tangent.dispose()
      }
    }
  }
  // The Draco writer may rewrite accessors. Retain a detached source
  // until every oriented triangle has been accounted for.
  const before = structuredClone(scanGeometry(doc.getRoot(),sha))
  const ext = doc.createExtension(KHRDracoMeshCompression).setRequired(true)
  const methods = KHRDracoMeshCompression.EncoderMethod
  let saved = false
  for (const method of [methods.EDGEBREAKER, methods.SEQUENTIAL]) {
    ext.setEncoderOptions({
      method, encodeSpeed: 5, decodeSpeed: 6,
      quantizationBits: { POSITION: 18, NORMAL: 14, TEX_COORD: 16 }
    })
    const bytes = await io.writeBinary(doc)
    const after = scanGeometry((await io.readBinary(bytes)).getRoot(),sha)
    if (after.tri.length !== before.tri.length || after.p.length < before.p.length) continue
    const proof = verifyGeometry(before,after)
    if (proof.unmatched || proof.undefined_normal_corners) continue
    // Replace the directory entry, never the file behind a link. The
    // original library may itself be an index of symlinks or hardlinks.
    const temporary=join(output,'.'+randomUUID()+'.tmp')
    await writeFile(temporary,bytes,{flag:'wx'})
    await rename(temporary,join(output,file))
    console.log(JSON.stringify({file, input: sha(src), stored: sha(bytes), size: bytes.length, method,
      faces: proof.triangles, vertices: proof.vertices_out, images: after.textures, proof}))
    saved = true
    break
  }
  if (!saved) throw Error('Geometry drift in ' + file)
}

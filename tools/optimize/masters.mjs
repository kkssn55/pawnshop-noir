// Reversible image transport, full topology. Use a clean separate staging directory.
// node --max-old-space-size=8192 masters.mjs SOURCE_BY_SLOT DESTINATION [slot ...]
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
const [, , source, output, ...filter] = process.argv
if (!source || !output || resolve(source) === resolve(output)) throw Error('Expected distinct source and output directories')
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(), 'draco3d.decoder': await draco.createDecoderModule()
})
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const inspect = doc => {
  const prims = doc.getRoot().listMeshes().flatMap(m => m.listPrimitives())
  return {
    faces: prims.reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
    vertices: prims.reduce((n, p) => n + p.getAttribute('POSITION').getCount(), 0),
    images: doc.getRoot().listTextures().map(t => sha(t.getImage())).sort()
  }
}
const files = filter.length ? filter.map(k => k + '.glb') : (await readdir(source)).filter(p => p.endsWith('.glb')).sort()
await mkdir(output, { recursive: true })
for (const file of files) {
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
  const before = inspect(doc)
  const ext = doc.createExtension(KHRDracoMeshCompression).setRequired(true)
  const methods = KHRDracoMeshCompression.EncoderMethod
  let saved = false
  for (const method of [methods.EDGEBREAKER, methods.SEQUENTIAL]) {
    ext.setEncoderOptions({
      method, encodeSpeed: 5, decodeSpeed: 6,
      quantizationBits: { POSITION: 18, NORMAL: 14, TEX_COORD: 16 }
    })
    const bytes = await io.writeBinary(doc)
    const after = inspect(await io.readBinary(bytes))
    if (after.faces !== before.faces || after.vertices < before.vertices) continue
    if (JSON.stringify(after.images) !== JSON.stringify(before.images)) throw Error('Image drift in ' + file)
    await writeFile(join(output, file), bytes)
    console.log(JSON.stringify({file, input: sha(src), stored: sha(bytes), size: bytes.length, method, ...after}))
    saved = true
    break
  }
  if (!saved) throw Error('Geometry drift in ' + file)
}

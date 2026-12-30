// Historical v4.2 exporter. It simplifies surfaces and resizes maps.
// For current masters, including characters and exhibits, use masters.mjs.
// Offline conversion for the 17 Tripo scans. Never rewrite the artist's originals.
// Rebuild into a separate directory and compare manifest.json before deployment.
import { callers, reduceCaller, fitCornea } from './callers.mjs'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import sharp from 'sharp'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

// --callers only needs the two new HD scans. In a full rebuild, give
// NEW_CAST_DIR all four replacements to avoid resurrecting the old pair.
const onlyCallers = process.argv[2] === '--callers'
const [, , src, dest, portraits] = onlyCallers
  ? [null, null, process.argv[3], process.argv[4], process.argv[3]] : process.argv
if (!src || !dest || resolve(src) === resolve(dest)) throw Error('Usage: node pack.mjs SOURCE_DIR NEW_OUTPUT_DIR [NEW_CAST_DIR]')
const names = onlyCallers ? Object.keys(callers) : Object.keys(JSON.parse(await readFile(new URL('../../src/slots.json', import.meta.url))))
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule()
})
sharp.concurrency(2)
sharp.cache(false)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const faces = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives())
  .reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0)
const manifest = {}
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready])

// Additional triangle indices for the moving scale and its tiny props. Keep
// every vertex, PBR channel, UV seam and full-detail index in the GLB. The
// extra stream addresses the *decoded* vertex order, which Draco can change.
const pan = { scale: [46000, 0.0009], fake_gem: [4500, 0.006],
  broken_watch: [4500, 0.006], scrap_iron: [4500, 0.006] }
const primitive = check => check.getRoot().listMeshes()[0].listPrimitives()[0]
const same = (a, b) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)
  .equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength))

await mkdir(dest, { recursive: true })
for (const slot of names) {
  const name = slot + '.glb'
  const caller = portraits && callers[slot]
  const file = caller?.file || { boss:'hd_owner.glb', vito:'hd_vito.glb' }[slot]
  const input = await readFile(file && portraits ? join(portraits, file) : join(src, name))
  const doc = await io.readBinary(input)
  const root = doc.getRoot()
  const [material] = root.listMaterials()
  if (root.listMaterials().length !== 1 || !root.listNodes()[0]?.getName().startsWith('tripo_node_')) {
    throw Error('Unexpected scan format in ' + name)
  }
  const sourceTriangles = faces(doc)
  for (const mesh of root.listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const attr = primitive.getAttribute('TANGENT')
      if (attr && (attr.getType() !== 'VEC4' || !attr.getArray().every(Number.isFinite))) {
        primitive.setAttribute('TANGENT', null)
        attr.dispose()
      }
    }
  }
  if (caller) {
    const p = primitive(doc)
    if (root.listMeshes().length !== 1 || root.listMeshes()[0].listPrimitives().length !== 1 ||
        p.listAttributes().length !== 3) throw Error('Expected one XYZ / normal / UV mesh in ' + file)
    const result = await reduceCaller(slot, {
      name: root.listNodes()[0].getName(), indices: p.getIndices().getArray(),
      pos: p.getAttribute('POSITION').getArray(), normal: p.getAttribute('NORMAL').getArray(),
      uv: p.getAttribute('TEXCOORD_0').getArray()
    })
    p.getIndices().setArray(result.indices)
    p.getAttribute('POSITION').setArray(result.pos)
    p.getAttribute('NORMAL').setArray(result.normal)
    p.getAttribute('TEXCOORD_0').setArray(result.uv)
  }
  const initial = faces(doc)
  // Small items only occupy a few dozen screen pixels on the right pan.
  // Preserve full chroma in tangent-space normals and packed material maps.
  const factor = ['fake_gem', 'broken_watch', 'scrap_iron'].includes(slot) ? 0.5 : 1
  const maps = [
    [material.getBaseColorTexture(), 2048, caller ? 91 : file ? 92 : 93],
    [material.getNormalTexture(), caller ? 1344 : file ? 1024 : 1536, 94],
    [material.getMetallicRoughnessTexture(), caller ? 832 : 1024, file && !caller ? 90 : 91]
  ]
  for (const [tex, width, quality] of maps) {
    let map = sharp(tex.getImage()).resize({ width: width * factor, withoutEnlargement: true })
    if (caller && tex === material.getMetallicRoughnessTexture()) map = await fitCornea(slot, map)
    const data = await map.jpeg({ quality, chromaSubsampling: '4:4:4', optimiseCoding: true }).toBuffer()
    tex.setImage(data).setMimeType('image/jpeg').setName(tex.getName().replace(/\.png$/, '.jpg'))
  }
  const dracoExt = doc.createExtension(KHRDracoMeshCompression).setRequired(true)
  const encode = async method => {
    dracoExt.setEncoderOptions({
      method, encodeSpeed: 4, decodeSpeed: caller ? 6 : 5, quantizationBits: { POSITION: 16, NORMAL: 12, TEX_COORD: 16 }
    })
    const bytes = await io.writeBinary(doc)
    return [bytes, await io.readBinary(bytes)]
  }
  const methods = KHRDracoMeshCompression.EncoderMethod
  let method = methods.EDGEBREAKER
  let [packed, check] = await encode(method)
  // Edgebreaker may discard degenerate triangles. Keep the source face
  // count even there by using sequential encoding for such a mesh.
  if (faces(check) !== initial) {
    method = methods.SEQUENTIAL
    const next = await encode(method)
    packed = next[0]
    check = next[1]
  }
  let panTriangles
  if (pan[slot]) {
    const [target, tolerance] = pan[slot]
    const p = primitive(check)
    const pos = p.getAttribute('POSITION').getArray()
    const [lod, error] = MeshoptSimplifier.simplify(p.getIndices().getArray(), pos, 3, target * 3, tolerance)
    if (error > tolerance) throw Error('Excessive deviation on ' + name)
    const encoded = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(lod.buffer), lod.length, 4)
    panTriangles = lod.length / 3
    const node = root.listNodes()[0]
    node.setExtras({ ...node.getExtras(), noirPan: {
      count: lod.length, vertices: pos.length / 3, indices: Buffer.from(encoded).toString('base64')
    } })
    const [enhanced, after] = await encode(method)
    if (!same(pos, primitive(after).getAttribute('POSITION').getArray())) throw Error('LOD index drift on ' + name)
    packed = enhanced
    check = after
  }
  const triangles = faces(check)
  if (triangles !== initial || check.getRoot().listTextures().length !== 3) {
    throw Error('Geometry or PBR channel lost in ' + name + ' ' + initial + ' → ' + triangles)
  }
  for (const accessor of check.getRoot().listAccessors()) {
    if (!accessor.getArray().every(Number.isFinite)) throw Error('Nonfinite data in ' + name)
  }
  manifest[name] = {
    original: { bytes: input.length, sha256: sha(input), file: portraits ? file : undefined },
    web: { bytes: packed.length, sha256: sha(packed) },
    sourceTriangles: caller ? sourceTriangles : undefined, triangles, panTriangles, mapWidths: maps.map(([, width]) => width * factor)
  }
  await writeFile(join(dest, name), packed)
  console.log(name, input.length, '→', packed.length, triangles, 'triangles')
}
await writeFile(join(dest, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

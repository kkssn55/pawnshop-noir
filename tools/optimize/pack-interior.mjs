// Offline conversion for the 28 HD Tripo pawnshop interior assets.
// Produces Draco-compressed web GLBs with compacted LOD0 geometry, 4:4:4 JPEG
// PBR maps, and an embedded Meshopt LOD1 index stream (noirLod) sharing the
// decoded vertex buffer for zero-allocation distance/motion LOD switching.
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import sharp from 'sharp'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const [, , src, dest, manifestPath] = process.argv
if (!src || !dest || resolve(src) === resolve(dest)) {
  throw Error('Usage: node pack-interior.mjs SOURCE_DIR OUTPUT_DIR [MANIFEST_PATH]')
}

const specs = JSON.parse(await readFile(new URL('../../src/interior-slots.json', import.meta.url), 'utf8'))
const tiers = {
  hero:   { lod0: [22000, 0.02],  lod1: [6500, 0.05], maps: [[1024, 90], [768, 90], [512, 87]] },
  mid:    { lod0: [14000, 0.03],  lod1: [4000, 0.07], maps: [[768, 88],  [512, 88], [384, 85]] },
  accent: { lod0: [10000, 0.035], lod1: [2800, 0.09], maps: [[512, 87],  [512, 87], [256, 84]] }
}

const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule()
})
sharp.concurrency(2)
sharp.cache(false)
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready])

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const faces = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives())
  .reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0)
const firstPrim = doc => doc.getRoot().listMeshes()[0].listPrimitives()[0]
const same = (a, b) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)
  .equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength))

function compactPrimitive(prim, targetTris, tolerance) {
  const idxAcc = prim.getIndices()
  const posAcc = prim.getAttribute('POSITION')
  const origIndices = new Uint32Array(idxAcc.getArray())
  const origTris = origIndices.length / 3
  if (origTris <= targetTris) return origTris
  const pos = new Float32Array(posAcc.getArray())
  // LockBorder preserves UV seam vertices so texture islands never tear.
  let [simplified] = MeshoptSimplifier.simplify(origIndices, pos, 3, targetTris * 3, tolerance, ['LockBorder'])
  if (simplified.length >= origIndices.length) {
    ;[simplified] = MeshoptSimplifier.simplify(origIndices, pos, 3, targetTris * 3, tolerance * 2.5)
  }
  const indices = new Uint32Array(simplified)
  const [remap, uniqueVertices] = MeshoptSimplifier.compactMesh(indices)
  for (const semantic of prim.listSemantics()) {
    const attr = prim.getAttribute(semantic)
    const size = attr.getElementSize()
    const srcArr = attr.getArray()
    const dstArr = new srcArr.constructor(uniqueVertices * size)
    for (let oldIdx = 0; oldIdx < remap.length; oldIdx++) {
      const newIdx = remap[oldIdx]
      if (newIdx === 0xffffffff) continue
      for (let k = 0; k < size; k++) dstArr[newIdx * size + k] = srcArr[oldIdx * size + k]
    }
    attr.setArray(dstArr)
  }
  idxAcc.setArray(indices)
  return indices.length / 3
}

await mkdir(dest, { recursive: true })
const manifest = {}

for (const [slot, meta] of Object.entries(specs)) {
  const tier = tiers[meta.tier]
  const name = slot + '.glb'
  const input = await readFile(join(src, name))
  const doc = await io.readBinary(input)
  const root = doc.getRoot()
  const [material] = root.listMaterials()
  if (!material || root.listMeshes().length !== 1) {
    throw Error('Unexpected interior scan format in ' + name)
  }
  const sourceTriangles = faces(doc)
  const prim = firstPrim(doc)

  for (const semantic of prim.listSemantics()) {
    const attr = prim.getAttribute(semantic)
    if (semantic === 'TANGENT' && (attr.getType() !== 'VEC4' || !attr.getArray().every(Number.isFinite))) {
      prim.setAttribute('TANGENT', null)
      attr.dispose()
    }
  }

  compactPrimitive(prim, tier.lod0[0], tier.lod0[1])
  const lod0Target = faces(doc)

  const channels = [
    [material.getBaseColorTexture(), ...tier.maps[0]],
    [material.getNormalTexture(), ...tier.maps[1]],
    [material.getMetallicRoughnessTexture(), ...tier.maps[2]]
  ]
  const mapWidths = []
  for (const [tex, width, quality] of channels) {
    if (!tex) continue
    const data = await sharp(tex.getImage())
      .resize({ width, withoutEnlargement: true })
      .jpeg({ quality, chromaSubsampling: '4:4:4', optimiseCoding: true })
      .toBuffer()
    const metaOut = await sharp(data).metadata()
    mapWidths.push(metaOut.width)
    tex.setImage(data).setMimeType('image/jpeg').setName((tex.getName() || slot).replace(/\.(png|jpg|jpeg)$/i, '') + '.jpg')
  }

  const dracoExt = doc.createExtension(KHRDracoMeshCompression).setRequired(true)
  const encode = async method => {
    dracoExt.setEncoderOptions({
      method, encodeSpeed: 4, decodeSpeed: 5,
      quantizationBits: { POSITION: 14, NORMAL: 10, TEX_COORD: 14 }
    })
    const bytes = await io.writeBinary(doc)
    return [bytes, await io.readBinary(bytes)]
  }
  const methods = KHRDracoMeshCompression.EncoderMethod
  let method = methods.EDGEBREAKER
  let [packed, check] = await encode(method)
  if (faces(check) !== lod0Target) {
    method = methods.SEQUENTIAL
    ;[packed, check] = await encode(method)
  }

  // Build Meshopt LOD1 index stream against the Draco-decoded vertex order.
  const decodedPrim = firstPrim(check)
  const pos = new Float32Array(decodedPrim.getAttribute('POSITION').getArray())
  const baseIdx = new Uint32Array(decodedPrim.getIndices().getArray())
  const lod1Goal = Math.min(tier.lod1[0], Math.max(600, Math.floor((baseIdx.length / 3) * 0.35)))
  let [lodIndices] = MeshoptSimplifier.simplify(baseIdx, pos, 3, lod1Goal * 3, tier.lod1[1], ['LockBorder'])
  if (lodIndices.length >= baseIdx.length * 0.85) {
    ;[lodIndices] = MeshoptSimplifier.simplify(baseIdx, pos, 3, lod1Goal * 3, tier.lod1[1] * 2.5)
  }
  let lodTriangles
  if (lodIndices.length >= 9 && lodIndices.length < baseIdx.length) {
    const encoded = MeshoptEncoder.encodeIndexBuffer(
      new Uint8Array(lodIndices.buffer, lodIndices.byteOffset, lodIndices.byteLength),
      lodIndices.length, 4
    )
    lodTriangles = lodIndices.length / 3
    const node = root.listNodes()[0]
    node.setExtras({
      ...node.getExtras(),
      noirLod: {
        count: lodIndices.length,
        vertices: pos.length / 3,
        indices: Buffer.from(encoded).toString('base64')
      }
    })
    const [enhanced, after] = await encode(method)
    if (!same(pos, firstPrim(after).getAttribute('POSITION').getArray())) {
      throw Error('LOD index drift on ' + name)
    }
    packed = enhanced
    check = after
  }

  const triangles = faces(check)
  for (const accessor of check.getRoot().listAccessors()) {
    if (!accessor.getArray().every(Number.isFinite)) throw Error('Nonfinite data in ' + name)
  }

  // Record bounding box on the final decoded mesh so layout verification is exact.
  const finalPos = firstPrim(check).getAttribute('POSITION')
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], el = [0, 0, 0]
  for (let i = 0; i < finalPos.getCount(); i++) {
    finalPos.getElement(i, el)
    for (let k = 0; k < 3; k++) {
      if (el[k] < min[k]) min[k] = el[k]
      if (el[k] > max[k]) max[k] = el[k]
    }
  }

  manifest[name] = {
    tier: meta.tier,
    zone: meta.zone,
    original: { bytes: input.length, sha256: sha(input), triangles: sourceTriangles },
    web: { bytes: packed.length, sha256: sha(packed) },
    triangles,
    lodTriangles,
    mapWidths,
    bounds: {
      min: min.map(v => +v.toFixed(4)),
      max: max.map(v => +v.toFixed(4)),
      size: max.map((v, i) => +(v - min[i]).toFixed(4))
    }
  }
  await writeFile(join(dest, name), packed)
  console.log(
    name.padEnd(25),
    `${(input.length / 1e6).toFixed(2)}MB → ${(packed.length / 1024).toFixed(0)}KB`,
    `tris: ${sourceTriangles} → ${triangles} (LOD1: ${lodTriangles ?? '-'})`
  )
}

const outManifest = manifestPath ? resolve(manifestPath) : join(dest, 'manifest.json')
await writeFile(outManifest, JSON.stringify(manifest, null, 2) + '\n')

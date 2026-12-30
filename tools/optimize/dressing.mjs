// Historical v4.2 exporter. It simplifies surfaces and resizes maps.
// For current masters, including characters and exhibits, use masters.mjs.
// Deterministic distribution copies for the Tripo set. Budgets are in triangles
// and albedo texels. Keep the original files outside the checkout.
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import sharp from 'sharp'
import { MeshoptSimplifier as meshopt } from 'meshoptimizer'

const [, , src, dest, catalog='dressing'] = process.argv
if (!['dressing','salon'].includes(catalog)) throw Error('Expected dressing or salon')
if (!src || !dest || resolve(src) === resolve(dest)) throw Error('Usage: node dressing.mjs SOURCE_DIR NEW_OUTPUT_DIR [dressing|salon]')
const budgets = JSON.parse(await readFile(new URL(`../../src/${catalog}.json`, import.meta.url)))
const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule()
})
sharp.concurrency(2)
sharp.cache(false)
meshopt.useExperimentalFeatures = true
await meshopt.ready
const summary = bytes => ({ bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
const manifest = {}

// Both street scans include the same three disconnected objects in different
// orientations. Use one letterbox and one crate, omit the floating bin lid.
// The ledger has a small detached sliver of brass above the far right corner.
const keep = {
  hd_street_exterior: (x, y, z) => z > 0,
  hd_rain_props: (x, y, z) => z < -0.03,
  hd_ledger: (x, y) => y < 0.23
}

function reduce(p, slot, budget) {
  const pos = p.getAttribute('POSITION').getArray()
  const normals = p.getAttribute('NORMAL').getArray()
  const uv = p.getAttribute('TEXCOORD_0').getArray()
  const source = p.getIndices().getArray()
  const selected = keep[slot]
  let indices = source
  if (selected) {
    const included = i => selected(pos[3*i],pos[3*i+1],pos[3*i+2])
    const faces = []
    for (let i=0;i<source.length;i+=3) {
      const [a,b,c] = source.subarray(i,i+3)
      if (included(a) !== included(b) || included(a) !== included(c)) {
        throw Error('Part boundary crosses a face in '+slot)
      }
      if (included(a)) faces.push(a,b,c)
    }
    indices = new Uint32Array(faces)
  }
  if (indices.length % 3 || !indices.length) throw Error('Check disconnected parts of ' + slot)
  // UV seams and hard edges matter more than small variations in a flat panel.
  const attribs = new Float32Array(pos.length / 3 * 5)
  for (let i = 0; i < pos.length / 3; i++) {
    attribs.set(normals.subarray(i*3, i*3+3), i*5)
    attribs.set(uv.subarray(i*2, i*2+2), i*5+3)
  }
  const [lod, error] = meshopt.simplifyWithAttributes(new Uint32Array(indices), pos, 3,
    attribs, 5, [0.012, 0.012, 0.012, 0.13, 0.13], null, Math.min(indices.length, budget*3), 0.018)
  const [remap, size] = meshopt.compactMesh(lod)
  p.getIndices().setArray(lod)
  for (const key of p.listSemantics()) {
    const attr = p.getAttribute(key)
    // Derive tangents from the final topology and UVs in the PBR shader.
    if (key === 'TANGENT') {
      p.setAttribute(key, null)
      attr.dispose()
      continue
    }
    const width = attr.getElementSize()
    const old = attr.getArray()
    const data = new old.constructor(size * width)
    for (let i = 0; i < remap.length; i++) {
      if (remap[i] < size) data.set(old.subarray(i*width, i*width+width), remap[i]*width)
    }
    attr.setArray(data)
  }
  return { sourceTriangles: source.length/3, error: +error.toFixed(6) }
}

await mkdir(dest, { recursive: true })
for (const [slot, [budget, width]] of Object.entries(budgets)) {
  const name = slot + '.glb'
  const input = await readFile(join(src, name))
  const doc = await io.readBinary(input)
  const root = doc.getRoot()
  if (root.listMaterials().length !== 1 || root.listMeshes().length !== 1 ||
    !root.listNodes()[0]?.getName().startsWith('tripo_node_')) throw Error('Unexpected scan ' + name)
  const geometry = reduce(root.listMeshes()[0].listPrimitives()[0], slot, budget)
  const [mat] = root.listMaterials()
  const maps = [[mat.getBaseColorTexture(), width, 92], [mat.getNormalTexture(), width/2, 94],
    [mat.getMetallicRoughnessTexture(), width/2, 90]]
  const mapWidths = []
  for (const [tex, size, quality] of maps) {
    if (!tex) continue
    const data = await sharp(tex.getImage()).resize({ width: size, withoutEnlargement: true })
      .jpeg({ quality, chromaSubsampling: '4:4:4', optimiseCoding: true }).toBuffer()
    tex.setImage(data).setMimeType('image/jpeg').setName(tex.getName().replace(/\.png$/, '.jpg'))
    mapWidths.push((await sharp(data).metadata()).width)
  }
  doc.createExtension(Draco).setRequired(true).setEncoderOptions({
    method: Draco.EncoderMethod.EDGEBREAKER, encodeSpeed: 4, decodeSpeed: 5,
    quantizationBits: { POSITION: 16, NORMAL: 12, TEX_COORD: 16 }
  })
  const packed = await io.writeBinary(doc)
  const check = (await io.readBinary(packed)).getRoot()
  const triangles = check.listMeshes()[0].listPrimitives()[0].getIndices().getCount()/3
  if (!triangles || check.listTextures().length !== mapWidths.length ||
    !check.listAccessors().every(a => a.getArray().every(Number.isFinite))) throw Error('Invalid data in ' + name)
  manifest[name] = { original: summary(input), web: summary(packed), ...geometry, triangles, mapWidths }
  await writeFile(join(dest, name), packed)
  console.log(name, input.length, '→', packed.length, triangles, 'triangles')
}
await writeFile(join(dest, catalog + '-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

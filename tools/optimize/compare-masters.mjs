// Compare decoded geometry, independently of mesh compression order.
// node tools/optimize/compare-masters.mjs ORIGINAL_SLOTS assets/models [camera ...]
// Output is UTF-8 CSV. Any missed face fails the audit.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Logger, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import { verifyGeometry } from './geometry-check.mjs'

const [, , originals, encoded, ...filter] = process.argv
if (!originals || !encoded) throw Error('Expected a source directory by slot and a directory of delivered models')
const manifest = JSON.parse(await readFile(new URL('../../docs/masters.json', import.meta.url)))
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({'draco3d.decoder': await draco.createDecoderModule()})
const sha = b => createHash('sha256').update(b).digest('hex')

async function load(path, expected) {
  const bytes = await readFile(path)
  if (sha(bytes) !== expected) throw Error('Unrecognized file: '+path)
  const doc = (await io.readBinary(bytes)).getRoot()
  const primitives = doc.listMeshes().flatMap(m => m.listPrimitives())
  if (primitives.length !== 1 || primitives[0].getMode() !== 4) throw Error('Expected a single scanned mesh')
  const mesh = primitives[0]
  const read = key => {
    const field = mesh.getAttribute(key)
    const array = field.getArray()
    if (field.getNormalized() || !(array instanceof Float32Array)) throw Error('Expected floating-point '+key)
    return array
  }
  return { p:read('POSITION'), uv:read('TEXCOORD_0'), n:read('NORMAL'), tri:mesh.getIndices().getArray(),
    textures:doc.listTextures().map(t=>sha(t.getImage())).sort() }
}

let first=true
for (const slot of (filter.length ? filter.map(s=>s+'.glb') : Object.keys(manifest))) {
  const entry=manifest[slot]
  const a=await load(join(originals,slot),entry.artist.sha256)
  const b=await load(join(encoded,slot),entry.master.sha256)
  const row=verifyGeometry(a,b)
  if(first)console.log(['\uFEFFslot',...Object.keys(row)].join(','))
  first=false
  console.log([slot,...Object.values(row)].join(','))
  if(row.unmatched || row.undefined_normal_corners)process.exitCode=1
}

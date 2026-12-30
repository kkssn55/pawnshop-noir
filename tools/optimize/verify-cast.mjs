// Compare a Tripo export to its web GLB before fitting. Draco can reorder
// vertices and triangles. A face count alone misses flipped faces, broken
// UV seams, moved eyelids or an old scan republished under the same name.
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'

import { verify } from './check-faces.mjs'
export { verify }

async function run([originals,output,overrides]) {
  if(!originals||!output)throw Error('Usage: node verify-cast.mjs ORIGINAL_DIR WEB_DIR [NEW_CAST_DIR]')
  const {NodeIO}=await import('@gltf-transform/core')
  const {KHRDracoMeshCompression:Draco}=await import('@gltf-transform/extensions')
  const {default:draco}=await import('draco3dgltf')
  const io=new NodeIO().registerExtensions([Draco]).registerDependencies({
    'draco3d.decoder':await draco.createDecoderModule()
  })
  async function read(file) {
    const root=(await io.read(file)).getRoot()
    const primitives=root.listMeshes().flatMap(mesh=>mesh.listPrimitives())
    assert.equal(primitives.length,1,'Expected a one-piece Tripo scan in '+file)
    const [p]=primitives
    return {name:root.listNodes()[0].getName(),indices:p.getIndices().getArray(),
      pos:p.getAttribute('POSITION').getArray(),uv:p.getAttribute('TEXCOORD_0').getArray(),
      normal:p.getAttribute('NORMAL').getArray()}
  }
  const {callers,reduceCaller}=await import('./callers.mjs')
  for(const id of ['vito','boss','luca','mara']){
    const caller=overrides && callers[id]
    const override=caller?.file || {vito:'hd_vito.glb',boss:'hd_owner.glb'}[id]
    const input=override&&overrides?join(overrides,override):join(originals,id+'.glb')
    const original=await read(input)
    const source=caller ? await reduceCaller(id,original) : original
    const report=verify(source,await read(join(output,id+'.glb')),{splitSeams:!!caller})
    console.log(id,JSON.stringify(report))
  }
}
if (fileURLToPath(import.meta.url)===process.argv[1]) await run(process.argv.slice(2))

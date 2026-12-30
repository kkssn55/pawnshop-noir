import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile,readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import config from '../tools/retake-slots.json' with { type:'json' }
import { exhibits,categories } from '../src/game/exhibits.js'

const bytes = name => readFile(new URL('../'+name,import.meta.url))
const read = async name => JSON.parse(await bytes(name))
const hd = existsSync(new URL('../docs/retakes-manifest.json',import.meta.url))
const retakes = hd ? await read('docs/retakes-manifest.json') : {}

test('the vault covers every Tripo GLB exactly once in both languages', async () => {
  const actors = await read('src/slots.json')
  const set = await read('src/dressing.json')
  const slots = Object.keys(actors).concat(Object.keys(set), Object.keys(await read('src/salon.json')))
  assert.equal(slots.length,51)
  assert.deepEqual(exhibits.map(e=>e.slot).sort(), slots.sort())
  for (const e of exhibits) {
    for (const pair of [e.name,e.story,categories[e.group]]) {
      assert.equal(pair.length,2)
      assert.match(pair[0],/[가-힣]/)
      assert.match(pair[1],/[a-z]/i)
      assert.doesNotMatch(pair[1],/[가-힣]/)
    }
  }
})

test('HD builds expose both extra slots in the bilingual catalog, with no duplicates', async () => {
  const { bundle } = await import('../tools/build.mjs')
  const compiled = await bundle({entryPoints:['src/game/exhibits.js'],format:'esm',
    define:{PAWNSHOP_HD:JSON.stringify({revision:'hd-test'})},write:false,logLevel:'silent'})
  const {exhibits:all} = await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'))
  assert.equal(all.length,53)
  assert.deepEqual(all.map(v=>v.slot).sort(),[...exhibits.map(v=>v.slot),'cash_bundle','hd_receipt_paw'].sort())
  for (const e of all) for (const [ko,en] of [e.name,e.story]) {
    assert.match(ko,/[가-힣]/)
    assert.match(en,/[a-z]/i)
    assert.doesNotMatch(en,/[가-힣]/)
  }
})

if (hd) test('all five HD models match their source, web manifest and verified topology', async () => {
  assert.deepEqual(Object.keys(retakes).sort(),Object.values(config.models).map(([slot])=>slot+'.glb').sort())
  const nodes=new Set(),hashes=new Set()
  for (const [file,[slot]] of Object.entries(config.models)) {
    const name=slot+'.glb'
    const {original,node,web,sourceTriangles,triangles,draco,mapWidths,error,marks}=retakes[name]
    assert.equal(original.file,file)
    assert.match(original.sha256,/^[0-9a-f]{64}$/)
    assert.ok(original.bytes>0)
    assert.ok(!config.retired.includes(node.slice(11,19)))
    nodes.add(node)
    hashes.add(original.sha256)
    const data=await bytes('assets/models/'+name)
    assert.equal(data.length,web.bytes)
    assert.equal(createHash('sha256').update(data).digest('hex'),web.sha256)
    const info=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
    const mesh=info.nodes.find(n=>n.mesh!==undefined)
    assert.equal(mesh.name,node)
    assert.match(node,/^tripo_node_/)
    if(slot==='vito') {
      assert.deepEqual(mesh.extras.noirVito,marks)
      assert.ok(marks.chin<marks.eyes[0] && marks.shoulder<marks.neck)
    }
    const p=info.meshes[mesh.mesh].primitives[0]
    const m=info.materials[p.material]
    assert.ok(p.extensions.KHR_draco_mesh_compression)
    for(const attr of ['POSITION','TEXCOORD_0','NORMAL']) assert.ok(attr in p.attributes)
    assert.ok(m.normalTexture && m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture)
    assert.equal(info.images.length,3)
    assert.ok(info.images.every(a=>a.bufferView!==undefined && !a.uri))
    assert.equal(mapWidths.length,3)
    assert.ok(mapWidths.every(width=>width>0))
    assert.deepEqual(textureHashes(data,info),[...retakes[name].imageDigests].sort())
    assert.equal(info.accessors[p.indices].count,3*triangles)
    assert.equal(triangles,sourceTriangles)
    assert.equal(error,0)
    assert.equal(draco.triangles,triangles)
    assert.ok(draco.position<=.00002 && draco.uv<=.00002 && draco.normal<=.0013)
  }
  assert.equal(nodes.size,5)
  assert.equal(hashes.size,5)
})

// Hash the embedded encoded image, not just its extent. Resizing and then
// resampling back to 4K must fail this test even when the header looks fine.
const hash = b => createHash('sha256').update(b).digest('hex')
function textureHashes(data,info) {
  const base=20+data.readUInt32LE(12)+8
  return info.images.map(img=>{
    assert.equal(img.uri,undefined)
    const {byteOffset=0,byteLength}=info.bufferViews[img.bufferView]
    return hash(data.subarray(base+byteOffset,base+byteOffset+byteLength))
  }).sort()
}

test('all artists’ master meshes and the exact encoded images ship intact',async()=>{
  const masters=await read('docs/masters.json')
  const names=exhibits.map(e=>e.slot+'.glb').sort()
  assert.deepEqual(Object.keys(masters).sort(),names)
  let faces=0,images=0
  for(const name of names){
    if (retakes[name]) continue
    const {geometry:g,artist,master,imageDigests}=masters[name]
    const data=await bytes('assets/models/'+name)
    assert.match(artist.sha256,/^[0-9a-f]{64}$/)
    assert.equal(data.length,master.bytes,name)
    assert.equal(hash(data),master.sha256,name)
    const info=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
    assert.deepEqual(textureHashes(data,info),imageDigests,name)
    let triangles=0,vertices=0
    for(const primitive of info.meshes.flatMap(m=>m.primitives)){
      const attrs=primitive.attributes
      for (const k of ['NORMAL','TEXCOORD_0','POSITION'])assert.ok(k in attrs,name)
      assert.ok(primitive.extensions.KHR_draco_mesh_compression,name)
      triangles+=info.accessors[primitive.indices].count/3
      vertices+=info.accessors[attrs.POSITION].count
      const material=info.materials[primitive.material]
      assert.ok(material.pbrMetallicRoughness.baseColorTexture,name)
      if(imageDigests.length===3)assert.ok(material.normalTexture && material.pbrMetallicRoughness.metallicRoughnessTexture,name)
    }
    assert.equal(triangles,g.triangles,name)
    assert.equal(vertices,g.decodedVertices,name)
    assert.ok(vertices>=g.vertices,name)
    faces+=triangles
    images+=info.images.length
  }
  if(!hd){
    assert.equal(faces,15793870)
    assert.equal(images,151)
  }
})

test('only distant scenery may use the small duplicate set',async()=>{
  const files=(await readdir('assets/distance')).sort()
  const resized=await read('docs/distance.json')
  assert.equal(files.length,16+Object.keys(resized).length)
  const primary=new Set(['hd_counter','hd_desk_lamp','hd_door','hd_key_board','hd_ledger','hd_telephone',
    'hd_hand_closeup','hd_safe','hd_loupe_tools','hd_wall_panel','hd_contract_set','cash_bundle','hd_receipt_paw'])
  const room=await read('src/dressing.json')
  const manifest=await read('docs/dressing-manifest.json')
  for (const file of files) {
    const slot=file.slice(0,-4)
    assert.ok(!primary.has(slot)&&slot in room,slot)
    const data=await bytes('assets/distance/'+file)
    const old=resized[slot]||manifest[file].web
    if(resized[slot]) {
      const source=await bytes('assets/models/'+file)
      assert.equal(hash(source),old.master)
      const geometry=raw=>{
        const n=raw.readUInt32LE(12)
        const doc=JSON.parse(raw.toString('utf8',20,n+20))
        const images=new Set(doc.images.map(x=>x.bufferView))
        return doc.bufferViews.map(({byteOffset=0,byteLength})=>
          hash(raw.subarray(28+n+byteOffset,28+n+byteOffset+byteLength))).filter((_,i)=>!images.has(i))
      }
      assert.deepEqual(geometry(data),geometry(source))
    }
    assert.equal(hash(data),old.sha256,file)
    assert.equal(data.length,old.bytes,file)
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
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
  assert.deepEqual(Object.keys(retakes).sort(),Object.keys(config.web).map(slot=>slot+'.glb').sort())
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
    assert.ok(mapWidths.every((width,i)=>width>0 && width<=config.web[slot][i+1]))
    assert.equal(info.accessors[p.indices].count,3*triangles)
    assert.ok(triangles>0 && triangles<=sourceTriangles && error>=0 && error<=.000851)
    if (sourceTriangles<=config.web[slot][0]) assert.equal(triangles,sourceTriangles)
    assert.equal(draco.triangles,triangles)
    assert.ok(draco.position<=.00002 && draco.uv<=.00002 && draco.normal<=.0013)
  }
  assert.equal(nodes.size,5)
  assert.equal(hashes.size,5)
})

for (const [catalog, cap] of [['dressing',12],['salon',5]]) {
  test(catalog+' retains scan provenance, UVs and every supplied PBR channel', async () => {
    const scans = await read('docs/'+catalog+'-manifest.json')
    const plans = await read('src/'+catalog+'.json')
    let total = 0
    for (const [id,[budget]] of Object.entries(plans)) {
      const name=id+'.glb'
      // The old room manifest describes the original, smaller telephone and
      // safe. The replacement group above has its own HD budgets and hashes.
      if(retakes[name]) continue
      const data = await bytes('assets/models/'+name)
      const { web,triangles,sourceTriangles,mapWidths } = scans[name]
      assert.equal(data.length,web.bytes)
      assert.equal(createHash('sha256').update(data).digest('hex'),web.sha256)
      assert.ok(triangles > 0 && triangles <= sourceTriangles && triangles <= budget)
      total += web.bytes
      const info = JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
      assert.match(info.nodes[0].name,/^tripo_node_/)
      assert.equal(info.images.length,mapWidths.length)
      assert.ok(info.images.every(a=>a.bufferView !== undefined && !a.uri))
      const m=info.materials[0]
      assert.ok(m.pbrMetallicRoughness.baseColorTexture)
      if (id !== 'hd_floor') assert.ok(m.normalTexture && m.pbrMetallicRoughness.metallicRoughnessTexture)
      const primitive=info.meshes[0].primitives[0]
      assert.ok(primitive.extensions.KHR_draco_mesh_compression)
      for (const key of ['NORMAL','TEXCOORD_0','POSITION']) assert.ok(key in primitive.attributes)
      assert.equal(info.accessors[primitive.indices].count,triangles*3)
    }
    assert.ok(total < cap*1024**2)
  })
}

test('camera motion indices address only the vertices of their matching Tripo mesh', async () => {
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js')
  await MeshoptDecoder.ready
  const motion=await bytes('src/motion.bin')
  const base=4+motion.readUInt32LE(0)
  const records=JSON.parse(motion.subarray(4,base))
  for (const slot of ['luca','mara','vito','boss']) {
    const scan=await bytes('assets/models/'+slot+'.glb')
    const json=JSON.parse(scan.subarray(20,20+scan.readUInt32LE(12)))
    const key=json.nodes.find(n=>n.mesh!==undefined).name.slice(0,19)
    assert.ok(!(key in records), 'Reduced face in motion on '+slot)
  }
  const slots=['scale','fake_gem','broken_watch','scrap_iron',...Object.keys(await read('src/dressing.json')),
    ...Object.keys(await read('src/salon.json')),...(hd?['cash_bundle','hd_receipt_paw']:[])]
  const segments=[]
  for(const slot of slots) {
    const scan=await bytes('assets/models/'+slot+'.glb')
    const json=JSON.parse(scan.subarray(20,20+scan.readUInt32LE(12)))
    const node=json.nodes.find(n=>n.mesh!==undefined)
    const p=json.meshes[node.mesh].primitives[0]
    const key=node.name.slice(0,19)
    assert.ok(records[key],slot)
    const [vertices,full,count,offset,length]=records[key]
    assert.equal(vertices,json.accessors[p.attributes.POSITION].count)
    assert.equal(full,json.accessors[p.indices].count)
    assert.ok(count>0 && count%3===0 && count<=full)
    const reduced=new Uint32Array(count)
    const packed=motion.subarray(base+offset,base+offset+length)
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(reduced.buffer),count,4,packed)
    assert.ok(reduced.every(i=>i<vertices),slot)
    segments.push([offset,length])
    delete records[key]
  }
  assert.deepEqual(records,{})
  let end=0
  for (const [offset,length] of segments.sort((a,b)=>a[0]-b[0])) {
    assert.equal(offset,end)
    end+=length
  }
  assert.equal(base+end,motion.length)
})

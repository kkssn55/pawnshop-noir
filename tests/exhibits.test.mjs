import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { exhibits,categories } from '../src/game/exhibits.js'

const bytes = name => readFile(new URL('../'+name,import.meta.url))
const read = async name => JSON.parse(await bytes(name))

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

for (const [catalog, cap] of [['dressing',12],['salon',5]]) {
  test(catalog+' retains scan provenance, UVs and every supplied PBR channel', async () => {
    const scans = await read('docs/'+catalog+'-manifest.json')
    const plans = await read('src/'+catalog+'.json')
    let total = 0
    for (const [id,[budget]] of Object.entries(plans)) {
      const name=id+'.glb'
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
    ...Object.keys(await read('src/salon.json'))]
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

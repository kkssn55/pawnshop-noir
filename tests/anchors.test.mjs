import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pin } from '../tools/anchors.js'
import { pools } from '../src/game/catalog.js'
import { testimony } from '../src/game/testimony.js'

function chunks(buffer) {
  const length = new DataView(buffer).getUint32(12, true)
  const end = 20 + length
  assert.equal(end % 4, 0)
  assert.equal(new DataView(buffer).getUint32(8,true), buffer.byteLength)
  const data = new TextDecoder().decode(new Uint8Array(buffer,20,length))
  return { doc:JSON.parse(data), payload:new Uint8Array(buffer,end) }
}

const move = (name,x=0) => ({ name, translation:[x,.2,-.4], rotation:[0,1,0,0] })

test('placing and moving all 72 sockets keeps Tripo binary data, node IDs and scene transforms', async () => {
  let count = 0
  for (const lot of pools.flat()) {
    const {model, clues} = lot
    const original = await readFile('assets/models/'+model+'.glb')
    let glb = Uint8Array.from(original).buffer
    const { doc, payload } = chunks(glb)
    const names = [...clues.map(c=>'clue_'+c.id),...testimony[model].sites.map(s=>'site_'+s.kind)]
    for (const name of names) glb=pin(glb,move(name))
    for (const name of names) glb=pin(glb,move(name,.52))
    const {doc:next,payload:same}=chunks(glb)
    assert.ok(Buffer.from(payload).equals(same))
    assert.deepEqual(next.nodes.slice(0,doc.nodes.length),doc.nodes)
    assert.deepEqual(next.meshes,doc.meshes)
    assert.equal(next.nodes.length,doc.nodes.length+names.length)
    for(const [i,name] of names.entries()){
      const id=doc.nodes.length+i
      assert.ok(next.scenes[next.scene??0].nodes.includes(id))
      assert.deepEqual(next.nodes[id],{...move(name,.52),extras:{pawnshopAnchor:1}})
      count++
    }
  }
  assert.equal(count,72)
})

test('reject unrelated or non-finite transforms before touching a GLB',()=>{
  for(const sample of [move('Head'),move('site_secret'),move('clue_lock',NaN),
    {...move('site_acid'),rotation:[0,0,0,0]}]) {
    assert.throws(()=>pin(new ArrayBuffer(0),sample),/Invalid anchor/)
  }
  assert.throws(()=>pin(new ArrayBuffer(8),move('clue_lock')),/Invalid GLB/)
})

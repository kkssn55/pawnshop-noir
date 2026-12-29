import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { BufferAttribute, BufferGeometry } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { prepareOrbit, drawOrbit } from '../src/scene/orbit.js'
import { subset } from '../src/scene/compact.js'

test('compact geometry preserves the UVs, normalized colour and winding of the referenced vertices',()=>{
  const source=new BufferGeometry()
  source.setAttribute('position',new BufferAttribute(new Float32Array(5*3),3))
  source.setAttribute('uv',new BufferAttribute(new Float32Array([0,1, .5,.25, 1,.5, .25,1, 1,0]),2))
  source.setAttribute('color',new BufferAttribute(new Uint8Array([0,100,200,10,20]),1,true))
  const small=subset(source,new Uint32Array([3,4,1, 3,1,2]))
  assert.deepEqual([...small.index.array],[0,1,2, 0,2,3])
  assert.deepEqual([...small.attributes.uv.array],[.25,1, 1,0, .5,.25, 1,.5])
  assert.deepEqual([...small.attributes.color.array],[10,20,100,200])
  assert.equal(small.attributes.color.normalized,true)
  assert.equal(source.attributes.position.count,5)
})

test('all motion packets match the shipped GLBs and restore the exact scan after each draw',async () => {
  const folder=new URL('../assets/detail/',import.meta.url)
  const files=await readdir(folder)
  assert.equal(files.length,11)
  await MeshoptDecoder.ready
  const previous=globalThis.document
  let script
  globalThis.document={createElement:()=>({remove(){}}),head:{append(s){script=s}}}
  try {
    for(const file of files) {
      const name=file.slice(0,-3)
      const glb=await readFile(new URL('../models/'+name+'.glb',folder))
      const header=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
      const node=header.nodes.find(n=>n.mesh!==undefined)
      const mesh=header.meshes[node.mesh].primitives[0]
      const original=new BufferGeometry()
      const vertices=header.accessors[mesh.attributes.POSITION].count
      const indices=header.accessors[mesh.indices].count
      original.setAttribute('position',new BufferAttribute(new Float32Array(vertices*3),3))
      original.setIndex(new BufferAttribute(new Uint32Array(indices),1))
      const part={geometry:original,name:node.name}
      const root={name,userData:{calibrated:true},children:[{children:[part]}]}
      const draw=()=>part.geometry
      script=null
      prepareOrbit(name)
      assert.ok(script.src.startsWith('./assets/detail/'+file+'?'))
      assert.equal(drawOrbit(root,true,draw),original,'still loading')
      assert.equal(drawOrbit(root,true,compact=>compact),false,'missing packet already drew the full lot')
      script.orbit=JSON.parse((await readFile(new URL(file,folder),'utf8')).replace(/^document\.currentScript\.orbit=/,''))
      script.onload()
      await MeshoptDecoder.ready
      const fast=drawOrbit(root,true,draw)
      assert.notEqual(fast,original,name)
      assert.equal(drawOrbit(root,true,compact=>compact),true,'motion mesh is active')
      assert.equal(drawOrbit(root,false,compact=>compact),false,'full lot at rest')
      assert.ok(fast.index.count>0 && fast.index.count<indices)
      assert.ok(fast.attributes.position.count<vertices)
      assert.equal(draw(),original)
      assert.equal(drawOrbit(root,true,draw),fast)
      const desk=drawOrbit(root,'desk',draw)
      if (['luca','mara'].includes(name)) assert.equal(desk,original)
      else {
        assert.ok(desk.index.count>fast.index.count && desk.index.count<indices)
        assert.equal(drawOrbit(root,'desk',draw),desk)
        assert.equal(drawOrbit(root,true,draw),fast)
        assert.equal(draw(),original)
        assert.equal(drawOrbit(root,'desk',(_,geometry)=>geometry),desk)
      }
      assert.equal(drawOrbit(root,false,draw),original)
      assert.throws(()=>drawOrbit(root,true,()=>{throw Error('context lost')}),/context lost/)
      assert.equal(draw(),original)
      part.name='replacement'
      assert.equal(drawOrbit(root,true,draw),original)
      part.name=node.name
      root.userData.calibrated=false
      assert.equal(drawOrbit(root,true,draw),original)
      let freed=false
      fast.addEventListener('dispose',()=>{freed=true})
      original.dispose()
      assert.ok(freed)
    }
  } finally {
    if (previous===undefined) delete globalThis.document
    else globalThis.document=previous
  }
})

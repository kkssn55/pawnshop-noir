import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { BufferAttribute, BufferGeometry } from 'three'
import { partition } from '../src/live/packets.js'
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

test('draw packets preserve position/UV indices, triangle counts, winding and seam duplicates',()=>{
  for(const Count of [Uint16Array,Uint32Array]){
    const positions=new Float32Array(3*403)
    for(let i=0;i<positions.length;i++) positions[i]=Math.sin(i*.033)*.45+.5
    const sequence=new Count(503*3)
    for(let i=0;i<sequence.length;i++)sequence[i]=(i*17+3)%403
    const original=sequence.slice()
    const packed=partition(positions,sequence)
    const triangles=indices=>Array.from({length:indices.length/3},(_,i)=>
      indices.subarray(3*i,3*i+3).join(',')).sort()
    assert.deepEqual(sequence,original)
    assert.deepEqual(triangles(packed.sequence),triangles(original))
    assert.equal(packed.boxes.at(-1),sequence.length)
    assert.ok(packed.boxes.every(Number.isFinite))
    let start=0
    for(let k=0;k<packed.boxes.length;k+=12){
      const end=packed.boxes[k+11]
      assert.ok(end>start && end%3===0)
      for(let j=start;j<end;j++)for(let c=0;c<3;c++){
        const value=positions[packed.sequence[j]*3+c]
        assert.ok(Math.abs(value-packed.boxes[k+c])<=packed.boxes[k+3+c]+.000001)
      }
      start=end
    }
  }
})

test('no auxiliary low-resolution stream on the evidence camera or the moving actor',async()=>{
  const paths=await Promise.all(['counter','stage','rig'].map(n=>readFile('src/live/'+n+'.js','utf8')))
  for(const code of paths) assert.doesNotMatch(code,/\.setDrawRange|drawOrbit|panDetail|motion\.bin|setPixelRatio\(\.5/)
})

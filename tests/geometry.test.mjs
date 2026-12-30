import test from 'node:test'
import assert from 'node:assert/strict'
import { scanGeometry, verifyGeometry } from '../tools/optimize/geometry-check.mjs'

const ref={
  p:[0,0,0, 1,0,0, 1,1,0, 0,1,0],
  uv:[0,0, 1,0, 1,1, 0,1],
  n:[0,0,1, 0,0,1, 0,0,1, 0,0,1],
  tri:[0,1,2, 2,3,0],
  textures:['albedo','normal']
}
const delta = change => verifyGeometry(ref,{...ref,...change})

test('source audit accepts cyclic face order, quantization and a split seam',()=>{
  const s=delta({
    tri:[3,4,2, 1,2,4],p:[...ref.p,-.000001,0,0],
    uv:[...ref.uv,.000005,0],n:[...ref.n,0,.0001,1]
  })
  assert.equal(s.unmatched,0)
  assert.equal(s.vertices_out-s.vertices_in,1)
  assert.equal(+s.max_position_ppm,1)
  assert.equal(+s.max_uv_px_at_4096,.02048)
  assert.ok(+s.max_normal_deg>0 && +s.max_normal_deg<.006)
})

test('one face cannot be substituted for another or reversed with counts intact',()=>{
  assert.equal(delta({tri:[0,1,2, 0,1,2]}).unmatched,1)
  assert.equal(delta({tri:[0,2,1, 0,3,2]}).unmatched,2)
  assert.throws(()=>delta({tri:[0,1,2]}),/count/)
})

test('source audit catches shifted UVs, geometry, flipped normals and lost maps',()=>{
  assert.equal(delta({p:[.0005,...ref.p.slice(1)]}).unmatched,2)
  assert.equal(delta({uv:[.003,...ref.uv.slice(1)]}).unmatched,2)
  assert.equal(delta({n:[0,0,-1,...ref.n.slice(3)]}).unmatched,2)
  assert.equal(delta({n:[0,0,0,...ref.n.slice(3)]}).undefined_normal_corners,2)
  assert.throws(()=>delta({textures:['albedo']}),/Image/)
})

test('the studio packing command keeps the full scan and checks all oriented faces',async()=>{
  const {readFile}=await import('node:fs/promises')
  const tool=file=>readFile(new URL('../tools/optimize/'+file,import.meta.url),'utf8')
  const command=JSON.parse(await tool('package.json')).scripts['pack-glbs']
  assert.match(command,/\bmasters\.mjs$/)
  const float=values=>({getNormalized:()=>false,getArray:()=>new Float32Array(values)})
  const fields={POSITION:float(ref.p),NORMAL:float(ref.n),TEXCOORD_0:float(ref.uv)}
  const mesh={getMode:()=>4,getIndices:()=>({getCount:()=>6,getArray:()=>ref.tri}),getAttribute:k=>fields[k]}
  const doc={listMeshes:()=>[{listPrimitives:()=>[mesh]}],listTextures:()=>ref.textures.map(k=>({getImage:()=>k}))}
  const read=()=>scanGeometry(doc,x=>x)
  const original=read()
  assert.equal(verifyGeometry(original,read()).matched_oriented_triangles,2)
  fields.TEXCOORD_0=float([.004,...ref.uv.slice(1)])
  assert.equal(verifyGeometry(original,read()).unmatched,2)
  delete fields.NORMAL
  assert.throws(read,/Missing NORMAL/)
})

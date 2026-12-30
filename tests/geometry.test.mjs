import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyGeometry } from '../tools/optimize/geometry-check.mjs'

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

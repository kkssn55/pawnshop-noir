import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verify } from '../tools/optimize/verify-cast.mjs'

const square = () => ({
  name: 'tripo_node_example',
  indices: [0,1,2, 2,3,0],
  pos: [0,0,0, 1,0,0, 1,1,0, 0,1,0],
  normal: [0,0,1, 0,0,1, 0,0,1, 0,0,1],
  uv: [0,0, 1,0, 1,1, 0,1]
})

test('cast verification tolerates Draco face order, cyclic winding and rounding at cell boundaries', () => {
  const web = square()
  web.indices = [3,0,2, 2,0,1]
  web.pos[2] = -.00001
  const report = verify(square(),web)
  assert.deepEqual(report, { triangles:2, position:.00001, normal:0, uv:0 })
})

test('a matching triangle count cannot hide a missing or reversed face', () => {
  for(const indices of [[0,1,2, 0,1,2], [2,1,0, 2,3,0]]) {
    assert.throws(() => verify(square(), { ...square(), indices }), /no matching source/)
  }
})

test('reject a stale cast, a shifted muzzle, broken UVs or a changed normal', () => {
  assert.throws(() => verify(square(), { ...square(), name:'retired' }), /Different Tripo/)
  for(const key of ['pos','uv','normal']) {
    const web = square()
    web[key][0] += .02
    assert.throws(() => verify(square(),web), /no matching source/)
  }
})

test('a Draco seam split still validates each copied normal, position and UV', () => {
  const web = square()
  web.indices[5] = 4
  web.pos.push(0,0,0)
  web.normal.push(0,0,1)
  web.uv.push(0,0)
  assert.throws(() => verify(square(),web), /Changed pos/)
  assert.equal(verify(square(),web,{splitSeams:true}).triangles,2)
  web.uv[8] = .6
  assert.throws(() => verify(square(),web,{splitSeams:true}), /no matching source/)
})

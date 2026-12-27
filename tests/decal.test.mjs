import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute, Mesh, Quaternion, Vector3 } from 'three'
import { projectInk } from '../src/scene/decal.js'

function sample() {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([
    -.5,-.25,0, .5,-.25,0, 0,.25,0,
    2,0,0, 3,0,0, 3,1,0
  ], 3))
  // A front face, its reverse and a face outside the projector.
  g.setIndex([0,1,2, 2,1,0, 3,4,5])
  return new Mesh(g)
}

test('a projected clue keeps a transformed front face and maps its UVs in the local frame', () => {
  const model=sample()
  model.position.set(1,-2,3)
  model.rotation.set(.35,-.58,1.13)
  model.scale.set(2,2,2)
  model.updateMatrixWorld()
  const ink=projectInk(model,model.position,model.quaternion,[2,1])
  assert.equal(ink.attributes.position.count,3)
  assert.deepEqual([...ink.attributes.uv.array].map(n=>+n.toFixed(4)),[0,0,1,0,.5,1])
  ink.computeBoundingSphere()
  assert.ok(Number.isFinite(ink.boundingSphere.radius))
  assert.ok(Math.abs(ink.boundingSphere.center.z-.001)<1e-6)
})

test('invalid projected X or UV dimensions fall back before sending non-finite vertices to Three', () => {
  const model=sample()
  const project=(size=[2,1])=>projectInk(model,new Vector3(),new Quaternion(),size)
  model.matrixWorld.elements[12]=NaN
  assert.equal(project(),null)
  model.matrixWorld.elements[12]=1e42 // overflows the float32 scratch buffer
  assert.equal(project(),null)
  model.matrixWorld.identity()
  assert.equal(project([0,1]),null)
  assert.equal(project([2,Infinity]),null)
  model.geometry.setIndex([0,1,40])
  assert.equal(project(),null)
  model.geometry.setIndex([0,1,2])
  assert.ok(project())
})

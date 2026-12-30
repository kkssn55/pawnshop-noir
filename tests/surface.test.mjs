import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Raycaster, Vector3 } from 'three'
import { firstSurface, surfaceRuns } from '../src/scene/surface.js'
import { projectInk } from '../src/scene/decal.js'

function subject() {
  const model = new Group()
  model.userData.calibrated = true
  const mesh = new Mesh(new BoxGeometry(1,1,1,36,36,36), new MeshBasicMaterial({side:DoubleSide}))
  const root = new Group()
  model.add(root)
  root.add(mesh)
  model.rotation.set(.3,.55,-.8)
  model.scale.set(.77,1.3,1.1)
  model.updateMatrixWorld(true)
  return { model, mesh, g:mesh.geometry }
}

test('probing a transformed exhibit preserves every hit, miss, winding and draw range', () => {
  const {model,g} = subject()
  for (const x of [-1,-.4,-.01,0,.1,.4,.7,1.7]) {
    const ray = new Raycaster(new Vector3(x,.01,2),new Vector3(.04,.07,-1).normalize())
    const expected = ray.intersectObject(model,true)[0]
    const hit = firstSurface(model,ray)
    assert.equal(hit?.distance,expected?.distance)
    assert.equal(hit?.faceIndex,expected?.faceIndex)
    assert.deepEqual(hit?.point,expected?.point)
    assert.deepEqual(g.drawRange,{start:0,count:Infinity})
  }
  g.setDrawRange(93,600)
  firstSurface(model,new Raycaster())
  assert.deepEqual(g.drawRange,{start:93,count:600})
})

test('the range index follows edits and restores the full shape if a probe throws', () => {
  const {model,mesh,g} = subject()
  const runs = surfaceRuns(mesh)
  assert.ok(runs)
  assert.equal(surfaceRuns(mesh),runs)
  g.attributes.position.needsUpdate = true
  const moved = surfaceRuns(mesh)
  assert.notEqual(moved,runs)
  g.index.needsUpdate = true
  assert.notEqual(surfaceRuns(mesh),moved)
  mesh.raycast = () => { throw Error('interrupted') }
  const ray = new Raycaster(new Vector3(0,0,2), new Vector3(0,0,-1))
  assert.throws(() => firstSurface(model,ray),/interrupted/)
  assert.deepEqual(g.drawRange,{start:0,count:Infinity})
  g.setIndex(null)
  assert.equal(surfaceRuns(mesh),null)
})

test('shared ink vertices preserve original triangles and atlas coordinates', () => {
  const mesh = new Mesh(new PlaneGeometry(.8,.8,64,64))
  const ink = projectInk(mesh,new Vector3(),new Quaternion(),[1,1])
  assert.equal(ink.index.count,mesh.geometry.index.count)
  assert.equal(ink.attributes.position.count,65*65)
  for (let i=0; i<ink.index.count; i++) {
    const src = mesh.geometry.index.getX(i), dst = ink.index.getX(i)
    const pos = mesh.geometry.attributes.position
    assert.ok(ink.attributes.position.getX(dst) === pos.getX(src))
    assert.ok(ink.attributes.position.getY(dst) === pos.getY(src))
    assert.equal(ink.attributes.uv.getX(dst),Math.fround(.5 + pos.getX(src)))
    assert.equal(ink.attributes.uv.getY(dst),Math.fround(.5 + pos.getY(src)))
  }
})

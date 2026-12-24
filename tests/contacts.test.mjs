import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { actor } from '../src/scene/acting.js'
import { contacts } from '../src/scene/assay.js'
import { visitorFit } from '../src/scene/tripo.js'

test('replacement visitors sit below the desk and frame their hats at any export scale', () => {
  for (const unit of [.001, 1, 100]) {
    for (const width of [.49, .65, .77]) {
      const size = new T.Vector3(width, 1, width * .95).multiplyScalar(unit)
      const {scale, visible} = visitorFit(size)
      assert.ok(Math.abs(visible * scale - 4.11) < .001)
      assert.ok((size.y - visible) * scale > 1.8)
    }
    const bust = new T.Vector3(1.3, 1, .93).multiplyScalar(unit)
    const {scale, visible} = visitorFit(bust)
    assert.ok(bust.x * scale < 5.19 && visible >= .71 * bust.y)
  }
})

test('artist sites use the fitted model surface, with a safe fallback on misses', () => {
  const model = new T.Group()
  const mesh = new T.Mesh(new T.BoxGeometry(2, 2, .5), new T.MeshBasicMaterial())
  model.add(mesh)
  model.scale.setScalar(2)
  const socket = new T.Object3D()
  socket.name = 'site_magnet'
  socket.position.set(.3, -.2, -.3)
  mesh.add(socket)
  const sites = [{ kind: 'magnet', x: .3, y: .6 }, { kind: 'acid', x: .5, y: .5 }]
  const [custom, automatic] = contacts(model, sites)
  assert.equal(custom.socket, socket.name)
  assert.ok(custom.position.distanceTo(new T.Vector3(.6, -.4, .525)) < 1e-5)
  assert.ok(automatic.surface && !automatic.socket)
  socket.position.x = 12
  const [fallback] = contacts(model, sites)
  assert.ok(fallback.surface && !fallback.socket)
  assert.ok(fallback.position.distanceTo(new T.Vector3(-.8, .4, .525)) < 1e-5)
})

test('replacement rigs can react without changing their rest transform or accumulating motion', () => {
  const parent = new T.Group()
  const root = new T.Group(), torso = new T.Group(), head = new T.Group(), iris = new T.Group()
  parent.add(root)
  root.add(torso)
  torso.add(head)
  head.add(iris)
  torso.name = 'Jacket'
  head.name = 'Head'
  iris.name = 'Gaze'
  torso.rotation.set(-.1, .2, -.06)
  head.rotation.set(.02,.27,-.17)
  iris.position.x = .34
  const pose = () => [torso.rotation.toArray(), head.rotation.toArray(), iris.position.x]
  const idle = pose()
  const react = actor(1, parent, root)
  react('lie', .23, false)
  const mid = pose()
  assert.notEqual(mid[0][0], idle[0][0])
  assert.notEqual(mid[1][1], idle[1][1])
  assert.notEqual(mid[2], idle[2])
  react('lie', .23, false)
  assert.deepEqual(pose(), mid)
  react(undefined, 0)
  assert.deepEqual(pose(), idle)
})

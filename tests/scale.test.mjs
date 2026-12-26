import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { externalScale } from '../src/scene/scale.js'
import { disposeObject } from '../src/scene/craft.js'
import { pile } from '../src/scene/goods.js'
import { fixture } from './fixture.mjs'

async function rig() {
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(fixture(true)).buffer, '')
  const root = new Group()
  root.add(scene)
  root.updateMatrixWorld(true)
  return root
}

test('a replacement beam tilts, the pans stay level and goods follow the right anchor', async () => {
  const root = await rig()
  const scale = externalScale(root)
  const find = name => root.getObjectByName(name)
  assert.ok(find('CargoAnchor').children[0].children.length)
  assert.equal(scale.dish.parent, find('WeightAnchor'))
  const stack = pile(scale.dish)
  const library = { fake_gem: new Group(), scrap_iron: new Group() }
  stack(['fake_gem', 'scrap_iron'], library)
  const contents = scale.dish.children[0]
  assert.equal(contents.children.length, 2)
  const before = scale.dish.getWorldPosition(new Vector3())
  scale.update({ angle: 0.22 })
  assert.equal(find('Beam').rotation.z, 0.22)
  assert.equal(find('Pan_L').rotation.z, -0.22)
  assert.equal(find('Pan_R').rotation.z, -0.22)
  const after = scale.dish.getWorldPosition(new Vector3())
  assert.ok(after.y > before.y)
  stack([], library)
  assert.equal(contents.children.length, 0)
  disposeObject(root)
})

test('unnamed pan surfaces can still hold the items on a static mesh', async () => {
  const root = await rig()
  root.traverse(node => { node.name = '' })
  const count = root.children.length
  const scale = externalScale(root)
  assert.equal(root.children.length, count + 2)
  scale.update({ angle: -0.16 })
  assert.equal(root.rotation.z, -0.16)
  pile(scale.dish)(['broken_watch'], { broken_watch: new Group() })
  assert.ok(root.children.slice(count).every(child => child.children.length))
  disposeObject(root)
})

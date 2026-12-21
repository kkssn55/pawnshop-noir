import test from 'node:test'
import assert from 'node:assert/strict'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Group } from 'three'
import { externalScale } from '../src/scene/scale.js'
import { disposeObject } from '../src/scene/craft.js'
import { fixture } from './fixture.mjs'

async function rig() {
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(fixture(true)).buffer, '')
  const root = new Group()
  root.add(scene)
  root.updateMatrixWorld(true)
  return root
}

test('a replacement scale pivots at Beam and both pans stay level', async () => {
  const root = await rig()
  const scale = externalScale(root)
  const find = name => root.getObjectByName(name)
  const cargo = find('CargoAnchor').children[0], weights = find('WeightAnchor').children[0]
  assert.ok(cargo.children.length)
  assert.equal(weights.children.length, 0)
  const state = { angle: 0.22, weights: [5, 1] }
  scale.update(state)
  assert.equal(find('Beam').rotation.z, state.angle)
  assert.equal(find('Pan_L').rotation.z, -state.angle)
  assert.equal(find('Pan_R').rotation.z, -state.angle)
  assert.equal(weights.children.length, 1)
  scale.update({ angle: 0, weights: [] })
  assert.equal(weights.children.length, 0)
  assert.equal(find('Beam').rotation.z, 0)
  disposeObject(root)
})

test('unnamed pan surfaces can hold loads on a static imported mesh', async () => {
  const root = await rig()
  root.traverse(node => { node.name = '' })
  const count = root.children.length
  const scale = externalScale(root)
  assert.equal(root.children.length, count + 2)
  scale.update({ angle: -0.16, weights: [1] })
  assert.equal(root.rotation.z, -0.16)
  assert.ok(root.children.slice(count).every(child => child.children.length))
  disposeObject(root)
})

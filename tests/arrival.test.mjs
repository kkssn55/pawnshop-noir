import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { bounded, collect } from '../src/scene/arrival.js'

test('the counter opens on the deadline with a settled item and no background', async () => {
  const stuck = new Promise(() => {})
  const steps = []
  const flight = collect(['luca','watch'], id => id === 'luca' ? stuck : id, stuck, {
    limit: 15, progress: (...step) => steps.push(step)
  })
  assert.deepEqual(await flight.ready, { models:[null,'watch'], backdrop:false })
  assert.deepEqual(steps, [[1,2]])
})

test('only the current intro can adopt a late guest, never a stale inspection lot', async () => {
  const slots = [Promise.withResolvers(), Promise.withResolvers()]
  const released = [], adopted = []
  let intro = true
  const flight = collect([0,1], id => slots[id].promise, false, {
    limit: 2000, late: (value,i) => intro && !!adopted.push([value,i]),
    release: value => released.push(value)
  })
  flight.finish()
  flight.finish()
  const result = await flight.ready
  slots[0].resolve('luca')
  await setImmediate()
  intro = false
  slots[1].resolve('watch')
  await setImmediate()
  assert.deepEqual(result.models, [null,null])
  assert.deepEqual(adopted,[['luca',0]])
  assert.deepEqual(released,['watch'])
})

test('asset errors leave the rest of the counter intact', async () => {
  const flight = collect(['luca','camera'], id => {
    if (id === 'camera') throw Error('read failed')
    return id
  }, Promise.reject(Error('room failed')), { limit:500 })
  assert.deepEqual(await flight.ready,{ models:['luca',null],backdrop:false })
  assert.equal(await bounded(Promise.reject(Error('worker failed')),50),null)
})

test('a timed out GLTF parse releases the late scene exactly once', async () => {
  const pending = Promise.withResolvers()
  const released = []
  assert.equal(await bounded(pending.promise,5,m=>released.push(m)),null)
  pending.resolve('watch')
  await setImmediate()
  assert.deepEqual(released,['watch'])
  assert.equal(await bounded(Promise.resolve('camera'),5,m=>released.push(m)),'camera')
  assert.deepEqual(released,['watch'])
})

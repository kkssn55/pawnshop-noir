import assert from 'node:assert/strict'
import test from 'node:test'
import { Inspection } from '../src/game/inspection.js'

const finger = (pointerId, clientX, clientY) => ({ pointerId, clientX, clientY, button:0, pointerType:'touch' })

function counter() {
  const surface = {
    addEventListener() {}, setPointerCapture() {}, querySelector:() => null,
    get clientWidth() { assert.fail('drag must not force layout') }
  }
  const origin = { left:31, top:23, reads:0 }
  const view = new Inspection(surface, {canvasWidth:844}, () => true, null, e => {
    origin.reads++
    return { x:e.clientX-origin.left, y:e.clientY-origin.top }
  })
  return { view, origin }
}

test('a turn and pinch use local CSS coordinates without remeasuring a moving HUD', () => {
  const { view, origin } = counter()
  view.down(finger(1,331,193))
  view.move(finger(1,351,193))
  view.move(finger(1,371,193))
  assert.ok(Math.abs(view.target[1] - 40*Math.PI/(844*.24)) < 1e-10)
  view.down(finger(2,471,193))
  view.move(finger(2,491,193))
  assert.equal(view.magnification,1.2)
  assert.equal(origin.reads,2)
})

test('UV sweeps start at the new board origin after a screen change cancels a gesture', () => {
  const { view, origin } = counter()
  view.down(finger(1,331,193))
  view.pointers.clear()
  origin.top = 7
  view.counter.beam = {}
  view.down(finger(1,330,190))
  view.pointers.get(1).start -= 300
  view.move(finger(1,344,200))
  assert.deepEqual(view.aim,{ x:313, y:193 })
  assert.deepEqual(view.target,[0,0,0])
  assert.equal(origin.reads,2)
})

test('resting the finger or sweeping UV keeps the original 3D resolution', () => {
  const { view } = counter()
  view.counter.pivot = {rotation:{set(){}}}
  view.counter.zoom = 1
  view.counter.beam = {}
  view.down(finger(1,320,199))
  view.update(.02,false)
  assert.equal(view.manipulating,false)
  assert.equal(view.counter.inMotion,false)
  view.pointers.get(1).start -= 300
  view.move(finger(1,400,200))
  view.update(.02,false)
  assert.equal(view.manipulating,false)
  assert.equal(view.counter.inMotion,false)
  view.pointers.clear()
  view.down(finger(2,340,180))
  view.move(finger(2,362,183))
  view.update(.02,false)
  assert.equal(view.manipulating,true)
  assert.equal(view.counter.inMotion,true)
  view.pointers.clear()
  view.update(.05,false)
  assert.equal(view.counter.inMotion,true)
  view.update(.12,false)
  assert.equal(view.counter.inMotion,false)
  view.down(finger(3,360,185))
  view.down(finger(4,500,185))
  view.move(finger(4,520,185))
  assert.equal(view.manipulating,true)
  view.reset([0,0,0])
  view.update(.01,false)
  assert.equal(view.counter.inMotion,false)
})

test('a long inspection settles to a sharp frame before a guest can interrupt', () => {
  const { view } = counter()
  view.counter.pivot = {rotation:{set(){}}}
  view.counter.zoom = 1
  view.update(.016,true)
  view.update(12,true)
  assert.equal(view.canInterrupt,true)
  view.down(finger(1,330,187))
  assert.equal(view.canInterrupt,false)
  view.move(finger(1,400,187))
  view.update(4,true)
  view.up({...finger(1,400,187),type:'pointerup'})
  view.update(.6,true)
  assert.equal(view.counter.inMotion,false)
  assert.equal(view.stillFor,null)
  view.update(1.82,true) // a long draw of the stationary object
  assert.equal(view.stillFor,0)
  view.update(1.49,true)
  assert.equal(view.canInterrupt,false)
  view.update(.02,true)
  assert.equal(view.canInterrupt,true)
  view.zoomBy(1.18)
  view.update(.19,true)
  assert.equal(view.canInterrupt,false)
  view.update(.02,true)
  view.update(1.6,true)
  assert.equal(view.canInterrupt,true)
  view.flip()
  view.update(.19,true)
  assert.equal(view.canInterrupt,false)
  view.update(.02,true)
  view.update(1.6,true)
  assert.equal(view.canInterrupt,true)
  view.centerLamp()
  assert.equal(view.canInterrupt,false)
  view.update(.02,true)
  view.update(1.6,true)
  assert.equal(view.canInterrupt,true)
  view.reset([0,0,0])
  assert.equal(view.canInterrupt,false)
})

test('only completed detail counts towards the reading window', () => {
  const { view } = counter()
  view.counter.pivot = {rotation:{set(){}}}
  view.counter.zoom = 1
  view.update(.016,true)
  view.update(2,true)
  assert.equal(view.canInterrupt,true)
  view.counter.settled = {pending:true}
  assert.equal(view.canInterrupt,false)
  for (let i=0;i<17;i++) view.update(.2,true)
  assert.equal(view.stillFor,null)
  view.counter.settled.pending = false
  view.update(.9,true)
  assert.equal(view.stillFor,0)
  view.update(1.49,true)
  assert.equal(view.canInterrupt,false)
  view.update(.01,true)
  assert.equal(view.canInterrupt,true)
})

test('queued UV gestures respect the pointer timestamps instead of the delivery delay', () => {
  const { view } = counter()
  view.counter.beam = {}
  const past = performance.now() - 2000
  view.down({...finger(1,330,190), timeStamp:past})
  view.move({...finger(1,355,190), timeStamp:past+36})
  assert.equal(view.manipulating,true)
  assert.ok(view.target[1]>0)
  const angle = view.target[1]
  view.pointers.clear()
  view.down({...finger(1,330,190),timeStamp:past+500})
  view.move({...finger(1,355,190),timeStamp:past+800})
  assert.equal(view.manipulating,false)
  assert.equal(view.target[1],angle)
  assert.deepEqual(view.aim,{x:324,y:167})
})

test('a delayed touchstart cannot consume the hold before a fresh UV drag', () => {
  for (const [elapsed, sweep] of [[4,false],[65,false],[300,true]]) {
    const { view } = counter()
    view.counter.beam = {}
    view.down({...finger(1,354,190), timeStamp:performance.now()-740})
    const {queuedUntil} = view.pointers.get(1)
    assert.ok(Number.isFinite(queuedUntil))
    view.move({...finger(1,354,198), timeStamp:queuedUntil+elapsed})
    view.move({...finger(1,431,206), timeStamp:queuedUntil+350})
    assert.equal(view.manipulating,!sweep)
    assert.equal(view.target[1]>0,!sweep)
    assert.deepEqual(view.aim,sweep ? {x:400,y:183} : null)
  }
})

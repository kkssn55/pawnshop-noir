import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { panFit, palmHeight } from '../src/scene/pan-fit.js'

// A tilted surface with a separate strip above the dish represents a link.
// This fixture is only used in the CPU geometry tests.
function fixture() {
  const mount=new T.Group()
  const socket=new T.Group()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -.55,0,-.55, .55,.11,-.55, .55,.11,.55, -.55,0,.55,
    -.04,.34,-.21, .14,.31,-.21, .14,.31,.21, -.04,.34,.21
  ],3))
  geo.setIndex([0,1,2,2,3,0,4,5,6,6,7,4])
  const plate=new T.Mesh(geo)
  const item=()=>new T.Mesh(new T.BoxGeometry(.16,.08,.22))
  mount.position.set(-.48,.15,.38)
  mount.rotation.set(.41,-.97,.176)
  mount.scale.set(2.07,3.11,1.664)
  mount.add(socket,plate)
  return {mount,socket,plate,item}
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.002,actual+' vs '+expected)

test('the bottom corner of a tilted bar lands on the pan below the chain',()=>{
  const {socket,plate,item}=fixture()
  const fit=panFit(socket,plate,.14)
  const bar=item()
  bar.position.set(.039,.43,.18)
  bar.rotation.z=-.51
  socket.add(bar)
  const h=fit.place(bar,0)
  const edge=new T.Vector3(.08,-.04,0).applyQuaternion(bar.quaternion)
  near(h+edge.y,.055+.1*(.039+edge.x))
  near(bar.position.y,h)
})

test('the second piece stacks, undo clears its support, and rig rotation preserves contact',()=>{
  const {mount,socket,plate,item}=fixture()
  const a=item(), b=item()
  socket.add(a,b)
  const fit=panFit(socket,plate,.14)
  const base=fit.place(a,0)
  near(base,.055+.008+.04)
  near(fit.place(b,0),base+.08)
  fit.reset()
  near(fit.place(b,0),base)
  mount.rotation.z+=.271
  const other=panFit(socket,plate,.14)
  near(other.place(b,0),base)
})

test('an empty replacement keeps the fallback and unused vertices cannot lift a piece',()=>{
  const {socket,plate,item}=fixture()
  assert.equal(panFit(socket,undefined,.14),undefined)
  const fit=panFit(socket,plate,.14)
  const bar=item()
  const empty=item()
  empty.geometry.setIndex([])
  socket.add(bar,empty)
  assert.equal(fit.place(empty,.043),.043)
  near(fit.place(bar,0),.103)
})

test('inspection lands on the reachable goods or the cloth bridging them',()=>{
  const rack=new T.Group()
  rack.position.set(.3,.172,-.05)
  const low=new T.Mesh(new T.BoxGeometry(.053,.054,.059))
  const high=new T.Mesh(new T.BoxGeometry(.071,.151,.075))
  low.position.set(-.04,.027,0)
  high.position.set(.046,.0755,0)
  rack.add(low,high)
  const cloth=new T.Mesh(new T.BoxGeometry(.172,.012,.091))
  cloth.position.set(.3,.344,-.05)
  const paw=new T.Mesh(new T.BoxGeometry(.062,.036,.047))
  paw.position.set(.26,0,-.05)
  cloth.visible=false
  near(palmHeight(paw,rack,cloth,.26,-.05),.172+.054+.018)
  cloth.visible=true
  near(palmHeight(paw,rack,cloth,.26,-.05),.344+.006+.018)
  paw.position.set(.46,.19,-.05)
  assert.equal(palmHeight(paw,rack,cloth,.46,-.05),undefined)
})

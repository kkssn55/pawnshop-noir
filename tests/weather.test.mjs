import test from 'node:test'
import assert from 'node:assert/strict'
import { weatherBounds } from '../src/scene/rain.js'

test('No projection or an empty screen uses the full rain layer', () => {
  assert.deepEqual(weatherBounds(844,390,null),[0,0,844,390])
  assert.deepEqual(weatherBounds(0,0,{}),[0,0,0,0])
  const outside = {ember:{x:-2,y:2},panes:[]}
  assert.deepEqual(weatherBounds(844,390,outside),[0,0,844,390])
})

test('Weather stays on the screen pixel grid and includes both glass and ember', () => {
  for (const [w,h] of [[844,390],[1280,720],[390,844],[1365,767],[915,412]]) {
    const ember = {x:.28,y:.81}
    const panes = [{x:.27,y:-.05,w:.182,h:.51},{x:.602,y:.07,w:.11,h:.33}]
    const [x,y,width,height] = weatherBounds(w,h,{panes,ember})
    assert.ok([x,y,width,height].every(Number.isInteger))
    assert.ok(x>=0 && y>=0 && x+width<=w && y+height<=h)
    assert.ok(width*height<w*h)
    const contains = (a,b) => assert.ok(a>=x && b>=y && a<=x+width && b<=y+height)
    for (const p of panes) {
      contains(p.x*w,Math.max(0,p.y*h))
      contains((p.x+p.w)*w,(p.y+p.h)*h)
    }
    for (const side of [-1,1]) {
      contains(ember.x*w+side*.09*h,(ember.y-.27)*h)
      contains(ember.x*w+side*.02*h,(ember.y+.02)*h)
    }
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { fitBuffer } from '../src/device.js'
import { entranceTimedOut, entryTiming } from '../src/ui/frame-check.js'

test('a slow full tour keeps late samples and still terminates a stalled measurement',()=>{
  assert.equal(entranceTimedOut(true, 420010, 4106),false)
  assert.equal(entranceTimedOut(true, 740007, 0),false)
  assert.equal(entranceTimedOut(true, 199999, 45001),true)
  assert.equal(entranceTimedOut(true, 900001, 0),true)
  assert.equal(entranceTimedOut(false,420001,0),true)
})

test('idle callbacks never hide a long frame, and two surfaces count as one pose',()=>{
  const report=entryTiming([
    {time:100,delta:100,draws:1,nearDraws:0,shot:'street'},
    {time:9743.6,delta:9643.6,draws:1,nearDraws:1,shot:'cash'},
    {time:10000,delta:256.4,draws:0,nearDraws:1,shot:'handoff'}
  ],6504.213)
  assert.deepEqual(report,{
    frames:3,elapsed:10000,roomFrames:2,nearFrames:2,nearOnly:1,
    average:.3,low:.104,longestMs:9643.6,longestShot:'cash',longestAtMs:9743.6,
    longestCallbackMs:6504.2,over100:2
  })
  assert.equal(entryTiming([],100),null)
})

test('light mode, rotations, drag and collection cover every backing pixel after a render target switch', () => {
  const renderer = {
    setDrawingBufferSize(w,h,ratio) {
      this.ratio = ratio
      this.domElement = { width: Math.floor(w*ratio), height: Math.floor(h*ratio) }
    },
    setViewport(x,y,w,h) {
      const { width, height } = this.domElement
      for (const round of [Math.round, Math.floor]) {
        assert.deepEqual([x,y,round(w*this.ratio),round(h*this.ratio)], [0,0,width,height])
      }
    }
  }
  for (const [width,height] of [[390,844],[394,652],[844,390],[360,800],[1280,720],[667,375]]) {
    for (const budget of [364000,550000,1000000,1300000,2200000]) {
      for (const dpr of [1,1.25,1.5,2]) {
        fitBuffer(renderer, width, height, Math.min(dpr,Math.sqrt(budget/(width*height))))
      }
    }
  }
})

import { tally } from '../src/scene/traffic.js'

test('frame gauge counts worker transfers and does not invent wire sizes for local files',()=>{
  const meter=tally()
  meter.add('counter','models',new ArrayBuffer(33),{transferSize:41,encodedBodySize:33})
  meter.add('shelf','distance',new ArrayBuffer(42),{transferSize:0,encodedBodySize:42})
  meter.add('missing','models',null)
  const entry=meter.summary()
  assert.equal(entry.bodyBytes,75)
  assert.equal(entry.responseBytes,75)
  assert.equal(entry.wireBytes,41)
  meter.add('luca','models',new ArrayBuffer(128))
  assert.equal(entry.models.length,2)
  assert.equal(meter.summary().bodyBytes,203)
  assert.equal(meter.summary().wireBytes,null)
  assert.equal(meter.summary().responseBytes,null)
})

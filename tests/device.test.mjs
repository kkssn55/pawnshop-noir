import test from 'node:test'
import assert from 'node:assert/strict'
import { fitBuffer } from '../src/device.js'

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

// The cached rectangle must include every visible part of each fitted
// actor. Compare its RGBA to the first direct draw, without CSS or lot.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const { browser, base, engine, close } = await harness()
try {
  const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:3})
  const { errors, warnings } = diagnostics(page)
  await page.route('**/margin',r => r.fulfill({contentType:'text/html',body:
    '<!doctype html><body><canvas id="scene"></canvas></body>'}))
  await page.goto(base+'margin')
  const {outputFiles} = await bundle({
    write:false, logLevel:'error', stdin:{ resolveDir:process.cwd(), contents:`
      import { Counter } from './src/scene/room.js'
      const scene = document.querySelector('canvas')
      const extra = () => document.createElement('canvas')
      const view = new Counter(scene, extra(), undefined, extra(), { priority:Promise.resolve(), progress() {} })
      const { renderer, layer } = view
      const gl = renderer.getContext()
      function pixels() {
        const data = new Uint8Array(4*scene.width*scene.height)
        gl.readPixels(0,0,scene.width,scene.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
        if (gl.getError() !== gl.NO_ERROR) throw Error('Invalid guest framebuffer')
        return data
      }
      window.seat = async index => {
        await view.showCase(index)
        if (!view.performer?.userData.calibrated) throw Error('Missing fitted guest')
        await Promise.all(view.venue.plates.map(photo=>photo.decode()))
        view.economy = true
        view.enter = 1
        view.lift = 0
        return view.performer.name
      }
      window.check = ([w,h,index,touch]) => {
        scene.style.width = w + 'px'
        scene.style.height = h + 'px'
        // Exercise the separate desktop negotiation pose with the same
        // canvas so that even a small framing error is visible.
        const table = index === 2
        view.touch = touch
        view.softwareAA = !touch
        view.resize()
        view.uv = index === 1 ? 1 : 0
        view.render(0,null,false,table ? {x:0,y:0,size:2.1} : null)
        const plate = layer.plates[index]
        // Remove the evidence pass by drawing only the guest again.
        renderer.clear()
        view.drawVisitor(true)
        const direct = pixels()
        layer.paint(renderer, index, () => { throw Error('Missing exposure') }, plate.crop)
        const cached = pixels()
        let delta = 0, right = 0, bottom = 0, coverage = 0
        for (let i=0; i<direct.length; i+=4) {
          if (direct[i+3]) {
            ++coverage
            right = Math.max(right, i/4 % scene.width + 1)
            bottom = Math.max(bottom, scene.height - Math.floor(i/4 / scene.width))
          }
          for (let j=i; j<i+4; ++j) delta = Math.max(delta,Math.abs(direct[j]-cached[j]))
        }
        const {width,height} = plate.texture.image
        return { w,h,uv:view.uv,table,touch,delta,coverage,original:plate.width*plate.height,stored:width*height,
          margin:[width-right,height-bottom],crop:plate.crop }
      }
    ` }
  })
  await page.addScriptTag({content:outputFiles[0].text})
  for (const i of [0,1,2]) {
    const name = await page.evaluate(i=>seat(i),i)
    for (const [w,h] of [[530,390],[546,390],[768,432],[844,390],[992,310]]) {
      const poses = [[0,true],[1,true],[2,false]]
      if (w===992) poses.push([0,false],[1,false])
      for (const [index,touch] of poses) {
        const row = await page.evaluate(data=>check(data),[w,h,index,touch])
        console.log(engine,name,JSON.stringify(row))
        assert.equal(row.crop,w/h>=1.4)
        assert.ok(row.coverage>1000 && row.delta<=2,'Lost or changed visible guest pixels')
        if (row.crop) {
          assert.ok(Math.min(...row.margin)>18)
          assert.ok(row.stored < row.original * (w/h >= 2.5 ? .57 : .39))
        }
      }
    }
  }
  console.log('warnings', [...warnings], 'errors', errors)
  assert.deepEqual(errors,[])
} finally { await close() }

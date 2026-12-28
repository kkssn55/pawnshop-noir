// Compare the moving lot pass against the exact framebuffer values of
// the native Three display shader. Test unlit ink, an additive halo, a
// shaded swatch and transparent edges. Read pixels outside perf tests.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const { engine, browser, base, close } = await harness()
const out = process.env.CAPTURE || 'test-results/turn-'+engine
await mkdir(out,{recursive:true})
try {
  const page = await browser.newPage()
  const { errors } = diagnostics(page)
  await page.route('**/swatches',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(base+'swatches')
  const { outputFiles } = await bundle({
    write:false, logLevel:'error', stdin:{resolveDir:process.cwd(),contents:`
      import * as T from 'three'
      import { TurnLayer } from './src/scene/turn-layer.js'
      const r = new T.WebGLRenderer({ alpha:true, antialias:true })
      r.autoClear = false
      r.setClearColor(0,0)
      document.body.append(r.domElement)
      const gl = r.getContext()
      const turn = new TurnLayer()
      const scene = new T.Scene()
      const camera = new T.OrthographicCamera(-1,1,1,-1,.1,10)
      camera.position.z = 2
      const rect = new T.PlaneGeometry(.28,1.2)
      function paint(x,z,color,options={},lit=false) {
        const Material = lit ? T.MeshStandardMaterial : T.MeshBasicMaterial
        const mesh = new T.Mesh(rect,new Material({ color,...options }))
        mesh.position.set(x,z*.01,z)
        scene.add(mesh)
      }
      scene.add(new T.HemisphereLight(0xffd9ad,0x5766bf,2.1))
      paint(-.72,0,0x16453b)
      paint(-.36,0,0x8c572a,{},true)
      paint(0,0,0x261811)
      paint(0,.1,0x39ffe5,{transparent:true,opacity:.58,depthWrite:false})
      paint(.36,0,0x120517)
      paint(.36,.1,0xff3c67,{transparent:true,opacity:.11,blending:T.AdditiveBlending})
      paint(.72,0,0x161312,{transparent:true,opacity:.63,depthWrite:false})
      function read() {
        const { width, height } = r.domElement
        return [-.97,-.72,-.36,0,.36,.72,.97].map(x=>{
          const p = new Uint8Array(4)
          gl.readPixels(Math.floor((x+1)*width*.5),Math.floor(.5*height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
          return Array.from(p)
        })
      }
      window.results = []
      for (const [w,h] of [[631,354],[696,321],[521,335],[631,354]]) {
        r.setSize(w,h)
        r.clear()
        r.render(scene,camera)
        const direct = read()
        r.clear()
        turn.draw(r,scene,camera)
        const moving = read()
        if (r.getRenderTarget() !== null || gl.getError() !== gl.NO_ERROR)
          throw Error('Motion pass changed the render target or returned a WebGL error')
        results.push({w,h,direct,moving,storage:r.info.memory.textures})
      }
      try {
        const bad = new T.Scene()
        bad.onBeforeRender = () => { throw Error('cancel') }
        turn.draw(r,bad,camera)
      } catch (e) {
        if (e.message !== 'cancel') throw e
      }
      if (r.getRenderTarget() !== null) throw Error('Unbalanced render target on cancellation')
    `}
  })
  await page.addScriptTag({content:outputFiles[0].text})
  const rows = await page.evaluate(()=>window.results)
  assert.equal(rows.length,4)
  for (const row of rows) {
    assert.deepEqual(row.direct[0],[0,0,0,0])
    assert.deepEqual(row.direct[1],[22,69,59,255])
    assert.ok(row.direct[5][3]>150 && row.direct[5][3]<170)
    row.delta = Math.max(...row.direct.flat().map((x,i)=>Math.abs(x-row.moving.flat()[i])))
    assert.ok(row.delta<=2,JSON.stringify(row))
    assert.equal(row.storage,rows[0].storage)
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/swatches.json',JSON.stringify({engine,rows,errors},null,2))
  console.log(engine,'maximum channel difference',Math.max(...rows.map(r=>r.delta)),errors)
} finally {await close()}

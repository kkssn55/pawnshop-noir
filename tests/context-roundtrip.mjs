// Exercise real WebGL object lifetimes twice without a network request.
// instruments.mjs repeats this exercise with the full shop, actual textures
// and customer changes. This small case also covers two live renderers.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const host=await harness()
try {
  const page=await host.browser.newPage()
  const report=diagnostics(page)
  const {outputFiles}=await bundle({stdin:{contents:`
    import * as T from 'three'
    import { watchLifetime } from './src/live/context.js'
    Object.assign(window,{T,watchLifetime})
  `,resolveDir:process.cwd()},write:false})
  await page.addScriptTag({content:outputFiles[0].text})
  const stages=await page.evaluate(async()=>{
    function surface(){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=64
      const r=new T.WebGLRenderer({canvas})
      const gl=r.getContext()
      watchLifetime(canvas)
      const rt=new T.WebGLRenderTarget(64,64)
      return {r,gl,rt,canvas}
    }
    const near=surface(),room=surface()
    const scene=new T.Scene(),eye=new T.PerspectiveCamera(38,1,.1,50)
    const t=new T.DataTexture(new Uint8Array(16).fill(226),2,2)
    t.needsUpdate=true
    const cube=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({map:t}))
    cube.position.z=-3
    scene.add(cube)
    const results=[]
    function draw({r,gl,rt}){
      r.setRenderTarget(rt)
      r.render(scene,eye)
      r.setRenderTarget(null)
      r.render(scene,eye)
      const data=new Uint8Array(4)
      gl.readPixels(32,32,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
      results.push({pixel:[...data],error:gl.getError()})
    }
    async function reset({gl,canvas}){
      const ext=gl.getExtension('WEBGL_lose_context')
      if(!ext)throw Error('WEBGL_lose_context is required for this controlled reset')
      const returned=new Promise(resolve=>canvas.addEventListener('webglcontextrestored',resolve,{once:true}))
      const lost=new Promise(resolve=>canvas.addEventListener('webglcontextlost',()=>setTimeout(resolve,175),{once:true}))
      ext.loseContext()
      await lost
      ext.restoreContext()
      await returned
    }
    draw(near)
    draw(room)
    for(const target of [near,room,near]){
      await reset(target)
      draw(near)
      draw(room)
    }
    for(const x of [cube.geometry,cube.material,t,near.rt,room.rt])x.dispose()
    return {results,dispose:[near.gl.getError(),room.gl.getError()]}
  })
  assert.equal(stages.results.length,8)
  assert.ok(stages.results[0].pixel[0]>200)
  for(const frame of stages.results){
    assert.equal(frame.error,0)
    assert.deepEqual(frame.pixel,stages.results[0].pixel)
  }
  assert.deepEqual(stages.dispose,[0,0])
  assert.deepEqual(report.errors,[])
  assert.deepEqual([...report.warnings],[])
  console.log(host.engine,JSON.stringify(stages))
}finally{await host.close()}

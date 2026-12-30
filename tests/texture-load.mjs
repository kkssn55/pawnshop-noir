// Readback and upload accounting. Run each candidate in a fresh WebKit
// process at the same viewport. The snapshots happen after start is enabled.
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { opening, lens, seat } from '../src/live/rail.js'

const host=await harness()
const {CAPTURE='test-results/texture-load',BASELINE,NO_SHOTS}=process.env
try {
  await mkdir(CAPTURE,{recursive:true})
  const page=await host.browser.newPage({viewport:{width:844,height:390},locale:'ko-KR',
    deviceScaleFactor:2,hasTouch:true,isMobile:true})
  page.setDefaultTimeout(350000)
  const {errors,warnings}=diagnostics(page)
  await page.addInitScript(()=>{
    const data=window.mapTrace={pixels:{},packets:0,starts:0,rgba:0,blocks:0}
    const c=CanvasRenderingContext2D.prototype, read=c.getImageData
    c.getImageData=function(x,y,w,h,...args){
      const out=read.call(this,x,y,w,h,...args)
      if(w>=256&&w===h&&w===this.canvas.width&&h===this.canvas.height)
        data.pixels[w]=(data.pixels[w]||0)+1
      return out
    }
    const w=Worker.prototype, post=w.postMessage
    w.postMessage=function(job,...args){
      if(job?.pixels && job?.width)data.packets++
      if(job?.program)data.starts++
      return post.call(this,job,...args)
    }
    const gl=WebGL2RenderingContext.prototype
    for(const [name,key] of [['texSubImage2D','rgba'],['compressedTexSubImage2D','blocks']]) {
      const fn=gl[name]
      gl[name]=function(...args){
        if(!args[1] && args[4]>=256 && args[5]===args[4])data[key]++
        return fn.apply(this,args)
      }
    }
  })
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter?.ready && !pawnshop.hud.busy)
  const info=await page.evaluate(()=>{
    const c=pawnshop.counter, v=c.venue
    return {...window.mapTrace,title:c.titleAt,portrait:v.timing.portrait,format:v.canvas.dataset.format,
      ready:performance.now(),foreground:v.canvas.dataset.foreground,background:v.canvas.dataset.background,
      actor:v.actorLog,item:c.current.model}
  })
  info.reads=Object.values(info.pixels).reduce((a,b)=>a+b,0)
  console.log(host.engine,info.title,info.format,info.reads,info.starts,info.packets,info.blocks,info.rgba)
  if(!NO_SHOTS) {
    const poses={title:opening(0),inside:opening(9.56),counter:{view:lens.inspect,guest:seat,door:0,outside:0}}
    for(const [id,state] of Object.entries(poses)) {
      const image=await page.evaluate(s=>{
        const v=pawnshop.counter.venue
        const focus=v.pose(s,5)
        v.visibility.update(v.camera,s)
        v.composite.draw(v.set.scene,v.camera,focus,null)
        return v.canvas.toDataURL().split(',')[1]
      },state)
      await writeFile(CAPTURE+'/'+id+'.png',Buffer.from(image,'base64'))
    }
  }
  await writeFile(CAPTURE+'/maps.json',JSON.stringify({engine:host.engine,...info,errors,warnings:[...warnings]},null,2))
  assert.deepEqual(errors,[])
  assert.equal(info.actor.triangles,4990778)
  assert.equal(info.item,'camera')
  assert.equal(info.foreground,'1688x780')
  assert.equal(info.background,'844x390')
  assert.deepEqual(info.actor.textures,[4096,4096,4096])
  if(!BASELINE && Number(info.format)){
    // Every supported map reaches the worker once, every smaller checked
    // map stays on the RGBA path. None of these 30 GLBs uses transparent ink.
    assert.equal(info.packets,info.blocks)
    assert.equal(info.reads,88)
    assert.equal(info.pixels[4096],36)
  }
} finally {await host.close()}

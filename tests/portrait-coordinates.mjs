// Keep the shader, light rig, textures, bone matrices, index packets
// and camera constant. Toggle only how many copies of the same UVs are
// interpolated. Submit a warm-up draw before timing and read back later.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {harness,diagnostics} from './setup.mjs'
import {portraitUV} from '../src/live/scan-uv.js'
import {opening,seat,lens} from '../src/live/rail.js'

const {CAPTURE='test-results/interpolation',TOUCH,STEPS='ABBAABBAAB'}=process.env
const viewport=TOUCH?{width:844,height:390}:{width:1280,height:720}
const host=await harness()
try {
  await mkdir(CAPTURE,{recursive:true})
  const page=await host.browser.newPage({viewport,isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:TOUCH?2:1})
  page.setDefaultTimeout(380000)
  const {errors,warnings}=diagnostics(page)
  page.on('pageerror',e=>console.error(e.message))
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const chunks=['uv_vertex','uv_pars_vertex','uv_pars_fragment'].map(name=>{
    const marker='#include <'+name+'>'
    const src={vertexShader:marker,fragmentShader:marker}
    portraitUV(src)
    const text=src[name==='uv_pars_fragment'?'fragmentShader':'vertexShader']
    assert.notEqual(text,marker)
    return {name,text,marker}
  })
  const views={
    title:opening(0),gate:opening(3.81),luca:opening(20.49),
    counter:{view:lens.inspect,guest:seat,door:0,outside:0,lift:1},
    glance:{view:lens.eyes,guest:seat,door:0,outside:0,lift:-1}
  }
  const passes={}
  for(const [index,actor]of ['luca','mara'].entries()) {
    const setup=await page.evaluate(async({chunks,index})=>{
      const c=pawnshop.counter,v=c.venue
      if(index)await c.prepare(index,pawnshop.session.lineup[index])
      const mesh=v.subject.children[0].children[0]
      const m=mesh.material,r=v.renderer,gl=r.getContext(),camera=v.camera
      const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
      mesh.layers.enable(3)
      v.set.scene.traverse(o=>{if(o.isLight)o.layers.enable(3)})
      const key=m.customProgramCacheKey()
      if(!key.includes('/uv'))throw Error('Expected the fixed UV layout')
      const compiled=m.onBeforeCompile
      let patched=0,use='B'
      window.choose=next=>{
        if(use===next)return
        const stock=next==='A'
        m.onBeforeCompile=stock?function(s,renderer){
          compiled.call(this,s,renderer)
          for(const {name,text,marker}of chunks) {
            const section=name==='uv_pars_fragment'?'fragmentShader':'vertexShader'
            if(!s[section].includes(text))throw Error('Could not locate '+name)
            s[section]=s[section].replace(text,marker)
          }
          patched++
        }:compiled
        m.customProgramCacheKey=()=>key+(stock?':separate':'')
        m.needsUpdate=true
        use=next
      }
      const fence=async()=>{
        const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        const start=performance.now()
        gl.flush()
        try {
          while(true){
            const x=gl.clientWaitSync(sync,0,0)
            if(x===gl.WAIT_FAILED||performance.now()-start>30000)throw Error('Fence')
            if(x!==gl.TIMEOUT_EXPIRED)return
            await new Promise(done=>setTimeout(done,1))
          }
        }finally{gl.deleteSync(sync)}
      }
      window.submit=async({state,hash})=>{
        v.pose(state,1)
        v.visibility.update(camera,state)
        function draw(){
          const previous=camera.layers.mask
          camera.layers.set(3)
          r.info.reset()
          r.clear()
          r.render(v.set.scene,camera)
          camera.layers.mask=previous
        }
        draw()
        await fence()
        const start=performance.now()
        draw()
        await fence()
        const out={ms:performance.now()-start,tri:r.info.render.triangles,draws:r.info.render.calls,patched}
        if(hash) {
          draw()
          const rgba=new Uint8Array(width*height*4)
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
          out.digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgba)))
            .map(v=>v.toString(16).padStart(2,'0')).join('')
        }
        if(gl.getError())throw Error('WebGL rejected a draw')
        return out
      }
      return {key,width,height,triangles:mesh.geometry.index.count/3}
    },{chunks,index})
    assert.equal(setup.triangles,index?4995940:4990778)
    const samples=[],frames={}
    passes[actor]={setup,samples,frames}
    for(const [round,step]of [...STEPS].entries()) {
      await page.evaluate(k=>window.choose(k),step)
      for(const [shot,state]of Object.entries(views)) {
        if(index===1 && shot!=='glance')continue
        const k=step+shot
        const item=await page.evaluate(q=>window.submit(q),{state,hash:!frames[k]})
        assert.ok(item.tri>0&&item.draws>0)
        if(step==='A')assert.ok(item.patched)
        const base=frames[(step==='B'?'A':'B')+shot]
        if(base){
          if(item.digest)assert.equal(item.digest,base.digest)
          assert.equal(item.tri,base.tri)
        }
        if(item.digest)frames[k]=item
        samples.push({round,step,shot,...item})
      }
      console.log(actor,round,step,samples.filter(x=>x.round===round).map(x=>Math.round(x.ms)))
      await writeFile(CAPTURE+'/render.json',JSON.stringify({engine:host.engine,passes,errors,warnings:[...warnings]},null,2))
    }
  }
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
}finally{await host.close()}

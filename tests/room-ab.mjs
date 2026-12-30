// Controlled render-cost experiment, never called by the game. Keep the
// same camera, lights, actor, frame buffer and clock on each side. Time
// WebGL completion, not JS submissions. A forced GPU drain between frames
// is useful for a comparison, but the rates are not player FPS.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { opening, seat, lens } from '../src/live/rail.js'

const {CAPTURE='test-results/room-ab', VIEW='1280x720', DPR='1', TOUCH, LOOPS='2', EDGES, COST}=process.env
const [width,height]=VIEW.split('x').map(Number)
const host=await harness()
await mkdir(CAPTURE,{recursive:true})
try {
  const page=await host.browser.newPage({
    viewport:{width,height},deviceScaleFactor:+DPR,hasTouch:!!TOUCH,isMobile:!!TOUCH
  })
  page.setDefaultTimeout(300000)
  const {errors,warnings}=diagnostics(page)
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
  const header=await page.evaluate(async()=>{
    const venue=pawnshop.counter.venue, pass=venue.composite
    const {renderer:r,camera,canvas}=venue, gl=r.getContext()
    const half=pass.target, full=half.clone()
    full.setSize(canvas.width,canvas.height)
    const lens=r.getRenderTarget()
    const stage=venue.set.scene
    // An in-process control for the previous single-sample depth resolve.
    // Use the exact same colour taps, models, transforms and GL context.
    const shader=pass.pass.material
    const before=new shader.constructor({
      uniforms:pass.uniforms,depthTest:true,depthWrite:true,depthFunc:519, // THREE.AlwaysDepth
      vertexShader:shader.vertexShader,
      fragmentShader:shader.fragmentShader.replace('gl_FragColor=vec4(c/6.,1.);',
        'gl_FragDepth=d;gl_FragColor=vec4(c/6.,1.);')
    })
    if(!before.fragmentShader.includes('gl_FragDepth=d;'))throw Error('resolve changed')
    function control(focus) {
      const mask=camera.layers.mask, bg=stage.background, shader=pass.pass.material
      try {
        camera.layers.set(1)
        r.setRenderTarget(pass.target)
        r.clear()
        r.render(stage,camera)
        r.setRenderTarget(lens)
        pass.uniforms.lens.value.set(camera.near,camera.far,focus)
        pass.pass.material=before
        camera.layers.set(0)
        r.clear()
        pass.pass.render(r)
        stage.background=null
        r.render(stage,camera)
      } finally {
        pass.pass.material=shader
        stage.background=bg
        camera.layers.mask=mask
        r.setRenderTarget(lens)
      }
    }
    const fence=async()=>{
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      try{
        for(;;){
          const result=gl.clientWaitSync(sync,0,0)
          if(result===gl.WAIT_FAILED)throw Error('GPU unavailable')
          if(result!==gl.TIMEOUT_EXPIRED)break
          await new Promise(done=>setTimeout(done,1))
        }
      }finally{ gl.deleteSync(sync) }
    }
    // Separate experiment after the last timing sample. Resolve the same
    // background depth with either black or white in place of its colour.
    // A solid foreground sample cannot depend on this colour. The signed
    // difference also measures how much background crosses a mixed edge.
    window.roomProbe=()=>{
      const shader=pass.pass.material
      shader.uniforms.pedestal={value:0}
      shader.fragmentShader=`
        uniform float pedestal;
        void main(){
          gl_FragColor=vec4(vec3(pedestal),1.);
        }`
      shader.needsUpdate=true
    }
    window.roomFrame=async({key,state,part,picture,pedestal})=>{
      if(pedestal!=null) pass.pass.material.uniforms.pedestal.value=pedestal
      const target=pass.target=key==='half'?half:full
      pass.uniforms.room.value=target.texture
      pass.uniforms.range.value=target.depthTexture
      pass.uniforms.pixel.value.set(1/target.width,1/target.height)
      const focus=venue.pose(state,5)
      venue.visibility.update(camera,state)
      const mask=camera.layers.mask
      await fence()
      r.info.reset()
      const start=performance.now()
      if(part==='room'){
        camera.layers.set(1)
        r.setRenderTarget(target)
        r.clear()
        r.render(venue.set.scene,camera)
        r.setRenderTarget(lens)
        camera.layers.mask=mask
      }else if(part==='depth') {
        const bg=stage.background
        stage.overrideMaterial=pass.occluders
        stage.background=null
        camera.layers.set(1)
        r.clear()
        r.render(stage,camera)
        stage.overrideMaterial=null
        stage.background=bg
        camera.layers.mask=mask
      }else if(part==='previous')control(focus)
      else pass.draw(stage,camera,focus,null)
      // Read the framebuffer in its submission task, before browser
      // compositing. These captures are excluded from the timings.
      if(picture)return canvas.toDataURL('image/png').split(',')[1]
      await fence()
      const ms=performance.now()-start
      return {ms,triangles:r.info.render.triangles,draws:r.info.render.calls}
    }
    return {titleMs:pawnshop.counter.titleAt,device:[canvas.width,canvas.height],
      full:[full.width,full.height],half:[half.width,half.height],actor:venue.actorLog}
  })
  const shots={street:opening(3.87),portal:opening(6.87),phone:opening(11.91),
    luca:opening(20.49),counter:{view:lens.inspect,guest:seat,door:0,outside:0}}
  const sample=args=>page.evaluate(args=>roomFrame(args),args)
  const rows=[]
  for(const [name,state] of Object.entries(shots)) {
    // Prime both targets with the actual scene, then alternate which
    // target goes first. Reset the time uniform between every sample.
    for(const key of ['full','half']){
      const png=await sample({key,state,part:'complete',picture:true})
      await writeFile(CAPTURE+'/'+name+'-'+key+'.png',Buffer.from(png,'base64'))
    }
    if(COST) {
      // Keep the control runs independent of the actual full:half test.
      // Include the cost of preparing both depth buffers in the totals.
      const order=['previous','complete','depth']
      for (const part of order)await sample({key:'half',state,part})
      for (let trial=0;trial<+LOOPS;trial++){
        for(const part of (trial%2?order.slice().reverse():order)) {
          const data=await sample({key:'half',state,part})
          rows.push({name,part,trial,key:'half',...data})
        }
      }
    }else for(const part of ['room','complete']) {
      for(let trial=0;trial<+LOOPS;trial++){
        const pair=[]
        for (const key of (trial%2?['half','full']:['full','half'])){
          const data=await sample({key,state,part})
          pair.push(data.triangles)
          rows.push({name,part,trial,key,...data})
        }
        assert.equal(pair[0],pair[1],name+' geometry')
      }
    }
    console.log(name,rows.length)
    await writeFile(CAPTURE+'/results.json',JSON.stringify({header,rows,errors,warnings:[...warnings]},null,2))
  }
  if (EDGES) {
    await page.evaluate(()=>roomProbe())
    const view=page.viewportSize()
    assert.deepEqual(view,{width,height})
    for (const [name,state] of Object.entries(shots)) {
      for(const key of ['full','half']) for(const pedestal of [0,1]) {
        const png=await sample({key,state,part:'complete',picture:true,pedestal})
        await writeFile(CAPTURE+'/'+name+'-'+key+'-matte'+pedestal+'.png',Buffer.from(png,'base64'))
      }
      console.log('edge probe',name)
    }
    await writeFile(CAPTURE+'/probe.json',JSON.stringify({header,errors,warnings:[...warnings]},null,2))
  }
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
  assert.deepEqual(header.device,header.full)
  assert.deepEqual(header.half,header.full.map(n=>Math.ceil(n/2)))
}finally{await host.close()}

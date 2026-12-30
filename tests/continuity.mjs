// Step the live page using the caption clock, once per requested frame.
// This verifies blocking, positions and loading. It cannot measure FPS.
// Use tests/device.mjs on hardware for frame and load measurements.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { mkdir, writeFile, appendFile } from 'node:fs/promises'
const {VIEW='960x540',DPR='1',CAPTURE='test-results/rail',LOT='camera',TOUCH,RATE='24',LOCALE='ko-KR'}=process.env
const [width,height]=VIEW.split('x').map(Number)
const env=await harness()
const folder=CAPTURE
assert(Number.isFinite(+RATE)&&+RATE>=2&&+RATE<=120)
const movies=[]
await mkdir(folder,{recursive:true})
let start=Date.now()
const log=(...x)=>console.log(Math.round((Date.now()-start)/100)/10,...x)
try{
 const page=await env.browser.newPage({viewport:{width,height},locale:LOCALE,deviceScaleFactor:+DPR,hasTouch:!!TOUCH,isMobile:!!TOUCH})
 const diag=diagnostics(page)
 page.on('request',req=>{
   if(/\.(mp4|webm|webp|jpg)($|\?)/i.test(req.url()))movies.push(req.url())
 })
 page.setDefaultTimeout(240000)
 page.on('pageerror',e=>console.error(e.message,'at',e.stack?.slice(0,400)))
 page.on('console',m=>log(m.text().slice(0,360)))
 page.on('requestfailed',r=>log('FAIL',r.url(),r.failure()))
 await page.addInitScript(()=>localStorage.setItem('pawnshop.voice','false'))
 await page.goto(env.base+'?trace=live&lots='+LOT+',jewel_box,chalice')
 await page.waitForFunction(()=>window.pawnshop&&document.querySelector('#game').ariaBusy==='false')
 if(!await page.evaluate(()=>!!pawnshop.counter.ready))throw Error("startup")
 // The readiness gate releases a CSS transition on the title button.
 // Finish that initial reveal before taking ownership of the frame clock.
 await page.waitForTimeout(480)
 log('ready')
 const header=await page.evaluate(()=>{
   const {counter:c,voice}=pawnshop
   const nativeRAF=requestAnimationFrame.bind(window), nativeCancel=cancelAnimationFrame.bind(window)
   const baseline=performance.now()
   // Detect an upload into an existing WebGL texture as well as a late
   // shader/model. Texture and program totals alone can hide replacements.
   const production=[]
   for(const [pass,renderer] of [['venue',c.venue.renderer],['lot',c.renderer]]) {
     const gl=renderer.getContext()
     for(const method of ['texStorage2D','texImage2D','texSubImage2D','compressedTexImage2D',
       'compressedTexSubImage2D','generateMipmap','compileShader','linkProgram','bufferData']) {
       const fn=gl[method]
       gl[method]=function(...args) {
         const entry={pass,method}
         if(method==='bufferData')entry.bytes=args[1]?.byteLength??Number(args[1])
         production.push(entry)
         return fn.apply(this,args)
       }
     }
   }
   const frameQ=new Map(),animations=new WeakMap(),timers=new Map()
   let digital=0,id=1000000
   const realTimeout=setTimeout.bind(window),realClear=clearTimeout.bind(window)
   // Hold presentation, not the GL worker. Test the actual page and DOM.
   window.requestAnimationFrame=f=>{frameQ.set(++id,f);return id}
   window.cancelAnimationFrame=k=>frameQ.delete(k)||nativeCancel(k)
   window.setTimeout=(f,dt,...args)=>{if(dt!==650)return realTimeout(f,dt,...args);timers.set(++id,[digital+dt,f]);return id}
   window.clearTimeout=k=>timers.delete(k)||realClear(k)
   performance.now=()=>baseline+digital
   window.renderStep=async(ms,act)=>{
     digital+=ms
     if(act) {
       const e=[...document.querySelectorAll('button[data-action="'+act+'"]')].filter(n=>!n.disabled&&n.offsetWidth)[0]
       if(!e)throw Error('No '+act+' for '+pawnshop.session.phase)
       e.click()
     }
     for(const [k,[end,f]] of timers)if(end<=digital){timers.delete(k);f()}
     const callbacks=Array.from(frameQ.keys())
     for(const k of callbacks){
       const f=frameQ.get(k)
       frameQ.delete(k)
       if(f) f(baseline+digital)
     }
     await Promise.resolve()
     for(const a of document.getAnimations()){
       if(!animations.has(a)){animations.set(a,digital);a.pause()}
       a.currentTime=digital-animations.get(a)
     }
     await new Promise(nativeRAF)
     const {session:s,hud}=pawnshop,d=c.director
     // Read the final world-space pose including stride and nod. A rail
     // can be smooth while a bone or an overlay still snaps at a boundary.
     const head=c.venue.head
     const scope=document.querySelector('#scope')
     const topBar=getComputedStyle(scope,'::before')
     const matte=topBar.transform==='none'?0:new DOMMatrixReadOnly(topBar.transform).m42
     const gaze=head?.getWorldQuaternion(head.quaternion.clone()).toArray()
     const framing=c.focus.position.clone().project(c.camera).toArray()
     return {ms:digital,phase:s.phase,act,move:!!d.move,cut:voice.cut.active,shot:d.name,voice:voice.current?.id||'',play:voice.seconds||0,beat:voice.cut.part?.i,
       view:d.state.view,guest:d.state.guest,door:d.state.door,lift:d.state.lift,fov:c.venue.camera.fov,drawn:c.venue.meter.frames,tri:c.venue.meter.triangles,
       turn:d.state.turn||0,hero:d.state.hero||0,zoom:c.zoom,nearScale:c.focus.scale.x,
       nearPosition:c.focus.position.toArray(),nearAngle:c.focus.rotation.toArray().slice(0,3),
       primed:!!c.ready && !!c.warmedAt && c.warmedAt <= baseline,seen:c.venue.cast.visible,held:c.focus.visible,
       textures:c.venue.renderer.info.memory.textures,programs:c.venue.renderer.info.programs.length,meshes:c.venue.renderer.info.memory.geometries,near:c.renderer.info.programs.length,
       nearMaps:c.renderer.info.memory.textures,uploads:production.splice(0),
       outside:d.state.outside, actor:c.venue.subject?.id, lot:c.subject?.id,
       questions:hud.game.style.getPropertyValue('--questions')||undefined,
       outgoing:hud.game.style.getPropertyValue('--outgoing')||undefined,
       panel:Number(getComputedStyle(hud.dialogue).opacity),
       prompt:hud.dialogue.querySelector('.approach')?'questions':hud.dialogue.querySelector('.present')?'offer':null,
       inert:hud.dialogue.inert,
       lights:[c.venue.set.rim,c.venue.set.key,c.venue.exterior,c.venue.key,c.venue.fill].map(l=>l.intensity),
       exposure:c.venue.renderer.toneMappingExposure,scope:getComputedStyle(scope).opacity,
       gaze,matte,framing,ambience:pawnshop.sound.outside,
       hud:Number(getComputedStyle(document.querySelector('.top')).opacity),
       line:voice.cut.part?hud.translate(voice.cut.part):''}
   }
   return {boot:baseline,room:c.venue.stageLog,lot:c.itemLog,actor:c.venue.actorLog,near:[c.renderer.domElement.width,c.renderer.domElement.height],far:c.venue.canvas.dataset.background.split('x').map(Number),mode:'frame-step'}
 })
 await writeFile(folder+'/launch.json',JSON.stringify(header))
 const dest=folder+'/frames.jsonl'
 await writeFile(dest,'')
 let act=null,stage=0,t=0,last,quiet=0,dt=0,stopped=false
 const shots=[],frames=[]
 for(let i=0;t<78;i++){
   const a=Date.now()
   const data=await page.evaluate(([dt,act])=>renderStep(dt,act),[dt,act])
   const filename=String(i).padStart(5,'0')+'.jpg'
   await page.screenshot({path:folder+'/'+filename,quality:95,timeout:100000})
   const stamp={i,filename,...data,wall:Date.now()-a}
   await appendFile(dest,JSON.stringify(stamp)+'\n')
   frames.push(stamp)
   if(data.uploads.length && data.phase!=='inspect')log(i,"resident changes",data.uploads)
   if(act)shots.push(act)
   const section=[stage,data.phase,data.voice,data.shot].join('/')
   if(section!==last||i%10===0)log(i,Math.round(t*100)/100,section,data.tri,data.wall||stamp.wall,data.line)
   last=section
   if(data.phase==='inspect' && i>0 && !data.cut && !data.move && !stopped){
      stopped=true
      log('reached')
   }
   if(stopped&&quiet>=.5)break
   act=null
   dt=1000/Number(RATE)
   if((data.phase==='arrival'||data.move)&&dt>85)dt=1000/12
   if(data.cut||data.move||data.phase==='arrival')quiet=0
   else if((quiet+=dt/1000)>.618&&!stopped){
     act=['start','approach','present'][stage++]
     if(!act)break
     quiet=0
   }
   t+=dt/1000
 }
 log('done',diag.errors,[...diag.warnings].map(t=>t.slice(0,180)))
 await writeFile(folder+'/diag.json',JSON.stringify({errors:diag.errors,warnings:[...diag.warnings]}))
 assert.equal(stopped,true)
 assert.deepEqual(shots,['start','approach','present'])
 assert.deepEqual(movies,[])
 assert.deepEqual(diag.errors,[])
 assert.deepEqual(header.far,header.near.map(x=>Math.ceil(x/2)))
 assert.ok(frames.every(f=>f.primed))
 // No shock in focal length or global exposure, including the exact
 // frames where control passes from the rail to the player's fingers.
 if(+RATE>=24) for(let i=1;i<frames.length;i++) {
   const a=frames[i-1],b=frames[i]
   assert.ok(Math.abs(b.exposure-a.exposure)<.003,'exposure step '+i)
   assert.ok(Math.abs(b.fov-a.fov)<.32,'lens step '+i)
   assert.ok(Math.hypot(...b.guest.slice(0,3).map((v,k)=>v-a.guest[k]))<.106,'guest step '+i)
   assert.ok(Math.hypot(...b.view.slice(0,3).map((v,k)=>v-a.view[k]))<.21,'camera step '+i)
 }
 const moving=frames.filter(f=>f.phase!=='inspect')
 for(const k of ['textures','nearMaps','programs','near']) {
   const counts=[...new Set(moving.map(f=>f[k]))]
   assert.equal(counts.length,1,'late '+k+' '+counts.join('/'))
 }
 const unexpected=moving.filter(f=>f.uploads.length).map(f=>[f.i,f.uploads])
 await writeFile(folder+'/uploads.json',JSON.stringify(unexpected))
 assert.deepEqual(unexpected,[],'GPU uploads after the first take began')
 for(const key of ['actor','lot']) {
   assert.ok(moving[0][key])
   assert.ok(moving.every(f=>f[key]===moving[0][key]),'replaced '+key)
 }
 assert.ok(moving.some(f=>f.door>.99))
 assert.ok(moving.some(f=>f.hero>.95&&f.held))
 if(+RATE>=24) {
   assert.ok(moving.some(f=>Number(f.scope)>.95) && moving.some(f=>Number(f.scope)<.05))
   assert.ok(moving.filter(f=>Number(f.scope)>0 && Number(f.scope)<1).length>=12)
   assert.ok(moving.every(f=>f.gaze?.length===4 && f.gaze.every(Number.isFinite)))
   assert.ok(moving.every(f=>Number.isFinite(f.matte) && Number.isFinite(f.hud)))
   const fade=moving.filter(f=>f.questions!==undefined).map(f=>Number(f.questions))
   const partial=fade.filter(a=>a>0&&a<1)
   assert.ok(partial.length>=14,'Question panels must appear over multiple frames')
   for(const [action,name] of [['approach','questions'],['present','offer']]) {
     const first=frames.findIndex(p=>p.act===action)
     let i=first, previous=1
     for(;i<frames.length && frames[i].outgoing!==undefined;i++) {
       const {prompt,outgoing,panel,inert}=frames[i]
       assert.equal(prompt,name)
       assert.equal(inert,true)
       assert.ok(Math.abs(Number(outgoing)-panel)<.0001,action+' computed opacity at '+i)
       assert.ok(panel<=previous && previous-panel<.19,action+' exit at '+i)
       previous=panel
     }
     assert.ok(i-first>=7 && previous<.06,action+' exit should take multiple steps')
     assert.ok(!frames[i].inert && frames[i].panel<.06,'swap under cover')
   }
   for(let i=1;i<fade.length;i++){
     if(fade[i-1]>0&&fade[i]===0)continue
     assert.ok(fade[i]>=fade[i-1]&&fade[i]-fade[i-1]<.18,'opacity step '+i)
   }
 }
 const lines=[...new Set(moving.filter(f=>f.voice).map(f=>f.voice))]
 assert.equal(lines[0],'pn0626')
 if(LOT==='camera')assert.deepEqual(lines,['pn0626','pn0096','pn0097'])
}finally{await env.close()}

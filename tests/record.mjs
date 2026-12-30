import {listen,evidence} from './listen.mjs'
import {film,observeTakes} from './tab-capture.mjs'
import {harness,diagnostics} from './setup.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import { checkWalk } from './recording-audit.mjs'
// Record the live Game tab and its own audio only. Never attach to an
// existing browser. The original timestamps remain available for review.
// Linux WebKit has no tab audio capture or CDP multi-touch. Its WebM
// includes the first load and is silent. Native media events are saved
// separately. Never re-time the frames to match the audio files.
const webkit=process.env.BROWSER==='webkit'
const {base,browser,close}=await harness(webkit?'webkit':'chromium')
const {VIEW=webkit?'844x390':'1280x720',TOUCH=webkit,DPR=webkit?'2':'1',LOT='camera',LOCALE='ko-KR'}=process.env
const [width,height]=VIEW.split('x').map(Number)
const out=process.env.CAPTURE || 'test-results/walkthrough'
await mkdir(out,{recursive:true})
const page=await browser.newPage({viewport:{width,height},screen:{width,height},locale:LOCALE,isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:+DPR,
  recordVideo:webkit?{dir:out,size:{width:width*DPR,height:height*DPR}}:undefined})
const video=page.video()
if(webkit)await page.addInitScript(listen)
page.setDefaultTimeout(750000)
const diag=diagnostics(page)
const tape=webkit?null:await film(page,out+'/raw')
const start=Date.now()
const log=(...x)=>console.log(Math.round((Date.now()-start)*.01)/10,...x)
const requests=[],marks=[]
let rolling=false
page.on('request',r=>requests.push([Math.round(Date.now()-start),r.url().startsWith(base)?r.url().slice(base.length):new URL(r.url()).pathname]))
page.on('pageerror',err=>log('pageerror',err.message,err.stack?.slice(0,200)))
page.on('console',m=>log(m.text().slice(0,220)))
const press=async action=>{
 const b=page.locator('[data-action="'+action+'"]:visible').first()
 await (TOUCH?b.tap():b.click())
 if(webkit)marks.push([action,await page.evaluate(()=>performance.now())])
 log(action)
}
const snap=async k=>{
 await page.screenshot({path:out+'/'+k+'.png',timeout:90000})
 if(webkit)marks.push([k,await page.evaluate(()=>performance.now())])
 log(k)
}
const wait=t=>page.waitForTimeout(t)
// Exercise a real pointer capture across the right-hand offer UI. Keep
// both endpoints and the unwrapped yaw, since a full turn ends where it
// began and two matching stills alone cannot establish rotation.
async function orbit(touch) {
 const pose=()=>page.evaluate(()=>{
   const c=pawnshop.counter,{zoom,canvasWidth,renderer:r,pivot,itemLog}=c
   return {at:performance.now(),room:c.venue.meter.frames,remaining:pawnshop.session.patience,
     yaw:pivot.rotation.y,pitch:pivot.rotation.x,zoom,
     width:canvasWidth,lot:c.current.model,triangles:itemLog.triangles,
     pixels:[r.domElement.width,r.domElement.height],model:c.subject.uuid}
 })
 const samples=[await pose()]
 const first=samples[0]
 // Preserve the time spent waiting for the browser to accept a new
 // grip after a wheel / pinch. A fast turn can hide a long input stall.
 const delta=2*Math.min(360,Math.max(150,.24*first.width))
 const x=Math.round(width*.43),y=Math.round(height*.469)
 if(touch) await touch('touchStart',[[x,y]])
 else {await page.mouse.move(x,y);await page.mouse.down()}
 const grip=await pose()
 for(let i=1;i<=12;i++){
   const next=x+delta*i/12
   if(touch) await touch('touchMove',[[next,y]])
   else await page.mouse.move(next,y)
   await wait(93)
   if(i%2===0) samples.push(await pose())
 }
 if(touch) await touch('touchEnd',[])
 else await page.mouse.up()
 await page.waitForFunction(a=>Math.abs(pawnshop.counter.pivot.rotation.y-a)<.027,
   first.yaw+Math.PI*2,{timeout:12000})
 samples.push(await pose())
 const degrees=samples.map(s=>(s.yaw-first.yaw)*180/Math.PI)
 const info={input:touch?'touch':'mouse',delta,degrees,samples,grip,gripMs:grip.at-first.at}
 await writeFile(out+'/orbit.json',JSON.stringify(info,null,2))
 assert.ok(Math.abs(degrees.at(-1)-360)<1.5)
 assert.ok(degrees.slice(1).every((x,i)=>x>=degrees[i]-.01))
 assert.ok(samples.every(s=>s.triangles===first.triangles && s.model===first.model))
 for (const s of samples) assert.deepEqual(s.pixels,first.pixels)
 log(info.input,'orbit',degrees.at(-1),first.zoom,'seconds left',samples.at(-1).remaining)
}
async function clear(){
 await page.waitForFunction(()=> !pawnshop.voice.cut.active && !pawnshop.counter.director.move && !pawnshop.hud.busy && !pawnshop.counter.handling)
}
try {
 await page.goto(base+'?trace=live&lots='+LOT+',jewel_box,chalice')
 await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
 await page.evaluate(observeTakes)
 log('boot')
 await wait(530)
 await snap('a-title')
 await tape?.begin();rolling=true
 await wait(770)
 await press('start')
 await clear()
 await wait(900)
 await press('approach')
 await clear()
 await wait(1000)
 await press('present')
 await page.waitForFunction(()=>pawnshop.session.phase==='inspect'&&!pawnshop.voice.cut.active)
 log('inspecting')
 page.setDefaultTimeout(26000)
 await wait(550)
 await snap('b-ready')
 const x=Math.round(width*.51),y=Math.round(height*.467)
 if(!TOUCH){
  await page.mouse.move(x,y)
  await page.mouse.wheel(0,-425)
  await wait(1100)
  await snap('c-inspect')
  if (process.env.ORBIT) {
   await orbit()
  } else {
   await page.mouse.down()
   for(const [dx,dy] of [[.014,.019],[.032,.06],[.049,.069],[.081,.104],[.09,.123],[.065,.086],[.036,.05],[.014,.014],[0,0]]){
    await page.mouse.move(x+dx*width,y+dy*height)
    await wait(156)
   }
   await page.mouse.up()
   await wait(600)
  }
 } else if(webkit) {
  await press('macro')
  await page.waitForFunction(()=>pawnshop.counter.macro===1&&!pawnshop.counter.inMotion)
  await snap('c-inspect')
 } else {
  const cd=await page.context().newCDPSession(page)
  const touch=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  await touch('touchStart',[[x-63,y],[x+63,y]])
  await touch('touchMove',[[x-84,y],[x+84,y]])
  await touch('touchMove',[[x-105,y],[x+105,y]])
  await touch('touchEnd',[])
  await wait(1200)
  await snap('c-inspect')
  if (process.env.ORBIT) await orbit(touch)
  else {
   await touch('touchStart',[[x,y]])
   for(const [dx,dy] of [[10,12],[20,22],[38,36],[68,47],[51,29],[27,14],[6,3],[0,0]]){
    await touch('touchMove',[[x+dx,y+dy]])
    await wait(170)
   }
   await touch('touchEnd',[])
  }
 }
 await press('flip')
 await wait(1550)
 await press('uv')
 await wait(2150)
 await snap('d-uv')
 if(webkit && LOT==='camera'){
  const ink=page.locator('[data-clue=film].focused')
  await ink.waitFor()
  const box=await ink.boundingBox()
  await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
  await page.waitForSelector('[data-action=note]',{state:'attached'})
  await snap('e-note')
 }
 await wait(850)
}finally{
 try{
   if(rolling)await tape?.end()
   const data=await page.evaluate(()=>({...window.filmTrace,phase:pawnshop.session.phase}))
   if(webkit)Object.assign(data,{media:await evidence(page),marks})
   Object.assign(data,{requests,errors:diag.errors,warnings:[...diag.warnings]})
   await writeFile(out+'/trace.json',JSON.stringify(data))
   log('events',data.frames?.length,data.audio?.filter(x=>x.ev==='playing').map(x=>x.id),'phase',data.phase,diag.errors.length,diag.warnings.size)
   log('verified',checkWalk(data,{rolling,webkit}))

 } finally{
   try {
     if(video){
       await page.close()
       await video.saveAs(out+'/live.webm')
       await video.delete()
     }
   } finally {await close()}
 }
}

// Play through a real first drag, then allow the scanner to service
// Mara. Check native positions, transfer times and zero shader uploads
// during active contact. Use a fresh page so a cache hit cannot hide it.
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {harness,diagnostics} from './setup.mjs'
import {traceTransfers} from './trace-gpu.mjs'
const {CAPTURE:out='test-results/priority'}=process.env
const env=await harness()
await mkdir(out,{recursive:true})
try {
 const page=await env.browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,
   reducedMotion:'reduce',locale:'ko-KR'})
 const {errors,warnings}=diagnostics(page)
 page.setDefaultTimeout(300000)
 await page.addInitScript(traceTransfers)
 const origin=Date.now()
 const log=(...args)=>console.log(((Date.now()-origin)*.001).toFixed(1),...args)
 page.on('pageerror',e=>log('ERROR',e.message))
 const url=env.base+'?trace=live&lots=camera,jewel_box,chalice'
 await page.goto(url)
 await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
 log('startable')
 await page.evaluate(()=>{
   const {counter:c}=pawnshop
   const consume=[]
   window.handling=consume
   let seen
   const tick=()=>{
     const job=c.next
     const pose=c.pivot.rotation.toArray().slice(0,3)
     const finger=pawnshop.inspection.manipulating
     const id=[...pose,finger,c.inMotion,!!job?.warmedAt].join('/')
     if(id!==seen){
       seen=id
       consume.push({t:performance.now(),pose,finger,inMotion:c.inMotion,ready:!!job?.warmedAt,screen:c.phase,slot:c.current.model})
     }
     if(!job?.warmedAt)requestAnimationFrame(tick)
   }
   requestAnimationFrame(tick)
 })
 const click=id=>page.locator('[data-action="'+id+'"]:visible').first().click()
 for(const id of ['start','approach','present']) {
   if(await page.locator('#cutscene:visible').count())await click('skip-cut')
   await click(id)
   log(id)
 }
 await page.waitForSelector('#game[data-phase="inspect"]')
 await page.mouse.move(645,321)
 await page.mouse.down()
 // Back and forth over the glass, without releasing the horizontal grip.
 const begin=Date.now()
 for(let j=0;j<60 && (j<9||Date.now()-begin<5800);j++) {
   await page.mouse.move(Math.round(645+100*Math.sin(.39*(j+1))),321+Math.round(16*Math.sin(.73*j)))
   await page.waitForTimeout(86)
 }
 await page.mouse.up()
 log('released')
 await page.waitForFunction(()=>!!pawnshop.counter.next?.warmedAt || !!pawnshop.counter.next?.error)
 const state=await page.evaluate(()=>{
   const {counter:c}=pawnshop
   const job=c.next
   const actor=job.visitor?.children[0].children[0]
   const transfers=slotTiming.filter(e=>e.kind!=='task')
   return {upload:transfers,gesture:handling,error:job.error?.message,
     gate:job.timing,mara:actor?.geometry?.index?.count/3,lot:job.subject?.name,current:c.current.model,
     front:c.venue.canvas.dataset.foreground,distant:c.venue.canvas.dataset.background}
 })
 const turns=state.gesture.filter(m=>m.finger)
 assert.ok(turns.length>=3 && new Set(turns.map(m=>m.pose[1])).size>2)
 const [a,b]=[turns[0].t,turns.at(-1).t]
 const during=state.upload.filter(e=>e.time>a&&e.time<b)
 const big=state.upload.filter(e=>e.kind==='bufferData' && e.bytes>1e7)
 const timing=big.map(e=>[Math.round(e.time-b),e.bytes,e.ms])
 Object.assign(state,{errors,warnings:[...warnings],a,b,during,timing})
 await writeFile(out+'/turn.json',JSON.stringify(state,null,2))
 log(state.current,state.lot,state.mara,'frames',turns.length,'drag',b-a,'uploads',during.length,timing,'warnings',state.warnings.length,'errors',errors)
 assert.equal(state.error,undefined)
 assert.equal(state.mara,4995940)
 assert.equal(state.lot,'jewel_box')
 assert.equal(state.current,'camera')
 assert.equal(state.front,'1280x720')
 assert.equal(state.distant,'640x360')
 assert.equal(big.length,4)
 assert.ok(big.every((n,i)=>!i||n.time>big[i-1].time+big[i-1].ms))
 assert.deepEqual(during,[])
 assert.deepEqual(errors,[])
} finally {await env.close()}

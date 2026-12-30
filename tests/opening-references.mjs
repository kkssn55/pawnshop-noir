// Restore only the camera states recorded by tests/record.mjs in an independent
// tab. These small RGB signatures are for registration, never for playback.
// No overlay, instrumentation pixels or readbacks are added to the timed run.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { harness, diagnostics } from './setup.mjs'
import { opening } from '../src/live/rail.js'

const { RECORDING, CAPTURE=RECORDING+'/references', DPR='1', TOUCH } = process.env
assert.ok(RECORDING,'RECORDING must point to a trace with its original compositor images')
const input=JSON.parse(await readFile(join(RECORDING,'trace.json'),'utf8'))
const {initial}=input
const {w,h,lot,actor}=initial
assert.equal(actor.name,'luca')
const viewport={width:w/Number(DPR),height:h/Number(DPR)}
const poses=[]
for(const frame of input.frames.filter(f=>f.take==='pn0626')) {
  const state=opening(frame.time)
  assert.deepEqual(state.view,frame.view)
  assert.deepEqual(state.guest,frame.guest)
  assert.equal(state.door,frame.door)
  if(poses.at(-1)?.venue===frame.venue) continue
  poses.push({n:frame.n,time:frame.time,venue:frame.venue,state})
}
assert.ok(poses.length>1)
const {base,browser,close}=await harness('chromium')
try{
  const page=await browser.newPage({viewport,screen:viewport,locale:'ko-KR',deviceScaleFactor:Number(DPR),
    isMobile:!!TOUCH,hasTouch:!!TOUCH})
  page.setDefaultTimeout(240000)
  const diag=diagnostics(page)
  await page.goto(base+'?trace=live&lots='+lot.name+',jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const source=await page.evaluate(()=>{
    const v=pawnshop.counter.venue
    const c=document.createElement('canvas')
    c.width=420
    c.height=Math.round(c.width*v.canvas.height/v.canvas.width)
    const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true})
    ctx.imageSmoothingQuality='high'
    v.invalidate()
    window.copyPose=({state,time})=>{
      v.draw(state,time)
      // Sample the *completed, full-size* drawing buffer within this task.
      ctx.drawImage(v.canvas,0,0,c.width,c.height)
      return c.toDataURL('image/png').split(',')[1]
    }
    return {w:v.canvas.width,h:v.canvas.height,far:v.canvas.dataset.background,
      source:v.actorLog,signature:[c.width,c.height]}
  })
  for(const key of ['w','h','far'])assert.equal(source[key],initial[key])
  for(const key of ['name','triangles','textures']) assert.deepEqual(source.source[key],actor[key])
  await mkdir(CAPTURE,{recursive:true})
  const report=[]
  for (const {state,time,n,venue} of poses) {
    const image=await page.evaluate(({state,time})=>window.copyPose({state,time}),{state,time})
    const file=n+'.png'
    const png=Buffer.from(image,'base64')
    assert.ok(png.length>4000,'empty frame '+n)
    await writeFile(join(CAPTURE,file),png)
    report.push({n,time,venue,file})
    if(report.length%20===0) console.log('references',report.length,poses.length)
  }
  assert.deepEqual(diag.errors,[])
  await writeFile(join(CAPTURE,'poses.json'),JSON.stringify({source,report,errors:diag.errors,warnings:[...diag.warnings]},null,2))
  console.log('frames',report.length,'of',poses.length,'full-size targets',w,h,'features',source.signature)
} finally { await close() }

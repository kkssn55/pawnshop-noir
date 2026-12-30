// Check the opt-in gauge against distinct WebGL submissions, then leave
// diagnostic mode and ensure the title is unchanged.
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { traceTransfers } from './trace-gpu.mjs'
const {base, browser, close, engine}=await harness()
const desktop = !!process.env.DESKTOP
const out=process.env.CAPTURE || 'test-results/field-'+engine+(desktop ? '-desktop' : '')
await mkdir(out,{recursive:true})
const [width,height] = (process.env.VIEWPORT || (desktop ? '1280x720' : '844x390')).split('x').map(Number)
const viewport = {width,height}
const page=await browser.newPage({hasTouch:!desktop,isMobile:!desktop,viewport,deviceScaleFactor:Number(process.env.DPR || (desktop?1:2)),locale:process.env.LOCALE || 'ko-KR'})
const press = node => desktop ? node.click() : node.tap()
const {errors}=diagnostics(page)
const requests=[]
page.on('request',r=>{if(!['GET','HEAD'].includes(r.method())) requests.push(r.url())})
try {
  await page.addInitScript(()=>{
    let saw = false
    window.framesDrawn = {}
    const p=WebGL2RenderingContext.prototype
    // Exclude private turn and progressive still targets from the check.
    const bind=p.bindFramebuffer
    const target=new WeakMap()
    p.bindFramebuffer=function(slot,buffer){
      if(slot!==this.READ_FRAMEBUFFER) target.set(this,buffer)
      return bind.apply(this,arguments)
    }
    for(const key of ['drawElements','drawArrays']){
      const paint=p[key]
      p[key]=function(...args){
        if(this.canvas.id==='scene' && !target.get(this)) saw=true
        return paint.apply(this,args)
      }
    }
    function sample(){
      const label=document.querySelector('#frame-check.running p')?.textContent
      if(label && saw)(framesDrawn[label]??=[]).push(performance.now())
      saw=false
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  if (process.env.LATE) await page.route('**/models/watch.glb*',async route=>{
    await new Promise(resolve=>setTimeout(resolve,8800))
    await route.continue()
  })
  const reference=process.env.ROOM==='full'
  const model=process.env.TOUR || process.env.LOT==='camera' ? 'camera' : 'watch'
  if(model==='camera') await page.addInitScript(traceTransfers)
  await page.goto(base+'?fps=1&lot='+model+(reference?'&room=full':'')+(process.env.TOUR?'&tour=1':'')+(model==='camera'?'&trace=live':''))
  const start = page.locator('#frame-check .primary')
  await press(start)
  if (process.env.LATE) await page.waitForSelector('#frame-check p[data-wait]',{timeout:15000})
  await page.waitForSelector('#frame-check[data-complete]',{timeout:process.env.TOUR?1320000:650000})
  const result=await page.locator('#frame-check p').innerText()
  if(!await page.locator('#frame-check a[download]').count()) {
    await page.screenshot({path:out+'/failed-reading.png',scale:'css'})
    throw Error('Missing field report: '+result)
  }
  const detail=await page.locator('#frame-check a[download]').evaluate(a=>fetch(a.href).then(r=>r.json()))
  const alternate=new URL(await page.locator('#frame-check a[data-compare="room"]').getAttribute('href'))
  assert.equal(alternate.searchParams.get('fps'),'1')
  assert.equal(alternate.searchParams.get('room'),reference?null:'full')
  assert.equal(alternate.searchParams.get('lot'),model)
  assert.equal(detail.tour,!!process.env.TOUR)
  assert.equal(alternate.searchParams.get('tour'),process.env.TOUR?'1':null)
  if(detail.tour) {
    assert.ok(detail.transitions.some(s=>s.door>.9),'No doorway measurement')
    assert.ok(detail.transitions.some(s=>s.lift>=.9),'No handoff measurement')
    assert.equal(detail.item.triangles,198248)
    assert.equal(detail.actor.triangles,4990778)
  }
  assert.equal(detail.roomScale,reference?1:.5)
  assert.equal(detail.background,detail.foreground.split('x').map(n=>Math.ceil(+n*detail.roomScale)).join('x'))
  assert.equal(detail.model,model)
  assert.equal(detail.passes.length,2)
  assert.ok(detail.passes.every(p=>p.low>0 && p.fps>=p.low))
  assert.ok(detail.transitions.length)
  const {frames:total,roomFrames,nearFrames,nearOnly}=detail.entrance
  assert.equal(total,detail.transitions.length)
  const worst=detail.transitions.reduce((peak,f)=>f.delta>peak.delta?f:peak)
  assert.equal(detail.entrance.longestMs,worst.delta)
  assert.equal(detail.entrance.longestShot,worst.shot)
  assert.equal(detail.entrance.longestAtMs,worst.time)
  assert.ok(detail.entrance.longestCallbackMs>=0)
  assert.equal(detail.entrance.low,Math.round(1e6/worst.delta)/1000)
  assert.equal(detail.entrance.average,Math.round(total*1e6/detail.transitions.at(-1).time)/1000)
  assert.equal(total,roomFrames+nearOnly)
  assert.ok(nearFrames>0 && roomFrames>0)
  assert.ok(detail.transitions.every(s=>s.draws>0 || s.nearDraws>0))
  assert.ok(detail.transitions.every(s=>s.draws || !s.triangles))
  assert.ok(detail.transitions.some(s=>s.shot==='handoff' && s.nearDraws && s.lotTriangles>=detail.item.triangles))
  const {models,bodyBytes}=detail.initialTransfers
  assert.ok(bodyBytes>0 && models.length>2)
  assert.equal(bodyBytes,models.reduce((n,m)=>n+m.bytes,0))
  assert.ok(models.some(m=>m.slot===detail.model && m.directory==='models'))
  assert.ok(models.some(m=>m.slot==='luca' && m.directory==='models'))
  await writeFile(out+'/field.json',JSON.stringify(detail,null,2))
  const frames=await page.evaluate(()=>framesDrawn)
  if(model==='camera'){
    const events=await page.evaluate(()=>slotTiming)
    await writeFile(out+'/transfers.json',JSON.stringify(events,null,2))
    const poses=await page.evaluate(()=>window.poseTiming)
    await writeFile(out+'/poses.json',JSON.stringify(poses,null,2))
  }
  console.log(engine,result,Object.entries(frames).map(([k,x])=>[k,x.length]),errors)
  await page.screenshot({path:out+'/field.jpg',quality:94,scale:'css'})
  const lines=result.split('\n')
  for(const line of lines.slice(0,2)){
    const match=line.match(/^(.*?)\s+([\d.]+) FPS/)
    assert.ok(match, line)
    const count=frames[match[1]].length
    assert.ok(count>=Number(match[2])*5.2-2 && count<=Number(match[2])*5.2+30)
  }
  assert.equal(lines.length,5)
  assert.ok(lines[2].includes(detail.entrance.average+' FPS'))
  assert.ok(lines[3].includes(worst.delta+' ms'))
  await writeFile(out+'/results.json',JSON.stringify({engine,viewport,result,frames,errors,requests},null,2))
  await press(page.locator('#frame-check button').last())
  await page.waitForURL(url=>!url.searchParams.has('fps') && !url.searchParams.has('room'))
  await page.waitForSelector('[data-action=start]')
  assert.equal(await page.locator('#frame-check').count(),0)
  assert.deepEqual(requests,[])
  assert.deepEqual(errors,[])
} finally {await close()}

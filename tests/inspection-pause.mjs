// Hold the watch through the idle cue using real browser input. After
// release the player must get time with the detailed mesh. An urgent
// warning or the 60-second deadline must still interrupt a long gesture.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics, skipCut } from './setup.mjs'
import { reactions } from '../src/game/testimony.js'

const env = process.env
const {engine,base,browser,close} = await harness()
const urgent = !!env.URGENT
const out = env.CAPTURE || 'test-results/read-'+engine+(urgent?'-urgent':'')
await mkdir(out,{recursive:true})
const page = await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:3,
  locale:'en-US',isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
const {errors} = diagnostics(page)
const tap = action=>page.locator('[data-action="'+action+'"]').first().tap()
const seconds = n=>page.waitForFunction(v=>parseInt(document.getElementById('patience')?.textContent)<=v,n,{timeout:50000})
try {
  await page.addInitScript(wait=>{
    const trial=window.trial={frames:[],notices:[],started:0}
    const now=()=>Math.round(performance.now())
    const scene=()=>document.getElementById('scene')
    const size=()=>[scene().width,scene().height].join('x')
    const remaining=()=>parseInt(document.getElementById('patience')?.textContent)
    let triangles=0
    const proto=WebGL2RenderingContext.prototype
    const draw=proto.drawElements
    proto.drawElements=function(...args) {
      if(this.canvas.id==='scene') triangles+=args[1]/3
      return draw.apply(this,args)
    }
    function track(){
      const phase=document.getElementById('game')?.dataset.phase
      if(phase==='inspect'){
        if(!trial.started)trial.started=now()
        if(triangles)trial.frames.push({at:now(),triangles:Math.round(triangles),size:size()})
        const tip=document.getElementById('tip')
        if(tip && !tip.hidden && tip.textContent.includes(wait) && !trial.notices.length)
          trial.notices.push({at:now(),remaining:remaining()})
      }
      if(phase==='expired' && !trial.expired)trial.expired=now()
      triangles=0
      requestAnimationFrame(track)
    }
    requestAnimationFrame(track)
    for (const type of ['pointerdown','pointerup','pointercancel']) {
      document.addEventListener(type,e=>{
        if(e.target.closest('#play') && trial.started)trial[type]={at:now(),remaining:remaining(),size:size()}
      },true)
    }
  },reactions.luca.wait.en)
  await page.goto(base+'?lots=watch,jewel_box,chalice',{waitUntil:'domcontentloaded'})
  await tap('start')
  await skipCut(page,true)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await tap('approach')
  await skipCut(page,true)
  await tap('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await seconds(53)
  const client=engine==='chromium' && await page.context().newCDPSession(page)
  const move=(type,x)=>client.send('Input.dispatchTouchEvent',{type,
    touchPoints:type==='touchEnd'?[]:[{x,y:174,id:1}]})
  if(client){
    await move('touchStart',362)
    await move('touchMove',435)
  }else{
    await page.mouse.move(362,174)
    await page.mouse.down()
    await page.mouse.move(435,174,{steps:3})
  }
  await seconds(46)
  if(urgent) await page.waitForFunction(()=>trial.notices.length>0,null,{timeout:35000})
  if(client) await move('touchEnd')
  else await page.mouse.up()
  await page.waitForFunction(()=>trial.notices.length>0)
  if(env.EXPIRY) await page.waitForFunction(()=>trial.expired,null,{timeout:72000})
  const r=await page.evaluate(()=>trial)
  const warn=r.notices[0]
  const sharp=r.frames.find(f=>f.at>=r.pointerup.at && f.size===r.pointerdown.size && f.triangles>150000)
  const result={engine,urgent,...r,sharp,errors}
  await writeFile(out+'/results.json',JSON.stringify(result,null,2))
  console.log(engine,{urgent,up:r.pointerup,sharp,warn,elapsed:r.expired ? r.expired-r.started : undefined,errors})
  assert.deepEqual(errors,[])
  assert.ok(r.pointerdown.remaining>48 && r.pointerup.remaining<=46)
  assert.notEqual(r.pointerdown.size,r.pointerup.size)
  if(urgent) {
    assert.ok(warn.remaining<=28 && warn.remaining>=22)
    assert.ok(warn.at<=r.pointerup.at)
  }else if(!env.BASELINE) {
    assert.ok(sharp,'Waiting gesture blocked the detailed mesh')
    assert.ok(warn.at-sharp.at>=1480,'Gesture cut short the sharp view')
    assert.ok(warn.remaining>35)
  }
  if(env.EXPIRY)assert.ok(Math.abs(r.expired-r.started-60000)<1800)
} finally { await close() }

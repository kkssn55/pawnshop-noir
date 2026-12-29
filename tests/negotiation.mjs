// Keep the same physical evidence in the camera while comparing statements.
// Count actual WebGL submissions. No pause or inspection state is simulated.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics, skipCut } from './setup.mjs'

const {engine,browser,base,close} = await harness()
const mobile = !!process.env.IPHONE
const viewport = mobile ? {width:844,height:390} : {width:1280,height:720}
const out = process.env.CAPTURE || 'test-results/negotiation-'+engine
const page = await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,
  deviceScaleFactor:mobile ? 2 : 1,locale:mobile ? 'ko-KR' : 'en-US'})
const {errors} = diagnostics(page)
const screenshot = name => page.screenshot({path:out+'/'+name+'.jpg',quality:92,scale:'css'})
const hit = (action,selector='') => page.locator('[data-action="'+action+'"]'+selector).first()[mobile?'tap':'click']()
const claim = index => hit('choose-claim','[data-index="'+index+'"]')
const proof = id => hit('choose-proof','[data-proof="'+id+'"]')
const take = async () => {
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))))
  // The preview arrives immediately, followed by a full scan drawn over
  // multiple frames. Count the last resolve as part of the requested view.
  // Once that frame is visible a new claim must submit no additional work.
  await page.waitForFunction(()=>!window.awaitingResolve)
  // flush() runs at the start of the callback after the display draw.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)))
  return page.evaluate(()=>{
    const marker = document.querySelector('.examine i')
    const {x,y,width,height} = marker.getBoundingClientRect()
    const press = action => document.querySelector('[data-action="'+action+'"][aria-pressed=true]')?.dataset
    return {
      frames:window.passes.splice(0), x:x+width/2, y:y+height/2, visible:!marker.hidden,
      light:marker.parentElement.dataset.light, claim:press('choose-claim')?.index, proof:press('choose-proof')?.proof
    }
  })
}
async function find(id,index) {
  const mark=page.locator('[data-clue="'+id+'"].focused')
  await mark.waitFor({state:'visible',timeout:12000})
  await page.waitForTimeout(540)
  const box=await mark.boundingBox()
  const x=box.x+box.width/2, y=box.y+box.height/2
  await page.mouse.move(x,y)
  if (id==='serial') await page.waitForSelector('#signal[data-focus="3"]')
  if (mobile) await page.touchscreen.tap(x,y)
  else await page.mouse.click(x,y)
  await page.waitForSelector('[data-action=note][data-index="'+index+'"]',{state:'attached'})
}
try {
  await mkdir(out,{recursive:true})
  await page.addInitScript(()=>{
    let triangles=0
    window.passes=[]
    const gl=WebGL2RenderingContext.prototype
    const targets=new WeakMap()
    const bind=gl.bindFramebuffer
    gl.bindFramebuffer=function(slot,buffer) {
      if (slot!==this.READ_FRAMEBUFFER) targets.set(this,buffer)
      return bind.apply(this,arguments)
    }
    for (const key of ['drawArrays','drawElements']) {
      const original=gl[key]
      gl[key]=function(...args) {
        if (this.canvas.id==='scene') {
          triangles+=args[key==='drawElements'?1:2]/3
          window.awaitingResolve=!!targets.get(this)
        }
        return original.apply(this,args)
      }
    }
    function flush() {
      if (triangles) passes.push(Math.round(triangles))
      triangles=0
      requestAnimationFrame(flush)
    }
    requestAnimationFrame(flush)
  })
  await page.goto(base+'?lots=watch,jewel_box,chalice')
  await hit('start')
  await skipCut(page,mobile)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await hit('approach')
  await skipCut(page,mobile)
  await hit('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await page.keyboard.press('r')
  await page.keyboard.press('f')
  await find('crack',2)
  await hit('uv')
  await find('serial',3)
  await hit('offer')
  assert.equal(await page.locator('.proofs [data-proof]:enabled').count(),2)
  assert.equal(await page.locator('.proofs button.unfound:disabled').count(),5)
  await proof('crack')
  await page.waitForSelector('.examine i:not([hidden])')
  const initial=await take()
  assert.equal(initial.light,'lamp')
  const tests=[]
  for (const i of [0,2,0]) {
    await claim(i)
    const result=await take()
    assert.equal(result.claim,String(i))
    tests.push(result)
  }
  await proof('crack')
  tests.push(await take())
  for (const row of tests) {
    assert.equal(row.proof,'crack')
    assert.ok(row.visible && Math.abs(initial.x-row.x)<1 && Math.abs(initial.y-row.y)<1)
  }
  await screenshot('crack')
  await proof('serial')
  await page.waitForSelector('.examine[data-light=uv] i:not([hidden])')
  const uv=await take()
  assert.equal(uv.proof,'serial')
  assert.ok(uv.frames.length && Math.hypot(initial.x-uv.x, initial.y-uv.y)>5)
  await screenshot('serial')
  if (mobile) {
    await page.setViewportSize({width:390,height:844})
    await page.waitForSelector('#orientation')
  }
  const next = mobile ? {width:790,height:364} : {width:1152,height:648}
  await page.setViewportSize(next)
  await page.waitForSelector('#orientation',{state:'hidden'})
  await page.waitForTimeout(350)
  const restored=await take()
  assert.equal(restored.proof,'serial')
  assert.ok(restored.visible && restored.frames.length>0)
  assert.ok(restored.x>0 && restored.x<next.width && restored.y>0 && restored.y<next.height)
  await screenshot('refit')
  await claim(2)
  await hit('call-out')
  await page.waitForSelector('#game[data-phase=reply] .sale-proof')
  const draws=tests.flatMap(r=>r.frames)
  console.log(engine,viewport,'still frames',draws.length,'triangles',draws.reduce((a,b)=>a+b,0),'errors',errors)
  await writeFile(out+'/result.json',JSON.stringify({engine,viewport,initial,tests,uv,restored,errors},null,2))
  assert.deepEqual(errors,[])
  if (!process.env.BASELINE) assert.deepEqual(draws,[])
} catch(error) {
  await screenshot('failure').catch(()=>{})
  throw error
} finally { await close() }

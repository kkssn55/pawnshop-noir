// Hold a real GLB response during the conversation or appraisal.
// A room completed after handoff must wait until the next visit.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { diagnostics, harness, skipCut } from './setup.mjs'

const { browser,base,close }=await harness('chromium')
const capture=process.env.CAPTURE || 'test-results/streaming'
await mkdir(capture,{recursive:true})
const report=[]
try {
  for (const mode of ['late-prop','late-counter','during-appraisal','missing-counter']) {
    const context=await browser.newContext({viewport:{width:1280,height:720},locale:'en-US',reducedMotion:'reduce'})
    const page=await context.newPage()
    const {errors,warnings}=diagnostics(page)
    const block=Promise.withResolvers(), requested=Promise.withResolvers()
    let count=0
    const missing=mode==='missing-counter'
    const prop=mode==='late-prop'
    const inspecting=mode==='during-appraisal'
    const slot=prop?'hd_rain_props':'hd_counter'
    await context.route('**/'+slot+'.glb',async route=>{
      count++
      requested.resolve()
      if (missing) await route.fulfill({status:204})
      else {
        await block.promise
        await route.continue().catch(()=>{})
      }
    })
    const press=action=>page.locator('[data-action='+action+']:visible').first().click()
    const scene=page.locator('#scene')
    try {
      await page.goto(base+'?lots=watch,jewel_box,chalice&cast=live')
      await press('start')
      // The voiced build starts an optional prologue before the first visit.
      await skipCut(page)
      await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
      // On a cold CPU the 28th request may start after the foreground
      // is interactive. Hold the response even then, without assuming
      // the first 27 decoders can all run in the entrance's 2.5 seconds.
      await Promise.race([requested.promise,wait(15000,null,{ref:false})])
      assert.equal(count,1,slot+' should have been requested')
      if (missing) await page.waitForSelector('#scene[data-set=fallback]')
      const phase=await scene.getAttribute('data-set')
      if (prop && phase==='streaming') {
        await page.waitForSelector('#venue:not([hidden])')
      } else {
        assert.equal(phase,missing?'fallback':null)
        assert.ok(await page.locator('#venue').isHidden())
        assert.equal(await scene.getAttribute('data-backdrop'),'cached')
      }
      const list=await scene.getAttribute('data-models')
      assert.equal(list,'luca watch')
      if (!inspecting) block.resolve()
      if (!missing && !inspecting) {
        await page.waitForSelector('#scene[data-set=tripo]')
        await page.waitForSelector('#venue:not([hidden])')
      }
      await press('approach')
      await skipCut(page)
      await press('present')
      await page.waitForSelector('#game[data-phase=inspect] #patience')
      if (inspecting) {
        assert.equal(await scene.getAttribute('data-backdrop'),'cached')
        block.resolve()
        await page.waitForSelector('#scene[data-set=tripo]')
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        assert.equal(await scene.getAttribute('data-backdrop'),'cached')
        assert.ok(await page.locator('#arrival').isVisible())
        assert.ok(await page.locator('#venue').isHidden())
      }
      await press('uv')
      await page.waitForSelector('.ultraviolet')
      await page.screenshot({path:capture+'/'+mode+'.jpg',quality:88})
      const names=(await scene.getAttribute('data-dressing')).split(' ')
      assert.equal(names.length,missing?27:28)
      assert.equal(await scene.getAttribute('data-models'),list)
      assert.deepEqual(errors,[])
      report.push({mode,phase,scans:names.length,errors,warnings:[...warnings]})
      console.log(mode,'PASS',names.length,'set scans')
    } finally {
      block.resolve()
      await context.close()
    }
  }
} finally {
  await writeFile(capture+'/results.json',JSON.stringify(report,null,2))
  await close()
}

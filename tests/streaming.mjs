// Hold one local GLB behind the real model worker. Cover the three states
// that are easy to miss on localhost: playable partial set, late primary
// scan and permanent loss of a primary scan.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { diagnostics, harness } from './setup.mjs'

const { browser,base,close }=await harness('chromium')
const capture=process.env.CAPTURE || 'test-results/streaming'
await mkdir(capture,{recursive:true})
const report=[]
try {
  for (const mode of ['late-prop','late-counter','missing-counter']) {
    const context=await browser.newContext({viewport:{width:1280,height:720},locale:'en-US',reducedMotion:'reduce'})
    const page=await context.newPage()
    const {errors,warnings}=diagnostics(page)
    const block=Promise.withResolvers()
    let count=0
    const missing=mode==='missing-counter'
    const prop=mode==='late-prop'
    const slot=prop?'hd_rain_props':'hd_counter'
    await context.route('**/'+slot+'.glb',async route=>{
      count++
      if (missing) await route.fulfill({status:204})
      else {
        await block.promise
        await route.continue().catch(()=>{})
      }
    })
    const press=action=>page.locator('[data-action='+action+']:visible').first().click()
    const scene=page.locator('#scene')
    try {
      await page.goto(base+'?lots=watch,jewel_box,chalice')
      await press('start')
      await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
      const phase=await scene.getAttribute('data-set')
      assert.equal(count,1)
      if (prop) {
        assert.equal(phase,'streaming')
        await page.waitForSelector('#venue:not([hidden])')
      } else {
        assert.equal(phase,missing?'fallback':null)
        assert.ok(await page.locator('#venue').isHidden())
      }
      const list=await scene.getAttribute('data-models')
      assert.equal(list,'luca watch')
      block.resolve()
      if (!missing) {
        await page.waitForSelector('#scene[data-set=tripo]')
        await page.waitForSelector('#venue:not([hidden])')
      }
      await press('approach')
      await press('present')
      await page.waitForSelector('#game[data-phase=inspect] #patience')
      await press('uv')
      await page.waitForSelector('.ultraviolet')
      await page.screenshot({path:capture+'/'+mode+'.jpg',quality:88})
      const names=(await scene.getAttribute('data-dressing')).split(' ')
      assert.equal(names.length,missing?27:28)
      assert.equal(await scene.getAttribute('data-models'),list)
      assert.deepEqual(errors,[])
      report.push({mode,scans:names.length,errors,warnings:[...warnings]})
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

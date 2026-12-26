// Deliberately break startup and storage on fresh origins. The reload test
// covers real WebKit navigation separately. No game APIs or forced outcomes.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { diagnostics, harness } from './setup.mjs'

const {engine, browser,base,close}=await harness()
const capture=process.env.CAPTURE||'test-results/resilience-'+engine
await mkdir(capture,{recursive:true})
const stats=[]
try {
  for(const fault of ['missing-bundle','graphics-unavailable','private','bad-save','lost-context']) {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,
      isMobile:true,locale:'ko-KR',reducedMotion:'reduce'})
    page.setDefaultTimeout(60000)
    const {errors,warnings}=diagnostics(page)
    const one=selector=>page.locator(selector).first()
    const tap=action=>one(`[data-action="${action}"]:visible`).tap()
    const shot=label=>page.screenshot({path:capture+'/'+label+'.jpg',quality:90})
    if(fault==='missing-bundle') await page.route('**/assets/game.min.js*',r=>r.abort(),{times:1})
    if(fault==='graphics-unavailable') await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type==='webgl2' ? null : get.call(this,type,...args)
      }
    })
    if(fault==='private') await page.addInitScript(()=>{
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}})
    })
    if(fault==='bad-save') await page.addInitScript(()=>{
      localStorage.setItem('pawnshop.save','{]')
      localStorage.setItem('pawnshop.routes',JSON.stringify({v:1,runs:[['refuse','buy','contract','left','hook']]}))
    })
    const entry={fault,errors}
    try {
      await page.goto(base)
      if(fault==='missing-bundle'||fault==='graphics-unavailable'){
        const card=one(fault==='missing-bundle'?'#boot-error':'#unsupported')
        await card.waitFor()
        assert.ok(await card.locator('a').isVisible())
        await shot(fault)
        if(fault==='missing-bundle'){
          entry.expectedNetworkErrors=errors.splice(0)
          await card.locator('a').tap()
          await one('[data-action=start]').waitFor()
          assert.ok(!await card.isVisible())
        }
      } else if(fault==='bad-save') {
        await one('#game[data-phase=opening]').waitFor()
        assert.equal(await page.evaluate(()=>localStorage.getItem('pawnshop.save')),'')
        assert.equal(await one('#opening [data-action=archive] b').innerText(),'1/4')
        await shot(fault)
      } else {
        await tap('start')
        await one('#game[data-phase=intro][aria-busy=false]').waitFor()
        await tap('approach')
        await tap('present')
        await one('#game[data-phase=inspect]').waitFor()
        if(fault==='private') {
          await tap('offer')
          await tap('argue')
          await tap('proceed')
          await one('[data-choice=refuse]').tap()
          await one('#game[data-phase=receipt]').waitFor()
          assert.match(await one('.receipt-note').innerText(),/이 탭에서만 저장/)
          // Decorative ink has pointer-events:none, so a tap test alone
          // cannot detect an obscured receipt.
          assert.equal(await one('#effects .stamp').isVisible(), false)
          await shot(fault)
          await tap('farewell')
          await tap('next')
          await one('#game[data-phase=intro][aria-busy=false]').waitFor()
          assert.ok((await one('#scene').getAttribute('data-models')).includes('mara'))
          await tap('menu')
          await tap('en')
          await tap('close')
          assert.equal(await one('html').getAttribute('lang'),'en')
        } else {
          entry.supported=await page.evaluate(()=>{
            const ext=document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context')
            if(ext) { window.recover=()=>ext.restoreContext(); ext.loseContext() }
            return !!ext
          })
          if(entry.supported) {
            await one('#connection').waitFor()
            const timer=await one('#patience').innerText()
            await shot(fault)
            await page.waitForTimeout(1500)
            assert.equal(await one('#patience').innerText(),timer)
            await page.evaluate(()=>window.recover())
            await one('#connection').waitFor({state:'hidden'})
            await tap('hint')
            await one('.marker.located').waitFor()
            await shot('restored')
            await one('.marker.located').tap()
            await one('#overlay.note[open]').waitFor()
            entry.recovered=true
          }
        }
      }
      assert.deepEqual(errors,[])
      entry.pass=true
      console.log(engine, fault, entry.supported===false?'extension unavailable':'PASS')
    } catch(error) {
      await shot(fault+'-failure').catch(()=>{})
      throw error
    } finally {
      stats.push({...entry,warnings:[...warnings]})
      await page.close()
    }
  }
} finally {
  await writeFile(capture+'/report.json',JSON.stringify(stats,null,2))
  await close()
}

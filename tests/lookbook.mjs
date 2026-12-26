// Run against an unpacked artist kit, including file: links to 3D shots.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { diagnostics, harness } from './setup.mjs'

const root = process.argv[2] || 'dist/Tripo'
const capture = process.env.CAPTURE || 'test-results/lookbook'
await mkdir(capture,{recursive:true})
const {browser,close} = await harness('webkit')
try {
  for (const width of [1280,390]) {
    const ko = width > 500
    const page = await browser.newPage({viewport:{width,height:ko?800:844},locale:ko?'ko-KR':'fr-FR'})
    const {errors} = diagnostics(page)
    const network = []
    page.context().on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
    const fill = async slot => {
      await page.fill('input',slot)
      await page.press('input','Enter')
    }
    const shot = async name => {
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      await page.locator('#image img').evaluate(n=>n.decode())
      await page.screenshot({path:capture+'/'+width+'-'+name+'.jpg',quality:90})
    }
    await page.goto(pathToFileURL(resolve(root,'index.html')).href)
    assert.equal(await page.getAttribute('html','lang'),ko?'ko':'en')
    assert.equal(await page.locator('#list button').count(),51)
    assert.match(await page.textContent('header small'), /51(종| models)/)
    assert.match(await page.textContent('header small'), /240/)
    await shot('vito')
    assert.match(await page.getAttribute('#image img','src'),/vito\/fitted\/quarter\.png/)
    await page.click('#crop button:last-child')
    assert.match(await page.getAttribute('#image img','src'),/vito\/quarter\.png/)
    const info = await page.evaluate(async()=>{
      let count=0,closeups=0,fittings=0
      const cuts=new Set()
      for(const item of cards){
        select(item)
        if($('#prompt').textContent.trim().length<150)throw Error(item.slot)
        if(!$('#counter').hidden){
          if(!$('#counter').hash.startsWith('#'+item.slot+'-'))throw Error(item.slot)
          fittings++
        }
        if(studio){
          const links=Array.from(document.querySelectorAll('#takes a'))
          if(links.length!==item.cuts.length)throw Error(item.slot)
          for(const a of links) cuts.add(a.hash)
        }
        if($('#crop').hidden!==!item.fitted.length)throw Error(item.slot)
        for(const cropped of item.fitted.length?[true,false]:[false]){
          if(item.fitted.length)$('#crop').children[cropped?0:1].click()
          for(const k of (cropped?item.fitted:item.views)){
            showAngle(k)
            const im=$('#image img')
            await im.decode()
            if(im.naturalWidth!==1024||im.naturalHeight!==1024)throw Error(im.src)
            if(im.src.includes('/fitted/')!==cropped)throw Error(im.src)
            if(cropped)closeups++
            else count++
          }
        }
        if(document.body.scrollWidth>innerWidth)throw Error('overflow '+item.slot)
      }
      return {count,closeups,studio,shots:cuts.size,counter,fittings}
    })
    assert.equal(info.count,224)
    assert.equal(info.closeups,16)
    assert.equal(info.fittings,info.counter?17:0)
    for (const [slot,coat] of [['boss','SILVER SHORTHAIR CAT'],['vito','CHARCOAL SHORTHAIR CAT']]) {
      await fill(slot)
      await page.click('#switch button:nth-child(2)')
      assert.ok((await page.innerText('#prompt')).includes(coat))
      assert.match(await page.innerText('#negative'),/claymation/)
      assert.ok((await page.innerText('#note')).includes('references/'+slot+'/front.png'))
      await shot('casting-'+slot)
    }
    await page.click('#switch button:last-child')
    assert.match(await page.innerText('#prompt'),/^Vito,/)
    await page.click('#lang')
    await page.click('[data-copy="#prompt"]')
    assert.ok((await page.innerText('#feedback')).length>3)
    await fill('hd_loupe_tools')
    await page.locator('#angles button').last().click()
    await shot('tools')
    assert.match(await page.getAttribute('#image img','src'),/lid\.png/)
    if(info.studio) {
      assert.equal(info.shots,9)
      await fill('hd_balance_scale')
      const [view]=await Promise.all([page.waitForEvent('popup'),page.click('#takes a')])
      const report=diagnostics(view)
      // WebKit can create the figure while the rest of the embedded GLB
      // library is still parsing. Decode the selected shot after refresh().
      await view.waitForSelector('#render img[src]')
      await view.locator('#render img').evaluate(im=>im.decode())
      assert.equal(await view.getAttribute('html','lang'),ko?'en':'ko')
      assert.equal(await view.getAttribute('nav [aria-pressed=true]','data-value'),'hook')
      assert.match(await view.textContent('#stamp'),/02\.28/)
      assert.deepEqual(report.errors,[])
      await view.close()
    }
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    console.log(width,info,'prompts, search, language, offline links PASS')
    await page.close()
  }
} finally { await close() }

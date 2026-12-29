// Delay the actual video at the last call → contract boundary. A full
// counter must never leak into the 16:9 poster, even on a narrow phone.
import { watchMedia } from './media-watch.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { harness, diagnostics, skipCut } from './setup.mjs'

const { engine,browser,base,close } = await harness()
const phone = engine === 'webkit' || !!process.env.PHONE
const folder = process.env.CAPTURE || 'test-results/handoff-'+engine
await mkdir(folder,{recursive:true})
const page=await browser.newPage({
  ...(phone ? devices['iPhone 15'] : {}),
  viewport:phone ? {width:652,height:394} : {width:1280,height:720},
  locale:phone ? 'ko-KR' : 'en-US'
})
const { errors } = diagnostics(page)
const shot=name=>page.screenshot({path:folder+'/'+name+'.jpg',quality:92,scale:'css'})
const resume=Promise.withResolvers()
await page.route('**/ending-on-the-hook.mp4',async r=>{
  await resume.promise
  await r.continue().catch(()=>{})
})
const one=selector=>page.locator(selector).first()
const tap=async selector=>{
  // The opening, first offer and late calls can all cover the next button.
  // Use the public control rather than clicking through an active film.
  await skipCut(page,phone)
  await (phone ? one(selector).tap() : one(selector).click())
}
const act=name=>tap('[data-action="'+name+'"]:visible')
const stats={}
await page.addInitScript(watchMedia)
try {
  await page.goto(base+'?lots=watch,jewel_box,chalice')
  await act('start')
  for (const [i,choice] of ['buy','refuse','contract'].entries()) {
    await act('approach')
    // This fixture needs the real cast on the receipt. Exercise the
    // fast path with a deliberately absent cast in mobile-start.mjs.
    const actor=['luca','mara','vito'][i]
    const live=process.env.HD_RETAKES && actor==='vito'
    const expected=(live?actor+' ':'')+['watch','jewel_box','chalice'][i]
    await page.waitForSelector('#scene[data-models="'+expected+'"]'+(live?'':'[data-actor="'+actor+'"]'))
    await act('present')
    await page.waitForSelector('#game[data-phase=inspect]')
    const models=await page.locator('#scene').getAttribute('data-models')
    assert.equal(models,expected)
    await act('offer')
    await act('proceed')
    await tap('[data-choice="'+choice+'"]')
    await act('farewell')
    if (i === 2) {
      assert.equal(await one('#scene').getAttribute('data-salon'),null)
      await shot('counter')
    }
    await act('next')
    if(i<2) {
      await tap('[data-id="'+(i?'walk':'shut')+'"]')
      await act('move-on')
    }
  }
  await act('answer-phone')
  await Promise.all([
    page.waitForRequest('**/ending-on-the-hook.mp4'),
    act('silence').then(()=>skipCut(page,phone))
  ])
  await page.waitForSelector('#cinema[data-state=loading] [data-action=skip-film]')
  await page.waitForTimeout(420)
  await shot('waiting')
  stats.waiting=await page.evaluate(()=>{
    const c=document.querySelector('#cinema #scene')
    return {...window.films, buffer:c && [c.width,c.height],
      visible:!!(c?.offsetWidth && getComputedStyle(c).visibility!=='hidden' && +getComputedStyle(c).opacity>0)}
  })
  console.log('waiting',stats.waiting)
  assert.equal(stats.waiting.visible,false,'The previous 3D counter is visible before a movie frame')
  assert.equal(stats.waiting.draws,0)
  const cover=page.locator('#cinema .film-cover')
  assert.ok(await cover.isVisible())
  const box=await cover.boundingBox()
  assert.ok(Math.abs(box.width-box.height*16/9)<1)
  assert.match(await cover.evaluate(el=>getComputedStyle(el).backgroundImage),/ending-on-the-hook-poster\.jpg/)
  assert.ok(await page.locator('[data-action=skip-film]').isVisible())
  // Check the composed image too. A backing-store or layer ordering bug
  // can show an incorrect frame even when the DOM looks right.
  const screenshot=await page.screenshot({scale:'css'})
  stats.poster=await page.evaluate(async ({box,png})=>{
    const snap=new Image(), poster=new Image()
    snap.src='data:image/png;base64,'+png
    poster.src=document.querySelector('#cinema video').poster
    await Promise.all([snap.decode(),poster.decode()])
    const canvas=document.createElement('canvas')
    canvas.width=128
    canvas.height=72
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(snap,box.x,box.y,box.width,box.height,0,0,128,72)
    const seen=ctx.getImageData(0,0,128,72).data
    ctx.drawImage(poster,0,0,128,72)
    const expected=ctx.getImageData(0,0,128,72).data
    let error=0, samples=0
    // Ignore controls and letterbox edges.
    for(let y=12;y<59;y++) for(let x=5;x<123;x++) {
      const i=(y*128+x)*4
      for(let c=0;c<3;c++) {
        error+=Math.abs(expected[i+c]-seen[i+c])
        samples++
      }
    }
    return {error:error/samples,samples}
  },{box,png:screenshot.toString('base64')})
  assert.ok(stats.poster.error<12,'Poster pixels differ from the shipped cover')
  if(process.env.SKIP_PENDING){
    await act('skip-film')
  }else{
    resume.resolve()
    await page.waitForSelector('#cinema[data-state=playing] video')
    assert.ok(await cover.isHidden())
    await act('hold-frame')
    await shot('film')
    assert.equal(await page.locator('#cinema canvas').count(),0)
    const box=await one('#cinema video').boundingBox()
    assert.ok(Math.abs(box.width-box.height*16/9)<1)
    assert.ok(await one('#cinema video').evaluate(el=>el.paused && el.videoWidth===1280))
    await act('hold-frame')
    await page.waitForFunction(()=>!document.querySelector('#cinema video').paused)
    await shot('resumed')
    await act('skip-film')
  }
  await page.waitForSelector('#game[data-phase=ending]')
  assert.equal(await page.locator('#play #scene').count(),1)
  assert.equal(await page.locator('#cinema #scene').count(),0)
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('board')).opacity==='1')
  await page.waitForSelector('#ending [data-action=chart]:visible')
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  await shot('ending')
  assert.equal(await page.locator('#ending').getAttribute('data-ending'),'hook')
  stats.final=await page.evaluate(()=>window.films)
  assert.equal(stats.final.draws,0)
  assert.equal(stats.final.overlays,0)
  assert.deepEqual(stats.final.posters,[])
  if (!process.env.SKIP_PENDING) assert.ok(stats.final.plays.includes('hook'))
  assert.deepEqual(errors,[])
  console.log('PASS',engine,stats)
} finally {
  resume.resolve()
  await writeFile(folder+'/results.json',JSON.stringify({...stats,errors},null,2))
  await close()
}

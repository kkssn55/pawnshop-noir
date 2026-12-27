// Integration proof for a locally installed pack. Use with the extracted ZIP.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { listen, evidence } from './listen.mjs'
const {engine,browser,base,close} = await harness()
const mobile = !!process.env.IPHONE
const viewport = mobile ? {width:390,height:844} : {width:1280,height:720}
const locale = process.env.LOCALE || (mobile ? 'ko-KR':'en-US')
const primary = locale.startsWith('ko') ? 'ko':'en'
const other = primary==='ko' ? 'en':'ko'
const folder = process.env.CAPTURE || 'test-results/voice-'+engine+'-'+primary
await mkdir(folder,{recursive:true})
const page = await browser.newPage({viewport,locale,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
const { errors } = diagnostics(page)
await page.addInitScript(listen)
const requests = [], silent = []
page.on('request', req => {
  if (/\.mp3(?:$|\?)/.test(req.url())) requests.push(new URL(req.url()).pathname.split('/').pop())
})
const button = name => page.locator('[data-action="'+name+'"]:visible').first()
const click = async name => mobile ? button(name).tap() : button(name).click()
const shot = async name => page.screenshot({path:folder+'/'+name+'.jpg', quality:91})
const live = async (id,sec=.25) => {
  await page.waitForFunction(([id,t])=>{
    const a=document.querySelector('#voice')
    return a.dataset.take===id && !a.paused && a.readyState>=2 && !a.muted && a.volume>0 && a.currentTime>t
  }, [id,sec], {timeout:11000})
  console.log('playing',id,await page.locator('#voice').evaluate(a=>a.currentTime.toFixed(2)))
}
const stopped = async () => {
  await page.waitForFunction(()=>document.querySelector('#voice').paused && !document.querySelector('#voice').getAttribute('src'))
}
const captionOnly=async (step,selector)=>{
  await stopped()
  const caption=(await page.locator(selector).first().innerText()).trim()
  assert.ok(caption && !caption.includes('undefined'))
  assert.equal(await page.locator('.listen:visible, .speaking, #voice-sub:not([hidden])').count(),0)
  silent.push({step,caption,mp3Requests:requests.length})
}
const url = base + '?lots=watch,jewel_box,chalice'
page.setDefaultTimeout(14000)
try {
  await page.goto(url)
  await page.waitForSelector('#opening [data-action=start]')
  assert.equal(await page.locator('html').getAttribute('lang'),primary)
  assert.deepEqual(requests,[])
  await shot('01-title')
  await click('listen')
  await live('pn0626')
  await click('start')
  await live('pn0001')
  await page.waitForSelector('#game[aria-busy=false]')
  if(mobile && await page.locator('#game').getAttribute('data-screen')!=='window')await click('fullscreen')
  await shot('02-entrance')
  // A cold WebGL upload or a slow screenshot can outlast the whole line.
  // Exercise the real replay control before testing a mid-sentence pause.
  const openSettings = async () => {
    await click('menu')
    return page.locator('#voice').evaluate(a=>({take:a.dataset.take,time:a.currentTime,paused:a.paused}))
  }
  let paused=await openSettings()
  if (!paused.take || paused.time>=4) {
    await click('close')
    await stopped()
    await click('listen')
    await live('pn0001')
    paused=await openSettings()
  }
  assert.equal(paused.take,'pn0001')
  assert.ok(paused.paused && paused.time>0)
  await click(other)
  assert.equal(await page.locator('html').getAttribute('lang'),other)
  await shot('03-settings')
  await click('close')
  await live('pn0001',paused.time+.05)
  await click('approach')
  await live('pn0002')
  assert.equal(await page.locator('.first-offer.speaking').count(),1)
  assert.equal(await page.locator('.spoken.speaking').count(),0)
  assert.ok(!requests.some(x=>/^pn000[56]/.test(x)))
  await shot('04-first-offer')
  await click('menu')
  await click(primary)
  await click('close')
  await click('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await captionOnly('inspect','.statements p')
  const before=requests.length
  await click('bulletin')
  await click('ask')
  await captionOnly('story','#overlay p')
  await shot('05-story')
  await click('close')
  await click('offer')
  await click('proceed')
  await page.locator('[data-action=settle][data-choice=buy]').click()
  await captionOnly('sale','#dialogue .spoken')
  await click('farewell')
  await captionOnly('departure','#dialogue .spoken')
  assert.equal(requests.length,before,'Subtitle-only scenes fetched speech')
  await shot('06-silent-departure')
  await click('next')
  await live('pn0631')
  await shot('07-street')
  await click('fork')
  await live('pn0632')
  await shot('08-response')
  // The independent voice option must stop even a key line. The settings
  // overlay is only accessible after this choice resolves.
  await click('move-on')
  await live('pn0143')
  await click('menu')
  await click('dub-toggle')
  assert.equal(await button('dub-toggle').getAttribute('aria-pressed'),'false')
  await stopped()
  await click('close')
  assert.equal(await page.locator('.listen:visible').count(),0)
  await click('menu')
  await click('dub-toggle')
  await click('close')
  await click('listen')
  await live('pn0143')
  await click('sound')
  await stopped()
  await click('sound')
  const {heard, actors, errors:mediaErrors} = await evidence(page)
  assert.deepEqual(mediaErrors,[])
  assert.deepEqual([...new Set(requests)],['pn0626','pn0001','pn0002','pn0631','pn0632','pn0143'].map(id=>id+'_en.mp3'))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({engine,viewport,locale,heard,actors,requests,errors}))
} catch (error) {
  await shot('failure')
  console.error(errors, (await evidence(page)).events.slice(-2))
  throw error
} finally {
  await writeFile(folder+'/play.json',JSON.stringify({engine,viewport,locale,requests,silent,consoleErrors:errors,...await evidence(page)},null,2))
  await close()
}

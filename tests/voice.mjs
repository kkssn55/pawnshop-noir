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
const requests = []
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
  await live('pn0005')
  await shot('04-question')
  await live('pn0006')
  await shot('05-reply')
  await click('menu')
  await click(primary)
  await click('dub-toggle')
  assert.equal(await button('dub-toggle').getAttribute('aria-pressed'),'false')
  await stopped()
  await click('close')
  await click('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await stopped()
  await click('bulletin')
  await click('ask')
  await stopped()
  await click('close')
  assert.ok(!requests.some(x=>x.startsWith('pn0002')))
  await click('menu')
  await click('dub-toggle')
  await click('close')
  await click('offer')
  await click('proceed')
  await page.locator('[data-action=settle][data-choice=buy]').click()
  await live('pn0042')
  await click('sound')
  await stopped()
  await click('sound')
  await click('farewell')
  await live('pn0048')
  await click('next')
  await live('pn0631')
  await shot('06-street')
  await click('fork')
  await live('pn0632')
  const {heard, actors, errors:mediaErrors} = await evidence(page)
  assert.deepEqual(mediaErrors,[])
  assert.ok(requests.every(x=>/^pn\d{4}_en\.mp3$/.test(x)))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({engine,viewport,locale,heard,actors,requests,errors}))
} catch (error) {
  await shot('failure')
  console.error(errors, (await evidence(page)).events.slice(-2))
  throw error
} finally {
  await writeFile(folder+'/play.json',JSON.stringify({engine,viewport,locale,requests,errors,...await evidence(page)},null,2))
  await close()
}

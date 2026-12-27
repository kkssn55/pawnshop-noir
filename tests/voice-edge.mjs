// Fault/interrupt checks using real controls. Only the named fault responses
// and the denied media permission are simulated. Inspect logs separately
// from the real play evidence recorded by voice.mjs and night.mjs.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { listen } from './listen.mjs'
const { engine, browser, base, close } = await harness()
const mobile = !!process.env.IPHONE
const view = mobile ? {width:390,height:844} : {width:1280,height:720}
const page = await browser.newPage({locale:'fr-FR',viewport:view,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
const {errors} = diagnostics(page)
const url = base+'?lots=watch,jewel_box,chalice'
const el = q=>page.locator(q).first()
const press = async name=>{
  const b=el('[data-action="'+name+'"]:visible')
  await (mobile?b.tap():b.click())
}
const music = () => el('#sound').getAttribute('aria-pressed')
const silent = () => page.waitForFunction(()=>{
  const a=document.getElementById('voice')
  return a.paused && !a.hasAttribute('src') && !document.querySelector('.speaking') && document.getElementById('voice-sub').hidden
},null,{timeout:8500})
const plays = async id => page.waitForFunction(id=>{
  const a=document.getElementById('voice')
  return !a.paused && a.currentTime>.1 && a.dataset.take===id && document.querySelector('.speaking,#voice-sub:not([hidden])')
},id,{timeout:8000})
const requests=[]
page.on('request',r=>{ if (r.url().includes('.mp3')) requests.push(r.url().split('/').pop().split('?')[0]) })
await page.addInitScript(listen)
page.setDefaultTimeout(16000)
try {
  await page.goto(url)
  await page.waitForSelector('#opening .listen')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await press('menu')
  await press('dub-toggle')
  await press('close')
  await page.reload()
  await press('menu')
  assert.equal(await el('[data-action=dub-toggle]').getAttribute('aria-pressed'),'false')
  await press('close')
  await press('start')
  await page.waitForSelector('#game[aria-busy=false]')
  await press('approach')
  await silent()
  assert.equal(await music(),'true')
  assert.deepEqual(requests,[])
  console.log(engine,'EN default, independent and persistent opt-out, no requests')

  await press('menu')
  await press('dub-toggle')
  await press('close')
  await press('listen')
  await plays('pn0005')
  await press('listen')
  await silent()
  await page.waitForTimeout(1950)
  assert.ok(!requests.includes('pn0006_en.mp3'))
  console.log(engine,'skip clears both sides of the exchange')

  await press('listen')
  await plays('pn0005')
  await press('menu')
  await press('confirm-restart')
  await press('restart')
  await silent()
  await page.waitForSelector('#opening .listen')
  const count=requests.length
  await page.waitForTimeout(1900)
  assert.equal(requests.length,count)
  console.log(engine,'restart clears the held cue and queued reply')

  let allow
  const delay = new Promise(resolve=>{allow=resolve})
  const block = '**/pn0001_en.mp3*'
  await page.route(block, async r=>{
    await delay
    await r.continue().catch(()=>{})
  })
  await press('start')
  await page.waitForRequest(r=>r.url().includes('pn0001_en.mp3'),{timeout:1500}).catch(()=>{})
  assert.ok(requests.includes('pn0001_en.mp3'))
  await press('approach')
  await plays('pn0005')
  allow()
  await plays('pn0006')
  const played = await page.evaluate(()=>voiceEvents.filter(e=>e.playing&&e.played>.1).map(e=>e.take))
  assert.ok(!played.includes('pn0001'))
  await page.unroute(block)
  console.log(engine,'late HTTP response never speaks over the next turn')

  await page.route('**/pn0002_en.mp3*', r=>r.fulfill({status:200,contentType:'audio/mpeg',body:'damaged'}))
  await press('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await silent()
  await press('offer')
  await press('proceed')
  await el('[data-choice=buy]').click()
  await plays('pn0042')
  console.log(engine,'invalid MP3 leaves controls playable and next line audible')
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(...args){
      return this.id==='voice' ? Promise.reject(new DOMException('Denied','NotAllowedError')) : play.apply(this,args)
    }
  })
  await page.goto(url)
  await press('start')
  await page.waitForSelector('#game[data-phase=intro]')
  await silent()
  await press('approach')
  await silent()
  await press('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await silent()
  console.log(engine,'denied play promise leaves captions and game responsive')
  assert.deepEqual(errors,[])
} finally {
  await close()
}

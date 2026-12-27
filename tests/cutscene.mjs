// Run against an installed or a source-only build. Use only the public
// controls. CUT_FAILURES delivers undecodable data with successful HTTP
// transport, separately from recordings of real gameplay.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { listen, evidence } from './listen.mjs'
import { watchMedia } from './media-watch.mjs'
import plan from '../src/voice/key-scenes.json' with { type: 'json' }
import score from '../src/direction/score.json' with { type: 'json' }

const {engine,browser,base,close} = await harness()
const mobile = !!process.env.IPHONE
const failures = !!process.env.CUT_FAILURES
const source = !!process.env.SOURCE
const viewport = mobile ? {width:844,height:390} : {width:1280,height:720}
const locale = process.env.LOCALE || (mobile ? 'ko-KR' : 'fr-FR')
const ko = locale.startsWith('ko')
const output = process.env.CAPTURE || 'test-results/direction-'+engine
await mkdir(output, {recursive:true})
const page = await browser.newPage({locale,viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'})
page.setDefaultTimeout(18000)
const {errors} = diagnostics(page)
let handoff
const resources = [], book = []
const el = q => page.locator(q).first()
const audio = el('#voice'), cut = el('#cutscene')
const shot = name => page.screenshot({path:output+'/'+name+'.jpg',quality:90})
const button = name => el('[data-action="'+name+'"]:visible')
const press = async name => mobile ? button(name).tap() : button(name).click()
const closed = () => page.waitForSelector('#cutscene[hidden]',{state:'attached'})
const path = base+'?lots=watch,jewel_box,chalice'
const waitForBeat = async (id, i) => {
  await page.waitForSelector('#cutscene[data-take="'+id+'"] [data-beat="'+i+'"]',{timeout:12000})
  const frame = await page.evaluate(()=>{
    const root = document.getElementById('cutscene'), a = document.getElementById('voice')
    const v = root.querySelector('video')
    const verse = root.querySelector('.verse'), sub = verse.querySelector('span')
    const bounds = verse.getBoundingClientRect()
    const bottom = root.querySelector('[data-action=skip-cut]').getBoundingClientRect().top
    return {take:root.dataset.take, shot:root.dataset.shot, beat:Number(verse.dataset.beat),
      lang:document.documentElement.lang, caption:sub.textContent, seconds:a.currentTime,
      width:v?.videoWidth, muted:v?.muted, videoTime:v?.currentTime, active:a.dataset.take,
      readable: bounds.left>=0 && bounds.right<=innerWidth+1 && bounds.bottom<bottom}
  })
  book.push(frame)
  assert.ok(frame.readable,JSON.stringify(frame))
  assert.equal(frame.take,id)
  assert.equal(frame.beat,i)
  assert.equal(frame.lang,ko?'ko':'en')
  assert.equal(/[가-힣]/u.test(frame.caption),ko)
  if (source || (failures && id==='pn0626')) assert.equal(frame.active,undefined)
  else {
    const [start,end] = score[id].beats[i]
    assert.equal(frame.active,id)
    assert.ok(frame.seconds>=start-.025 && frame.seconds<end+.1, JSON.stringify(frame))
  }
  return frame
}

page.on('request',r=>{
  const pathname = new URL(r.url()).pathname
  if (/\/cuts\/|\.mp3$/.test(pathname)) resources.push(pathname.slice(pathname.indexOf('/assets/')))
})
await page.addInitScript(watchMedia)
await page.addInitScript(listen)
if (failures) {
  await page.route('**/assets/cuts/street.mp4',r=>r.fulfill({contentType:'video/mp4',body:'corrupt'}))
  await page.route('**/assets/voice/en/pn0626_en.mp3*',r=>r.fulfill({contentType:'audio/mpeg',body:'corrupt'}))
}
try {
  await page.goto(path)
  await button('start').waitFor()
  assert.equal(await page.evaluate(()=>window.PawnshopVoice.revision),source?null:plan.revision)
  assert.deepEqual(resources,[],'No take, still or cut is a startup download')
  await press('start')
  const first = await waitForBeat('pn0626',0)
  assert.equal(first.shot,'street')
  assert.match(first.caption,ko?/1,500달러/:/fifteen hundred/)
  if (failures) {
    await page.waitForSelector('#cutscene video',{state:'detached',timeout:2400})
    assert.ok(await el('.negative').evaluate(n=>getComputedStyle(n).backgroundImage.includes('street.webp')))
  } else {
    await page.waitForFunction(()=>{
      const v=document.querySelector('#cutscene video')
      return v && v.readyState>=2 && v.muted && v.currentTime>.15 && v.videoWidth &&
        v.hasAttribute('playsinline') && v.hasAttribute('webkit-playsinline')
    })
  }
  await shot('01-street')
  await press('pause-cut')
  const time = await audio.evaluate(a=>a.currentTime)
  assert.ok(await cut.evaluate(c=>c.hasAttribute('data-held') && (!c.querySelector('video') || c.querySelector('video').paused)))
  const current = await cut.evaluate(c=>c.querySelector('video')?.currentTime)
  await page.waitForTimeout(470)
  assert.equal(await audio.evaluate(a=>a.currentTime),time)
  assert.equal(await cut.evaluate(c=>c.querySelector('video')?.currentTime),current)
  await press('pause-cut')
  const second = await waitForBeat('pn0626',1)
  assert.equal(second.shot,'cash')
  for (let i=2; i<=6; i++) {
    await press('next-beat')
    const part = await waitForBeat('pn0626',i)
    if (!source && !failures) assert.ok(part.seconds < score.pn0626.beats[i][0] + .6)
  }
  await press('next-line')
  await waitForBeat('pn0001',0)
  await page.waitForSelector('#cutscene[data-take=pn0001] .verse:not([data-beat])',{state:'attached'})
  assert.equal(await el('.verse').textContent(),'','No caption in the 800 ms pause')
  const car = await waitForBeat('pn0001',1)
  assert.equal(car.shot,'street')
  await waitForBeat('pn0001',2)
  await shot('02-luca')
  assert.ok(await el('#board').evaluate(b=>b.inert))
  // Sample the first compositable frame after the cut. Even on a cold
  // GPU the user should see a portrait and questions before compilation.
  await page.evaluate(()=>{
    const root = document.querySelector('#cutscene')
    window.handoff = new Promise(resolve=>{
      const observer = new MutationObserver(()=>{
        if (!root.hidden) return
        observer.disconnect()
        requestAnimationFrame(()=>{
          const plate = document.querySelector('#arrival')
          const question = document.querySelector('[data-action=approach]')
          resolve({
            portrait: !!(plate.naturalWidth && plate.getClientRects().length),
            question: !!question?.getClientRects().length,
            ready: document.querySelector('#preparing').hidden
          })
        })
      })
      observer.observe(root,{attributes:true,attributeFilter:['hidden']})
    })
  })
  if (mobile) await press('skip-cut')
  else await page.keyboard.press('Escape')
  await closed()
  handoff = await page.evaluate(()=>window.handoff)
  assert.ok(handoff.portrait && handoff.question, JSON.stringify(handoff))
  assert.ok(await audio.evaluate(a=>a.paused&&!a.hasAttribute('src')))
  assert.equal(await cut.locator('video').count(),0)
  assert.ok(!await el('#board').evaluate(b=>b.inert))
  await page.waitForSelector('#game[aria-busy=false]')
  await press('approach')
  const price = await waitForBeat('pn0002',1)
  assert.equal(price.shot,'watch')
  assert.match(price.caption,/360/)
  await shot('03-watch')
  await press('skip-cut')
  await closed()
  const before = resources.length
  await press('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await press('bulletin')
  await press('ask')
  await page.waitForSelector('#overlay p')
  assert.equal(resources.length,before,'No insert or speech in the ordinary story')
  assert.ok(!await cut.isVisible())
  await press('close')
  await press('menu')
  await press('cut-toggle')
  assert.equal(await button('cut-toggle').getAttribute('aria-pressed'),'false')
  await page.reload()
  await press('start')
  if (!source) await page.waitForFunction(()=>document.querySelector('#voice').dataset.take==='pn0001')
  await page.waitForSelector('#game[aria-busy=false]')
  assert.ok(!await cut.isVisible())
  assert.equal(resources.slice(before).filter(p=>p.includes('/cuts/')).length,0)
  if (source) assert.equal(resources.filter(p=>p.endsWith('.mp3')).length,0)
  if (!failures) assert.deepEqual((await evidence(page)).errors,[])
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({engine,locale,viewport,source,failures,checked:book.length,handoff,errors}))
} catch (error) {
  await shot('failure')
  console.log(book.at(-1),errors)
  throw error
} finally {
  await writeFile(output+'/cut.json',JSON.stringify({engine,locale,viewport,source,failures,book,errors,resources,handoff},null,2))
  await close()
}

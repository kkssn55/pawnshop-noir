// Listen to each alternate recording with the production players. This
// isolated screening complements the branch runs in night.mjs. No seeking,
// simulated clocks or rate changes on the voice. Allow about ten minutes.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { audit } from '../tools/voice-audit.mjs'
import { bundle } from '../tools/build.mjs'
import { timeline } from '../src/direction/timeline.js'
import score from '../src/direction/score.json' with { type:'json' }
import { harness, diagnostics } from './setup.mjs'
import { listen, evidence } from './listen.mjs'

const {found} = audit()
const takes = Object.keys(score).map(id=>found.get(id)).filter(c=>timeline(c).cuts.length)
assert.equal(takes.length,81)
const {browser,engine,base,close} = await harness()
const mobile = !!process.env.IPHONE
const lang = mobile ? 'ko' : 'en'
const output = process.env.CAPTURE || 'test-results/takes-'+engine
await mkdir(output,{recursive:true})
const page = await browser.newPage({
  locale:lang,hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference',
  viewport:mobile ? { width:844, height:390 } : { width:1280, height:720 }
})
const {errors}=diagnostics(page)
await page.addInitScript(listen)
try {
  const {outputFiles} = await bundle({stdin:{resolveDir:process.cwd(),contents:`
    import { Dialogue } from './src/voice/player.js'
    import { Sound } from './src/sound.js'
    const lang = document.documentElement.lang
    const game = document.getElementById('game')
    const sound = new Sound(false)
    const hud = {game, translate:line=>line[lang], pick:(ko,en)=>lang==='ko'?ko:en}
    const dialogue = new Dialogue(hud,sound)
    const screen = document.getElementById('cutscene')
    window.beats=[]
    window.angles=[]
    // A decoder can fire playing again after a buffer refill.
    const screens = new WeakSet()
    screen.addEventListener('playing',e=>{
      const v=e.target
      if (v.tagName!=='VIDEO' || screens.has(v)) return
      screens.add(v)
      window.angles.push([screen.dataset.take, screen.dataset.shot, v.videoWidth, v.muted])
    },true)
    new MutationObserver(()=>{
      const line = screen.querySelector('.verse[data-beat]')
      if (line) window.beats.push({
        id:screen.dataset.take, beat:Number(line.dataset.beat), text:line.querySelector('span').textContent,
        seconds:dialogue.player.currentTime, shot:screen.dataset.shot
      })
    }).observe(screen,{subtree:true,attributes:true,attributeFilter:['data-beat']})
    document.querySelector('button').onclick=()=>{
      sound.unlock()
      dialogue.queue=window.screening
      dialogue.next()
    }`},write:false,logLevel:'silent'})
  await page.route('**/screening',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:`
    <!doctype html><html lang="${lang}"><meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="style.css">
    <main id="game"><div id="surface"><section id="board"><button style="position:absolute;left:40%;top:40%;width:20%;height:12%">Play</button></section><div id="scrim" hidden></div>
    <section id="cutscene" hidden></section><div id="voice-sub" hidden><b></b><span></span></div>
    <audio id="voice" preload="none"></audio></div></main><script src="assets/voice.js"></script></html>`}))
  await page.goto(base+'screening')
  assert.ok(await page.evaluate(()=>!!window.PawnshopVoice?.revision),'Install the cinematic voice pack first')
  await page.evaluate(rows=>{window.screening=rows},takes.map(({id,speaker,text})=>({id,speaker,text})))
  await page.addScriptTag({content:outputFiles[0].text})
  const control=page.locator('#board button')
  await (mobile ? control.tap() : control.click())
  await page.waitForSelector('#cutscene:not([hidden])')
  await page.waitForSelector('#cutscene[hidden]',{state:'attached',timeout:720000})
  const log=await evidence(page)
  const {beats,angles}=await page.evaluate(()=>({beats,angles}))
  const ended=log.events.filter(e=>e.type==='ended').map(e=>e.take)
  const expected=takes.flatMap(t=>timeline(t).captions.map(c=>({...c,id:t.id})))
  console.log(engine,lang,'ended',ended.length,'phrases',beats.length,'shots',angles.length)
  await writeFile(output+'/takes.json',JSON.stringify({engine,lang,beats,angles,ended,errors,log},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual(log.errors,[])
  assert.deepEqual(ended,takes.map(t=>t.id))
  assert.deepEqual(log.heard,ended)
  assert.ok(log.events.every(e=>e.rate===1 && e.type!=='seeking'))
  assert.deepEqual(angles.map(([id,key])=>[id,key]),takes.flatMap(t=>timeline(t).cuts.map(c=>[t.id,c.name])))
  assert.ok(angles.every(([, ,width,muted])=>width===1280 && muted))
  assert.equal(beats.length,expected.length)
  for (const [i,b] of beats.entries()) {
    const target=expected[i]
    assert.equal(b.id,target.id)
    assert.equal(b.beat,target.i)
    assert.equal(b.text,target[lang])
    assert.ok(b.seconds>=target.start-.005 && b.seconds<target.end,JSON.stringify(b))
  }
} finally { await close() }

// Check the real Cinema/Dialogue pair without 3D rendering or a synthetic
// media clock. In night.mjs the same controls are exercised through the story.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'
import { listen, evidence } from './listen.mjs'

const { browser, base, engine, close } = await harness()
const ko = engine === 'webkit'
const page = await browser.newPage({
  locale:ko?'ko-KR':'en-US', viewport:ko?{width:844,height:390}:{width:1280,height:720},
  reducedMotion:'reduce', hasTouch:ko, isMobile:ko
})
const {errors} = diagnostics(page)
const speed = Number(process.env.SPEED || 0)
const checkResume = !!process.env.SOUND_RESUME
const films = checkResume ? {clean:[613,614,615]} : {silenced:[624,625], arrested:[622,623], marked:[619,620,621], hook:[616,617,618], clean:[613,614,615]}
const requests = new Set()
page.on('request', r => {
  const m = r.url().match(/(pn\d{4})_en\.mp3/)
  if (m) requests.add(m[1])
})
await page.addInitScript(listen)
try {
  if (speed) {
    assert.equal(engine,'chromium','SPEED uses Chromium network emulation')
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions',{
      offline:false, latency:120, downloadThroughput:speed*125000, uploadThroughput:250000, connectionType:'cellular4g'
    })
  }
  const source = await bundle({stdin:{resolveDir:process.cwd(),contents:`
    import { Dialogue } from './src/voice/player.js'
    import { Cinema } from './src/ui/cinema.js'
    import { Sound } from './src/sound.js'
    const game = document.querySelector('#game')
    const lang = document.documentElement.lang
    window.captions = []
    const screen = document.querySelector('#cinema')
    new MutationObserver(()=>{
      const v = screen.querySelector('video'), text = screen.querySelector('.film-sub')?.textContent
      if (v && text && text !== window.captions.at(-1)?.text)
        window.captions.push({film:screen.dataset.film, time:v.currentTime, rate:v.playbackRate, text})
    }).observe(screen,{subtree:true,childList:true})
    const sound = new Sound(false)
    const hud = {game, translate:line=>line[lang], pick:(ko,en)=>lang==='ko'?ko:en}
    const voice = hud.voice = new Dialogue(hud,sound)
    const cinema = new Cinema(hud,sound,muted=>sound.setMuted(muted))
    document.querySelector('#title').onclick=()=>{
      sound.unlock()
      voice.scene({phase:'opening'})
    }
    for (const b of document.querySelectorAll('[data-reel]')) b.onclick=()=>{
      game.dataset.complete=''
      cinema.play(b.dataset.reel,()=>game.dataset.complete=b.dataset.reel)
    }`},write:false,logLevel:'silent'})
  await page.route('**/reels',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`
    <!doctype html><html lang="${ko?'ko':'en'}"><meta name="viewport" content="width=device-width">
    <style>body{color:white;background:black}video{width:100%}button{padding:9px}button[data-action=film-sound]{position:fixed;right:20px;top:12px}</style>
    <main id="game"><div id="board"><button id="title">Prologue</button>
    ${Object.keys(films).map(id=>'<button data-reel="'+id+'">'+id+'</button>').join('')}</div>
    <div hidden id="cutscene"></div><div hidden id="cinema"></div><div id="voice-sub" hidden><b></b><span></span></div>
    <audio id="voice" preload="none" playsinline></audio></main><script src="./assets/voice.js"></script>`}))
  await page.goto(base+'reels')
  assert.ok(await page.evaluate(()=>window.PawnshopVoice?.revision),'Install the cinematic 94-line recording first')
  await page.addScriptTag({content:source.outputFiles[0].text})
  assert.equal(requests.size,0)
  await page.locator('#title').click()
  await page.waitForFunction(()=>document.querySelector('#voice').currentTime>.2)
  const expected = ['pn0626']
  for (const [id, numbers] of Object.entries(films)) {
    await page.locator('[data-reel='+id+']').click()
    if (checkResume) {
      // Interrupt the opening line, then resume far enough in to force
      // the MP3 decoder to seek back onto the film clock.
      const volume = page.locator('[data-action="film-sound"]')
      await page.waitForFunction(()=>document.querySelector('#voice').dataset.take==='pn0613' &&
        document.querySelector('#voice').currentTime>0)
      await volume.click()
      assert.equal(await volume.getAttribute('aria-pressed'),'false')
      const hit = await volume.boundingBox()
      await page.waitForFunction(()=>document.querySelector('#cinema video').currentTime>=.397)
      await page.mouse.click(hit.x+hit.width/2,hit.y+hit.height/2)
      assert.equal(await volume.getAttribute('aria-pressed'),'true')
    }
    await page.waitForFunction(id=>document.querySelector('#game').dataset.complete===id,id,{timeout:28000})
    const takes = numbers.map(n=>'pn0'+n)
    const {events} = await evidence(page)
    const samples = events.filter(e=>e.film===id)
    if (id === 'silenced') {
      const effect = await page.evaluate(()=>window.captions.find(e=>/총성|single shot/.test(e.text)))
      assert.ok(effect && effect.time>=6.5 && effect.time<7.9, 'The Gunshot CC must follow the picture clock')
    }
    const ends = samples.filter(e=>e.type==='ended')
    const jumps = samples.filter(e=>e.type==='seeking')
    console.log(id,ends.map(e=>e.take),jumps.length,'seeks')
    assert.deepEqual(ends.map(e=>e.take),takes)
    assert.ok(samples.every(e=>e.rate===1),'Do not speed up the recorded pauses')
    if (checkResume) assert.ok(jumps.some(e=>e.take==='pn0613' && e.played>.32))
    else assert.deepEqual(jumps,[],'A continuous viewing should not skip the first syllable')
    for (const take of takes) {
      assert.ok(samples.some(e=>e.take===take && e.playing && e.subtitle &&
        /[가-힣]/u.test(e.subtitle)===ko), 'Missing timed text for '+take)
    }
    expected.push(...takes)
    assert.deepEqual([...requests],expected,'Fetch only the chosen film in dialogue order')
    assert.ok(await page.locator('#voice').evaluate(a=>a.paused && !a.hasAttribute('src') && a.preload==='none'))
  }
  assert.deepEqual(errors,[])
} finally {
  if (process.env.CAPTURE) {
    await mkdir(process.env.CAPTURE,{recursive:true})
    await writeFile(process.env.CAPTURE+'/reels.json',JSON.stringify({engine,speed,checkResume,errors,captions:await page.evaluate(()=>window.captions),...await evidence(page)},null,2))
  }
  await close()
}

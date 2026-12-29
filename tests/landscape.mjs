// Real browser APIs by default. The explicit refusal, legacy WebKit and
// installed-web-app branches exercise the policies a desktop cannot supply.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { diagnostics, harness, skipCut } from './setup.mjs'

const {browser,base,close,engine}=await harness()
const dir=process.env.CAPTURE || 'test-results/landscape-'+engine
await mkdir(dir,{recursive:true})
const upright={width:390,height:844}, wide={width:844,height:390}
const results=[]
async function exercise(profile) {
  const ko=profile!=='native' && profile!=='reject'
  const context=await browser.newContext({...devices['iPhone 15'],viewport:upright,deviceScaleFactor:2,
    locale:ko?'ko-KR':'fr-FR', reducedMotion:'no-preference'})
  const page=await context.newPage()
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(280000)
  const transfers=[]
  context.on('request',req=>{if(/\.(glb|mp4|mp3)([?]|$)/.test(req.url())) transfers.push(req.url())})
  const action=act=>page.locator('[data-action="'+act+'"]:visible').first().tap()
  const wait=sel=>page.waitForSelector(sel,{state:'visible'})
  const shot=name=>page.screenshot({path:dir+'/'+profile+'-'+name+'.jpg',quality:93,scale:'css'})
  const snapshot=()=>page.evaluate(()=>{
    const q=id=>document.getElementById(id)
    const audio=q('voice')
    const live=window.pawnshop
    return {mode:q('game').dataset.screen,blocked:q('game').inert,phase:q('game').dataset.phase,
      gate:!!q('orientation').offsetWidth,language:document.documentElement.lang,
      full:!!(document.fullscreenElement||document.webkitFullscreenElement),
      help:!q('screen-help').hidden,requests:window.requests.slice(),scrollY,locks:window.lockLog.slice(),
      clock:q('patience')?.textContent, take:audio.dataset.take,audio:audio.currentTime,paused:audio.paused,
      time:live?.counter?.director.time,stopped:live?.voice?.holds.has('portrait'),first:q('cutscene').dataset.shot}
  })
  const result={profile,engine,version:browser.version(),errors}
  await page.addInitScript(profile=>{
    window.requests=[]
    window.lockLog=[]
    const flag=(obj,k,value)=>Object.defineProperty(obj,k,{value,configurable:true})
    const doc=document
    if(profile==='legacy') {
      let active=null
      flag(doc,'fullscreenEnabled',false)
      flag(doc,'webkitFullscreenEnabled',true)
      Object.defineProperty(doc,'webkitFullscreenElement',{get:()=>active,configurable:true})
      flag(Element.prototype,'webkitRequestFullscreen',function(){
        requests.push(['webkit',navigator.userActivation?.isActive])
        setTimeout(()=>{active=this;doc.dispatchEvent(new Event('webkitfullscreenchange'))},70)
      })
      flag(doc,'webkitExitFullscreen',()=>{active=null;doc.dispatchEvent(new Event('webkitfullscreenchange'))})
    }
    if(profile==='reject'){
      flag(doc,'fullscreenEnabled',true)
      flag(Element.prototype,'requestFullscreen',function(options){
        requests.push(['denied',navigator.userActivation?.isActive,options])
        return Promise.reject(new DOMException('Frame not allowed','NotAllowedError'))
      })
    }
    if(profile==='safari' || profile==='installed'){
      flag(doc,'fullscreenEnabled',false)
      flag(doc,'webkitFullscreenEnabled',false)
    }
    if (profile==='installed') flag(navigator,'standalone',true)
    if ((profile==='native' || profile==='turn') && Element.prototype.requestFullscreen) {
      const real=Element.prototype.requestFullscreen
      flag(Element.prototype,'requestFullscreen',function(options){
        requests.push(['real',navigator.userActivation?.isActive,options])
        return real.call(this,options)
      })
    }
    if (screen.orientation?.lock || profile==='legacy') {
      const real=screen.orientation.lock
      flag(screen.orientation,'lock',function(type){
        lockLog.push(type)
        return profile==='legacy' ? Promise.reject(new DOMException('no lock','NotSupportedError')) : real.call(this,type)
      })
    }
  },profile)
  try {
    await page.goto(base+'?trace=live&lots=watch,jewel_box,chalice')
    await wait('#orientation')
    await page.waitForFunction(()=>document.getElementById('game').inert)
    if(profile==='safari'){
      await page.waitForTimeout(2650)
      await shot('portrait')
      await page.reload()
      await wait('#orientation')
      await page.waitForFunction(()=>document.getElementById('game').inert)
    }
    result.open=await snapshot()
    assert.ok(result.open.blocked && result.open.gate)
    assert.equal(result.open.language,ko?'ko':'en')
    assert.equal((await page.locator('#rotate-title').innerText()).trim(),ko?'기기를 가로로 돌려주세요':'Rotate to landscape to play')
    assert.equal(await page.locator('[data-action=start]').count(),0)
    assert.deepEqual(transfers,[])
    // Some mobile browsers can accept a gesture and lock before the WebGL
    // scene exists. If the lock fails, a full-screen portrait is still gated.
    if(profile==='turn') {
      if (!await page.isVisible('#rotate-fullscreen')) {
        assert.equal(await page.evaluate(()=>!!(document.fullscreenEnabled && document.documentElement.requestFullscreen)),false)
        result.rotate='unavailable'
        assert.deepEqual(errors,[])
        return
      }
      await page.tap('#rotate-fullscreen')
      await page.waitForFunction(()=>document.getElementById('game').dataset.screen==='native')
      result.rotate=await snapshot()
      if (result.rotate.blocked) {
        assert.ok(result.rotate.gate && result.rotate.full)
        assert.deepEqual(transfers,[])
      }
      assert.notEqual(result.rotate.requests[0]?.[1],false)
    }
    if(profile==='native') await shot('portrait')
    await page.setViewportSize(wide)
    await wait('[data-action=start]')
    await page.waitForFunction(()=>pawnshop.counter.ready && !pawnshop.hud.busy)
    await page.waitForTimeout(200)
    if(profile==='safari'){
      await wait('.toolbar-swipe')
      await shot('toolbar')
      for(const [width,height] of [[568,320],[667,312],[852,310],[844,390]]) {
        await page.setViewportSize({width,height})
        const [vault,hint,sound]=await page.evaluate(()=>['.vault-open','.toolbar-swipe','#sound'].map(k=>{
          const {left,right,top,bottom}=document.querySelector(k).getBoundingClientRect()
          return {left,right,top,bottom}
        }))
        assert.ok(hint.left >= vault.right && hint.right <= sound.left,JSON.stringify([width,vault,hint,sound]))
      }
      await action('fullscreen')
      await wait('#screen-help')
      assert.equal(await page.isVisible('.toolbar-swipe'),false)
      const hint=await page.locator('#screen-help').innerText()
      assert.match(hint,/Safari/)
      result.scroll=await page.evaluate(()=>{
        const height=document.documentElement.scrollHeight-innerHeight
        window.scrollTo(0,40)
        return [height,scrollY,document.getElementById('game').getBoundingClientRect().top]
      })
      assert.ok(result.scroll[0]>=70 && result.scroll[1]>0 && Math.abs(result.scroll[2])<2,JSON.stringify(result.scroll))
      await shot('hide-bars')
      await page.tap('#screen-help button')
    }
    if(profile==='installed')assert.equal(await page.isVisible('#fullscreen'),false)
    await action('start')
    await wait('#cutscene')
    await page.waitForTimeout(500)
    result.start=await snapshot()
    const canNative=await page.evaluate(()=>document.fullscreenEnabled && !!document.documentElement.requestFullscreen)
    if((profile==='native' && canNative) || profile==='legacy' || profile==='turn') {
      assert.ok(result.start.full && result.start.mode==='native',JSON.stringify(result.start))
      if(result.start.requests.length)assert.notEqual(result.start.requests[0][1],false)
      if (await page.evaluate(()=>!!screen.orientation?.lock))assert.deepEqual(result.start.locks,['landscape'])
    } else if(profile==='installed')assert.equal(result.start.mode,'standalone')
    else assert.equal(result.start.mode,'fit')
    if(profile==='safari'){
      if(process.env.DUB)await page.waitForFunction(()=>document.getElementById('voice').currentTime>.6)
      await page.waitForFunction(()=>pawnshop.counter.director.time>.25)
      await shot('caption')
      await page.setViewportSize(upright)
      await wait('#orientation')
      const paused=await snapshot()
      await page.keyboard.press('Escape')
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(1550)
      const held=await snapshot()
      assert.ok(held.blocked && held.stopped && held.paused)
      assert.equal(held.first,paused.first)
      assert.ok(Math.abs(held.audio-paused.audio)<.06 && Math.abs(held.time-paused.time)<.06)
      await page.setViewportSize(wide)
      await wait('#cutscene')
      await page.waitForFunction(p=>pawnshop.counter.director.time>p.time+.08,paused)
      const resumed=await snapshot()
      result.cinematic={paused,held,resumed}
      if(process.env.DUB)assert.ok(!resumed.paused && resumed.audio>paused.audio)
      await action('pause-cut')
      await page.setViewportSize(upright)
      await wait('#orientation')
      await page.setViewportSize(wide)
      await wait('#cutscene')
      await page.waitForTimeout(270)
      assert.ok((await snapshot()).paused)
      assert.ok(await page.isVisible('#cutscene[data-held]'))
    }
    await skipCut(page,true)
    await wait('#game[data-phase=intro][aria-busy=false]')
    await page.waitForFunction(()=>!pawnshop.counter.director.move)
    if (result.start.mode==='native') {
      await action('fullscreen')
      await wait('#game[data-screen=window]')
      result.exit=await snapshot()
      assert.equal(result.exit.full,false)
      await action('fullscreen')
      await wait('#game[data-screen=native]')
      result.manual=await snapshot()
      assert.ok(result.manual.full)
      await shot('fullscreen')
    }
    if(profile==='reject'){
      await action('fullscreen')
      await wait('#screen-help')
      result.manual=await snapshot()
      assert.equal(result.manual.requests.length,2)
      assert.equal(result.manual.full,false)
      assert.ok(result.manual.requests.every(r=>r[2].navigationUI==='hide'))
      assert.equal(await page.getAttribute('#fullscreen','aria-pressed'),'false')
    }
    if(profile==='safari' || profile==='native') {
      await action('approach')
      await skipCut(page,true)
      await page.waitForFunction(()=>!pawnshop.counter.director.move)
      await action('present')
      await wait('#game[data-phase=inspect]')
      await action('uv')
      await wait('#game.ultraviolet, .ultraviolet')
      await page.waitForTimeout(400)
      await shot('inspect')
      await page.setViewportSize(upright)
      await wait('#orientation')
      const paused=await snapshot()
      await page.keyboard.press('u')
      await page.keyboard.press('Escape')
      await page.touchscreen.tap(170,480)
      await page.waitForTimeout(2560)
      const held=await snapshot()
      assert.equal(held.clock,paused.clock)
      assert.equal(held.phase,'inspect')
      assert.equal(await page.getAttribute('[data-action=uv]','aria-pressed'),'true')
      assert.equal(await page.isVisible('dialog[open]'),false)
      await shot('hold')
      await page.setViewportSize(wide)
      await wait('[data-action=uv]')
      await page.waitForFunction(clock=>document.getElementById('patience').textContent!==clock,paused.clock)
      const resumed=await snapshot()
      assert.equal(parseInt(paused.clock)-parseInt(resumed.clock),1)
      result.inspection={paused,held,resumed}
      await shot('back')
    }
    assert.equal(transfers.filter(url=>/\.mp4(\?|$)/.test(url)).length,0)
    assert.deepEqual(errors,[])
    console.log(profile,'PASS',result.start.mode,'manual',result.manual?.mode,'clock',result.inspection?.paused.clock,result.inspection?.held.clock)
  } catch(e) {
    console.error(profile,e,errors,await snapshot())
    await shot('error')
    throw e
  } finally {
    results.push({...result,warnings:[...warnings]})
    await context.close()
  }
}
try {
  for(const p of (process.env.PROFILES || 'safari,native,reject,legacy,installed,turn').split(',')) await exercise(p)
} finally {
  await writeFile(dir+'/checks.json',JSON.stringify(results,null,2))
  await close()
}

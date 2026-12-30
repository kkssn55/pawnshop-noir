// Real foreground models, with a hung decode, a silent black canvas
// readback, or a worker request held open. No test hooks in the game.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { diagnostics, harness, skipCut } from './setup.mjs'

// The launch case intentionally keeps a deferred script outstanding.
// Waiting for document.fonts.ready would also wait for that script in WebKit.
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1'
const { engine, browser, base, close } = await harness()
const folder = process.env.CAPTURE || 'test-results/mobile-start-' + engine
const results = []
await mkdir(folder, { recursive: true })

async function visit(mode) {
  const tall = ['timeout','memory','context'].includes(mode)
  const viewport = tall ? { width:390, height:844 } : { width:394, height:652 }
  const context = await browser.newContext({
    ...devices['iPhone 15'], viewport, locale:tall ? 'fr-FR' : 'ko-KR'
  })
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  const models = []
  context.on('request',req=>{
    const file = new URL(req.url()).pathname.match(/\/(\w+)\.glb$/)
    if (file) models.push(file[1])
  })
  const gate = Promise.withResolvers()
  const delayed = ['timeout','quick','late'].includes(mode)
  if (delayed) await context.route(/\/(luca|watch)\.glb(?:\?.*)?$/,async route=>{
    await gate.promise
    await route.continue().catch(()=>{})
  })
  let launches=0
  if (mode === 'launch') await context.route('**/game.min.js*',async route=>{
    if (++launches===2) gate.resolve()
    await gate.promise
    await route.continue().catch(()=>{})
  })
  await page.addInitScript(mode=>{
    Object.defineProperty(document,'fullscreenEnabled',{value:false})
    Object.defineProperty(document,'webkitFullscreenEnabled',{value:false})
    if (mode === 'memory') sessionStorage.setItem('pawnshop.rendering.4.0.0','1')
    // Some WebKit views expose only the coarse pointer capability.
    if (mode === 'late') Object.defineProperty(navigator,'maxTouchPoints',{value:0})
    window.metrics = { decodes:0, blank:0 }
    if (mode === 'quick') {
      // A portrait has no actor rig. Reactions must still project both
      // the interactive lot and the inspection camera with finite values.
      const gl=WebGL2RenderingContext.prototype
      const upload=gl.uniformMatrix4fv
      metrics.matrices=metrics.invalid=0
      gl.uniformMatrix4fv=function(...args){
        metrics.matrices++
        if (!args[2].every(Number.isFinite)) metrics.invalid++
        return upload.apply(this,args)
      }
    }
    if (mode === 'decode') {
      const decode = HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode = function() {
        if (this.src.startsWith('blob:') && ++metrics.decodes === 1) return new Promise(()=>{})
        return decode.call(this)
      }
      const ctx = CanvasRenderingContext2D.prototype
      const draw = ctx.drawImage, read = ctx.getImageData
      const scans = new WeakSet()
      ctx.drawImage = function(source,...args) {
        if (source.src?.startsWith('blob:')) scans.add(this)
        return draw.call(this,source,...args)
      }
      ctx.getImageData = function(...args) {
        const pixels = read.apply(this,args)
        if (scans.has(this) && metrics.decodes >= 2 && !metrics.blank) {
          pixels.data.fill(0)
          metrics.blank++
        }
        return pixels
      }
    }
    document.addEventListener('click',e=>{
      if(e.target.closest('[data-action=start]')) metrics.start=performance.now()
    },true)
    new MutationObserver(()=>{
      const game = document.getElementById('game')
      if (metrics.start && !metrics.ready && game?.dataset.phase === 'intro' &&
          game.getAttribute('aria-busy') === 'false') metrics.ready=performance.now()
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['aria-busy']})
  },mode)
  const tap = name=>page.locator('[data-action='+name+']:visible').first().tap()
  const shot = name=>page.screenshot({path:folder+'/'+mode+'-'+name+'.jpg',quality:91,scale:'css'})
  const scene = page.locator('#scene')
  const slots = () => scene.getAttribute('data-models')
  const plate = () => page.waitForFunction(()=>{
    const image = document.getElementById('arrival')
    return !image.hidden && image.getBoundingClientRect().height>0 && image.naturalWidth>0
  })
  const ready = () => page.waitForSelector('#game[data-phase=intro][aria-busy=false]',{timeout:18000})
  try {
    await page.goto(base+'?lots=watch,jewel_box,chalice'+(mode==='context'?'&lite=1':''),{waitUntil:'commit'})
    await page.waitForSelector('#orientation:visible')
    assert.deepEqual(models,[])
    await page.setViewportSize({width:viewport.height,height:viewport.width})
    await page.waitForSelector('#orientation',{state:'hidden'})
    if(mode==='launch') {
      await page.waitForFunction(()=>{
        const a=document.querySelector('#launch a')
        return performance.now()>8200 && document.readyState!=='loading' && a && a.innerText.includes('다시 시도') &&
          getComputedStyle(a).opacity==='1'
      },null,{timeout:15000})
      assert.ok(await page.locator('#ledger').isHidden())
      assert.match(await page.locator('#launch p').innerText(),/전당포 문을 여는 중/)
      await shot('retry')
      await page.locator('#launch a').tap()
      await page.waitForSelector('[data-action=start]')
      assert.equal(launches,2)
    }
    await tap('start')
    await skipCut(page, true)
    if (delayed) {
      await plate()
      await page.waitForSelector('#quick:visible')
      assert.equal(await page.locator('#game').getAttribute('aria-busy'),'true')
      assert.equal(await page.locator('#quick').innerText(),tall ? 'Continue now' : '기다리지 않고 진행')
      await shot('slow')
      assert.deepEqual([...models].sort(),['watch'])
      if (mode!=='timeout') await tap('quick')
    }
    await tap('approach')
    await skipCut(page, true)
    await ready()
    assert.equal(await page.locator('[data-action=present]').isEnabled(),true)
    const quality=await page.locator('#game').getAttribute('data-quality')
    assert.equal(quality,['memory','context'].includes(mode) ? 'light' : 'standard')
    if(delayed){
      await page.waitForSelector('#scene[data-backdrop=prerender]')
      assert.equal(await scene.getAttribute('data-actor'),'luca')
      assert.equal(await slots(),'')
      if(mode==='late'){
        // Keep the connection open beyond the old 15-second worker cutoff.
        assert.ok(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches))
        await page.waitForFunction(()=>performance.now()-metrics.start >= 15600)
        assert.deepEqual([...models].sort(),['watch'])
        gate.resolve()
        await page.waitForSelector('#scene[data-models="watch"][data-actor=luca][data-backdrop=prerender]')
      }
    } else {
      await page.waitForSelector('#scene[data-models="watch"][data-actor=luca]')
    }
    await shot('ready')
    const metric=await page.evaluate(()=>metrics)
    const elapsed=Math.round(metric.ready-metric.start)
    assert.ok(elapsed>0 && elapsed<13500,'Counter did not become playable in time')
    if(mode==='timeout') assert.ok(elapsed>=5900,'Expected automatic deadline')
    if(mode==='decode') assert.ok(metric.decodes>=4 && metric.blank===1,'Did not recover the blank scan')
    const first=await slots()
    await tap('present')
    await page.waitForSelector('#game[data-phase=inspect] #patience')
    if (delayed && mode!=='late') {
      const furnishing = context.waitForEvent('request', r=>/\/hd_\w+\.glb/.test(r.url()))
      gate.resolve()
      // Requesting the first furnishing proves the held watch request has now
      // finished. No geometry or clue sockets can move during inspection.
      await furnishing
      assert.equal(await slots(),first)
    }
    if(mode==='context'){
      const support=await page.evaluate(()=>{
        const ext=document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context')
        window.recover=()=>ext.restoreContext()
        ext?.loseContext()
        return !!ext
      })
      assert.ok(support)
      await page.waitForSelector('#recovery:visible')
      assert.match(await page.locator('#lighter-version').getAttribute('href'),/[?&]lite=1/)
      const clock = await page.locator('#patience').innerText()
      await shot('lost')
      await page.waitForTimeout(1200)
      assert.equal(await page.locator('#patience').innerText(),clock)
      await page.evaluate(()=>window.recover())
      await page.waitForSelector('#recovery',{state:'hidden'})
    }
    await tap('uv')
    await page.waitForSelector('.ultraviolet')
    await shot('inspect')
    if (mode==='quick') {
      await tap('magnet')
      await page.locator('.sample[data-action=site][data-index="2"]:visible').first().tap()
      await tap('apply-tool')
      await page.waitForSelector('#game[data-phase=inspect]:not([data-tool]) .test-report')
      const notice=page.locator('[data-action=dismiss-tip]')
      if (await notice.isVisible()) await notice.tap()
      assert.equal(await page.locator('[data-action=claim]').count(),0)
      await tap('offer')
      await page.locator('[data-action=choose-claim][data-index="1"]:visible').first().tap()
      await tap('choose-proof')
      const before=await page.evaluate(()=>metrics.matrices)
      await tap('call-out')
      await page.waitForSelector('#game[data-phase=reply]')
      assert.equal(await page.locator('#ledger h2 b').innerText(),'$225')
      await page.waitForFunction(n=>metrics.matrices>n,before)
      await shot('reaction')
      assert.equal(await page.evaluate(()=>metrics.invalid),0)
    }
    if (quality==='light') assert.deepEqual(models.sort(),['watch'])
    assert.deepEqual(errors,[])
    results.push({mode,viewport,elapsed,quality,first,metric,models,errors,warnings:[...warnings]})
    console.log('PASS',mode,elapsed+'ms',quality,first || 'local',errors)
  } catch (error) {
    console.error('FAILED',mode,error.message,errors,[...warnings].slice(0,3),models.slice(0,4))
    await shot('failed').catch(()=>{})
    throw error
  } finally {
    gate.resolve()
    await context.close()
  }
}

try {
  const modes = 'decode,timeout,late,quick,memory,launch' + (engine==='chromium' ? ',context' : '')
  for(const mode of (process.env.RUNS || modes).split(',')) await visit(mode)
} finally {
  await writeFile(folder+'/results.json',JSON.stringify(results,null,2))
  await close()
}

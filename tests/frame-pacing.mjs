// Run the same input trace against GAME_ROOT of each extracted build.
// This samples browser callbacks and submitted WebGL frames separately.
// No readPixels or screenshots in a measurement window.
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { harness, diagnostics, skipCut } from './setup.mjs'

const env = process.env
const mobile = !env.DESKTOP
const [width,height] = (env.VIEWPORT || (mobile?'844x390':'1280x720')).split('x').map(Number)
const dpr = Number(env.DPR || (mobile?3:1))
const duration = Number(env.SAMPLE || 4800)
const { engine, browser, base, close } = await harness()
const dir = env.CAPTURE || 'test-results/pacing-'+engine
await mkdir(dir,{recursive:true})
const page = await browser.newPage({viewport:{width,height}, screen:{width,height}, hasTouch:mobile, isMobile:mobile,
  deviceScaleFactor:dpr, locale:'ko-KR', reducedMotion:'no-preference'})
const {errors,warnings} = diagnostics(page)
const models = [], files = new Map()
page.context().on('response',res=>{
  if (!res.ok() || res.request().method()!=='GET') return
  // Decoded GLB textures can appear as local blob: responses. They
  // have already been counted once, inside the model transfer.
  const {protocol,pathname:path}=new URL(res.url())
  if (protocol!=='http:' && protocol!=='https:') return
  const bytes = Number(res.headers()['content-length'])
  if (path.endsWith('.glb')) models.push([path.split('/').at(-1),bytes])
  // Keep assets with byte ranges (voice and video) separate. Count unique
  // complete static URLs, including worker requests, before the first turn.
  if (res.status()===200 && Number.isFinite(bytes) && !/\.(mp3|mp4)$/i.test(path))
    files.set(path,bytes)
})
page.setDefaultTimeout(40000)
const lot = env.LOT || 'watch'
const btn = id => page.locator('[data-action="'+id+'"]').first()
const hit = id => mobile ? btn(id).tap() : btn(id).click()
await page.addInitScript(watchIntro => {
  const stamp = () => performance.now()
  const timings = window.timing = { frames:[], copies:[], actions:[], resizes:[], slow:[], events:[], holds:[] }
  if (watchIntro) {
    timings.clips=[]
    const seen=new WeakSet()
    document.addEventListener('playing',event=>{
      const video=event.target
      if (video.tagName!=='VIDEO' || seen.has(video)) return
      // The subsequent price line is intentionally skipped by the drag test.
      const take=video.closest('#cutscene')?.dataset.take
      if (!['pn0626','pn0001'].includes(take)) return
      seen.add(video)
      const clip={take,file:video.currentSrc.split('/').pop(),start:stamp(),samples:0}
      timings.clips.push(clip)
      const sample=()=>{
        if (!video.isConnected) return
        const q=video.getVideoPlaybackQuality?.()
        if (q) {
          clip.frames=q.totalVideoFrames
          clip.dropped=q.droppedVideoFrames
        }
        clip.end=stamp()
        clip.samples++
        if (!video.paused) video.requestVideoFrameCallback?.(sample)
      }
      sample()
    },true)
  }
  const gl = WebGL2RenderingContext.prototype
  let calls = 0, triangles = 0, presented = false
  // Slices of a private exposure are GPU work, not display frames.
  const bind = gl.bindFramebuffer
  const drawing = new WeakMap()
  gl.bindFramebuffer = function(target,buffer) {
    if (target!==this.READ_FRAMEBUFFER) drawing.set(this,buffer)
    return bind.apply(this,arguments)
  }
  for (const key of ['drawElements','drawArrays']) {
    const draw = gl[key]
    gl[key] = function(...args) {
      if (this.canvas.id === 'scene') {
        calls++
        if (!drawing.get(this)) presented = true
        triangles += args[key === 'drawElements' ? 1 : 2] / 3
      }
      return draw.apply(this,args)
    }
  }
  const c = CanvasRenderingContext2D.prototype, draw = c.drawImage
  c.drawImage = function(image,...args) {
    if (image.id !== 'scene') return draw.call(this,image,...args)
    const t = stamp()
    const result = draw.call(this,image,...args)
    timings.copies.push([t,stamp()-t,image.width,image.height])
    return result
  }
  // A real drag is not guaranteed by mouse.down(). If the browser is
  // busy drawing a newly hovered mark, the next move may arrive *after*
  // the 230 ms long-press threshold. Log the gesture and the lamp's actual
  // path instead of silently scoring a stationary UV sweep as a rotation.
  let hold
  for (const event of ['click','pointerdown','pointerup']) document.addEventListener(event,e=>{
    timings.actions.push([stamp(),event,e.target.closest('[data-action]')?.dataset.action || e.target.id])
    if (event==='pointerdown' && e.target.closest('#play') && !e.target.closest('[data-action]')) {
      hold={start:stamp(),event:e.timeStamp,x:e.clientX,y:e.clientY,span:0,beam:[]}
      timings.holds.push(hold)
    }
    if (event==='pointerup') hold=null
  },true)
  document.addEventListener('pointermove',e=>{
    if (!hold) return
    hold.span=Math.max(hold.span,Math.hypot(e.clientX-hold.x,e.clientY-hold.y))
    if (hold.span>5 && hold.delay===undefined) {
      hold.delay=stamp()-hold.start
      hold.inputDelay=e.timeStamp-hold.event
    }
  },true)
  if (window.PerformanceObserver?.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver(list=>{
      for (const item of list.getEntries()) timings.slow.push([item.startTime,item.duration])
    }).observe({type:'longtask'})
  }
  let last = '', buffer = ''
  function sample() {
    // addInitScript runs before parsing. A streamed response can expose
    // the canvas a frame before the cutscene element further down the HTML.
    const scene = document.getElementById('scene')
    const game = document.getElementById('game')
    const cut = document.getElementById('cutscene')
    if (scene && game && cut) {
      const time = stamp()
      timings.frames.push([time,calls,Math.round(triangles),presented])
      if (hold?.span>5 && calls) {
        const beam=document.getElementById('beam')
        if (beam && !beam.hidden && beam.style.transform!==hold.beam.at(-1))
          hold.beam.push(beam.style.transform)
      }
      const size = scene.width+'x'+scene.height
      if (size !== buffer) timings.resizes.push([time,buffer=size])
      const state = [game.dataset.phase,game.getAttribute('aria-busy'),scene.dataset.backdrop,
        cut.hidden?'':'cut',game.dataset.screen].join('/')
      if (state !== last) timings.events.push([time,last=state])
    }
    calls = triangles = 0
    presented = false
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
},Boolean(env.WATCH_INTRO))
const segments={}
const mark = () => page.evaluate(()=>performance.now())
const measure = async (id,run) => {
  const start=await mark()
  await run()
  segments[id]=[start,await mark()]
}
const x = Math.floor(width*.42), y = Math.floor(height*.51)
// CDP can send trusted finger paths. Playwright WebKit supports taps
// only, so label its drags as mouse input even on a touch viewport.
const client = mobile && engine==='chromium' && env.TOUCH==='1'
  ? await page.context().newCDPSession(page) : null
const finger = (type,x,y) => client.send('Input.dispatchTouchEvent',{
  type, touchPoints:type==='touchEnd' ? [] : [{x,y,id:1}]
})
const move = (x,y) => client ? finger('touchMove',x,y) : page.mouse.move(x,y)
const drag = async () => {
  const start = performance.now()
  if (client) await finger('touchStart',x,y-8)
  else await page.mouse.down()
  await move(x,y)
  while (performance.now()-start < duration) {
    const sec = (performance.now()-start)/1000
    await move(x+Math.round(width*.127*(1-Math.cos(sec*3.9))),y+Math.round(height*.107*Math.sin(sec*5)))
    await page.waitForTimeout(12)
  }
  if (client) await finger('touchEnd')
  else await page.mouse.up()
}
const rotate = async id => {
  // Let the hover light settle before pressing and start with an 8px
  // motion past the 5px dead zone. Both builds then see the same turn.
  if (!client) await page.mouse.move(x,y-8)
  await page.waitForTimeout(800)
  await measure(id,drag)
}
const sleep = ms => () => page.waitForTimeout(ms)
const still = async id => {
  if(env.STILLS)await page.screenshot({path:dir+'/'+id+'.jpg',quality:94})
}
try {
  await page.goto(base+'?lots='+lot+',jewel_box,chalice'+(env.QUERY || ''),{waitUntil:'domcontentloaded'})
  await btn('start').waitFor()
  await measure('title',sleep(1400))
  await measure('entry', async()=>{
    await hit('start')
    if (env.WATCH_INTRO) {
      await page.waitForSelector('#cutscene[data-take=pn0001]')
      await page.waitForSelector('#cutscene',{state:'hidden'})
    } else await skipCut(page,mobile)
    await page.locator('#game[aria-busy=false][data-phase=intro]').waitFor()
    await page.waitForTimeout(600)
  })
  await measure('intro',sleep(1100))
  await still('guest')
  await measure('lot',async()=>{
    await hit('approach')
    await skipCut(page,mobile)
    await hit('present')
    await page.locator('#game[data-phase=inspect]').waitFor()
    await page.waitForTimeout(900)
  })
  assert.match(await page.locator('#scene').getAttribute('data-models'),new RegExp(lot))
  await measure('idle',sleep(1800))
  await still('inspect')
  const toInspection = Object.fromEntries(files)
  await rotate('drag')
  await measure('release',sleep(900))
  await measure('switch',async()=>{await hit('uv');await page.waitForTimeout(1200)})
  await rotate('uvDrag')
  await measure('settle',sleep(760))
  await still('uv')
  await measure('offer',async()=>{await hit('offer');await page.waitForTimeout(1100)})
  await still('offer')
  const data = await page.evaluate(()=>{
    const gl=document.querySelector('#scene').getContext('webgl2')
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    return {...window.timing, renderer:debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      screen:[innerWidth,innerHeight,devicePixelRatio],models:document.querySelector('#scene').dataset.models,
      resources:performance.getEntriesByType('resource').filter(r=>r.name.includes('.glb')).map(r=>[r.name.split('/').at(-1),r.encodedBodySize])}
  })
  const {frames,copies} = data
  if (models.length) data.resources = models
  const round=x=>+x.toFixed(1)
  const stats={}
  for (const [key,[a,b]] of Object.entries(segments)) {
    const active=frames.filter(([t])=> t>=a && t<b)
    const times=[a,...active.map(([t])=>t),b]
    const gaps=times.slice(1).map((x,i)=>x-times[i]).sort((x,y)=>x-y)
    const draws=active.filter(([,,,visible])=>visible)
    // A callback with a cached pose is not a new draw. Report both clocks.
    const submissions=draws.slice(1).map(([t],i)=>t-draws[i][0]).sort((x,y)=>x-y)
    const copyTimes=copies.filter(([t])=>t>=a && t<b).map(c=>c[1])
    stats[key]={
      ms:round(b-a),fps:round(active.length*1000/(b-a)),glFps:round(draws.length*1000/(b-a)),
      p95:round(gaps[Math.ceil(gaps.length*.95)-1]),max:round(gaps.at(-1)),above50:gaps.filter(t=>t>50).length,
      submitP95:round(submissions[Math.ceil(submissions.length*.95)-1] || 0),submitMax:round(submissions.at(-1) || 0),
      renderFrames:draws.length,trianglesPerDraw:Math.round(draws.reduce((n,e)=>n+e[2],0)/Math.max(1,draws.length)),
      copies:copyTimes.length,copyMs:round(copyTimes.reduce((a,b)=>a+b,0))
    }
  }
  const result={engine,version:browser.version(),mobile,dragInput:client?'touch':'mouse',lot,segments,toInspection,stats,errors,warnings:[...warnings],...data}
  await writeFile(dir+'/trace.json',JSON.stringify(result))
  console.log(engine,browser.version(),data.renderer,data.screen,data.models,'GLBs',data.resources.length)
  console.table(stats)
  console.log('copies',data.copies.map(c=>c.map(round)),'errors',errors)
  if (env.WATCH_INTRO) {
    console.table(data.clips)
    assert.equal(data.clips.length,9)
    assert.ok(data.clips.every(c=>c.samples>1 || !c.frames))
  }
  assert.deepEqual(errors,[])
  for (const id of ['drag','uvDrag']) {
    assert.ok(stats[id].renderFrames>0,id+' must exercise the 3D object')
    const [start,end]=segments[id]
    const gesture=data.holds.find(h=>h.start>=start && h.start<end)
    assert.ok(gesture?.span>width*.2, id+' did not travel across the lot')
    if (id==='uvDrag') {
      // At most one move from the initial press to the centred beam.
      assert.ok(gesture.beam.length>=1 && gesture.beam.length<=2, 'UV followed the pointer instead of turning the lot')
    }
  }
} catch (err) {
  await page.screenshot({path:dir+'/failure.jpg'})
  console.error(errors)
  throw err
} finally {await close()}

// Exercise real transitions through the game. Only the named failure runs
// replace a media response, or reject one audible autoplay attempt.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { harness, diagnostics } from './setup.mjs'

const mobile = !!process.env.IPHONE
const { browser, base, engine, close } = await harness(mobile ? 'webkit' : undefined)
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
const capture = process.env.CAPTURE || 'test-results/films-' + engine
await mkdir(capture, { recursive: true })
const results = []
const films = { clean: 'ending-clean-exit', hook: 'ending-on-the-hook', marked: 'ending-marked' }

async function run(name) {
  const failure = name === 'failure'
  const interrupted = name === 'interrupted'
  const damaged = name === 'missing-prop'
  const ending = failure || interrupted || name === 'skip' || name==='stall' || name==='slow' ? 'marked' : name === 'compare' || damaged ? 'hook' : name
  const context = await browser.newContext({
    ...(mobile ? devices['iPhone 15'] : {}), viewport, locale: mobile ? 'ko-KR' : 'en-US',
    ...(process.env.DPR ? {deviceScaleFactor:Number(process.env.DPR)} : {}),
    reducedMotion:process.env.REDUCE?'reduce':'no-preference'
  })
  // No response at all. In one run the player skips immediately, in
  // the other they wait for the poster to transition automatically.
  if (name==='slow' || name === 'skip') await context.route('**/ending-marked.mp4', () => {})
  if (damaged) await context.route('**/hd_coat_rack.glb',route=>route.fulfill({status:204}))
  const broken = Promise.withResolvers()
  if (failure || interrupted) {
    await context.route('**/ending-marked.mp4', async route => {
      if (interrupted) await broken.promise
      await route.fulfill({ status: 200, contentType: 'video/mp4', body: 'invalid video data' })
    })
    if (interrupted) await context.route('**/ending-marked-poster.jpg', route => route.fulfill({
      status: 200, contentType: 'image/jpeg', body: 'invalid jpeg data'
    }))
  }
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  page.on('crash', () => console.error(name, 'WebContent process crashed'))
  const seen = new Set()
  page.on('request', r => {
    const url = new URL(r.url())
    if (url.pathname.includes('/assets/video/')) seen.add(url.pathname.split('/').pop())
  })
  await page.addInitScript(deny => {
    window.cutscenes = { plays: [], ends: [], fades: [], transitions: [], frames: {}, cues: {} }
    const fence = WebGL2RenderingContext.prototype.fenceSync
    WebGL2RenderingContext.prototype.fenceSync = function (...args) {
      const root = this.canvas.closest('#cinema[data-mode="3d"]')
      if (root) {
        const id = root.dataset.film
        const { frames, cues } = window.cutscenes
        frames[id] = (frames[id] || 0) + 1
        const cue = root.querySelector('.film-sub').textContent
        if (cue) cues[id] = cue
      }
      return fence.apply(this,args)
    }
    document.addEventListener('animationstart', e => {
      if (e.animationName === 'film-out') window.cutscenes.fades.push(e.target.dataset.film)
    })
    document.addEventListener('DOMContentLoaded', () => {
      const cinema = document.querySelector('#cinema')
      new MutationObserver(() => {
        const { film, state } = cinema.dataset
        if (film && state && window.cutscenes.transitions.at(-1)?.state !== state) {
          window.cutscenes.transitions.push({ film, state, at: performance.now() })
        }
      }).observe(cinema, { attributes: true, attributeFilter: ['data-state'] })
    })
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function(...args) {
      window.cutscenes.plays.push({ film: this.parentNode.dataset.film, muted: this.muted })
      if (deny && !this.muted) {
        deny = false
        return Promise.reject(new DOMException('Simulated sound policy', 'NotAllowedError'))
      }
      return play.apply(this, args)
    }
    document.addEventListener('ended', e => window.cutscenes.ends.push(e.target.parentNode.dataset.film), true)
  }, name === 'hook')
  const el = selector => page.locator(selector).first()
  const press = async selector => mobile ? el(selector).tap() : el(selector).click()
  const click = action => press(`[data-action="${action}"]:visible`)
  const shot = label => page.screenshot({ path: `${capture}/${name}-${label}.png`, scale: 'css' })
  const phase = state => page.waitForSelector(`#game[data-phase="${state}"]`)
  const watched = []
  const photos = []
  const replays = []
  const layouts = []
  const checkLens = async () => {
    for (const [width,height] of [[320,568],[390,844],[394,652],[568,320],[652,394],[844,390],[1024,768],[1280,720]]) {
      await page.setViewportSize({width,height})
      const controls = await page.evaluate(async()=>{
        await document.fonts.ready
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        return [...document.querySelectorAll('#cinema button,#cinema input')].map(b=>{
          const {x,y,width:w,height:h}=b.getBoundingClientRect()
          const front=b.contains(document.elementFromPoint(x+w/2,y+h/2))
          return {action:b.dataset.action||'seek',x,y,w,h,front}
        })
      })
      const overlaps=controls.filter(({x,y,w,h,front},i)=>
        !front || x<-.5 || y<-.5 || x+w>width+.5 || y+h>height+.5 || w<43.9 || h<43.9 ||
        controls.slice(i+1).some(b=>Math.min(x+w,b.x+b.w)-Math.max(x,b.x)>.5 &&
          Math.min(y+h,b.y+b.h)-Math.max(y,b.y)>.5))
      if(overlaps.length) await shot('controls-'+width+'x'+height)
      assert.deepEqual(overlaps,[],width+'×'+height+' paused camera controls')
      layouts.push({width,height,controls:controls.length})
    }
    await page.setViewportSize(viewport)
  }
  const photograph = async id => {
    const lens = el('[data-action=lens]')
    assert.equal(await lens.innerText(),'1×')
    await click('lens')
    assert.equal(await lens.innerText(),'1.5×')
    if (!mobile) {
      await el('#cinema #scene').hover()
      await page.mouse.wheel(0,-130)
      await page.waitForFunction(()=>document.querySelector('[data-action=lens]').textContent!=='1.5×')
    }
    await click('reframe')
    assert.equal(await lens.innerText(),'1×')
    await click('lens')
    const [download] = await Promise.all([page.waitForEvent('download'),click('photo')])
    const file = download.suggestedFilename()
    assert.ok(file.startsWith('pawnshop-'+id+'-'))
    await download.saveAs(capture+'/'+file)
    const bytes=await readFile(capture+'/'+file)
    assert.equal(bytes.readUInt16BE(),0xffd8)
    assert.ok(bytes.length>28000,'full-resolution photo contains a scene')
    const report=await page.evaluate(async src=>{
      const frame=new Image()
      frame.src=src
      await frame.decode()
      return [frame.naturalWidth,frame.naturalHeight]
    },'data:image/jpeg;base64,'+bytes.toString('base64'))
    assert.deepEqual(report,[1280,720])
    photos.push({file,bytes:bytes.length})
    await shot(id+'-photo')
    assert.ok(await el('#cinema video').evaluate(v=>v.paused))
    await click('reframe')
  }
  const clip = async (id, skip = false) => {
    const slug = films[id]
    const video = el('#cinema video')
    await page.waitForSelector(`#cinema[data-film="${id}"]`)
    assert.equal(await video.getAttribute('src'), './assets/video/' + slug + '.mp4')
    assert.equal(await video.getAttribute('poster'), './assets/video/' + slug + '-poster.jpg')
    assert.equal(await video.getAttribute('preload'), 'metadata')
    for (const attr of ['playsinline', 'webkit-playsinline']) assert.ok(await video.evaluate((v, k) => v.hasAttribute(k), attr))
    const audio = el('[data-action=film-sound]')
    const leave = el('[data-action=skip-film]')
    assert.equal(await leave.innerText(), mobile ? '건너뛰기' : 'Skip')
    const initial = name === 'marked' || name==='hook'
    const clips = await page.evaluate(() => {
      const rect = selector => {
        const node = document.querySelector(selector)
        const { x, y, width, height } = node.getBoundingClientRect()
        const at = document.elementFromPoint(x + width / 2, y + height / 2)
        return { x, y, width, height, front: node.contains(at) }
      }
      const surface = document.querySelector('#cinema img') ? '#cinema img' : '#cinema video'
      return ['#cinema', surface, '[data-action=film-sound]', '[data-action=skip-film]'].map(rect)
    })
    const [screen, projection, toggle, exit] = clips
    // WebKit rounds dvh in layout units (e.g. 843.984375 CSS px).
    assert.ok(Math.abs(screen.width - viewport.width) < .1 && Math.abs(screen.height - viewport.height) < .1)
    assert.ok(Math.abs(projection.width / projection.height - 16/9) < .001)
    assert.ok(Math.abs(projection.x * 2 + projection.width - viewport.width) < 1, 'film horizontally centered')
    assert.ok(Math.abs(projection.y * 2 + projection.height - viewport.height) < 1, 'film vertically centered')
    assert.ok(projection.width <= screen.width + 1 && projection.height <= screen.height + 1)
    assert.ok(toggle.front && exit.front && toggle.height >= 44 && exit.height >= 44)
    assert.ok(toggle.y < 65 && exit.y > screen.height - 120)
    assert.ok([toggle, exit].every(rect => rect.x > screen.width / 2 && rect.x + rect.width <= screen.width))
    let status, frozenAt
    if (name === 'skip') {
      assert.equal(await el('#cinema').getAttribute('data-state'), 'loading')
      await click('skip-film')
      status = 'skipped while loading'
    } else if (damaged && id === 'hook') {
      // With no felt hat scan, the comparison button must not promise an
      // incomplete 3D portrait. The other clip still uses the full set.
      await page.waitForSelector('#cinema[data-state=playing][data-mode=film]')
      await page.waitForFunction(()=>document.querySelector('.film-sub')?.textContent.length)
      assert.ok(await video.isVisible())
      assert.ok(await el('[data-action=film-mode]').isHidden())
      assert.equal(await page.locator('#cinema #scene').count(),0)
      await shot(id+'-film')
      status='original'
    } else if (interrupted && id === 'marked') {
      broken.resolve()
      status = 'card'
    } else if (failure || name==='slow' || name==='stall') {
      if (name==='stall') {
        // Backgrounding must suspend playback. After coming back, simulate
        // a silent decoder freeze with no "error" or "stalled" events.
        await page.waitForSelector('#cinema[data-state=playing]')
        const background = hidden => page.evaluate(hidden => {
          if (hidden) Object.defineProperty(document, 'hidden', { configurable: true, value: true })
          else delete document.hidden
          document.dispatchEvent(new Event('visibilitychange'))
          const v = document.querySelector('#cinema video')
          return { paused: v.paused, at: v.currentTime }
        }, hidden)
        const before = await background(true)
        assert.ok(before.paused)
        await background(false)
        await page.waitForFunction(at => document.querySelector('#cinema video').currentTime > at + .2, before.at)
        frozenAt = await video.evaluate(v => { v.pause(); return performance.now() })
      }
      await page.waitForSelector('#cinema[data-state=poster] img')
      await page.waitForFunction(() => document.querySelector('#cinema img')?.naturalWidth > 0)
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#cinema')).opacity === '1')
      assert.ok(await leave.isVisible())
      await page.waitForTimeout(260)
      await shot(id + '-poster')
      status = 'poster'
    } else {
      await page.waitForSelector('#cinema[data-state=playing]', { timeout: 6500 })
      assert.equal(await video.evaluate(v => v.muted), initial)
      assert.equal(await audio.getAttribute('aria-pressed'), String(!initial))
      const size = await page.waitForFunction(() => {
        const v = document.querySelector('#cinema video')
        return v?.readyState >= 2 && v.videoWidth && [v.videoWidth,v.videoHeight]
      },null,{ timeout:4500 })
      assert.deepEqual(await size.jsonValue(), [1280, 720])
      if (name === 'hook') {
        const firstTwo = await page.evaluate(() => window.cutscenes.plays.slice(0, 2).map(p => p.muted))
        assert.deepEqual(firstTwo, [false, true])
      }
      await click('film-sound')
      assert.equal(await video.evaluate(v => v.muted), !initial)
      if (name !== 'hook') await click('film-sound')
      await page.waitForFunction(() => document.querySelector('#cinema video')?.currentTime > .75)
      const live = page.locator('#cinema[data-mode="3d"] #scene')
      await live.waitFor({state:'visible'})
      const area = await live.boundingBox()
      assert.ok(Math.abs(area.width/area.height - 16/9) < .001)
      assert.ok(Math.abs(area.x-projection.x)<1 && Math.abs(area.y-projection.y)<1)
      if (name === 'compare') {
        const cueAt = 2.28
        await click('hold-frame')
        const stopped = Date.now()
        await page.waitForSelector('#cinema[data-held]')
        assert.ok(await video.evaluate(v=>v.paused))
        const seek = page.locator('#cinema input[type=range]')
        const rail = await seek.boundingBox()
        assert.ok(rail.height>=44 && rail.width>=111 && rail.x+rail.width<exit.x)
        await seek.fill(String(cueAt))
        await page.waitForFunction(t=>{
          const v=document.querySelector('#cinema video')
          return v && !v.seeking && Math.abs(v.currentTime-t)<.13
        },cueAt)
        await click('film-sound')
        assert.ok(await video.evaluate(v=>v.paused))
        await click('film-sound')
        await page.waitForFunction(() => document.querySelector('.film-sub')?.textContent.length)
        const cue = await page.locator('.film-sub').innerText()
        assert.equal(/[가-힣]/.test(cue),mobile)
        const sub=await page.locator('.film-sub').boundingBox()
        assert.ok(sub.x>=0 && sub.x+sub.width<=viewport.width+.5 && sub.y+sub.height<=viewport.height)
        await click('captions')
        assert.equal(await page.locator('.film-sub').innerText(),'')
        await click('captions')
        const time=await video.evaluate(v=>v.currentTime)
        await click('film-mode')
        assert.equal(await el('#cinema').getAttribute('data-mode'),'film')
        assert.ok(await el('.film-lens').isHidden())
        assert.ok(await video.isVisible())
        await shot(id+'-original')
        await click('film-mode')
        await live.waitFor({state:'visible'})
        assert.ok(Math.abs(await video.evaluate(v=>v.currentTime) - time) < .1)
        const x=area.x+area.width*.5, y=area.y+area.height*.5
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.mouse.move(x+area.width*.19,y-16,{steps:3})
        await page.waitForFunction(id=>window.cutscenes.frames[id]>=2,id)
        await shot(id+'-arc')
        await page.mouse.up()
        await photograph(id)
        // A deliberate freeze must outlive the silent decoder watchdog.
        if (name==='compare') await page.waitForTimeout(Math.max(0,4950-(Date.now()-stopped)))
        assert.equal(await el('#cinema').getAttribute('data-state'),'playing')
        if (mobile) await click('hold-frame')
        else await page.keyboard.press('p')
        await page.waitForFunction(t=>document.querySelector('#cinema video')?.currentTime>t+.04,time)
        assert.ok(await seek.isHidden())
        assert.ok(await el('.film-lens').isHidden())
      }
      await shot(id)
      if (skip) await click('skip-film')
      status = skip ? 'skipped' : 'ended'
    }
    await page.waitForSelector('#cinema', { state: 'hidden', timeout: 22500 })
    const { ends, transitions, fades, plays, frames, cues } = await page.evaluate(() => window.cutscenes)
    assert.equal(await page.locator('#play #scene').count(),1,'one WebGL canvas returns to the counter')
    if (status === 'ended') {
      assert.ok(frames[id] >= 3, 'expected live 3D throughout '+id)
      assert.ok(cues[id] && /[가-힣]/.test(cues[id]) === mobile, 'caption over 3D in the active language')
    }
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
    assert.equal(fades.filter(film => film === id).length, reduced ? 0 : 1, 'Respect the motion preference on exit')
    const states = transitions.filter(s => s.film === id)
    assert.equal(states.filter(s => s.state === 'leaving').length, 1, 'A single exit even if animation is off')
    const at = state => states.find(s => s.state === state)?.at
    const elapsed = Math.round(at('leaving') - at('loading'))
    assert.equal(ends.filter(event => event === id).length, Number(status === 'ended' || status === 'original'))
    if (status === 'poster') {
      // A simulated stall starts at pause(), after background/resume and
      // deliberate playback. Count only the stalled interval plus poster.
      const wait = at('poster') - (frozenAt ?? at('loading'))
      assert.ok(wait < 7000 && (!['slow','stall'].includes(name) || wait >= 4100),JSON.stringify({states,frozenAt}))
      assert.ok(at('leaving') - at('poster') >= 1900)
    }
    if (status === 'card') assert.ok(at('leaving') - at('poster') < 1900, 'bad poster goes straight to ledger')
    assert.equal(await page.locator('#cinema video').count(), 0)
    assert.equal(await el('#board').evaluate(node => node.inert), false)
    console.log(engine, name, id, status, elapsed, 'ms')
    watched.push({ id, status, projection, elapsed, frames:frames[id], caption:cues[id], states, plays: plays.filter(p => p.film === id) })
  }

  page.setDefaultTimeout(30000)
  try {
    await page.goto(base + '?lots=watch,jewel_box,chalice')
    await page.waitForSelector('#orientation', { state: 'hidden' })
    await click('start')
    await phase('intro')
    if (name === 'marked') await click('sound')
    const clean=ending==='clean'
    for (const [i, choice] of ['refuse','refuse',ending==='hook'?'contract':'refuse'].entries()) {
      await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
      await click('approach')
      await click('present')
      await phase('inspect')
      // The film test must not depend on combo timing, a bluff draw or
      // tonight's warrants. Expose the three back inscriptions, then use
      // the confession to clear the mob's leverage and pay the loan.
      const mark=['serial','stolen','time'][i]
      if (clean) {
        await click('flip')
        await click('uv')
        const target=el(`[data-clue="${mark}"].focused`)
        await target.waitFor({state:'visible'})
        const box=await target.boundingBox()
        const x=box.x+box.width/2,y=box.y+box.height/2
        if (mobile) await page.touchscreen.tap(x,y)
        else await page.mouse.click(x,y)
        await page.waitForSelector('[data-action=note]')
      }
      await click('offer')
      if (clean) {
        await press(`[data-action=choose-proof][data-proof="${mark}"]`)
        await press(`[data-action=choose-claim][data-index="${[2,0,0][i]}"]`)
        await click('call-out')
        await phase('reply')
      }
      await click('proceed')
      await press(`[data-choice="${choice}"]`)
      await click('farewell')
      assert.equal(seen.size,0,'movie fetched during the shift')
      await click('next')
      if (i!==2 || clean) {
        const route=clean ? ['wire','betray','trap'][i] : i?'walk':'shut'
        await press(`[data-id="${route}"]`)
        await click('move-on')
      }
    }
    await phase('midnight')
    // The board is invisible beneath the final call. Read its visible
    // balance and loan from the phone, in either language.
    const amounts=(await el('.last-call .till').innerText()).match(/−?\$[\d,]+/g)
    assert.equal(amounts?.length,2)
    const [cashBefore,debt]=amounts.map(v=>Number(v.replace(/[$,]/g,'').replace('−','-')))
    assert.equal(debt,1500)
    const till=cashBefore-debt+(clean?180:0)
    const cash=(till<0?'−':'')+'$'+Math.abs(till).toLocaleString('en-US')
    const rep=await page.locator('#rep .on').count()
    await click('answer-phone')
    await click(clean?'rescue':'silence')
    await clip(ending, name === 'skip')
    await page.waitForSelector(`#ending[data-ending="${ending}"]`)
    assert.equal(await page.locator('#ending [data-stat]').count(), 4)
    const stat = name => el(`#ending [data-stat="${name}"]`).innerText()
    assert.equal(await stat('coins'), cash)
    assert.equal(await stat('star'), rep + ' / 5')
    assert.equal(await stat('eye'), '0')
    assert.equal(await stat('book'), clean ? '3' : '0')
    assert.equal(await el('#sound').getAttribute('aria-pressed'), String(name !== 'marked'))
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#board')).opacity === '1')
    await page.waitForTimeout(470)
    await shot('result')
    if (name==='compare') {
      const total=()=>el('#ending dl').innerText()
      const settled=await total()
      for (const id of [ending]) {
        await press(`#ending [data-action=replay][data-film="${id}"]`)
        await page.waitForSelector(`#cinema[data-film="${id}"][data-state=playing][data-mode="3d"] #scene`)
        await page.waitForFunction(()=>document.querySelector('#cinema video')?.currentTime>.9)
        await click('hold-frame')
        await page.waitForSelector('#cinema[data-held] .film-lens')
        await el('#cinema input').fill('6.84')
        await page.waitForFunction(()=>!document.querySelector('#cinema video').seeking)
        await page.waitForTimeout(550)
        await shot(id+'-replay')
        if (process.env.CINEMA_LAYOUT) await checkLens()
        await click('skip-film')
        await phase('ending')
        assert.equal(await total(),settled,'a replay cannot charge debt a second time')
        assert.equal(await page.locator('#play #scene').count(),1)
        replays.push(id)
      }
    }
    await click('restart')
    await phase('opening')
    assert.equal(await el('#cinema').isVisible(), false)
    assert.deepEqual([...seen].sort(), [films[ending]].flatMap(slug =>
      [slug + '-poster.jpg', slug + '.mp4']).sort())
    assert.deepEqual(errors, [])
    results.push({ engine, viewport, name, watched, photos, replays, layouts, errors, warnings: [...warnings], requests: [...seen] })
  } catch (error) {
    await page.waitForTimeout(620).catch(() => {})
    await shot('failure').catch(() => {})
    console.error(name, errors, await page.evaluate(() => ({
      ...window.cutscenes, state: document.querySelector('#cinema').dataset.state,
      videoError: document.querySelector('#cinema video')?.error?.message
    })).catch(() => null))
    throw error
  } finally {
    await context.close()
  }
}
try {
  for (const name of (process.env.RUNS || 'clean,hook,marked,failure,skip,interrupted,slow,stall,compare,missing-prop').split(',')) await run(name)
} finally {
  await writeFile(capture + '/results.json', JSON.stringify(results, null, 2))
  await close()
}

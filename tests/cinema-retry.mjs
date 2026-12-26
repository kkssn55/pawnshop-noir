// Reproduce WebKit's fully buffered, stationary media clock without
// depending on a particular GStreamer version. Decode the real MP4 on
// retry. Only the first clock, buffer observation and a late reply are
// controlled. The game's recovery, watchdog and teardown are unmodified.
import assert from 'node:assert/strict'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'

const { engine, browser, base, close } = await harness()
try {
  const { outputFiles } = await bundle({ write:false, logLevel:'error', stdin:{
    resolveDir:process.cwd(), contents:"import { Cinema } from './src/ui/cinema.js'; window.Cinema=Cinema"
  }})
  for (const mode of ['resume','cancel','stuck']) {
    const page = await browser.newPage({ reducedMotion:'reduce', viewport:{width:390,height:844} })
    const { errors } = diagnostics(page)
    await page.route('**/rehearsal',route=>route.fulfill({contentType:'text/html',
      body:'<!doctype html><main id="game"><div id="board"></div><div hidden id="cinema"></div></main>'}))
    await page.goto(base+'rehearsal')
    await page.addScriptTag({content:outputFiles[0].text})
    await page.evaluate(mode => {
      const root = document.getElementById('cinema')
      const stats = window.stats = { requests:0, aborted:0, local:0, freed:0, poster:false, exits:0 }
      const state = new MutationObserver(() => {
        if (root.dataset.state === 'poster') stats.poster = true
      })
      state.observe(root,{attributes:true,attributeFilter:['data-state']})
      const get = window.fetch.bind(window)
      window.fetch = (url,options) => {
        stats.requests++
        if (mode === 'cancel') return new Promise((resolve,reject) => {
          options.signal.addEventListener('abort',() => { stats.aborted++; reject(options.signal.reason) },{once:true})
        })
        return get(url,options)
      }
      const release = URL.revokeObjectURL
      URL.revokeObjectURL = url => { stats.freed++; release.call(URL,url) }
      const cinema = new Cinema({ game:document.getElementById('game'), pick:(ko,en)=>en },
        { muted:true, pause(){} }, ()=>{})
      cinema.play('hook',()=>{ stats.exits++ })
      const video = root.querySelector('video')
      const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime')
      const local = () => video.src.startsWith('blob:')
      Object.defineProperties(video,{
        currentTime:{
          get:() => local() && mode === 'resume' ? time.get.call(video) : 1.25,
          set:value => time.set.call(video,value)
        },
        buffered:{ get:() => ({ length:1, start:()=>0, end:()=>video.duration }) }
      })
      video.addEventListener('loadedmetadata',() => { if (local()) stats.local++ })
      video.addEventListener('playing',() => {
        if (!local() || mode === 'stuck') video.dispatchEvent(new Event('waiting'))
      })
    },mode)
    await page.waitForFunction(()=>window.stats.requests>0,null,{timeout:6500})
    if (mode === 'resume') {
      await page.waitForFunction(()=>window.stats.local && document.querySelector('video')?.currentTime>1.6)
      assert.equal(await page.locator('#cinema').getAttribute('data-state'),'playing')
    }
    if (mode !== 'stuck') await page.locator('[data-action=skip-film]').click()
    await page.waitForFunction(()=>window.stats.exits>0,null,{timeout:9000})
    const stats = await page.evaluate(()=>window.stats)
    assert.deepEqual(stats,{ requests:1, aborted:Number(mode==='cancel'), local:Number(mode!=='cancel'),
      freed:Number(mode!=='cancel'), poster:mode==='stuck', exits:1 })
    assert.ok(await page.locator('#cinema').isHidden())
    assert.equal(await page.locator('video').count(),0)
    assert.deepEqual(errors,[])
    console.log('PASS',engine,mode,JSON.stringify(stats))
    await page.close()
  }
} finally { await close() }

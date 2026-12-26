// Render every localized cue over the paused native player. A real movie
// supplies the picture. No running GL scene or synthetic video clock.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'
import lines from '../src/subtitles.json' with { type:'json' }

const sizes = [[390,844],[394,652],[320,568],[320,480],[568,320],[652,394],[744,390],[844,390],
  [1280,720],[1024,768],[800,800],[660,600],[568,520],[375,422],[360,390],[812,375],
  [1024,632],[450,280],[690,480],[600,500],[532,427],[430,396]]
const { browser,base,engine,close } = await harness()
const folder = process.env.CAPTURE || 'test-results/film-layout-'+engine
const cues = Object.values(lines).flat()
let checked = 0
try {
  const { outputFiles } = await bundle({write:false,logLevel:'error',stdin:{
    resolveDir:process.cwd(),contents:"import {Cinema} from './src/ui/cinema.js'; window.Cinema=Cinema"
  }})
  await mkdir(folder,{recursive:true})
  for (const lang of ['ko','en']) {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const {errors} = diagnostics(page)
    await page.route('**/screen',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
      <html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
      <link rel="stylesheet" href="./style.css"><main id="game"><div id="surface">
      <div id="board"></div><section id="cinema" hidden></section></div></main></html>`}))
    await page.goto(base+'screen')
    await page.addScriptTag({content:outputFiles[0].text})
    await page.evaluate(lang=>{
      const hud = {game:document.querySelector('#game'),pick:(a,b)=>lang==='ko'?a:b}
      const cinema = new window.Cinema(hud,{muted:true,pause(){}},()=>{})
      cinema.play('arrested',()=>{})
    },lang)
    await page.locator('[data-action=hold-frame]').tap({timeout:9000})
    await page.locator('input[type=range]').fill('3.64')
    await page.waitForFunction(()=>!document.querySelector('video').seeking)
    for (const [width,height] of sizes) {
      await page.setViewportSize({width,height})
      const problems = await page.evaluate(async text=>{
        const sub = document.querySelector('.film-sub')
        sub.textContent = text.join(' ')
        await document.fonts.ready
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        const hit = (a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.6 &&
          Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.6
        const visible = a=>a.left>=-.6 && a.top>=-.6 && a.right<=innerWidth+.6 && a.bottom<=innerHeight+.6
        const controls = [...document.querySelectorAll('#cinema button,#cinema input')].map(el=>el.getBoundingClientRect())
        const bad = controls.filter((b,i)=>b.width<43.9 || b.height<43.9 ||
          !visible(b) || controls.slice(i+1).some(c=>hit(b,c)))
        for (const cue of text) {
          sub.textContent = cue
          const r = sub.getBoundingClientRect()
          if (!visible(r) || controls.some(b=>hit(r,b))) bad.push(cue)
        }
        return bad
      },cues.map(c=>c[lang]).sort((a,b)=>a.length-b.length))
      if (problems.length || process.env.CAPTURE) {
        await page.screenshot({path:folder+'/'+width+'x'+height+'-'+lang+'.jpg',quality:87})
      }
      assert.deepEqual(problems,[],width+'×'+height+' '+lang)
      checked += cues.length
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('PASS',engine,checked,'cue layouts')
} finally { await close() }

// Only the layout is isolated here. Use the shipped index and stylesheet
// and let the real HUD replace the launch copy, without loading a shop per
// viewport. Full playback is exercised separately by night.mjs.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { diagnostics, harness } from './setup.mjs'

const sizes=[[1280,720],[1920,1080],[1366,768],[1024,768],[768,640],[820,600],
  [1200,550],[960,540],[896,414],[844,390],[812,375],[780,360],[740,360],
  [667,375],[667,312],[640,360],[640,480],[568,320],[560,350],[512,320],[490,370],[469,351]]
const {outputFiles:[script]}=await build({
  stdin:{contents:"import {HUD} from './src/ui/hud.js';window.HUD=HUD",resolveDir:process.cwd()},
  bundle:true,write:false,format:'iife',target:'es2022'
})
const host=await harness()
const {CAPTURE='test-results/title-'+host.engine}=process.env
const rows=[],violations=[]
try {
  await mkdir(CAPTURE,{recursive:true})
  const page=await host.browser.newPage({locale:'ko-KR',viewport:{width:1280,height:720}})
  const {errors}=diagnostics(page)
  await page.route(/\/assets\/game\.min\.js/,r=>r.fulfill({contentType:'text/javascript',body:script.text}))
  await page.goto(host.base)
  await page.evaluate(()=>{ window.initial=document.getElementById('opening').innerHTML })
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    for(const lang of ['en','ko']){
      const reading=await page.evaluate(async lang=>{
        const {documentElement:doc}=document
        const shot=()=>document.querySelector('#opening h1').getBoundingClientRect()
        const hud=new window.HUD(lang)
        doc.lang=lang
        hud.game.removeAttribute('data-warming')
        hud.opening.innerHTML=window.initial
        const first=shot()
        hud.game.dataset.warming=''
        hud.game.dataset.dub=''
        hud.voice={available:true}
        hud.openScene()
        let block=document.querySelector('.title-block')
        for(const a of block.getAnimations({subtree:true})) a.finish()
        shot()
        await document.fonts.ready
        const last=shot()
        const button=block.querySelector('.primary'),rect=button.getBoundingClientRect()
        const title=block.querySelector('.chapter img').getBoundingClientRect()
        const text=block.querySelector('p').getBoundingClientRect()
        const copy=button.firstChild
        const range=new Range()
        range.selectNodeContents(copy)
        const lines=[...range.getClientRects()].filter(r=>r.width>0)
        const within=rect.bottom<=innerHeight-3 && title.top>=0 && rect.left>=3 &&
          text.bottom<=rect.top && text.left>=0 && Math.max(...lines.map(l=>l.right))<rect.right
        return {headingX:last.x,headingY:last.y,dx:last.x-first.x,dy:last.y-first.y,
          readHeight:text.height,buttonLines:lines.length,buttonH:rect.height,
          bottom:innerHeight-rect.bottom,within}
      },lang)
      const item={width,height,lang,...reading}
      rows.push(item)
      if (!reading.within || Math.abs(reading.dx)>.5 || Math.abs(reading.dy)>.5 || reading.buttonLines!==1)
        violations.push(item)
      if ([844,568,1280].includes(width) || violations.at(-1)===item)
        await page.screenshot({path:CAPTURE+'/'+width+'-'+height+'-'+lang+'.png'})
    }
  }
  await writeFile(CAPTURE+'/layout.json',JSON.stringify({rows,violations,errors},null,2))
  console.log(host.engine,rows.length,'layouts',violations.length,'issues')
  assert.deepEqual(errors,[])
  assert.deepEqual(violations,[])
} finally {await host.close()}

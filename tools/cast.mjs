// Export a contact sheet from the actual WebGL portrait regression run.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { harness, diagnostics } from '../tests/setup.mjs'

const source = process.env.CAPTURE || 'test-results/portraits'
const out = process.argv[2] || source+'/cast.jpg'
const target = JSON.parse(await readFile(join(source,'portraits.json'),'utf8'))
const name = { luca:'Luca', mara:'Mara', vito:'Vito', boss:'Owner' }
const views = ['source','front','quarter','side']
const caption = ['GLB 원형','게임 정면','왼쪽 회전','오른쪽 회전']
const cast = ['vito','boss','luca','mara']
const columns = []
for (const id of cast) {
  const row = target.rows.find(r=>r.id===id)
  const frames = []
  for (const view of views) {
    const data = await readFile(join(source,id+'-'+view+'.jpg'))
    frames.push(`<img src="data:image/jpeg;base64,${data.toString('base64')}">`)
  }
  columns.push(`<aside><small>0${cast.indexOf(id)+1}</small><b>${name[id]}</b><em>${row.name.slice(11,19)}</em></aside>${frames.join('')}`)
}
const {browser,close} = await harness()
try {
  const page = await browser.newPage({viewport:{width:1536,height:1610},deviceScaleFactor:1})
  const {errors} = diagnostics(page)
  await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8">
  <style>
   body{margin:0;padding:42px 50px 36px;background:#110f10;color:#f0e2c5;font:20px "Noto Sans CJK KR", sans-serif}
   header,footer{display:flex;align-items:center;justify-content:space-between}
   header{padding-bottom:16px;border-bottom:1px solid #59402d}
   h1{margin:0;font:44px Georgia,serif;letter-spacing:1px}
   small{color:#ca9c64;font:17px Georgia,serif;letter-spacing:3px}
   section{display:grid;grid-template-columns:125px repeat(4,1fr);gap:12px}
   img{display:block;width:100%}
   div{text-align:center;letter-spacing:2px;color:#efd3a9;padding-top:12px}
   aside{display:flex;flex-direction:column;justify-content:center}
   b{font:34px Georgia,serif;display:block;margin:12px 0}
   em{font:15px monospace;color:#a99282}
   footer{margin-top:23px;border-top:1px solid #59402d;padding:20px 0 0;font-size:17px;color:#cebaa5}
  </style>
  <header><h1>Pawnshop Noir &nbsp; / &nbsp; Chapter Zero</h1><small>TRIPO &nbsp; · &nbsp; CAST &nbsp; / &nbsp; 03.03</small></header>
  <section><span></span>${caption.map(t=>'<div>'+t+'</div>').join('')}${columns.join('')}</section>
  <footer><span>동일한 조명에서 촬영한 모델 원형과 게임 자세</span><span>${target.rows.every(r=>r.rgba)?'WebKit &nbsp; / &nbsp; iPhone RGBA':'Chromium'} &nbsp; · &nbsp; Three.js</span></footer>`)
  await page.evaluate(async ()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
  if (errors.length) throw Error(errors.join('\n'))
  await page.locator('body').screenshot({path:out, type:'jpeg',quality:96})
} finally {
  await close()
}

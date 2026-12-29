// Use two extracted web ZIPs at one origin with an immutable edge cache.
// Keep serving old objects at their old URLs, even when a browser evicts
// its local copy. Playwright routing would disable the local HTTP cache.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { serve } from '../tools/serve.mjs'
import { harness, diagnostics, skipCut } from './setup.mjs'

const { PREVIOUS_ROOT, GAME_ROOT, CAPTURE, IPHONE, DUB } = process.env
assert.ok(PREVIOUS_ROOT && GAME_ROOT, 'Use PREVIOUS_ROOT and GAME_ROOT for the previous and current web ZIPs')
const roots = { previous:PREVIOUS_ROOT, current:GAME_ROOT }
const servers = {}
const versions = {}
for (const [build,dir] of Object.entries(roots)) {
  servers[build] = serve(undefined, dir)
  const html = await readFile(resolve(dir,'index.html'),'utf8')
  versions[build] = html.match(/game\.min\.js\?v=([0-9.]+|hd-[a-f0-9]{20})"/)?.[1]
  assert.ok(versions[build])
}
assert.notEqual(versions.previous,versions.current)
const retakes = versions.current.startsWith('hd-')
const transfers = []
const edge = new Map()
let current = 'previous'
const server = createServer((req,res) => {
  const mutable = new URL(req.url,'http://localhost').pathname === '/'
  const build = edge.get(req.url) || current
  const visit = current
  const send = res.writeHead
  res.writeHead = function(code, headers) {
    if (!mutable && (code === 200 || code === 206)) edge.set(req.url,build)
    if (headers) {
      headers['Cache-Control'] = mutable ? 'no-store' : 'public, max-age=31536000, immutable'
      headers['X-Test-Build'] = build
    }
    transfers.push({visit,build,url:req.url,code,bytes:headers?.['Content-Length']})
    return send.call(this,code,headers)
  }
  servers[build].emit('request', req, res)
}).listen(0,'127.0.0.1')
await once(server,'listening')
process.env.GAME_URL = 'http://127.0.0.1:'+server.address().port+'/'
const { engine, browser, base, close } = await harness()
const out = CAPTURE || 'test-results/upgrade-'+engine
const mobile = !!IPHONE
try {
  await mkdir(out,{recursive:true})
  const viewport = mobile ? {width:844,height:390} : {width:1280,height:720}
  const page = await browser.newPage({locale:'ko-KR', viewport, isMobile:mobile, hasTouch:mobile, deviceScaleFactor:mobile?2:1})
  const { errors } = diagnostics(page)
  const hit = id => page.locator('[data-action="'+id+'"]').first()[mobile?'tap':'click']()
  const save = label => page.screenshot({path:out+'/'+current+'-'+label+'.jpg',quality:91,scale:'css'})
  const url = base+'?lots=watch,jewel_box,chalice'
  // Keep an old GLB, poster and clip warm even if only the gallery was opened.
  const old = ['models/luca.glb','models/mara.glb','cuts/luca.webp','cuts/luca.mp4','night-mara.webp']
  if (retakes) old.push('models/vito.glb','cuts/telephone.mp4','night-duel.webp')
  const read = () => page.evaluate(files => Promise.all(files.map(async file => {
    const r = await fetch('./assets/'+file,{cache:'force-cache'})
    if (!r.ok) throw Error(file)
    return {file,build:r.headers.get('X-Test-Build'),bytes:(await r.arrayBuffer()).byteLength}
  })),old)
  let control
  for (const build of ['previous','current']) {
    current = build
    await page.goto(url)
    await page.waitForSelector('[data-action=start]')
    await page.evaluate(()=>document.fonts.ready)
    await save('title')
    await hit('vault')
    for (const slot of retakes ? ['luca','mara','vito'] : ['luca','mara']) {
      if (slot!=='luca') await hit('later')
      await page.waitForSelector('.turntable[data-slot="'+slot+'"] #scene[data-exhibit="'+slot+'"]')
      await page.waitForTimeout(450)
      await save(slot)
    }
    await hit('close')
    if (build==='previous') {
      control = await read()
      assert.ok(control.every(r=>r.build==='previous'))
      await page.goto('about:blank')
    }
  }
  await hit('start')
  if (DUB) {
    await page.waitForFunction(() => {
      const v = document.querySelector('#cutscene[data-shot=luca] video')
      return v && v.currentTime>.05 && v.readyState>=2
    },null,{timeout:53000})
    await save('intro')
  }
  await skipCut(page,mobile)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false] #scene[data-models~="luca"][data-models~="watch"]')
  await page.waitForTimeout(800)
  await save('guest')
  const beforeControls = transfers.length
  const after = await read()
  const originChecks = transfers.slice(beforeControls).filter(r=>old.some(file=>r.url==='/assets/'+file)).length
  const keys = ['/style.css','/assets/game.min.js','/assets/lobby.webp','/assets/model-worker.js',
    '/assets/models/luca.glb','/assets/models/mara.glb']
  // The motion indices of Luca are unchanged by this particular reshoot.
  keys.push(retakes ? '/assets/models/vito.glb' : '/assets/detail/luca.js')
  if (DUB) keys.push('/assets/cuts/luca.mp4','/assets/cuts/luca.webp','/assets/cuts/telephone.mp4')
  const hits = keys.map(path => transfers.find(r=>r.build==='current' &&
    r.url===path+'?v='+versions.current && [200,206].includes(r.code)))
  await writeFile(out+'/report.json',JSON.stringify({engine,viewport,versions,control,after,originChecks,keys,hits,transfers,errors},null,2))
  assert.deepEqual(errors,[])
  // The old bytes must still be retrievable from the same browser profile.
  assert.deepEqual(after,control,'Old URLs must retain their previous bytes throughout the upgrade')
  for (const [i,key] of keys.entries()) assert.ok(hits[i],key)
  console.log(engine, versions, 'new URLs',keys.length,'controls',after.length,'from server',originChecks,'errors',errors)
} finally {
  await close()
  server.close()
}

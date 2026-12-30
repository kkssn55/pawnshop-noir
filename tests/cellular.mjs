// Simulate one shared downlink, including the worker's GLB requests.
// Browser route delays alone cannot reproduce bandwidth competition
// between fonts, scripts, textures and the foreground meshes in WebKit.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { devices } from 'playwright'
import { diagnostics, harness, skipCut } from './setup.mjs'
import { watchMedia } from './media-watch.mjs'
import { bundle } from '../tools/build.mjs'
import films from '../src/movies.json' with { type:'json' }

assert.ok(!process.env.GAME_URL, 'Use GAME_ROOT to select an extracted web ZIP')
const speed = Number(process.env.SPEED || 2.5)
const latency = Number(process.env.RTT || 160)
const wait = !!process.env.WAIT_REAL
const movies = !!process.env.MOVIES
const folder = process.env.CAPTURE || 'test-results/cellular-' + speed + (movies ? '-movies' : wait ? '-wait' : '')
await mkdir(folder, {recursive:true})
const { engine, browser, base, close } = await harness(process.env.BROWSER || 'webkit')
const prefix = '/pawnshop-noir/'
const streams = new Set(), models = [], transfers = []
const server = createServer(async (req, res) => {
  const path = new URL(req.url, base).pathname
  if (!path.startsWith(prefix)) return res.writeHead(404).end()
  if (path.endsWith('.glb')) models.push(path.split('/').pop())
  try {
    const range = path.endsWith('.mp4') && req.headers.range
    const source = await fetch(base + path.slice(prefix.length), range ? {headers:{Range:range}} : {})
    if (!source.ok) return res.writeHead(source.status).end()
    const compress = /\.(js|css|webmanifest|svg)$/.test(path) || path === prefix
    const body = Buffer.from(await source.arrayBuffer())
    const data = compress ? gzipSync(body) : body
    const headers = { 'Content-Type':source.headers.get('content-type'), 'Content-Length':data.length }
    if (compress) headers['Content-Encoding'] = 'gzip'
    if (path.endsWith('.mp4')) {
      for (const key of ['accept-ranges','content-range']) {
        if (source.headers.has(key)) headers[key] = source.headers.get(key)
      }
      transfers.push({name:path.split('/').pop(),range,bytes:data.length})
    }
    const stream = { res, data, pos:0 }
    const timer = setTimeout(() => {
      if (res.destroyed) return
      res.writeHead(source.status, headers)
      streams.add(stream)
    }, latency)
    res.on('close', () => {
      clearTimeout(timer)
      streams.delete(stream)
    })
  } catch { res.destroy() }
})
let last = performance.now()
const tick = setInterval(() => {
  const now = performance.now()
  const share = Math.floor(speed * 125 * Math.min(60, now-last) / Math.max(1, streams.size))
  last = now
  for (const stream of streams) {
    const { res, data, pos } = stream
    if (res.writableNeedDrain) continue
    res.write(data.subarray(pos, pos+share))
    stream.pos += share
    if (stream.pos >= data.length) {
      streams.delete(stream)
      res.end()
    }
  }
}, 15)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + prefix

async function openShop() {
  const page = await browser.newPage({
    ...devices['iPhone 15'], locale:'ko-KR', viewport:{width:652,height:394}
  })
  const { errors, warnings } = diagnostics(page)
  await page.addInitScript(() => {
    const times = window.timing = {}
    const ms = () => Math.round(performance.now())
    new MutationObserver(() => {
      const game = document.getElementById('game')
      if (game?.dataset.phase === 'opening' && document.querySelector('button[data-action=start]')) times.title ??= ms()
      if (game?.dataset.phase === 'intro' && game.getAttribute('aria-busy') === 'false') times.ready ??= ms()
      if (document.getElementById('scene')?.dataset.models === 'watch') times.live ??= ms()
    }).observe(document, { childList:true, subtree:true, attributes:true,
      attributeFilter:['data-phase','aria-busy','data-models'] })
    document.addEventListener('click', e => {
      if (e.target.closest('[data-action=start]')) times.start ??= ms()
    }, true)
    document.addEventListener('load', e => {
      if (e.target.id === 'arrival') times.image ??= ms()
    }, true)
  })
  const tap = id => page.locator('[data-action='+id+']:visible').first().tap()
  const shot = name => page.screenshot({path:folder+'/'+name+'.jpg', scale:'css', quality:92})
  await page.goto(url+'?lots=watch,jewel_box,chalice', {waitUntil:'commit'})
  await tap('start')
  await skipCut(page, true)
  await tap('approach')
  await skipCut(page, true)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  assert.equal(models[0], 'watch.glb')
  assert.ok(!models.includes('luca.glb'))
  const scene = page.locator('#scene')
  if (await scene.getAttribute('data-backdrop') === 'portrait') {
    await page.waitForFunction(() => {
      const img = document.getElementById('arrival')
      return !img.hidden && img.naturalWidth && img.offsetHeight
    })
  }
  await shot('ready')
  if (wait) {
    await page.waitForSelector('#scene[data-models="watch"]',{timeout:35000})
    await shot('live')
  }
  await tap('present')
  await page.waitForSelector('#game[data-phase=inspect] #patience')
  await tap('uv')
  await page.waitForSelector('.ultraviolet')
  await shot('inspect')
  const times = await page.evaluate(() => window.timing)
  const report = { engine, speed, latency, wait, times, slots:await scene.getAttribute('data-models'),
    requested:models, errors, warnings:[...warnings] }
  await writeFile(folder+'/results.json', JSON.stringify(report,null,2))
  console.log(report)
  assert.ok(times.image - times.start < 2200)
  assert.ok(times.ready - times.start < 12000)
  assert.deepEqual(errors, [])
}

// Test the player separately from startup. Five taps select five films.
// No dragging, sound changes or skipping once each MP4 has been requested.
async function playFilms() {
  const page = await browser.newPage({
    ...devices['iPhone 15'], locale:'ko-KR', viewport:{width:844,height:390}
  })
  const { errors, warnings } = diagnostics(page)
  await page.addInitScript(watchMedia)
  const { outputFiles } = await bundle({write:false,logLevel:'error',stdin:{
    resolveDir:process.cwd(),contents:"import { Cinema } from './src/ui/cinema.js'; window.Cinema=Cinema"
  }})
  await page.route('**/screen',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
    <html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="./style.css"><main id="game"><div id="surface">
    <div id="board"><button id="next">재생</button><div id="wire" hidden></div></div>
    <section id="cinema" hidden></section></div></main></html>`}))
  await page.goto(url+'screen')
  await page.addScriptTag({content:outputFiles[0].text})
  const ids = Object.keys(films)
  await page.evaluate(ids=>{
    const hud = { game:document.getElementById('game'), pick:(ko,en)=>ko }
    const player = new window.Cinema(hud,{muted:false,pause(){}},()=>{})
    document.getElementById('next').onclick = () => player.play(ids.shift(),()=>{})
  },ids)
  for (const id of ids) {
    await page.locator('#next').tap()
    await page.waitForSelector('#cinema[data-film="'+id+'"]')
    await page.waitForSelector('#cinema',{state:'hidden',timeout:30000})
  }
  const media = await page.evaluate(()=>window.films)
  const report = { engine, speed,latency,media,transfers,errors,warnings:[...warnings] }
  await writeFile(folder+'/results.json',JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
  assert.deepEqual(media.ended,ids)
  assert.deepEqual(media.posters,[])
  assert.deepEqual(errors,[])
}

try {
  if (movies) await playFilms()
  else await openShop()
} finally {
  clearInterval(tick)
  server.closeAllConnections()
  server.close()
  await close()
}

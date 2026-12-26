// Simulate one shared downlink, including the worker's GLB requests.
// Browser route delays alone cannot reproduce bandwidth competition
// between fonts, scripts, textures and the foreground meshes in WebKit.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { devices } from 'playwright'
import { diagnostics, harness } from './setup.mjs'

assert.ok(!process.env.GAME_URL, 'Use GAME_ROOT to select an extracted web ZIP')
const speed = Number(process.env.SPEED || 2.5)
const latency = Number(process.env.RTT || 160)
const wait = !!process.env.WAIT_REAL
const folder = process.env.CAPTURE || 'test-results/cellular-' + speed + (wait ? '-wait' : '')
await mkdir(folder, {recursive:true})
const { browser, base, close } = await harness('webkit')
const prefix = '/pawnshop-noir/'
const streams = new Set(), models = []
const server = createServer(async (req, res) => {
  const path = new URL(req.url, base).pathname
  if (!path.startsWith(prefix)) return res.writeHead(404).end()
  if (path.endsWith('.glb')) models.push(path.split('/').pop())
  try {
    const source = await fetch(base + path.slice(prefix.length))
    if (!source.ok) return res.writeHead(source.status).end()
    const compress = /\.(js|css|webmanifest|svg)$/.test(path) || path === prefix
    const body = Buffer.from(await source.arrayBuffer())
    const data = compress ? gzipSync(body) : body
    const headers = { 'Content-Type':source.headers.get('content-type'), 'Content-Length':data.length }
    if (compress) headers['Content-Encoding'] = 'gzip'
    const stream = { res, data, pos:0 }
    const timer = setTimeout(() => {
      if (res.destroyed) return
      res.writeHead(200, headers)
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
try {
  const page = await browser.newPage({
    ...devices['iPhone 15'], locale:'ko-KR', viewport:{width:394,height:652}
  })
  const { errors, warnings } = diagnostics(page)
  await page.addInitScript(() => {
    const times = window.timing = {}
    const ms = () => Math.round(performance.now())
    new MutationObserver(() => {
      const game = document.getElementById('game')
      if (game?.dataset.phase === 'opening' && document.querySelector('button[data-action=start]')) times.title ??= ms()
      if (game?.dataset.phase === 'intro' && game.getAttribute('aria-busy') === 'false') times.ready ??= ms()
      if (document.getElementById('scene')?.dataset.models === 'luca watch') times.live ??= ms()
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
  const url = 'http://127.0.0.1:' + server.address().port + prefix
  await page.goto(url+'?lots=watch,jewel_box,chalice', {waitUntil:'commit'})
  await tap('start')
  await tap('approach')
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  assert.deepEqual(models.slice(0,2).sort(), ['luca.glb','watch.glb'])
  const scene = page.locator('#scene')
  if (await scene.getAttribute('data-backdrop') === 'portrait') {
    await page.waitForFunction(() => {
      const img = document.getElementById('arrival')
      return !img.hidden && img.naturalWidth && img.offsetHeight
    })
  }
  await shot('ready')
  if (wait) {
    await page.waitForSelector('#scene[data-models="luca watch"]',{timeout:35000})
    await shot('live')
  }
  await tap('present')
  await page.waitForSelector('#game[data-phase=inspect] #patience')
  await tap('uv')
  await page.waitForSelector('.ultraviolet')
  await shot('inspect')
  const times = await page.evaluate(() => window.timing)
  const report = { speed, latency, wait, times, slots:await scene.getAttribute('data-models'),
    requested:models, errors, warnings:[...warnings] }
  await writeFile(folder+'/results.json', JSON.stringify(report,null,2))
  console.log(report)
  assert.ok(times.image - times.start < 2200)
  assert.ok(times.ready - times.start < 12000)
  assert.deepEqual(errors, [])
} finally {
  clearInterval(tick)
  server.closeAllConnections()
  server.close()
  await close()
}

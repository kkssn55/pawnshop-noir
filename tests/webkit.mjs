// Exercise the shipped bundle with the viewport left by the iPhone Safari bars.
// A GLB can have valid nodes and texture sizes while every sampler returns black.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { diagnostics, harness } from './setup.mjs'
import { pools } from '../src/game/catalog.js'

const { browser, base, close } = await harness('webkit')
const capture = process.env.CAPTURE || 'test-results/iphone'
await mkdir(capture, { recursive: true })
const portrait = { width: 394, height: 652 }
const landscape = { width: portrait.height, height: portrait.width }
const page = await browser.newPage({
  ...devices['iPhone 15'], viewport: portrait, locale: 'ko-KR', reducedMotion: 'reduce'
})
const { errors, warnings } = diagnostics(page)
const tap = selector => page.locator(selector).first().tap()
const action = name => tap('[data-action="' + name + '"]:visible')
const wait = selector => page.waitForSelector(selector)
const photo = (name, css = false) => page.screenshot({
  path: capture + '/' + name + '.png', scale: css ? 'css' : 'device'
})
page.setDefaultTimeout(22000)

// Model a silent failure of WebKit's decoded image → GPU transfer. This is
// deliberately confined to the test browser. Canvas art and raw pixels work.
await page.addInitScript(fault => {
  Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false })
  window.uploads = { black: 0, rgba: 0, bytes: 0 }
  const proto = WebGL2RenderingContext.prototype
  for (const key of ['texImage2D', 'texSubImage2D']) {
    const send = proto[key]
    proto[key] = function (...args) {
      const src = args.at(-1)
      if (fault && (src instanceof ImageBitmap || src instanceof HTMLImageElement)) {
        window.uploads.black++
        const canvas = document.createElement('canvas')
        canvas.width = src.width
        canvas.height = src.height
        canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height)
        args[args.length - 1] = canvas
      } else if (src instanceof Uint8Array && src.byteLength >= 512 * 512 * 4) {
        window.uploads.rgba++
        window.uploads.bytes += src.byteLength
      }
      return send.apply(this, args)
    }
  }
}, process.env.CLEAN_IMAGES !== '1')

async function colorCheck(png) {
  // Inspect the composited screenshot including the cached shop layer.
  return page.evaluate(async file => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + file
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    function samples(x, y, w, h, match) {
      const { data } = ctx.getImageData(x, y, w, h)
      let n = 0
      for (let i = 0; i < data.length; i += 4) if (match(data[i], data[i + 1], data[i + 2])) n++
      return n
    }
    return {
      fur: samples(121, 120, 105, 78, (r, g, b) => r > 104 && r > g + 22 && g > b + 10),
      brass: samples(291, 100, 152, 118, (r, g, b) => r > 113 && g > 73 && g > b + 45)
    }
  }, png.toString('base64'))
}

try {
  await page.goto(base + '?lots=watch,jewel_box,chalice')
  await action('start')
  await wait('#game[data-phase=intro][aria-busy=false]')
  const turned = await page.locator('#game').evaluate(el => el.classList.contains('turned'))
  for (const [i, choice] of ['buy', 'refuse', 'confront'].entries()) {
    const lot = pools[i][0]
    await wait('#scene[data-models~="' + lot.model + '"]')
    await action('approach')
    await action('present')
    await wait('#game[data-phase=inspect]')
    if (!i) await photo('inspect')
    await action('offer')
    await action('argue')
    await action('proceed')
    await tap('[data-choice="' + choice + '"]')
    await action('farewell')
    await action('next')
  }
  await wait('#cinema[data-film=teaser]')
  await action('skip-film')
  await page.waitForSelector('#cinema', { state: 'hidden' })
  await wait('#game[data-phase=secret]')
  await wait('#scene[data-models~="boss"][data-models~="scale"]')
  await action('talk')
  await action('start-balance')
  await wait('#balance[data-gaze=watching]')
  await photo('phone')
  await page.setViewportSize(landscape)
  await wait('#game:not(.turned)')
  await page.waitForFunction(() => document.getElementById('scene').width > document.getElementById('scene').height)
  await page.waitForFunction(() => document.querySelector('#balance[data-gaze=watching]') &&
    parseFloat(document.getElementById('turn-clock').textContent) > 1.2)
  await page.waitForTimeout(300)
  const color = await colorCheck(await photo('watching', true))
  await page.waitForFunction(() => document.querySelector('#balance[data-gaze=away]') &&
    parseFloat(document.getElementById('turn-clock').textContent) > 3)
  await photo('away', true)
  await tap('[data-good=fake_gem]')
  await action('drop')
  await wait('#balance[data-pieces~="fake_gem"]')
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const uploads = await page.evaluate(() => window.uploads)
  // The round and the clock of the deal share one line on every phone.
  const broken = []
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [568, 320], [652, 394]]) {
    await page.setViewportSize({ width, height })
    const fits = await page.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(resolve => requestAnimationFrame(resolve))
      const line = document.querySelector('.balance-title .overline'), label = line.querySelector('span')
      return label.offsetHeight < 2 * parseFloat(getComputedStyle(label).fontSize) && line.scrollWidth <= line.clientWidth
    })
    if (!fits) broken.push(width + 'x' + height)
  }
  const result = { turned, color, uploads, broken, errors, warnings: [...warnings] }
  await writeFile(capture + '/result.json', JSON.stringify(result, null, 2))
  console.log(result)
  // About 3700 and 1340. Without its reflections, the brass has 460 and looks black.
  assert.ok(color.fur > 2700 && color.brass > 950, 'Lost the boss’s fur, the brass texture or its reflections')
  assert.ok(uploads.rgba >= 27 && !uploads.black, 'Expected three RGBA maps on each visible scan')
  assert.deepEqual(broken, [], 'Round counter of the deal on two lines')
  assert.equal(turned, false, 'Fullscreen denial must leave a portrait page upright')
  assert.deepEqual(errors, [])
} finally {
  await close()
}

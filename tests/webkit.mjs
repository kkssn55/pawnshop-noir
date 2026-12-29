// Exercise the shipped bundle with the viewport left by the iPhone Safari bars.
// A GLB can have valid nodes and texture sizes while every sampler returns black.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { diagnostics, harness, skipCut } from './setup.mjs'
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
const tap = async selector => {
  await skipCut(page,true)
  await page.locator(selector).first().tap()
}
const action = name => tap('[data-action="' + name + '"]:visible')
const wait = selector => page.waitForSelector(selector)
const photo = (name, css = false) => page.screenshot({
  path: capture + '/' + name + '.png', scale: css ? 'css' : 'device'
})
page.setDefaultTimeout(280000)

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
      fur: samples(42, 65, 164, 147, (r, g, b) => r > 102 && r > g + 6 && g > b + 4),
      brass: samples(262, 122, 186, 154, (r, g, b) => r > 113 && g > 73 && g > b + 25)
    }
  }, png.toString('base64'))
}

try {
  // Old bookmarks should land on the crime story, with no demo shortcut.
  await page.goto(base + '?trace=live&demo=scales&lots=watch,jewel_box,chalice')
  assert.equal(await page.locator('[data-action=start-balance],#balance').count(),0)
  await wait('#orientation:visible')
  assert.ok(await page.locator('#game').evaluate(el => el.inert))
  await page.setViewportSize(landscape)
  await page.waitForSelector('#orientation', { state: 'hidden' })
  await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
  await action('start')
  await skipCut(page,true)
  await wait('#game[data-phase=intro][aria-busy=false]')
  const turned = await page.locator('#game').evaluate(el => el.classList.contains('turned'))
  let color
  const maps=[]
  for (const [i, choice] of ['buy', 'refuse', 'refuse'].entries()) {
    const lot = pools[i][0]
    await wait('#scene[data-models~="' + lot.model + '"]')
    await wait('#scene[data-backdrop=live][data-actor="'+lot.character+'"]')
    await action('approach')
    await action('present')
    await wait('#game[data-phase=inspect]')
    // Check both lit sides on the real object framebuffer. A valid GLB
    // alone doesn't prove the texture reached the driver or survived a spin.
    const flip = async () => {
      const previous=await page.evaluate(()=>pawnshop.counter.renderer.info.render.frame)
      await action('flip')
      await page.waitForFunction(n=>pawnshop.counter.renderer.info.render.frame>n &&
        pawnshop.counter.focus.visible && !document.getElementById('scene').hidden,previous)
    }
    await flip()
    await flip()
    await page.waitForFunction(n => window.uploads.rgba >= n,(i+1)*6)
    maps.push(await page.evaluate(()=>window.uploads.rgba))
    if (!i) {
      await photo('inspect')
      await page.waitForFunction(() => {
        const rect=document.getElementById('play').getBoundingClientRect()
        return rect.width>rect.height
      })
      await page.waitForTimeout(550)
      assert.ok(await page.locator('#scene:not([data-present])').isVisible())
      color = await colorCheck(await photo('luca', true))
      await page.setViewportSize(portrait)
      await wait('#orientation:visible')
      const frozen=await page.locator('#patience').textContent()
      await page.waitForTimeout(1500)
      assert.equal(await page.locator('#patience').textContent(),frozen)
      await page.setViewportSize(landscape)
      await wait('#game:not([inert]) #patience')
    }
    await action('offer')
    await action('proceed')
    await tap('[data-choice="' + choice + '"]')
    await action('farewell')
    await action('next')
    await skipCut(page,true)
    if(i!==2) {
      await wait('#wire:not([hidden])')
      await tap('[data-id="'+(i?'walk':'shut')+'"]')
      await action('move-on')
    }
  }
  await wait('#game[data-phase=midnight]')
  await photo('phone')
  await action('answer-phone')
  await action('silence')
  await skipCut(page,true)
  await wait('#cinema[data-film=marked]')
  await action('skip-film')
  await wait('#ending[data-ending=marked]')
  assert.equal(await page.locator('[data-action=start-balance]').count(),0)
  const uploads = await page.evaluate(() => window.uploads)
  const result = { live:true, turned, color, maps, uploads, errors, warnings: [...warnings] }
  await writeFile(capture + '/result.json', JSON.stringify(result, null, 2))
  console.log(result)
  assert.ok(color.fur > 900 && color.brass > 300, 'Lost Luca’s fur or watch texture')
  assert.ok(uploads.rgba >= 18 && !uploads.black, 'Expected three RGBA maps on each visible scan')
  assert.equal(turned, false, 'No synthetic rotation in the fallback')
  assert.deepEqual(errors, [])
} finally {
  await close()
}

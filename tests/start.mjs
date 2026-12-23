// The model decoder, an image or the 3D context can fail without a word after
// the start button. The counter must open all the same, with the models built
// in code where a scan is missing. Trouble that has passed must not cost the
// scans of the next visit.
import assert from 'node:assert/strict'
import { harness } from './setup.mjs'

const regular = await harness()
const { engine } = regular
// Hardened browsers, such as Edge with enhanced security, run without a JIT
// and have no WebAssembly at all.
const hardened = engine === 'chromium' && await harness(engine, undefined, ['--js-flags=--jitless'])

// Hold back the first models on their way to the decoder for "ms", or until
// the test calls release(). The worker that loads the files stays as it is.
function hold({ models = Infinity, ms }) {
  const Real = window.Worker
  const released = new Promise(resolve => { window.release = resolve })
  window.answers = 0
  window.Worker = class extends Real {
    constructor(url) {
      super(url)
      this.decoder = String(url).startsWith('blob:')
      this.addEventListener('message', () => { window.answers += this.decoder })
    }
    postMessage(...message) {
      if (!this.decoder || message[0].type === 'init' || models-- <= 0) super.postMessage(...message)
      else if (ms) setTimeout(() => super.postMessage(...message), ms)
      else released.then(() => super.postMessage(...message))
    }
  }
}
// The game counts the seconds that it waits for an answer. Stop that count, and
// it opens only if it did not have to wait. A slow machine cannot disturb this.
function noPatience() {
  const every = window.setInterval
  window.setInterval = (work, ms) => ms === 1000 ? 0 : every(work, ms)
}
// The first decoder worker cannot start, for example because memory is short.
function failOnce() {
  const Real = window.Worker
  let failed = false
  window.Worker = function (url) {
    if (failed || !String(url).startsWith('blob:')) return new Real(url)
    failed = true
    return new Real(URL.createObjectURL(new Blob(['throw new Error("No memory")'])))
  }
}
// Older Safari does not answer for an image that it fails to decode.
function mute({ images = Infinity }) {
  Object.defineProperty(navigator, 'vendor', { value: 'Apple Computer, Inc.' })
  const { decode } = HTMLImageElement.prototype
  HTMLImageElement.prototype.decode = function () {
    if (!this.src.startsWith('blob:') || images-- <= 0) return decode.call(this)
    return new Promise(() => {})
  }
}
// A phone takes the 3D context away behind the title. The start button is
// pressed before it comes back.
const loseContext = page => page.evaluate(() => new Promise(resolve => {
  const context = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context')
  context.loseContext()
  setTimeout(() => context.restoreContext(), 900)
  setTimeout(resolve, 100)
}))

const scans = 'luca watch'
// A failure that is reported is known at once.
const reported = [
  { name: 'nothing fails', first: scans, again: scans, clean: true },
  { name: 'worker blocked', policy: "worker-src 'self'", first: '', again: '' },
  { name: 'WebAssembly blocked', policy: "script-src 'self' 'unsafe-inline' blob:", first: '', again: '' },
  { name: 'reading blocked', policy: "connect-src 'self'", first: '', again: '' },
  { name: 'worker fails once', script: failOnce, first: '', again: scans },
  { name: '3D context lost', before: loseContext, first: scans, again: scans, clean: true },
  ...hardened ? [{ name: 'no WebAssembly', on: hardened, first: '', again: '' }] : []
]
// Only silence takes longer, and only the first time.
const silent = [
  { name: 'slow decoder', script: hold, value: { models: 2, ms: 4000 }, first: scans, again: scans },
  { name: 'late decoder', script: hold, value: { models: 2 }, first: '', release: 2, again: scans },
  { name: 'dead decoder', script: hold, value: {}, first: '', again: '' },
  { name: 'one image mute', script: mute, value: { images: 1 }, first: /^(luca|watch)$/, again: scans },
  { name: 'all images mute', script: mute, value: {}, first: /^(luca|watch)$/, again: scans }
]

async function run({ name, on = regular, script, value, policy, before, first, release, again, clean }, patient) {
  const { browser, base } = on
  const context = await browser.newContext({ viewport: { width: 1000, height: 640 }, locale: 'en-US' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  if (script) await page.addInitScript(script, value)
  if (!patient) await page.addInitScript(noPatience)
  if (policy) await page.route(url => url.pathname.endsWith('/'), async route => {
    const response = await route.fetch()
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } })
  })
  await page.goto(base + '?lots=watch,jewel_box,chalice')
  const open = async models => {
    await page.locator('[data-action=start]').waitFor()
    const seconds = await page.evaluate(() => new Promise(resolve => {
      const game = document.getElementById('game')
      const start = performance.now()
      document.querySelector('[data-action=start]').click()
      const look = () => {
        const seconds = (performance.now() - start) / 1000
        if (game.dataset.phase === 'intro' && game.getAttribute('aria-busy') === 'false') resolve(seconds)
        else if (seconds > 25) resolve(null)
        else setTimeout(look, 25)
      }
      look()
    }))
    assert.ok(seconds !== null, `${name}: the counter did not open`)
    const shown = await page.locator('#scene').getAttribute('data-models')
    if (models instanceof RegExp) assert.match(shown, models, name)
    else assert.equal(shown, models, name)
    return seconds.toFixed(1) + 's'
  }
  await before?.(page)
  let report = 'opened after ' + await open(first)
  // Play on with whatever is there.
  await page.locator('[data-action=approach]').first().click()
  await page.locator('[data-action=present]').click()
  await page.waitForSelector('#game[data-phase=inspect] #patience')
  if (release) {
    await page.evaluate(() => window.release())
    await page.waitForFunction(count => window.answers >= count, release)
  }
  await page.evaluate(noPatience)
  await page.locator('#menu').click()
  await page.locator('[data-action=confirm-restart]').click()
  await page.locator('[data-action=restart]').click()
  report += ', next visit after ' + await open(again)
  if (clean) assert.deepEqual(errors, [], name)
  console.log(engine, name.padEnd(20), report)
  await context.close()
}

try {
  await Promise.all([...silent.map(test => run(test, true)), (async () => { for (const test of reported) await run(test) })()])
  console.log(engine, 'counter opens whatever fails behind the start button PASS')
} finally {
  await regular.close()
  if (hardened) await hardened.close()
}

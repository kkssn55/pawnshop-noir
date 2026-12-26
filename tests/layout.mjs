// Touch targets on both sides of the Safari toolbar and on a short phone.
// Use the shipped interface. Only viewport dimensions are simulated.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { pools } from '../src/game/catalog.js'
import { harness, diagnostics } from './setup.mjs'

const capture = process.env.CAPTURE || 'test-results/layout'
await mkdir(capture, { recursive: true })
const { browser, base, close } = await harness('webkit')
const page = await browser.newPage({
  ...devices['iPhone 15'], reducedMotion: 'reduce', locale: process.env.LOCALE || 'en-US',
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1
})
await page.addInitScript(() => {
  Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false })
})
const { errors, warnings } = diagnostics(page)
const dimensions = [[390, 844], [394, 652], [320, 568], [652, 394], [844, 390]]
const report = [], failures = []
const tap = action => page.locator(`[data-action="${action}"]:visible`).first().tap()
const check = async (slot, width, height, mode) => {
  await page.setViewportSize({ width, height })
  const stats = await page.evaluate(async mode => {
    await document.fonts.ready
    for (let i = 0; i < 3; i++) await new Promise(resolve => requestAnimationFrame(resolve))
    const buttonRects = []
    const root = document.getElementById('game')
    const selector = mode === 'kit'
      ? '.probe,.sample,[data-action=put-away],.lights button'
      : '.bulletin,[data-action=offer],.lights button,.gestures button'
    for (const button of root.querySelectorAll(selector)) {
      const { x, y, width, height } = button.getBoundingClientRect()
      const top = document.elementFromPoint(x + width / 2, y + height / 2)
      const title = button.classList.contains('probe') ? 'probe-' + button.dataset.index : button.innerText
      buttonRects.push({ title, x, y, width, height, top: top?.dataset.action || top?.id,
        good: button.contains(top) && x >= -1 && y >= -1 && x + width <= innerWidth + 1 &&
          y + height <= innerHeight + 1 &&
          // A probe's thin leader deliberately points beyond its tappable area.
          (button.matches('.probe') || button.scrollWidth <= button.clientWidth + 3) })
    }
    const pins = buttonRects.filter(b => b.title.startsWith('probe-'))
    const spread = pins.every((a, i) => pins.slice(i + 1).every(b => Math.hypot(a.x - b.x, a.y - b.y) >= a.width - 1))
    return { controls: buttonRects.length, spread, pins, bad: buttonRects.filter(b => !b.good) }
  }, mode)
  const key = `${slot}-${width}-${height}-${mode}`
  report.push({ key, ...stats })
  const failed = stats.bad.length || !stats.spread || stats.controls !== (mode === 'kit' ? 11 : 9)
  if (failed) {
    console.error(key, stats.controls, stats.bad.map(b => b.title + '/' + b.top))
    failures.push(key)
  }
  if (failed || process.env.ALL_SHOTS || (width === 390 && mode === 'kit')) {
    await page.screenshot({ path: `${capture}/${key}.png`, scale: 'css' })
  }
}
try {
  for (let variant = 0; variant < 3; variant++) {
    const lineup = pools.map(pool => pool[variant].model)
    await page.goto(base + '?lots=' + lineup.join(','))
    await page.waitForSelector('#orientation', { state: 'hidden' })
    await tap('start')
    for (const [i, slot] of lineup.entries()) {
      await page.waitForSelector(`#scene[data-models~="${slot}"]`)
      await tap('approach')
      await tap('present')
      await page.waitForSelector('#game[data-phase=inspect]')
      for (const [w, h] of dimensions) await check(slot, w, h, 'claims')
      await tap('magnet')
      await page.waitForSelector('.probe[style]')
      for (const [w, h] of [...dimensions].reverse()) await check(slot, w, h, 'kit')
      console.log(slot, report.length, 'layouts')
      await tap('put-away')
      await tap('offer')
      await tap('proceed')
      await page.locator(`[data-choice="${i === 2 ? 'contract' : 'buy'}"]`).tap()
      await tap('farewell')
      if (i < lineup.length - 1) {
        await tap('next')
        await page.locator(`[data-id="${i?'walk':'shut'}"]`).tap()
        await tap('move-on')
      }
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(failures, [])
} finally {
  await writeFile(capture + '/results.json', JSON.stringify({ report, failures, errors, warnings: [...warnings] }, null, 2))
  await close()
}

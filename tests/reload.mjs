// WebKit rejects pending image.decode() on navigation even before
// pagehide. Reproduce it with real GLBs, then recover one cancelled
// decode on a document that stays open. Do not filter console messages.
import assert from 'node:assert/strict'
import { devices } from 'playwright'
import { diagnostics, harness } from './setup.mjs'

const { browser, base, close } = await harness('webkit')
const page = await browser.newPage({ ...devices['iPhone 15'], viewport: { width: 390, height: 844 } })
const { errors } = diagnostics(page)
try {
  await page.addInitScript(() => {
    window.decodes = 0
    const decode = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = function () {
      if (this.src.startsWith('blob:') && ++window.decodes === 2 && location.search.includes('interrupt')) {
        return Promise.reject(new DOMException('Interrupted image', 'EncodingError'))
      }
      return decode.call(this)
    }
  })
  const url = base + '?lots=watch,jewel_box,chalice'
  for (let i = 0; i < 5; i++) {
    await page.goto(url + '&pass=' + i)
    await page.waitForFunction(() => window.decodes >= 2)
  }
  await page.goto(url + '&interrupt')
  await page.waitForSelector('[data-action=start]')
  await page.locator('[data-action=start]').tap()
  await page.waitForSelector('#scene[data-models~="luca"][data-models~="watch"]')
  await page.waitForSelector('#scene[data-set=tripo]')
  // Three opening scans, three maps each, plus 27 three-map furnishings,
  // one single-map floor and the retried image decode.
  assert.equal(await page.evaluate(() => window.decodes), 9+27*3+1+1)
  assert.deepEqual(errors, [])
  console.log('WebKit repeated navigation and interrupted RGBA decode PASS')
} finally {
  await close()
}

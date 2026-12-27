// WebKit rejects pending image.decode() on navigation even before
// pagehide. Reproduce it with real GLBs, then recover one cancelled
// decode on a document that stays open. Do not filter console messages.
import assert from 'node:assert/strict'
import { devices } from 'playwright'
import { diagnostics, harness, skipCut } from './setup.mjs'

const { browser, base, close } = await harness('webkit')
const page = await browser.newPage({ ...devices['iPhone 15'], viewport: { width: 844, height: 390 } })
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
  await skipCut(page, true)
  await page.waitForSelector('#scene[data-models~="luca"][data-models~="watch"]')
  await page.waitForSelector('#scene[data-set=exposure]')
  // Touch devices fetch Luca, the watch and the two moving foreground
  // props. Each scan has three maps. Only the interrupted one retries.
  const decodes = await page.evaluate(() => window.decodes)
  assert.equal(decodes, 4 * 3 + 1)
  assert.equal(await page.locator('#game').getAttribute('data-quality'), 'standard')
  assert.deepEqual(errors, [])
  console.log('WebKit repeated navigation and interrupted RGBA decode PASS', decodes, 'attempts')
} finally {
  await close()
}

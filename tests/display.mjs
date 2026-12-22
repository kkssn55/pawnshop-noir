// Exercise the shipped UI without relying on a browser's native orientation lock.
import assert from 'node:assert/strict'
import { devices } from 'playwright'
import { diagnostics, harness } from './setup.mjs'

const { browser, base, close } = await harness()

async function phone(device, locale, installed = false) {
  const page = await browser.newPage({
    ...devices[device], locale, reducedMotion: 'reduce', deviceScaleFactor: 1
  })
  const { errors } = diagnostics(page)
  const ios = device.startsWith('iPhone')
  await page.addInitScript(({ installed, ios }) => {
    // Players who saw the previous two-second animation still need the new guide.
    localStorage.setItem('pawnshop.landscape-guide', 'seen')
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false })
    if (installed && ios) Object.defineProperty(navigator, 'standalone', { value: true })
    if (installed && !ios) {
      const original = window.matchMedia.bind(window)
      window.matchMedia = query => query.includes('display-mode: standalone') ? { matches: true } : original(query)
    }
  }, { installed, ios })
  await page.goto(base)
  const hint = page.locator('#orientation')
  const install = page.locator('.install-guide')
  const toggle = page.locator('#fullscreen')
  assert.match(await hint.innerText(), locale === 'ko-KR' ? /가로 화면/ : /landscape/)
  assert.equal(await install.isVisible(), !installed)
  if (!installed) {
    assert.match(await install.innerText(), ios ? /Safari/ : /Chrome/)
    assert.match(await install.innerText(), locale === 'ko-KR' ? /홈 화면에 추가/ : /Add to Home [Ss]creen/)
    assert.equal(await install.locator('img').evaluate(img => img.naturalWidth), 180)
  }
  for (const [width, height] of [[320, 568], [394, 652], [440, 360], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    const issues = await page.evaluate(() => {
      const nodes = document.querySelectorAll('#orientation, .install-guide, #fullscreen, .title-block h1, [data-action=start]')
      return [...nodes].filter(el => {
        const r = el.getBoundingClientRect()
        return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight ||
          el.scrollWidth > el.clientWidth + 1 || !el.contains(document.elementFromPoint(
            r.left + r.width / 2, r.top + r.height / 2))
      }).map(el => el.outerHTML)
    })
    assert.deepEqual(issues, [], device + ' ' + width + 'x' + height)
  }
  await toggle.tap()
  await page.waitForSelector('#game.turned')
  assert.equal(await hint.isVisible(), false)
  assert.equal(await install.isVisible(), false)
  await toggle.tap()
  await page.waitForSelector('#game:not(.turned)')
  await page.reload()
  assert.equal(await hint.isVisible(), false)
  assert.equal(await install.isVisible(), false)
  assert.deepEqual(errors, [])
  console.log(device, locale, installed ? 'installed' : 'browser', 'PASS')
  await page.close()
}

async function portraitFullscreen() {
  // Some browsers enter fullscreen on start but reject landscape lock.
  const page = await browser.newPage({ ...devices['Pixel 7'], locale: 'ko-KR', deviceScaleFactor: 1 })
  const { errors } = diagnostics(page)
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: true })
    Element.prototype.requestFullscreen = async function () {
      Object.defineProperty(document, 'fullscreenElement', { value: this })
      document.dispatchEvent(new Event('fullscreenchange'))
    }
    if (screen.orientation) screen.orientation.lock = async () => { throw new Error('Lock denied') }
  })
  await page.goto(base)
  await page.locator('[data-action=start]').tap()
  await page.waitForSelector('#game[data-screen=native]:not(.turned)')
  assert.equal(await page.locator('#orientation').isVisible(), false)
  assert.equal(await page.locator('.install-guide').isVisible(), false)
  await page.getByRole('button', { name: '가로 보기', exact: true }).tap()
  await page.waitForSelector('#game.turned')
  assert.deepEqual(errors, [])
  console.log('Portrait fullscreen, one tap to turn PASS')
  await page.close()
}

async function desktop() {
  const page = await browser.newPage({ viewport: { width: 800, height: 1080 } })
  const { errors } = diagnostics(page)
  // Touch-capable laptop with a mouse.
  await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { value: 10 }))
  await page.goto(base)
  assert.equal(await page.locator('#orientation').isVisible(), false)
  assert.equal(await page.evaluate(() => localStorage.getItem('pawnshop.play-guide')), null)
  await page.locator('[data-action=start]').click()
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  for (const [width, height] of [[800, 1080], [1280, 720], [768, 768]]) {
    await page.setViewportSize({ width, height })
    const rect = await page.locator('#scene').boundingBox()
    assert.ok(rect.width > rect.height && rect.width === width)
    assert.ok(Math.abs(rect.y * 2 + rect.height - height) < 1)
    assert.equal(await page.locator('#game.turned').count(), 0)
  }
  await page.locator('[data-action=approach]').first().click()
  await page.locator('[data-action=present]').click()
  await page.waitForSelector('#game[data-phase=inspect]')
  assert.deepEqual(errors, [])
  console.log('Desktop, tall and square windows PASS')
  await page.close()
}

try {
  await phone('iPhone 15', 'ko-KR')
  await phone('Pixel 7', 'en-US')
  await phone('iPhone 15', 'en-US', true)
  await phone('Pixel 7', 'ko-KR', true)
  await portraitFullscreen()
  await desktop()
} finally {
  await close()
}

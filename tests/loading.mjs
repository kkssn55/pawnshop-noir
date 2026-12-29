// Start with a fresh browser context on each pass. Time the title, then an
// immediate entrance or one after reading the opening for four seconds.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics, skipCut } from './setup.mjs'

const { engine, browser, base, close } = await harness()
const capture = process.env.CAPTURE || 'test-results/loading'
await mkdir(capture, { recursive: true })
const stats = []
const live = !!process.env.LIVE
const set = live ? 'tripo' : 'exposure'
try {
  for (const warmupMs of [0, 4000]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'en-US' })
    const page = await context.newPage()
    const { errors, warnings } = diagnostics(page)
    const requests = []
    context.on('request', r => {
      if (/^https?:|^file:/.test(r.url())) requests.push(r.url())
    })
    await page.addInitScript(() => {
      document.addEventListener('click', event => {
        if (event.target.closest('[data-action=start]')) window.began = performance.now()
      }, true)
    })
    const presented = async () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now())))))
    await page.goto(base + '?lots=watch,jewel_box,chalice'+(live?'&cast=live':''), { waitUntil: 'domcontentloaded' })
    const button = page.locator('[data-action=start]')
    await button.waitFor({ state: 'visible' })
    const titleMs = Math.round(await presented())
    if (warmupMs) await page.waitForTimeout(warmupMs)
    await button.click()
    await skipCut(page)
    await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
    await page.waitForSelector(live ? '#scene[data-models="luca watch"]' :
      '#scene[data-models="watch"][data-actor=luca][data-backdrop=prerender]')
    const counterMs = Math.round((await presented()) - await page.evaluate(() => window.began))
    await page.locator('[data-action=approach]').first().click()
    await skipCut(page)
    await page.locator('[data-action=present]').click()
    await page.waitForSelector('#game[data-phase=inspect] #patience')
    // The first inspection may precede a peripheral prop. Count the full
    // room separately, outside the timed start-to-interactive interval.
    await page.waitForSelector('#scene[data-set='+set+']')
    const first = new URL(base)
    assert.ok(requests.every(url => new URL(url).origin === first.origin))
    const offline = first.protocol === 'file:'
    const manifest = page.locator('link[rel=manifest]')
    assert.equal(await manifest.getAttribute('href'), offline ? null : './manifest.webmanifest')
    if (offline) assert.ok(requests.every(url=>!url.includes('manifest.webmanifest')))
    const models = requests.map(url => new URL(url).pathname)
      .filter(path => /\/assets\/(?:models\/.+\.glb|offline\/.+\.js)$/.test(path))
      .map(path => path.split('/').pop().split('.')[0])
    if (!offline) {
      const worker = requests.find(url => new URL(url).pathname.endsWith('/model-worker.js'))
      assert.equal(new URL(worker).searchParams.get('v'),'4.2.3')
    }
    assert.ok(!requests.some(url=>url.includes('/motion.js')))
    const ids = [...new Set(models)]
    assert.deepEqual(ids.filter(id => !id.startsWith('hd_')).sort(), live ? ['luca','watch'] : ['watch'])
    assert.equal(ids.filter(id => id.startsWith('hd_')).length,live ? 28 : 1)
    if (!live) assert.ok(ids.includes('hd_loupe_tools'))
    assert.equal(await page.locator('#scene').getAttribute('data-set'),set)
    assert.ok(requests.every(url => !url.includes('assets/video/')), 'No movie or poster at startup')
    if (!offline) assert.ok(requests.every(url => !url.includes('assets/offline')))
    assert.deepEqual(errors, [])
    const stat = { engine, offline, titleMs, warmupMs, counterMs, models, errors, warnings: [...warnings] }
    stats.push(stat)
    console.log({ titleMs, warmupMs, counterMs, scans:ids.length })
    await context.close()
  }
} finally {
  await writeFile(capture + '/results.json', JSON.stringify(stats, null, 2))
  await close()
}

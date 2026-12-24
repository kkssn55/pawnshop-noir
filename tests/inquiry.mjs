import assert from 'node:assert/strict'
import { devices } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'

const { browser, base, engine, close } = await harness(process.env.IPHONE ? 'webkit' : undefined)
const capture = process.env.CAPTURE || 'test-results/inquiry'
await mkdir(capture, { recursive: true })
const results = []
async function run(mobile) {
  const locale = mobile ? 'ko-KR' : 'en-US'
  const [width, height] = (process.env.VIEWPORT || (mobile ? '390x844' : '1280x720')).split('x').map(Number)
  const viewport = { width, height }
  const context = await browser.newContext({
    ...(mobile && engine === 'webkit' ? devices['iPhone 15'] : {}),
    viewport, locale, hasTouch: mobile, isMobile: mobile
  })
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  page.setDefaultTimeout(9300)
  await page.addInitScript(() => {
    const random = Math.random
    Math.random = () => window.testDraw ?? random()
    // Provide a known draw for just this decision, never for the model
    // loader, IDs, the choice of lots or the extra-stage gaze intervals.
    document.addEventListener('click', e => {
      if (e.target.closest('[data-choice=bluff]')) {
        window.testDraw = navigator.language.startsWith('ko') ? .999 : .001
        setTimeout(() => { delete window.testDraw }, 0)
      }
    }, true)
  })
  const mode = mobile ? 'touch' : 'mouse'
  const shot = async (label, ms = 520) => {
    if (process.env.SHOTS === '0' && label !== 'failure') return
    await page.waitForTimeout(ms)
    await page.screenshot({ path: `${capture}/${mode}-${label}.png`, scale: 'css' })
  }
  const choose = async (action, extra = '') => {
    const el = page.locator(`[data-action="${action}"]${extra}:visible`).first()
    if (mobile) await el.tap()
    else await el.click()
  }
  const text = selector => page.locator(selector).innerText()
  const inspect = () => page.waitForSelector('#game[data-phase=inspect]:not([data-tool])')
  const begin = async () => {
    await page.goto(base + '?lots=watch,jewel_box,chalice')
    await page.waitForSelector('#orientation', { state: 'hidden' })
    await choose('start')
    await choose('approach', '[data-index="0"]')
    await choose('present')
    await inspect()
  }
  const test = async (tool, index, marker = true, label = tool + index) => {
    await choose(tool)
    await choose('site', `.${marker ? 'probe' : 'sample'}[data-index="${index}"]`)
    await shot(label)
    await choose('apply-tool')
    await shot(label + '-contact', 430)
    await inspect()
    console.log(mode, tool, index, await text('#patience'))
  }
  try {
    await begin()
    await shot('inspection')
    await choose('claim', '[data-index="1"]')
    assert.equal(await page.locator('#dialogue .proof-step').count(),0)
    await shot('no-evidence')
    assert.equal(await page.locator('[data-action=call-out]').count(), 0)
    await choose('close')
    await choose('uv')
    await test('magnet', 2)
    assert.equal(await page.locator('[data-action=uv]').getAttribute('aria-pressed'), 'true')
    await test('acid', 0, false)
    assert.equal(await page.locator('.test-report').count(), 2)
    assert.equal(await text('#ask-price'), '$360')
    if (mobile && await page.locator('[data-action=dismiss-tip]').isVisible()) await choose('dismiss-tip')
    await choose('claim', '[data-index="1"]')
    await choose('choose-proof', '[data-proof=magnet]')
    const frozen = await page.locator('#patience').textContent()
    const snapshot = await text('#comparison')
    await choose('choose-proof', '[data-proof=acid]')
    assert.notEqual(await text('#comparison'), snapshot)
    await choose('choose-proof', '[data-proof=magnet]')
    await shot('pair')
    assert.equal(await text('#comparison'), snapshot)
    assert.equal(await page.locator('#patience').textContent(), frozen)
    assert.equal(await text('#overlay .sale-line b'), '$360')
    assert.equal(await page.locator('.test-report').count(), 2)
    assert.equal(await page.locator('.proofs [aria-pressed=true]').getAttribute('data-proof'), 'magnet')
    assert.equal(await page.locator('#overlay .examine').getAttribute('data-light'), 'lamp')
    assert.ok(await page.locator('#scrim').evaluate(e => !/blur/.test(getComputedStyle(e).backdropFilter)))
    await choose('call-out')
    await shot('admission', 730)
    assert.equal(await page.locator('[data-action=uv]').getAttribute('aria-pressed'),'true')
    assert.equal(await text('#ask-price'), '$210')
    assert.match(await text('#tip'), /\+\$100/)
    assert.equal(await page.locator('.statement:disabled').count(), 1)
    const before = parseInt(await text('#patience'))
    await choose('use-proof', '[data-proof=acid]')
    await choose('choose-claim', '[data-index="0"]')
    await choose('call-out')
    assert.equal(await text('#ask-price'), '$210')
    assert.ok(parseInt(await text('#patience')) <= before - 5)
    assert.equal(await page.locator('#rep .on').count(), 1)
    await shot('wrong')
    await choose('lamp')
    await page.locator('[data-clue=seconds]').waitFor({ state: 'visible' })
    await choose('discover', '[data-clue=seconds]')
    await shot('genuine')
    await choose('use-proof', '[data-proof=seconds]')
    await choose('choose-claim', '[data-index="0"]')
    await choose('call-out')
    assert.equal(await text('#ask-price'), '$180')
    await choose('offer')
    await choose('argue')
    await choose('proceed')
    await shot('offers')
    await choose('bluff')
    await shot('risk')
    await choose('back-offer')
    await choose('bluff')
    await choose('settle', '[data-choice=bluff]')
    await page.waitForSelector('#game[data-phase=receipt]')
    await shot('threat', 755)
    assert.equal(await text('#ledger h2'), mobile ? '허세 적발' : 'Bluff paid off')
    await shot('receipt', 1280)
    await choose('farewell')
    await choose('next')
    await choose('approach')
    await choose('present')
    await inspect()
    const then = parseInt(await text('#patience'))
    await test('acid', 0, true, 'damaged-box')
    assert.match(await text('.damaged'), /\$70/)
    assert.ok(parseInt(await text('#patience')) <= then - 20)
    await shot('damage')
    await choose('offer')
    await choose('argue')
    await choose('proceed')
    if (mobile) assert.match(await text('.fee-line'), /보스 적대도 1/)
    assert.equal(await page.locator('[data-action=bluff]').count(), 0)
    assert.deepEqual(errors, [])
    results.push({ engine, mode, viewport, errors, warnings: [...warnings] })
    console.log(mode, 'PASS')
  } catch (error) {
    console.log('Failure', errors)
    await shot('failure', 50)
    throw error
  } finally {
    await context.close()
  }
}

try {
  for (const mode of (process.env.RUNS || 'mouse,touch').split(',')) await run(mode === 'touch')
} finally {
  await close()
  await writeFile(capture + '/results.json', JSON.stringify(results, null, 2))
}

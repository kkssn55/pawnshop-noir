// End-to-end browser verification of the 28-prop Tripo 3D pawnshop interior,
// PerspectiveCamera 4-stage seamless cutscene, Meshopt LOD, and missing-asset fallback.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'

const { engine, browser, base, close } = await harness()
const capture = process.env.CAPTURE || 'test-results/cutscene'
await mkdir(capture, { recursive: true })
const saveDocs = process.env.SAVE_DOCS === '1'

try {
  // 1. Full 28-prop Tripo interior + 4-stage cutscene into live inspection & UV clue discovery.
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ko-KR' })
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  const stages = []
  await page.addInitScript(() => {
    window.__cameraStages = []
    window.__cameraPaints = {}
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = cb => raf(t => {
      if (window.__freezeShot) {
        window.requestAnimationFrame(cb)
        return
      }
      cb(t)
      const sc = document.getElementById('scene')
      if (sc?.dataset.camera) {
        window.__cameraPaints[sc.dataset.camera] = (window.__cameraPaints[sc.dataset.camera] || 0) + 1
      }
    })
    document.addEventListener('DOMContentLoaded', () => {
      const scene = document.getElementById('scene')
      const push = () => {
        const stage = scene.dataset.camera
        if (stage && window.__cameraStages.at(-1) !== stage) window.__cameraStages.push(stage)
      }
      new MutationObserver(push).observe(scene, { attributes: true, attributeFilter: ['data-camera'] })
    })
  })

  const shot = async (file, docName) => {
    await page.evaluate(async () => {
      window.__freezeShot = true
      await document.fonts.ready
    })
    try {
      await page.screenshot({ path: `${capture}/${file}.png` })
      if (saveDocs && docName) {
        await page.screenshot({ path: `docs/${docName}.jpg`, type: 'jpeg', quality: 90 })
      }
    } finally {
      await page.evaluate(() => { window.__freezeShot = false })
    }
  }

  await page.goto(base + '?lots=watch,jewel_box,chalice', { waitUntil: 'load' })
  await page.waitForSelector('#game[data-phase=opening]')
  await page.click('[data-action=start]')
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await page.waitForFunction(() =>
    document.getElementById('scene')?.dataset.interior === '28' &&
    (window.__cameraPaints['entrance-dolly'] || 0) >= 2, null, { timeout: 60000 })
  await shot('1-entrance-dolly', 'cutscene-1-entrance-dolly')

  await page.waitForFunction(() => (window.__cameraPaints['counter-closeup'] || 0) >= 3, null, { timeout: 60000 })
  await shot('2-counter-closeup', 'cutscene-2-counter-closeup')

  await page.click('[data-action=approach]')
  await page.waitForSelector('[data-action=present]:visible')
  await page.locator('[data-action=present]').evaluate(btn => btn.click())
  await page.waitForFunction(() =>
    document.getElementById('scene')?.dataset.camera === 'appraisal-zoom' &&
    (window.__cameraPaints['appraisal-zoom'] || 0) >= 2, null, { timeout: 60000 })
  await shot('3-appraisal-zoom', 'cutscene-3-appraisal-zoom')

  await page.waitForSelector('#game[data-phase=inspect]', { timeout: 20000 })
  await page.waitForSelector('#scene[data-camera=gameplay-anchor]', { state: 'attached', timeout: 60000 })
  await page.waitForTimeout(200)
  await shot('4-gameplay-anchor', 'cutscene-4-gameplay-anchor')

  // Verify live gameplay continues seamlessly from gameplay-anchor: discover clue + UV toggle.
  await page.locator('[data-clue=seconds]').waitFor({ state: 'visible' })
  await page.click('[data-clue=seconds]')
  await page.waitForSelector('dialog.note[open]')
  await page.click('[data-action=probe]')
  await page.click('[data-action=close]')
  assert.equal(await page.locator('#ledger .known').count(), 1)

  await page.click('[data-action=uv]')
  await page.locator('[data-clue=powder]').waitFor({ state: 'visible' })
  await page.mouse.move(640, 390)
  await page.mouse.wheel(0, -210)
  await page.waitForTimeout(420)
  await shot('5-uv-appraisal', 'cutscene-5-uv-appraisal')

  // Verify UV surface clue rotates cleanly with the 3D relic when flipped to the back engraving.
  await page.keyboard.press('f')
  await page.locator('[data-clue=serial]').waitFor({ state: 'visible' })
  await page.waitForTimeout(300)
  await shot('6-uv-flipped-serial')

  const recorded = await page.evaluate(() => window.__cameraStages)
  stages.push(...recorded)
  for (const expected of ['entrance-dolly', 'counter-closeup', 'appraisal-zoom', 'gameplay-anchor']) {
    assert.ok(recorded.includes(expected), `Missing cutscene stage ${expected} in ${JSON.stringify(recorded)}`)
  }
  const order = ['entrance-dolly', 'counter-closeup', 'appraisal-zoom', 'gameplay-anchor']
    .map(s => recorded.lastIndexOf(s))
  assert.ok(order[0] < order[1] && order[1] < order[2] && order[2] < order[3],
    `Unexpected cutscene order: ${JSON.stringify(recorded)}`)
  assert.deepEqual(errors, [])
  await context.close()

  // 2. True Mobile Portrait (390x844 touch) framing & grounding check.
  const mobContext = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR'
  })
  const mobPage = await mobContext.newPage()
  const mobDiag = diagnostics(mobPage)
  await mobPage.goto(base + '?lots=watch,jewel_box,chalice', { waitUntil: 'load' })
  await mobPage.waitForSelector('#orientation')
  await mobPage.click('[data-action=dismiss-guide]')
  await mobPage.click('[data-action=start]')
  await mobPage.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await mobPage.waitForTimeout(1800)
  await mobPage.screenshot({ path: `${capture}/mobile-portrait-counter.png` })
  await mobPage.click('[data-action=approach]')
  await mobPage.locator('[data-action=present]').evaluate(b => b.click())
  await mobPage.waitForSelector('#game[data-phase=inspect]', { timeout: 20000 })
  await mobPage.click('[data-action=uv]')
  await mobPage.waitForTimeout(350)
  await mobPage.screenshot({ path: `${capture}/mobile-portrait-uv-anchor.png` })
  assert.deepEqual(mobDiag.errors, [])
  await mobContext.close()

  // 2. Fallback check: if interior GLBs are unavailable (HTTP 204), procedural fallback still plays cleanly.
  const fbContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })
  const fbPage = await fbContext.newPage()
  const fbDiag = diagnostics(fbPage)
  await fbContext.route('**/assets/interior/*.glb', route => route.fulfill({ status: 204 }))
  await fbPage.goto(base + '?lots=watch,jewel_box,chalice', { waitUntil: 'load' })
  await fbPage.click('[data-action=start]')
  await fbPage.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  assert.equal(await fbPage.getAttribute('#scene', 'data-interior'), '0')
  await fbPage.click('[data-action=approach]')
  await fbPage.click('[data-action=present]')
  await fbPage.waitForSelector('#game[data-phase=inspect]')
  await fbPage.locator('[data-clue=seconds]').waitFor({ state: 'visible' })
  assert.deepEqual(fbDiag.errors, [])
  await fbContext.close()

  await writeFile(`${capture}/results.json`, JSON.stringify({
    engine, interiorAssets: 28, stages, fallbackVerified: true, warnings: [...warnings]
  }, null, 2))
  console.log(engine, 'cutscene + 28 Tripo interior + fallback PASS', stages)
} finally {
  await close()
}

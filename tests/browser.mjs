import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { chromium, webkit, firefox } from 'playwright'
import { serve } from '../tools/serve.mjs'
import { fixture } from './fixture.mjs'

const engine = process.env.BROWSER || 'chromium'
const driver = { chromium, firefox, webkit }[engine]
const server = serve().listen(0, '127.0.0.1')
await once(server, 'listening')
const base = process.env.GAME_URL || 'http://127.0.0.1:' + server.address().port + '/'
const capture = process.env.CAPTURE || 'test-results/' + engine
await mkdir(capture, { recursive: true })
const browser = await driver.launch({
  executablePath: process.env.BROWSER_BIN ||
    (engine === 'chromium' && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : driver.executablePath()),
  headless: process.env.HEADLESS !== 'false',
  args: engine === 'chromium' ? ['--enable-unsafe-swiftshader'] : []
})
const results = []
const failures = []

async function run(name, { mobile, models, broken, choices, ending, slow = false }) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1366, height: 820 }
  const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile && engine !== 'firefox' })
  const errors = []
  const warnings = []
  const loaded = new Set()
  const page = await context.newPage()
  page.setDefaultTimeout(21000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.type() === 'warning') warnings.push(message.text())
  })
  // Count real node starts. Leave the native graph and sound output intact.
  await page.addInitScript(() => {
    window.audioStarts = { notes: 0, buffers: 0 }
    for (const [Node, key] of [[OscillatorNode, 'notes'], [AudioBufferSourceNode, 'buffers']]) {
      const start = Node.prototype.start
      Node.prototype.start = function (...args) {
        window.audioStarts[key]++
        return start.apply(this, args)
      }
    }
  })
  const audio = () => page.evaluate(() => window.audioStarts)
  if (broken) {
    const invalid = fixture()
    invalid.writeUInt32LE(42, 8)
    await context.route('**/models/*.glb', route => {
      const slot = route.request().url().split('/').at(-1)
      if (slot === 'item_1.glb') return route.fulfill({ status: 404, body: 'Not found' })
      if (slot === 'cat_2.glb') return route.fulfill({ contentType: 'text/html', body: '<html></html>' })
      return route.fulfill({ contentType: 'model/gltf-binary', body: invalid })
    })
  }
  if (models && !base.startsWith("file:")) {
    const glb = fixture()
    await context.route('**/models/*.glb', route => route.fulfill({
      contentType: 'model/gltf-binary', body: route.request().url().endsWith('/scale.glb') ? fixture(true) : glb
    }))
  }

  const one = selector => page.locator(selector).first()
  const action = value => `[data-action="${value}"]:visible`
  const press = async selector => {
    const el = one(selector)
    await el.waitFor({ state: 'visible' })
    if (mobile) await el.tap()
    else await el.click()
  }
  const click = key => press(action(key))
  const phase = value => page.waitForSelector(`#game[data-phase="${value}"]`)
  const checkViewport = async () => {
    const { viewport, buffer } = await page.evaluate(() => {
      const gl = document.getElementById('scene').getContext('webgl2')
      return {
        viewport: Array.from(gl.getParameter(gl.VIEWPORT)),
        buffer: [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight]
      }
    })
    assert.deepEqual(viewport, buffer, 'WebGL viewport must match the drawing buffer')
  }
  const snap = async title => {
    await page.waitForTimeout(335)
    await checkViewport()
    const overflow = await page.evaluate(() => [...document.querySelectorAll('button')].filter(el => {
      if (el.closest('[hidden]') || el.offsetWidth === 0) return false
      const r = el.getBoundingClientRect()
      return r.left < -1 || r.right > innerWidth + 1
    }).map(el => el.textContent.trim()))
    assert.deepEqual(overflow, [], 'Offscreen buttons: ' + overflow.join(', '))
    await page.screenshot({ path: `${capture}/${name}-${title}.png` })
  }
  const note = i => press(`[data-action="note"][data-index="${i}"]`)
  const marker = id => `[data-clue="${id}"]`
  const loadSlots = async slots => {
    if (broken) assert.equal(await one('#scene').getAttribute('data-models'), '')
    if (!models) return
    for (const slot of slots) {
      await page.waitForSelector(`#scene[data-models~="${slot}"]`)
      loaded.add(slot)
    }
  }
  const collect = async id => {
    await press(marker(id))
    await one(marker(id)).waitFor({ state: 'hidden' })
    if (slow) {
      // Leave time for both the note and the customer’s reply, then ask
      // the optional follow-up. This measures a reading-paced run only.
      await page.waitForTimeout(7700)
      await click('ask')
      await page.waitForTimeout(5800)
    }
  }
  const rotateTo = async index => {
    await note(index)
    await click('focus')
  }
  const startTime = Date.now()
  const log = text => console.log(`[${name}] ${text} (${Math.round((Date.now() - startTime) / 100) / 10}s)`)
  try {
    await page.goto(base, { waitUntil: 'load' })
    assert.equal(await one('#unsupported').isVisible(), false, 'WebGL 2 is required')
    await phase('inspect')
    await page.evaluate(() => document.fonts.ready)
    await loadSlots(['cat_1', 'item_1'])
    await snap('01-arrival')
    await click('offer')
    assert.ok(await one('#tip').isVisible(), 'early offers should instead give a hint')
    const wood = await audio()
    assert.ok(wood.notes >= 2 && wood.buffers >= 3, 'counter impact and rain after first input')
    await click('sound')
    assert.deepEqual(await audio(), wood, 'muting emits no sound')
    assert.equal(await one('#sound').getAttribute('aria-pressed'), 'false')
    await click('sound')
    assert.ok((await audio()).buffers >= wood.buffers + 2, 'switch click on unmute')
    await click('menu')
    await click('en')
    assert.equal(await one('html').getAttribute('lang'), 'en')
    await snap('controls')
    if (!models) await click('ko')
    await click('close')
    await click('ask')
    log('arrival and settings')
    if (slow) await page.waitForTimeout(8300)

    if (mobile && engine === 'chromium') {
      // Physical touch events exercise pointer capture, drag and two-finger zoom.
      const cdp = await context.newCDPSession(page)
      const dispatch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const touch = (x, id) => ({ x, y: 454, id, force: 0.8 })
      await dispatch('touchStart', [touch(122, 1), touch(253, 2)])
      await dispatch('touchMove', [touch(86, 1), touch(301, 2)])
      await dispatch('touchEnd', [])
      await snap('pinch')
      await click('reset-view')
      await dispatch('touchStart', [touch(108, 1)])
      for (const x of [120, 159, 208, 268]) await dispatch('touchMove', [touch(x, 1)])
      await dispatch('touchEnd', [])
    } else if (!mobile) {
      await page.mouse.move(580, 465)
      await page.mouse.wheel(0, -269)
      await page.waitForTimeout(200)
      await snap('zoom')
      await click('reset-view')
      await page.mouse.move(548, 465)
      await page.mouse.down()
      await page.mouse.move(893, 467, { steps: 5 })
      await checkViewport()
      await page.mouse.up()
    } else await click('flip')

    await one(marker('crack')).waitFor()
    assert.ok(!(await one(marker('serial')).isVisible()))
    await collect('crack')
    await click('uv')
    await one(marker('serial')).waitFor()
    await snap('01-uv')
    await collect('serial')
    await note(1)
    await click('close')
    await click('offer')
    await click('close')
    assert.equal(await page.locator('#ledger .known').count(), 2)

    async function settle(index) {
      await click('offer')
      await phase('offer')
      const cash = await one('#funds strong').innerText()
      assert.equal((await one('.offer .totals').innerText()).trim(), cash)
      if (index === 2) assert.equal(await one('.offer-btn small').isVisible(), Number(cash.replace(/[$,]/g, '')) <= 1100)
      await snap('0' + (index + 1) + '-offer')
      if (slow) await page.waitForTimeout(6650)
      const notes = (await audio()).notes
      await press(`[data-choice="${choices[index]}"]`)
      await phase('receipt')
      if (!['refuse', 'confront'].includes(choices[index])) {
        assert.ok((await audio()).notes >= notes + 8, 'coins for a purchase')
      }
      assert.equal(await page.locator('#ledger .known').count(), 0)
      await snap('0' + (index + 1) + '-settled')
      if (slow) await page.waitForTimeout(5650)
      await click('next')
      log('settled ' + choices[index])
    }
    await settle(0)
    await phase('inspect')
    await loadSlots(['cat_2', 'item_2'])
    await snap('02-arrival')
    await click('ask')
    if (slow) await page.waitForTimeout(8100)
    await collect('lock')
    await rotateTo(1)
    await one(marker('crest')).waitFor()
    await snap('02-crest')
    await collect('crest')
    if (mobile) await page.setViewportSize({ width: 844, height: 390 })
    await rotateTo(2)
    await one(marker('stolen')).waitFor()
    await snap('02-stolen')
    await collect('stolen')
    await settle(1)
    if (mobile) await page.setViewportSize(viewport)

    await phase('inspect')
    await loadSlots(['cat_3', 'item_3'])
    await snap('03-arrival')
    await click('ask')
    if (slow) await page.waitForTimeout(7900)
    if (!mobile && !models) {
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
    } else await rotateTo(0)
    await collect('vault')
    await click('reset-view')
    await click('uv')
    await one(marker('blood')).waitFor()
    await snap('03-blood')
    await collect('blood')
    await click('flip')
    await collect('time')
    await settle(2)
    await phase('ending')
    await page.waitForSelector('#ending[data-ending="' + ending + '"]')
    assert.match(await one('#ending').innerText(), /To be continued in Chapter 1\.\.\./i)
    if (slow) await page.waitForTimeout(6800)
    const duration = Math.round((Date.now() - startTime) / 1000)
    await page.waitForTimeout(350)
    await snap('ending')
    await click('secret')
    await phase('secret')
    await loadSlots(['scale'])
    await snap('scale-ready')
    assert.equal(await page.locator('.teaser').count(), 0)
    await click('start-balance')
    assert.equal(await one(action('undo')).isDisabled(), true)
    assert.equal(await one(action('clear')).isDisabled(), true)
    await click('menu')
    const clock = await one('#remaining').innerText()
    await page.waitForTimeout(1320)
    assert.equal(await one('#remaining').innerText(), clock)
    await click('close')
    if (mobile && process.env.REAL_TIMEOUT) {
      await page.waitForSelector('.result[open]', { timeout: 68000 })
      assert.equal(await page.locator('.teaser').count(), 0)
      await snap('timeout')
      await click('retry')
      log('timeout and retry')
    }
    await press('[data-weight="2"]')
    assert.equal(await one(action('undo')).isDisabled(), false)
    await click('undo')
    assert.equal(await one('#grams').innerText(), '0 g')
    await press('[data-weight="5"]')
    await click('clear')
    assert.equal(await one('#grams').innerText(), '0 g')
    // Use only the scale feedback available to the player to find each weight.
    for (let round = 1; round <= 3; round++) {
      assert.equal(await one('#round').innerText(), String(round))
      let steps = 0
      for (const weight of [10, 5, 2, 1]) {
        while (/왼쪽|Left side/.test(await one('#balance-message').innerText())) {
          await press('[data-weight="' + weight + '"]')
          assert.ok(++steps <= 18)
        }
        if (!/오른쪽|Right side/.test(await one('#balance-message').innerText())) break
        await click('undo')
      }
      if (round === 1) await snap('balance')
      if (round < 3) await page.waitForFunction(n => document.getElementById('round').textContent === String(n + 1), round)
    }
    await page.getByText('Scales of the Swindler — Coming to Steam', { exact: true }).waitFor()
    await page.waitForTimeout(310)
    await snap('teaser')
    await click('leave')
    await phase('ending')
    await click('restart')
    await phase('inspect')
    assert.equal(await one('#funds strong').innerText(), '$1,200')
    assert.equal(await page.locator('#ledger .known').count(), 0)
    await click('menu')
    await click('confirm-restart')
    await click('restart')
    await phase('inspect')
    if (models) assert.equal(loaded.size, 7)
    assert.deepEqual(errors, [])
    log(ending + ', secret completed, restart OK')
    results.push({ engine, name, ending, duration, paced: slow, choices, models: [...loaded],
      secret: 'won', timedOutAndRetried: !!(mobile && process.env.REAL_TIMEOUT), audio: await audio(), errors, warnings })
  } catch (error) {
    console.error(name, error, errors)
    failures.push(name)
    await snap('failure').catch(() => {})
  } finally {
    await context.close()
  }
}

const runs = {
  desktop: { mobile: false, choices: ['cut', 'refuse', 'confront'], ending: 'trust', slow: !!process.env.PACED },
  fallback: { mobile: false, broken: true, choices: ['refuse', 'cut', 'blind'], ending: 'traitor' },
  mobile: { mobile: true, choices: ['buy', 'cut', 'blind'], ending: 'bankrupt' },
  glb: { mobile: false, models: true, choices: ['refuse', 'buy', 'confront'], ending: 'traitor' }
}

try {
  for (const name of (process.env.RUNS || 'desktop,mobile,glb').split(',')) await run(name, runs[name])
} finally {
  await browser.close()
  server.close()
  await writeFile(capture + '/results.json', JSON.stringify({ results, failures }, null, 2))
}
assert.deepEqual(failures, [])

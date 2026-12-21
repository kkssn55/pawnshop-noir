import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { harness, diagnostics } from './setup.mjs'
import { pools } from '../src/game/catalog.js'
import { fixture } from './fixture.mjs'

const { engine, browser, base, close } = await harness(process.env.IPHONE ? 'webkit' : undefined)
const capture = process.env.CAPTURE || 'test-results/' + engine
await mkdir(capture, { recursive: true })
const results = [], failures = []
const trust = ['cut', 'refuse', 'confront']
const lots = [
  [
    ['seconds', 'powder', 'crack', 'serial'],
    ['lock', 'crest', 'port', 'wax', 'stolen'],
    ['blood', 'time', 'fiber', 'sign', 'brine', 'vault']
  ], [
    ['glass', 'wick', 'lamp_oil', 'rota'],
    ['plate', 'cord', 'blade_dye', 'blade_crown', 'manifest'],
    ['monogram', 'ring_blood', 'ring_dye', 'pass', 'jade', 'glove']
  ], [
    ['lens', 'flash', 'film', 'bulb'],
    ['label', 'lot', 'violet', 'bottle_dye', 'stopper'],
    ['ruby_seal', 'cord_end', 'silk_cut', 'ball_time', 'rouge', 'pass_dye']
  ]
]
const runs = {
  desktop: { choices: trust, ending: 'trust' },
  mobile: { mobile: true, locale: 'ko-KR', choices: ['buy', 'cut', 'blind'], ending: 'bankrupt' },
  second: { variant: 1, choices: ['refuse', 'buy', 'confront'], ending: 'traitor' },
  third: { variant: 2, choices: trust, ending: 'trust', locale: 'ko-KR' },
  touch2: { mobile: true, locale: 'en-US', variant: 1, choices: trust, ending: 'trust' },
  touch3: { mobile: true, locale: 'ko-KR', variant: 2, choices: trust, ending: 'trust' },
  early: { early: true, choices: ['buy', 'refuse', 'confront'], ending: 'traitor', locale: 'fr-FR' },
  expiry: { expire: true, choices: ['refuse', 'refuse', 'blind'], ending: 'bankrupt' },
  fallback: { models: 'absent', choices: trust, ending: 'trust' },
  fallback2: { models: 'absent', variant: 1, choices: trust, ending: 'trust' },
  fallback3: { models: 'absent', variant: 2, choices: trust, ending: 'trust' },
  glb: { models: 'custom', choices: trust, ending: 'trust' },
  legacy: { models: 'legacy', choices: trust, ending: 'trust' }
}

async function run(name, { mobile = false, variant = 0, choices, ending, locale = 'en-US', models = 'drive', early, expire }) {
  const [width, height] = (process.env.VIEWPORT || (mobile ? '390x844' : '1280x760')).split('x').map(Number)
  const viewport = { width, height }
  const ko = locale.startsWith('ko')
  const paced = !!process.env.PACED
  const shots = process.env.SHOTS !== '0'
  const iphone = mobile && !!process.env.IPHONE
  const context = await browser.newContext({
    ...(iphone ? devices['iPhone 15'] : {}), viewport, locale, hasTouch: mobile, isMobile: mobile && engine !== 'firefox'
  })
  if (iphone) await context.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false })
  })
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  const loaded = new Set(), timing = []
  const lineup = pools.map(list => list[variant])
  const url = base + '?lots=' + lineup.map(c => c.model).join(',')
  page.setDefaultTimeout(18000)
  const start = performance.now()
  let measured, mainTime, duration, readMs = 0
  const elapsed = () => Number(((performance.now() - (measured ?? start)) / 1000).toFixed(2))
  const log = (...txt) => console.log(engine, name, elapsed() + 's', ...txt)
  const one = selector => page.locator(selector).first()
  const press = async selector => {
    const el = one(selector)
    if (mobile) await el.tap()
    else await el.click()
  }
  const click = action => press(`[data-action="${action}"]:visible`)
  const phase = value => page.waitForSelector(`#game[data-phase="${value}"]`)
  const key = name => page.keyboard.press(name)
  const time = ms => page.waitForTimeout(ms)
  const read = async (...selectors) => {
    if (!paced) return
    const copy = (await Promise.all(selectors.map(s => page.locator(s).allInnerTexts()))).flat().join(' ').trim()
    const units = ko ? Array.from(copy).length : copy.split(/\s+/).length
    const ms = Math.round(60000 * units / (ko ? 560 : 230))
    readMs += ms
    await time(ms)
  }
  const shot = async (title, force = false) => {
    if (!shots && !force) return
    await page.evaluate(() => document.fonts.ready)
    await time(title === 'title' ? 950 : 295)
    await page.screenshot({ path: `${capture}/${name}-${title}.png` })
    const doc = { title: 'opening', 'counter-watch': 'counter', away: 'after-hours', crest: 'uv' }[title]
    if (process.env.DOCS && doc && name === 'desktop') {
      await page.screenshot({ path: `docs/${doc}.jpg`, type: 'jpeg', quality: 90 })
    }
  }
  const checkView = async () => {
    const { viewport, buffer, offscreen } = await page.evaluate(() => {
      const gl = document.getElementById('scene').getContext('webgl2')
      const offscreen = [...document.querySelectorAll('#board button')].filter(el => {
        if (el.offsetWidth === 0 || el.closest('[hidden]') || el.closest('[inert]')) return false
        const r = el.getBoundingClientRect()
        return r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2
      }).map(el => el.textContent.trim() || el.id)
      return { viewport: Array.from(gl.getParameter(gl.VIEWPORT)), buffer: [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight], offscreen }
    })
    assert.deepEqual(viewport, buffer)
    assert.deepEqual(offscreen, [], 'controls outside the screen')
  }
  const slots = async (...names) => {
    if (models === 'absent') {
      await page.waitForSelector('#game[aria-busy=false]')
      assert.equal(await one('#scene').getAttribute('data-models'), '')
      return
    }
    for (const slot of names) {
      await page.waitForSelector(`#scene[data-models~="${slot}"]`)
      loaded.add(slot)
    }
  }
  const title = async () => {
    await page.goto(url, { waitUntil: 'load' })
    await phase('opening')
    assert.equal(await one('html').getAttribute('lang'), ko ? 'ko' : 'en')
    if (mobile && width < height) {
      await page.waitForSelector('#orientation', { state: 'visible' })
      assert.match(await one('#orientation').innerText(), /가로로 전환해서 플레이할 시 더 재밌습니다|Rotate to landscape for the best experience/)
      await shot('rotate')
      await page.waitForSelector('#orientation', { state: 'hidden', timeout: 3600 })
    }
    await shot('title')
    await click('menu')
    await click(ko ? 'en' : 'ko')
    assert.equal(await one('html').getAttribute('lang'), ko ? 'en' : 'ko')
    await click(ko ? 'ko' : 'en')
    await click('close')
    await click('sound')
    await click('sound')
  }
  const face = async c => {
    // Reset to the actual front with the same two flips a player can make.
    const [x, y, z] = c.n
    await key('r')
    await key('f')
    if (z < -0.75) return
    await key('f')
    const step = y > 0.72 ? 'ArrowDown' : y < -0.72 ? 'ArrowUp' :
      x > 0.72 ? 'ArrowLeft' : x < -0.72 ? 'ArrowRight' : null
    if (step) for (let i = 0; i < 4; i++) await key(step)
  }
  const collect = async (c, i, count) => {
    if (c.uv && !(await one('#game').getAttribute('class'))?.includes('ultraviolet')) await click('uv')
    if (c.id === 'crest' && models === 'drive') await face({ n: [0, 0, 1] })
    else await face(c)
    if (c.micro) await click('zoom')
    const selector = `[data-clue="${c.id}"]`
    await one(selector).waitFor({ state: 'visible', timeout: 6000 })
    if (paced) await time(1280)
    if (process.env.ALL_SHOTS || ['serial', 'crest', 'vault', 'blood'].includes(c.id)) await shot(c.id)
    await press(selector)
    await page.waitForSelector('dialog.note[open]', { timeout: 4500 })
    assert.equal(await one('#modal-title').innerText(), c.title[ko ? 'ko' : 'en'])
    await read('.exhibit p', 'blockquote', '[data-action=probe]')
    if (i === 0 && !paced) await shot('exhibit-' + c.id)
    await click('probe')
    await read('blockquote')
    await click('close')
    if (i === count - 3 && !await page.locator('[data-action=witness]').count()) {
      await page.waitForSelector('#incident', { timeout: 3200 })
    }
    if (await one('#incident').isVisible()) {
      await click('intercept')
      await one('[data-action=witness]').waitFor({ state: 'visible' })
      if (paced) await read('#tip')
    }
    log(c.id, 'clock', await one('#patience').innerText())
  }
  const playCase = async (item, i) => {
    const mark = elapsed()
    await phase('intro')
    await slots(item.character, item.model)
    await shot('visitor-' + item.character)
    await read('#dialogue p', '.approach')
    await press(`[data-action="approach"][data-index="${i % 2}"]`)
    await read('#dialogue p', '.present')
    await click('present')
    await phase('inspect')
    await checkView()
    if (models === 'absent') assert.equal(await one('#scene').getAttribute('data-models'), '')
    log('open', item.model)
    assert.equal(await page.locator('#ledger .clue').count(), 0)
    assert.doesNotMatch(await one('#ledger').innerText(), /0\s*\/\s*\d/)
    await shot('counter-' + item.model)
    await read('#dialogue p', '#dialogue .text-btn')
    if (expire) {
      await phaseAfterTimeout()
      await shot('expired-' + i)
      await click('ultimatum')
      if (i === 0) return
    } else {
      if (!early) {
        await click('ask')
        await read('.story p')
        await click('close')
        const order = lots[variant][i]
        assert.equal(order.length, item.clues.length)
        for (const [index, id] of order.entries()) await collect(item.clues.find(c => c.id === id), index, order.length)
        assert.equal(await page.locator('#ledger .known').count(), order.length)
        await checkView()
        await shot('solved-' + item.model)
      }
      await click('offer')
      for (const [n, q] of item.challenges.entries()) {
        await page.waitForSelector('dialog.bargain[open]')
        if (n === 0) await shot('bargain-' + i)
        await read('dialog h2', 'blockquote', '.options')
        await press(`[data-action=argue][data-index="${early ? (q.best + 1) % 3 : q.best}"]`)
        await read('dialog p', 'blockquote')
        await click('proceed')
      }
    }
    await page.waitForSelector('dialog.offer[open]')
    await read('dialog p', '.options')
    await shot('offer-' + i)
    await press(`[data-choice="${choices[i]}"]`)
    await phase('receipt')
    await read('#dialogue p', '#ledger h2', '#ledger .primary')
    await shot('receipt-' + i)
    await click('farewell')
    await read('#dialogue p')
    await click('next')
    timing.push({ slot: item.model, seconds: +(elapsed() - mark).toFixed(2) })
    log('settled', item.model)
  }
  const phaseAfterTimeout = () => page.waitForSelector('dialog.expired[open]', { timeout: 71000 })

  const solve = async () => {
    const fields = () => page.evaluate(() => {
      const b = document.querySelector('#balance')
      return { ...b.dataset, round: Number(document.querySelector('#round')?.textContent), left: parseFloat(document.querySelector('#turn-clock')?.textContent) }
    })
    let last = 0, guess = 2
    for (let i = 0; i < 180; i++) {
      const ui = await fields()
      if (ui.status === 'won') return
      assert.equal(ui.status, 'playing', 'Secret deal ' + ui.status)
      if (ui.round !== last) {
        log('deal', ui.round)
        last = ui.round
        guess = 2
      }
      if (ui.gaze !== 'away' || ui.left < 0.75 || ui.tilt === 'level') {
        await time(115)
        continue
      }
      if (ui.tilt === 'heavy') {
        await click('undo')
        guess = Math.max(0, guess - 1)
      } else {
        const target = one('#drop-zone')
        const button = page.locator('[data-good]').nth(guess)
        const center = ({ x, y, width, height }) => [x + width / 2, y + height / 2]
        const start = center(await button.boundingBox())
        const end = center(await target.boundingBox())
        if (!mobile) {
          await page.mouse.move(...start)
          await page.mouse.down()
          await page.mouse.move(...end, { steps: 4 })
          await page.mouse.up()
        } else if (engine === 'chromium') {
          const cdp = await context.newCDPSession(page)
          const touch = (type, [x, y]) => cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }]
          })
          await touch('touchStart', start)
          await touch('touchMove', end)
          await touch('touchEnd', end)
          await cdp.detach()
        } else {
          await button.tap()
          await target.tap()
        }
      }
      await time(155)
    }
    throw Error('Scale never settled')
  }
  const bonus = async () => {
    await click('secret')
    await phase('secret')
    await slots('boss', 'scale', 'fake_gem', 'broken_watch', 'scrap_iron')
    await read('.brief p', '[data-action=talk]')
    await click('talk')
    await read('.brief p')
    await shot('boss')
    await click('start-balance')
    if (process.env.CAUGHT) {
      await press('[data-good=fake_gem]')
      await page.waitForSelector('#balance[data-status=caught]')
      assert.equal(await page.locator('.teaser').count(), 0)
      await click('retry')
    }
    if (process.env.REAL_TIMEOUT) {
      await page.waitForSelector('#balance[data-status=timeout]', { timeout: 71000 })
      await click('retry')
    }
    await page.waitForSelector('#balance[data-gaze=away]')
    await checkView()
    await shot('away')
    await solve()
    const line = ko ? '주인이 한눈판 사이 물건을 바꿔치기하고, 가짜를 올려 눈속임을 하라. — 《사기꾼의 저울》, 곧 스팀으로 찾아옵니다!'
      : 'Swap the goods while the boss turns away, stack fake gems on the scale, and get away with the deal. — Scales of the Swindler, coming soon to Steam!'
    assert.equal(await one('.teaser span').textContent(), line)
    duration = elapsed()
    await time(1450)
    await shot('teaser')
    await click('leave')
    await phase('ending')
  }
  try {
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
    if (models !== 'drive') {
      await context.route('**/models/*.glb', route => {
        const slot = route.request().url().split('/').at(-1)
        const legacy = /^(cat|item)_[123]/.test(slot)
        if (models === 'legacy' && !legacy && /^(watch|jewel_box|chalice|luca|mara|vito)\./.test(slot)) {
          return route.fulfill({ status: 204 })
        }
        if (models === 'absent') {
          return route.fulfill(slot === 'watch.glb' ? { status: 200, body: 'bad scan' } : { status: 204 })
        }
        return route.fulfill({ contentType: 'model/gltf-binary', body: fixture(slot === 'scale.glb') })
      })
    }
    await title()
    measured = performance.now()
    await read('#opening p')
    await click('start')
    if (mobile && width < height) {
      await phase('intro')
      await page.waitForSelector('#game:not(.turned)')
      if (process.env.ROTATED) {
        if (await one('#game').getAttribute('data-screen') !== 'window') {
          await click('fullscreen')
          await page.waitForSelector('#game[data-screen=window]')
        }
        await click('fullscreen')
        await page.waitForSelector('#game.turned')
      }
      assert.equal(await page.evaluate(() => {
        const el = document.querySelector('#game')
        return el.clientWidth > el.clientHeight
      }), !!process.env.ROTATED)
    }
    for (const [i, item] of lineup.entries()) await playCase(item, i)
    await phase('ending')
    await page.waitForSelector(`#ending[data-ending="${ending}"]`)
    assert.equal(await one('#ending h3').textContent(), 'To be continued in Chapter 1...')
    await read('#ending p')
    mainTime = duration = elapsed()
    log('ending', ending)
    await shot(ending)
    if (!process.env.NO_BONUS) await bonus()
    await press('#ending [data-action=restart]')
    await phase('opening')
    const audio = await page.evaluate(() => window.audioStarts)
    assert.ok(audio.notes > 0 && audio.buffers > 0)
    assert.deepEqual(errors, [])
    results.push({ engine, iphone, name, locale, viewport, paced, readingSeconds: readMs / 1000, timing, mainTime, duration,
      choices, ending, secret: process.env.NO_BONUS ? 'skipped' : 'won', models: [...loaded], audio, errors, warnings: [...warnings] })
    log('PASS', mainTime, duration)
  } catch (error) {
    console.error(name, error, errors)
    console.error(await page.evaluate(() => ['html', 'body', '#game', '#board', '#overlay'].map(sel => {
      const el = document.querySelector(sel)
      return el && [sel, el.scrollLeft, el.scrollTop, el.getBoundingClientRect().x, el.getBoundingClientRect().y]
    })).catch(() => {}))
    failures.push(name)
    await shot('failure', true).catch(() => {})
  } finally {
    await context.close()
  }
}

try {
  for (const name of (process.env.RUNS || 'desktop,mobile,second,third,early').split(',')) await run(name, runs[name])
} finally {
  await close()
  await writeFile(capture + '/results.json', JSON.stringify({ results, failures }, null, 2))
}
assert.deepEqual(failures, [])

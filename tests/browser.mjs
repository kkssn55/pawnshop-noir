import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { harness, diagnostics } from './setup.mjs'
import { pools } from '../src/game/catalog.js'
import { LIMIT } from '../src/game/balance.js'
import { testimony } from '../src/game/testimony.js'
import { fixture } from './fixture.mjs'

const { engine, browser, base, close } = await harness(process.env.IPHONE ? 'webkit' : undefined)
const capture = process.env.CAPTURE || 'test-results/' + engine
await mkdir(capture, { recursive: true })
const results = [], failures = []
const clean = ['cut', 'refuse', 'confront']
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
  desktop: { choices: clean, ending: 'clean' },
  diamond: { choices: ['cut', 'tip', 'expose'], ending: 'clean', locale: 'ko-KR' },
  mobile: { mobile: true, locale: 'ko-KR', choices: ['buy', 'buy', 'blind'], ending: 'marked' },
  second: { variant: 1, choices: ['refuse', 'buy', 'contract'], ending: 'hook' },
  third: { variant: 2, choices: clean, ending: 'clean', locale: 'ko-KR' },
  touch2: { mobile: true, locale: 'en-US', variant: 1, choices: clean, ending: 'clean' },
  touch3: { mobile: true, locale: 'ko-KR', variant: 2, choices: clean, ending: 'clean' },
  early: { early: true, choices: ['buy', 'refuse', 'confront'], ending: 'marked', locale: 'fr-FR' },
  expiry: { expire: true, choices: ['refuse', 'refuse', 'blind'], ending: 'marked' },
  fallback: { models: 'absent', choices: clean, ending: 'clean' },
  fallback2: { models: 'absent', variant: 1, choices: clean, ending: 'clean' },
  fallback3: { models: 'absent', variant: 2, choices: clean, ending: 'clean' },
  glb: { models: 'custom', choices: clean, ending: 'clean' },
  legacy: { models: 'legacy', choices: clean, ending: 'clean' }
}

async function run(name, { mobile = false, variant = 0, choices, ending, locale = 'en-US', models = 'drive', early, expire }) {
  const [width, height] = (process.env.VIEWPORT || (mobile ? '390x844' : '1280x720')).split('x').map(Number)
  const viewport = { width, height }
  const ko = locale.startsWith('ko')
  const paced = !!process.env.PACED
  // Representative route: read the introduction, inspect one normal and
  // one UV mark in depth, use a physical tool and challenge a price per
  // customer. The default route instead collects every optional mark.
  // COMPLETE additionally checks both tools and all three claims for each lot.
  const complete = !!process.env.COMPLETE
  const story = !complete && !!process.env.STORY
  const evidenceCounts = []
  const shots = process.env.SHOTS !== '0'
  const iphone = mobile && !!process.env.IPHONE
  const context = await browser.newContext({
    ...(iphone ? devices['iPhone 15'] : {}), viewport, locale, hasTouch: mobile, isMobile: mobile && engine !== 'firefox',
    reducedMotion: process.env.QUIET ? 'reduce' : 'no-preference'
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
  page.setDefaultTimeout(Number(process.env.BROWSER_TIMEOUT) || 45000)
  const start = performance.now()
  let measured, mainTime, duration, readMs = 0
  const elapsed = () => Number(((performance.now() - (measured ?? start)) / 1000).toFixed(2))
  const log = (...txt) => console.log(engine, name, elapsed() + 's', ...txt)
  const one = selector => page.locator(selector).first()
  const textStat = name => one(`[data-stat=${name}]`).innerText()
  const press = async selector => {
    const el = one(selector)
    if (mobile) await el.tap()
    else await el.click()
  }
  const click = action => press(`[data-action="${action}"]:visible`)
  // A notification may expire between the visibility check and the next
  // touch. Wait only for an existing button, never for the next notice.
  const dismissNotice = async () => {
    const button = one('[data-action=dismiss-tip]')
    if (!mobile || !await button.isVisible()) return
    try {
      await button.tap({ timeout: 2500 })
    } catch (error) {
      if (error.name !== 'TimeoutError' || await button.isVisible()) throw error
    }
  }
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
  const films = []
  const film = async id => {
    const overlay = `#cinema[data-film="${id}"]`
    const video = one(overlay + ' video')
    await video.waitFor({ state: 'visible' })
    const slug = { teaser: 'teaser-scales', clean: 'ending-clean-exit', ledger: 'ending-ledger', hook: 'ending-on-the-hook', marked: 'ending-marked' }[id]
    assert.equal(await video.getAttribute('src'), './assets/video/' + slug + '.mp4')
    const watch = paced || !!process.env.WATCH
    if (!watch) await click('skip-film')
    await page.waitForSelector('#cinema', { state: 'hidden', timeout: 29000 })
    const ended = await page.evaluate(id => window.filmsEnded.includes(id), id)
    if (watch) assert.ok(ended, 'Clip failed to reach ended: ' + slug)
    films.push({ id, ended })
    log(slug, ended ? 'ended' : 'skipped')
  }
  const shot = async (title, force = false) => {
    if (!shots && !force) return
    await page.evaluate(() => document.fonts.ready)
    await time(title === 'title' ? 950 : process.env.DOCS && title !== 'away' ? 650 : 295)
    await page.screenshot({ path: `${capture}/${name}-${title}.png` })
    const doc = { title: 'opening', 'counter-watch': 'counter', away: 'after-hours', crest: 'uv', 'call-out': 'call-out' }[title]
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
    if (mobile && width < height) {
      // Loading the 3D set can outlast the 2.1-second guide. Observe it
      // while loading so we also catch short but valid appearances.
      await page.addInitScript(() => {
        const observer = new MutationObserver(() => {
          const hint = document.querySelector('#orientation:not([hidden])')
          if (hint?.getClientRects().length && hint.innerText) {
            window.orientationGuide = hint.innerText
            observer.disconnect()
          }
        })
        observer.observe(document, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden']})
      })
    }
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await phase('opening')
    assert.equal(await one('html').getAttribute('lang'), ko ? 'ko' : 'en')
    if (mobile && width < height && process.env.QUIET) {
      assert.equal(await one('#orientation').isVisible(), false)
    } else if (mobile && width < height) {
      await page.waitForFunction(() => !!window.orientationGuide)
      assert.match(await page.evaluate(() => window.orientationGuide), ko ? /가로로 돌리면 감정대가 넓어집니다/ : /rotate for a wider counter/)
      if (await one('#orientation').isVisible()) await shot('rotate')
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
  const collect = async (c, i) => {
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
    if (await one('#incident').isVisible()) {
      const notice = one('#incident')
      // Keyboard activation does not wait for the eight-second event's
      // entrance animation on slow drivers. Touch still uses the center.
      if (!mobile && process.env.KEYBOARD) await notice.press('Enter')
      else if (mobile) await notice.tap()
      else await notice.click()
      await one('[data-action=witness]').waitFor({ state: 'visible' })
      if (paced) await read('#tip')
    }
    log(c.id, 'clock', await one('#patience').innerText())
  }
  const expose = async (item, i, ids) => {
    const file = testimony[item.model]
    const tool = ['magnet', 'acid', 'magnet'][i]
    const tools = complete ? [tool, tool === 'acid' ? 'magnet' : 'acid'] : [tool]
    for (const [index, instrument] of tools.entries()) {
      const part = file.sites.findIndex(site => site.kind === instrument)
      await click(instrument)
      // The sites have already been read when switching instruments.
      if (index === 0) await read('.assay p', '.sites', '.assay .risk')
      else await read('.assay p')
      await press(`.sample[data-index="${part}"]`)
      if (i === 1 && !index) await shot('acid')
      await click('apply-tool')
      await page.waitForSelector('#game:not([data-tool])')
      assert.equal(await one('#ask-price').innerText(), '$' + item.ask.toLocaleString('en-US'))
      assert.ok(await page.locator(`.test-report[data-proof="${instrument}"]`).isVisible())
      if (complete) {
        // The instruction beneath the test result is identical on every hit.
        await read(i || index ? '#tip strong' : '#tip')
        log(instrument, 'clock', await one('#patience').innerText())
      }
      await dismissNotice()
    }
    const claim = file.claims.findIndex(q => q.accepts.includes(tool))
    await press(`[data-action=claim][data-index="${claim}"]`)
    await press(`[data-action=choose-proof][data-proof="${tool}"]`)
    await read('#comparison', '.pairing .risk')
    if (!i) await shot('call-out')
    await click('call-out')
    assert.equal(await one('#ask-price').innerText(), ['$210', '$140', '$640'][i])
    await read('#tip')
    if (complete || (process.env.ALL_CLAIMS && !story)) {
      for (const [index, q] of file.claims.entries()) {
        if (index === claim) continue
        await dismissNotice()
        const proof = q.accepts.find(id => ids.includes(id))
        assert.ok(proof, `No matched clue for ${item.model} statement ${index}`)
        await press(`[data-action=claim][data-index="${index}"]`)
        await press(`[data-action=choose-proof][data-proof="${proof}"]`)
        if (complete) await read('#comparison')
        await click('call-out')
        await read('#tip')
      }
      assert.equal(await page.locator('.statement:disabled').count(), 3)
    }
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
    await read('.statements', '#dialogue .text-btn')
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
        const order = [...lots[variant][i]]
        assert.equal(order.length, item.clues.length)
        if (story) {
          const isUV = id => item.clues.find(c => c.id === id).uv
          order.splice(0, order.length, order.find(id => !isUV(id)), order.find(isUV))
        }
        for (const [index, id] of order.entries()) {
          await collect(item.clues.find(c => c.id === id), index)
        }
        await expose(item, i, order)
        assert.equal(await page.locator('#ledger .known').count(), order.length)
        const reports = await page.locator('.test-report').count()
        assert.equal(reports, complete ? 2 : 1)
        evidenceCounts.push(order.length + reports)
        await checkView()
        await shot('solved-' + item.model)
      }
      await click('offer')
      await page.waitForSelector('dialog.bargain[open]')
      const question = await one('#modal-title').textContent()
      const q = item.challenges.find(entry => entry.prompt[ko ? 'ko' : 'en'] === question)
      assert.ok(q, question)
      await shot('bargain-' + i)
      await read('dialog h2', 'blockquote', '.options')
      await press(`[data-action=argue][data-index="${early ? (q.best + 1) % 3 : q.best}"]`)
      await read('dialog p', 'blockquote')
      await click('proceed')
    }
    await page.waitForSelector('dialog.offer[open]')
    await read('dialog p', '.options')
    if (!expire) {
      const ask = one('[data-action=interrogate]')
      assert.equal(await ask.isDisabled(), !!early)
      if (name === 'diamond') {
        assert.ok((await ask.innerText()).includes('UV ' + (i + 1) + '/3'))
        await click('interrogate')
        assert.equal(await one('#uv-answer').isVisible(), true)
        if (i === 2) await page.screenshot({ path: capture + '/' + name + '-uv.jpg', quality: 90 })
        await click('interrogate')
        assert.equal(await one('#uv-answer').isVisible(), false)
      }
    }
    await shot('offer-' + i)
    await press(`[data-choice="${choices[i]}"]`)
    await phase('receipt')
    if (i < 2) {
      const save = await page.evaluate(() => JSON.parse(localStorage.getItem('pawnshop.save')))
      assert.equal(save.index, i + 1)
      assert.deepEqual(save.history.map(h => h.choice.id), choices.slice(0, i + 1))
    }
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
      const kg = selector => parseFloat(b.querySelector(selector)?.textContent)
      return { ...b.dataset, round: Number(b.querySelector('#round')?.textContent),
        left: parseFloat(b.querySelector('#turn-clock')?.textContent),
        missing: Math.round(5 * (kg('.ruler span:first-child b') - kg('#weight'))) }
    })
    let last = 0, guess = 2
    // A short poll-count cap can expire while the player still has
    // time left. Allow the full challenge and a final rendered frame.
    const timeout = performance.now() + (LIMIT + 55) * 1000
    while (performance.now() < timeout) {
      const ui = await fields()
      if (ui.status === 'won') return
      if (ui.status === 'review') {
        await time(119)
        continue
      }
      if (ui.status === 'haul') {
        await read('.payout')
        await click('collect')
        continue
      }
      if (ui.status === 'gift') {
        await read('.offers')
        await press('[data-action=perk][data-id=veil]')
        continue
      }
      if (ui.status === 'shop') {
        await read('.shopping .stock')
        await press('[data-action=buy][data-id=alarm]')
        await click('next-lot')
        continue
      }
      assert.equal(ui.status, 'playing', 'Secret deal ' + ui.status)
      if (ui.round !== last) {
        log('deal', ui.round)
        last = ui.round
        guess = 2
      }
      if (ui.gaze !== 'away' || ui.left < 1.23 || ui.tilt === 'level') {
        await time(115)
        continue
      }
      if (process.env.KEYBOARD && !mobile) {
        // Use the two weights on the beam and the inventory shortcuts.
        if (ui.missing < 0) await key('Backspace')
        else if (ui.missing > 0) {
          await key(ui.missing >= 4 ? '3' : ui.missing >= 2 ? '2' : '1')
          await key('Enter')
        }
      } else if (ui.tilt === 'heavy') {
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
    await phase('secret')
    await slots('boss', 'scale', 'fake_gem', 'broken_watch', 'scrap_iron')
    await read('.brief p', '[data-action=talk]')
    await click('talk')
    await read('.brief p')
    await shot('boss')
    await click('start-balance')
    if (process.env.CAUGHT || process.env.ACCEPT_CAUGHT) {
      await press('[data-good=fake_gem]')
      await page.waitForSelector('#balance[data-status=caught]')
      assert.equal(await page.locator('.teaser').count(), 0)
      if (process.env.ACCEPT_CAUGHT) {
        await click('leave')
        return
      }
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
    const line = ko ? '세 번의 거래, 세 개의 도장' : 'Three deals, three seals'
    assert.equal(await one('.teaser strong').textContent(), line)
    await read('.result p', '.teaser')
    duration = elapsed()
    await time(1450)
    await shot('teaser')
    await click('leave')
  }
  try {
    await page.addInitScript(() => {
      window.filmsEnded = []
      window.filmTrace = []
      for (const type of ['loadedmetadata', 'timeupdate', 'waiting', 'stalled', 'playing', 'pause', 'error', 'ended']) {
        document.addEventListener(type, event => {
          const v = event.target
          if (v.tagName !== 'VIDEO') return
          window.filmTrace.push([Math.round(performance.now()), type, v.currentTime, v.readyState, v.error?.message])
        }, true)
      }
      document.addEventListener('ended', e => window.filmsEnded.push(e.target.parentNode.dataset.film), true)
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
    mainTime = elapsed()
    await film('teaser')
    await phase('secret')
    const caught = !process.env.NO_BONUS && !!process.env.ACCEPT_CAUGHT
    if (!process.env.NO_BONUS) await bonus()
    else await click('leave')
    if (caught) ending = 'marked'
    else if (ending === 'clean' && !story && !process.env.NO_BONUS) ending = 'ledger'
    await film(ending)
    await phase('ending')
    await page.waitForSelector(`#ending[data-ending="${ending}"]`)
    assert.match(await one('#ending h3').textContent(), /Scales of the Swindler|사기꾼의 저울/)
    assert.equal(await page.locator('[data-stat]').count(), 4)
    assert.equal(Number(await textStat('book')), evidenceCounts.reduce((sum, n) => sum + n, 0))
    assert.equal(Number(await textStat('eye')), Number(caught))
    await read('#ending p', '.final-stats')
    duration = elapsed()
    log('ending', ending)
    await shot(ending)
    const path = [...choices, caught ? 'caught' : process.env.NO_BONUS ? 'left' : 'won', ending]
    const readPath = root => page.locator(root + ' .route-node.current').evaluateAll(nodes => nodes.map(n => n.dataset.key))
    const history = () => page.evaluate(() => JSON.parse(localStorage.getItem('pawnshop.routes')).runs)
    assert.deepEqual(await readPath('#ending'), path)
    assert.deepEqual(await history(), [path])
    assert.equal(await page.evaluate(() => !!localStorage.getItem('pawnshop.save')), false)
    if (process.env.ROUTES) {
      await page.evaluate(() => document.fonts.ready)
      await time(450)
      await page.screenshot({ path: capture + '/' + name + '-' + ending + '.jpg', quality: 92 })
      await press('#ending [data-action=archive]')
      assert.deepEqual(await readPath('#overlay'), path)
      await press('#overlay .route-node.locked')
      assert.equal(await one('#overlay .route-node.locked').getAttribute('aria-pressed'), 'true')
      await press('#overlay .close')
      await press(`#ending [data-action=replay][data-film=${ending}]`)
      await film(ending)
      await phase('ending')
      assert.deepEqual(await history(), [path], 'a replay cannot count as a new ending')
    }
    await press('#ending [data-action=restart]')
    await phase('opening')
    await press('#opening [data-action=archive]')
    assert.deepEqual(await readPath('#overlay'), path)
    await press('#overlay .close')
    const audio = await page.evaluate(() => window.audioStarts)
    assert.ok(audio.notes > 0 && audio.buffers > 0)
    assert.deepEqual(errors, [])
    results.push({ engine, iphone, name, locale, viewport, paced, story, complete, films, evidenceCounts, readingSeconds: readMs / 1000, timing, mainTime, duration,
      choices, ending, secret: process.env.NO_BONUS ? 'skipped' : caught ? 'caught' : 'won', models: [...loaded], audio, errors, warnings: [...warnings] })
    log('PASS', mainTime, duration)
  } catch (error) {
    console.error(name, error, errors)
    console.error('Last media events', await page.evaluate(() => window.filmTrace?.slice(-10)).catch(() => {}))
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

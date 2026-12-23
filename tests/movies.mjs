// Exercise real transitions through the game. Only the named failure runs
// replace a media response, or reject one audible autoplay attempt.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { harness, diagnostics } from './setup.mjs'

// An iPhone has nine pixels for one of the page. The WebKit of this machine takes
// up to 0.2 s to paint a line with them through its emulated graphics chip, and
// that would count as a late subtitle. Its own painter keeps up.
process.env.WEBKIT_SKIA_ENABLE_CPU_RENDERING = '1'
const mobile = !!process.env.IPHONE
const { browser, base, engine, close } = await harness(mobile ? 'webkit' : undefined)
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
const capture = process.env.CAPTURE || 'test-results/films-' + engine
await mkdir(capture, { recursive: true })
const results = []
const films = { teaser: 'teaser-scales', clean: 'ending-clean-exit', hook: 'ending-on-the-hook', marked: 'ending-marked' }
const subtitles = JSON.parse(await readFile('src/subtitles.json', 'utf8'))
const language = mobile ? 'ko' : 'en'
const spoken = cue => [subtitles.speakers[cue.by]?.[language], cue[language]].filter(Boolean).join(' ').replace(/\s+/g, ' ')

async function run(name) {
  const failure = name === 'failure'
  const interrupted = name === 'interrupted'
  const ending = failure || interrupted || name === 'skip' ? 'marked' : name
  const context = await browser.newContext({
    ...(mobile ? devices['iPhone 15'] : {}), viewport, locale: mobile ? 'ko-KR' : 'en-US'
  })
  // No response at all. In one run the player skips immediately, in
  // the other they wait for the poster to transition automatically.
  if (failure || name === 'skip') await context.route('**/teaser-scales.mp4', () => {})
  const broken = Promise.withResolvers()
  if (failure || interrupted) {
    await context.route('**/ending-marked.mp4', async route => {
      if (interrupted) await broken.promise
      await route.fulfill({ status: 200, contentType: 'video/mp4', body: 'invalid video data' })
    })
    if (interrupted) await context.route('**/ending-marked-poster.jpg', route => route.fulfill({
      status: 200, contentType: 'image/jpeg', body: 'invalid jpeg data'
    }))
  }
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  page.on('crash', () => console.error(name, 'WebContent process crashed'))
  const seen = new Set()
  page.on('request', r => {
    const url = new URL(r.url())
    if (url.pathname.includes('/assets/video/')) seen.add(url.pathname.split('/').pop())
  })
  await page.addInitScript(({ deny, stop }) => {
    window.cutscenes = { plays: [], ends: [], fades: [], transitions: [], lines: [] }
    // Log each subtitle against the film's own clock, not the wall clock.
    let line = ''
    requestAnimationFrame(function follow() {
      requestAnimationFrame(follow)
      const video = document.querySelector('#cinema video')
      const text = document.querySelector('#cinema .film-sub:not(.off) p')?.textContent.replace(/\s+/g, ' ') || ''
      if (video && text !== line) window.cutscenes.lines.push({ film: video.parentNode.dataset.film, at: video.currentTime, text })
      line = video ? text : ''
    })
    document.addEventListener('animationstart', e => {
      if (e.animationName === 'film-out') window.cutscenes.fades.push(e.target.dataset.film)
    })
    document.addEventListener('DOMContentLoaded', () => {
      const cinema = document.querySelector('#cinema')
      new MutationObserver(() => {
        const { film, state } = cinema.dataset
        if (film && state && window.cutscenes.transitions.at(-1)?.state !== state) {
          const { videoWidth, videoHeight } = cinema.querySelector('video') || {}
          window.cutscenes.transitions.push({ film, state, at: performance.now(), size: [videoWidth, videoHeight] })
        }
      }).observe(cinema, { attributes: true, attributeFilter: ['data-state'] })
    })
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function(...args) {
      window.cutscenes.plays.push({ film: this.parentNode.dataset.film, muted: this.muted })
      if (deny && !this.muted) {
        deny = false
        return Promise.reject(new DOMException('Simulated sound policy', 'NotAllowedError'))
      }
      return play.apply(this, args)
    }
    // Some decoders stop although the whole clip is there. A new source starts
    // at the normal speed again.
    if (stop) document.addEventListener('timeupdate', function halt({ target: video }) {
      const { buffered, currentTime, duration } = video
      if (video.parentNode?.dataset.film !== stop || currentTime < 1 || !buffered.length || buffered.end(buffered.length - 1) < duration - .1) return
      document.removeEventListener('timeupdate', halt, true)
      window.cutscenes.stopped = currentTime
      video.playbackRate = 0
      video.dispatchEvent(new Event('waiting'))
    }, true)
    document.addEventListener('ended', e => window.cutscenes.ends.push(e.target.parentNode.dataset.film), true)
  }, { deny: name === 'hook', stop: name === 'marked' && 'marked' })
  const el = selector => page.locator(selector).first()
  const press = async selector => mobile ? el(selector).tap() : el(selector).click()
  const click = action => press(`[data-action="${action}"]:visible`)
  const shot = label => page.screenshot({ path: `${capture}/${name}-${label}.png`, scale: 'css' })
  const phase = state => page.waitForSelector(`#game[data-phase="${state}"]`)
  const watched = []
  const clip = async (id, skip = false) => {
    const slug = films[id]
    const video = el('#cinema video')
    await page.waitForSelector(`#cinema[data-film="${id}"]`)
    assert.equal(await video.getAttribute('src'), './assets/video/' + slug + '.mp4')
    assert.equal(await video.getAttribute('poster'), './assets/video/' + slug + '-poster.jpg')
    assert.equal(await video.getAttribute('preload'), 'metadata')
    for (const attr of ['playsinline', 'webkit-playsinline']) assert.ok(await video.evaluate((v, k) => v.hasAttribute(k), attr))
    const audio = el('[data-action=film-sound]')
    const leave = el('[data-action=skip-film]')
    assert.equal(await leave.innerText(), mobile ? '건너뛰기' : 'Skip')
    const initial = name === 'marked' || (name === 'hook' && id === 'teaser')
    const clips = await page.evaluate(() => {
      const rect = selector => {
        const node = document.querySelector(selector)
        const { x, y, width, height } = node.getBoundingClientRect()
        const at = document.elementFromPoint(x + width / 2, y + height / 2)
        return { x, y, width, height, front: node.contains(at) }
      }
      const surface = document.querySelector('#cinema img') ? '#cinema img' : '#cinema video'
      return ['#cinema', surface, '[data-action=film-sound]', '[data-action=skip-film]'].map(rect)
    })
    const [screen, projection, toggle, exit] = clips
    // WebKit rounds dvh in layout units (e.g. 843.984375 CSS px).
    assert.ok(Math.abs(screen.width - viewport.width) < .1 && Math.abs(screen.height - viewport.height) < .1)
    assert.ok(Math.abs(projection.width / projection.height - 16/9) < .001)
    assert.ok(Math.abs(projection.x * 2 + projection.width - viewport.width) < 1, 'film horizontally centered')
    assert.ok(Math.abs(projection.y * 2 + projection.height - viewport.height) < 1, 'film vertically centered')
    assert.ok(projection.width <= screen.width + 1 && projection.height <= screen.height + 1)
    assert.ok(toggle.front && exit.front && toggle.height >= 44 && exit.height >= 44)
    assert.ok(toggle.y < 65 && exit.y > screen.height - 120)
    assert.ok([toggle, exit].every(rect => rect.x > screen.width / 2 && rect.x + rect.width <= screen.width))
    let status
    if (name === 'skip' && id === 'teaser') {
      assert.equal(await el('#cinema').getAttribute('data-state'), 'loading')
      await click('skip-film')
      status = 'skipped while loading'
    } else if (interrupted && id === 'marked') {
      broken.resolve()
      status = 'card'
    } else if (failure || interrupted) {
      if (interrupted) {
        // Backgrounding must suspend playback. After coming back, simulate
        // a silent decoder freeze with no "error" or "stalled" events.
        await page.waitForSelector('#cinema[data-state=playing]')
        const background = hidden => page.evaluate(hidden => {
          if (hidden) Object.defineProperty(document, 'hidden', { configurable: true, value: true })
          else delete document.hidden
          document.dispatchEvent(new Event('visibilitychange'))
          const v = document.querySelector('#cinema video')
          return { paused: v.paused, at: v.currentTime }
        }, hidden)
        const before = await background(true)
        assert.ok(before.paused)
        await background(false)
        await page.waitForFunction(at => document.querySelector('#cinema video').currentTime > at + .2, before.at)
        await page.waitForSelector('#cinema .film-sub p')
        await video.evaluate(v => v.pause())
      }
      await page.waitForSelector('#cinema[data-state=poster] img')
      await page.waitForFunction(() => document.querySelector('#cinema img')?.naturalWidth > 0)
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#cinema')).opacity === '1')
      assert.ok(await leave.isVisible())
      assert.equal(await page.locator('#cinema .film-sub p').count(), 0, 'no line left over the poster')
      await page.waitForTimeout(260)
      await shot(id + '-poster')
      status = 'poster'
    } else {
      await page.waitForSelector('#cinema[data-state=playing]', { timeout: 6500 })
      assert.equal(await video.evaluate(v => v.muted), initial)
      assert.equal(await audio.getAttribute('aria-pressed'), String(!initial))
      // The WebKit of this machine can stop right after the first frame, and the
      // player opens the clip once more. The page has noted the size before that.
      const { size } = await page.evaluate(() => window.cutscenes.transitions.findLast(s => s.state === 'playing'))
      assert.deepEqual(size, [1280, 720])
      if (name === 'hook' && id === 'teaser') {
        const firstTwo = await page.evaluate(() => window.cutscenes.plays.slice(0, 2).map(p => p.muted))
        assert.deepEqual(firstTwo, [false, true])
      }
      // A tap and a screenshot hold the page up for as long as 0.2 s. Do both in
      // the middle of a line, where they cannot make the next one late.
      const [first] = subtitles[id]
      await page.waitForFunction(at => document.querySelector('#cinema video')?.currentTime > at, first.in + .5)
      await click('film-sound')
      assert.equal(await video.evaluate(v => v.muted), !initial)
      if (name !== 'hook' || id !== 'teaser') await click('film-sound')
      await shot(id)
      assert.ok(await video.evaluate(v => v.currentTime) < first.out - .3, 'the screenshot took too long')
      if (name === 'marked' && id === 'marked') {
        await page.waitForFunction(() => document.querySelector('#cinema video')?.src.startsWith('blob:') &&
          document.querySelector('#cinema video').currentTime > window.cutscenes.stopped + .5)
      }
      if (skip) await click('skip-film')
      status = skip ? 'skipped' : 'ended'
    }
    await page.waitForSelector('#cinema', { state: 'hidden', timeout: 22500 })
    const { ends, transitions, fades, plays, lines } = await page.evaluate(() => window.cutscenes)
    assert.equal(fades.filter(film => film === id).length, 1, 'One fade for each transition')
    const states = transitions.filter(s => s.film === id)
    const at = state => states.find(s => s.state === state)?.at
    const elapsed = Math.round(at('leaving') - at('loading'))
    assert.equal(ends.filter(event => event === id).length, Number(status === 'ended'))
    if (status === 'ended') {
      // Nobody sees a film start twice, unless the test refuses its sound or
      // stops it. The WebKit of this machine may do so once by itself.
      const starts = plays.filter(play => play.film === id).length
      const due = name === 'hook' && id === 'teaser' || name === 'marked' && id === 'marked' ? 2 : 1
      assert.ok(starts === due || engine === 'webkit' && starts === due + 1, `${name} ${id} started ${starts} times`)
      const log = lines.filter(line => line.film === id)
      assert.deepEqual(log.map(line => line.text), subtitles[id].flatMap(cue => [spoken(cue), '']))
      const late = subtitles[id].flatMap(cue => [cue.in, cue.out]).map((due, i) => log[i].at - due)
      assert.ok(late.every(lag => lag >= 0 && lag < .15), 'subtitles follow the voice: ' + late)
      console.log(engine, name, id, 'subtitles at most', Math.round(Math.max(...late) * 1000), 'ms late')
    }
    if (status === 'poster') {
      // Measure the media timeout before WebGL draws the next scene.
      assert.ok(elapsed < 9300 && (id !== 'teaser' || elapsed >= 4400), JSON.stringify(states))
      assert.ok(at('leaving') - at('poster') >= 1900)
    }
    if (status === 'card') assert.ok(at('leaving') - at('poster') < 1900, 'bad poster goes straight to ledger')
    assert.equal(await page.locator('#cinema video').count(), 0)
    assert.equal(await el('#board').evaluate(node => node.inert), false)
    console.log(engine, name, id, status, elapsed, 'ms')
    watched.push({ id, status, projection, elapsed, states, plays: plays.filter(p => p.film === id) })
  }

  page.setDefaultTimeout(17000)
  try {
    await page.goto(base + '?lots=watch,jewel_box,chalice')
    await click('start')
    await phase('intro')
    if (name === 'marked') await click('sound')
    const choices = ending === 'clean' ? ['cut', 'refuse', 'confront'] : ['buy', 'refuse', ending === 'hook' ? 'contract' : 'blind']
    for (const [i, choice] of choices.entries()) {
      await click('approach')
      await click('present')
      await phase('inspect')
      if (ending === 'clean') {
        await click('magnet')
        await press(`.sample[data-index="${[2, 2, 1][i]}"]`)
        await click('apply-tool')
        await page.waitForSelector('#game:not([data-tool])')
        await press('[data-action=use-proof][data-proof=magnet]')
        await press(`[data-action=choose-claim][data-index="${[1, 2, 2][i]}"]`)
        await click('call-out')
        assert.equal(await page.locator('.statement:disabled').count(), 1)
      }
      await click('offer')
      await click('argue')
      await click('proceed')
      await press(`[data-choice="${choice}"]`)
      await click('farewell')
      if (i === 2) {
        assert.equal(seen.size, 0, 'movie fetched during regular play')
        assert.match(await el('#dialogue p').innerText(), mobile ? /저울/ : /scale/i)
      }
      await click('next')
    }
    await clip('teaser', name !== 'clean')
    await phase('secret')
    await page.waitForSelector('#game[aria-busy=false]')
    const cash = await el('#funds strong').innerText()
    const rep = await page.locator('#rep .on').count()
    await click('leave')
    await clip(ending, name === 'skip')
    await page.waitForSelector(`#ending[data-ending="${ending}"]`)
    assert.equal(await page.locator('#ending [data-stat]').count(), 4)
    const stat = name => el(`#ending [data-stat="${name}"]`).innerText()
    assert.equal(await stat('coins'), cash)
    assert.equal(await stat('star'), rep + ' / 5')
    assert.equal(await stat('eye'), '0')
    assert.equal(await stat('book'), ending === 'clean' ? '3' : '0')
    assert.equal(await el('#sound').getAttribute('aria-pressed'), String(name !== 'marked'))
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#board')).opacity === '1')
    await page.waitForTimeout(470)
    await shot('result')
    await click('restart')
    await phase('opening')
    assert.equal(await el('#cinema').isVisible(), false)
    assert.deepEqual([...seen].sort(), [films.teaser, films[ending]].flatMap(slug =>
      [slug + '-poster.jpg', slug + '.mp4']).sort())
    assert.deepEqual(errors, [])
    results.push({ engine, viewport, name, watched, errors, warnings: [...warnings], requests: [...seen] })
  } catch (error) {
    await page.waitForTimeout(620).catch(() => {})
    await shot('failure').catch(() => {})
    console.error(name, errors, await page.evaluate(() => ({
      ...window.cutscenes, state: document.querySelector('#cinema').dataset.state,
      videoError: document.querySelector('#cinema video')?.error?.message
    })).catch(() => null))
    throw error
  } finally {
    await context.close()
  }
}
try {
  for (const name of (process.env.RUNS || 'clean,hook,marked,failure,skip,interrupted').split(',')) await run(name)
} finally {
  await writeFile(capture + '/results.json', JSON.stringify(results, null, 2))
  await close()
}

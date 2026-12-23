// Lay out every subtitle on phones, a turned phone and desktop windows. The page
// and its styles are the real ones and the film player is compiled from src/.
// The game around it is left out, so films open without serving three visitors.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const { speakers, ...films } = JSON.parse(await readFile('src/subtitles.json', 'utf8'))
const stage = await bundle({ write: false, stdin: { resolveDir: process.cwd(), contents: `
  import { Cinema } from './src/ui/cinema.js'
  import { Display } from './src/ui/display.js'
  const ko = navigator.language.startsWith('ko')
  document.documentElement.lang = ko ? 'ko' : 'en'
  window.display = new Display(() => {})
  window.display.sync()
  window.cinema = new Cinema({ game: window.display.game, pick: (k, e) => ko ? k : e }, { muted: true, pause() {} }, () => {})
` } })
const capture = process.env.CAPTURE
if (capture) await mkdir(capture, { recursive: true })
const { engine, browser, base, close } = await harness(process.env.IPHONE ? 'webkit' : undefined)

const screens = [
  [1280, 720], [1920, 1080], [800, 1080], [1024, 768, true], [768, 1024, true],
  [390, 844, true], [320, 568, true], [844, 390, true], [652, 394, true], [390, 844, true, true],
  [412, 421, true]
]

async function check(locale, [width, height, touch, turned]) {
  const name = `${locale.slice(0, 2)} ${width}x${height}${turned ? ' turned' : ''}`
  const { userAgent } = devices['iPhone 15']
  const page = await browser.newPage({
    viewport: { width, height }, locale,
    ...(touch ? { userAgent, hasTouch: true, isMobile: engine !== 'firefox' } : {})
  })
  const { errors } = diagnostics(page)
  await page.route(/\/assets\/game\.min\.js(?:\?.*)?$/, route => route.fulfill({
    contentType: 'text/javascript', body: Buffer.from(stage.outputFiles[0].contents)
  }))
  await page.goto(base)
  // Layout does not depend on the picture, so only screenshots to keep really seek.
  // Entrances are played to their end: a line that never settles would show here.
  const show = (time, seek) => page.evaluate(async ({ time, seek }) => {
    const video = document.querySelector('#cinema video')
    video.pause()
    delete video.currentTime
    if (seek) {
      const landed = new Promise(done => video.addEventListener('seeked', done, { once: true }))
      video.currentTime = time
      await landed
    } else Object.defineProperty(video, 'currentTime', { configurable: true, value: time })
    // Without progress for 4.5 s, the player shows the poster instead. All lines
    // of a film take a slow machine longer than that.
    video.dispatchEvent(new Event('timeupdate'))
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
    for (const animation of document.getElementById('cinema').getAnimations({ subtree: true })) animation.finish()
    await document.fonts.ready
  }, { time, seek })
  if (turned) await page.evaluate(() => window.display.toggle())
  assert.equal(await page.locator('#game.turned').count(), Number(!!turned))
  for (const [film, cues] of Object.entries(films)) {
    await page.evaluate(id => window.cinema.play(id, () => {}), film)
    // The WebKit of this machine can stop within the first frames. The player
    // then opens the clip once more, which must not meet the pause() of show().
    await page.waitForFunction(() => document.querySelector('#cinema[data-state=playing] video')?.currentTime > .75)
    for (const cue of cues) {
      const at = `${name}, ${film} at ${cue.in}s`
      await show((cue.in + cue.out) / 2, !!capture)
      const report = await page.evaluate(() => {
        const video = document.querySelector('#cinema video')
        const line = document.querySelector('#cinema .film-sub p'), who = line.querySelector('b')
        const box = node => {
          const { left, right, top, bottom } = node.getBoundingClientRect()
          return { left, right, top, bottom }
        }
        const style = getComputedStyle(line)
        const stacked = who && getComputedStyle(who).display === 'block'
        return {
          text: line.textContent, who: who?.textContent, size: parseFloat(style.fontSize),
          rows: Math.round((line.offsetHeight - (stacked ? who.offsetHeight : 0)) / parseFloat(style.lineHeight)),
          sub: box(line), film: box(video), game: box(document.getElementById('game')),
          buttons: [...document.querySelectorAll('#cinema button')].map(box), filmHeight: video.offsetHeight
        }
      })
      const { sub, film: picture, game, buttons } = report
      const language = locale.slice(0, 2)
      const speaker = speakers[cue.by]?.[language]
      assert.equal(report.who, speaker, at)
      assert.equal(report.text, (speaker ? speaker + ' ' : '') + cue[language], at)
      assert.ok(report.rows >= 1 && report.rows <= 2, `${at}: ${report.rows} rows`)
      assert.ok(report.size >= 16 && report.size >= report.filmHeight * .04, `${at}: ${report.size}px`)
      assert.ok(sub.left >= game.left + 10 && sub.right <= game.right - 10 &&
        sub.top >= game.top + 10 && sub.bottom <= game.bottom - 10, at + ' leaves the screen')
      assert.ok(buttons.length === 2 && buttons.every(b =>
        sub.right < b.left || sub.left > b.right || sub.bottom < b.top || sub.top > b.bottom), at + ' touches a button')
      const middle = turned ? r => r.top + r.bottom : r => r.left + r.right
      assert.ok(Math.abs(middle(sub) - middle(picture)) < 3, at + ' is off centre')
      if (touch && !turned && width / height <= .7) {
        assert.ok(sub.top > picture.bottom && sub.top < picture.bottom + 40, at + ' is not right below the film')
      } else {
        assert.ok(sub.left >= picture.left && sub.right <= picture.right &&
          sub.top >= picture.top && sub.bottom <= picture.bottom, at + ' is not on the film')
      }
      if (capture) await page.screenshot({ path: `${capture}/${name.replaceAll(' ', '-')}-${film}-${cue.in}.png` })
      // The picture is frozen, so only the line itself can change these pixels.
      const clip = { x: sub.left, y: sub.top, width: sub.right - sub.left, height: sub.bottom - sub.top }
      const during = await page.screenshot({ clip })
      await show(cue.out + .05)
      assert.ok(!during.equals(await page.screenshot({ clip })), at + ' never shows or stays after its time')
    }
    await page.locator('[data-action=skip-film]').click()
    await page.waitForSelector('#cinema', { state: 'hidden' })
  }
  assert.deepEqual(errors, [])
  await page.close()
  console.log(engine, name, 'PASS')
}

try {
  const jobs = ['ko-KR', 'en-US'].flatMap(locale => screens.map(screen => () => check(locale, screen)))
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()() }))
} finally {
  await close()
}

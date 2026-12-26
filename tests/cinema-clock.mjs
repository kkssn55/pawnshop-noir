// Some webviews coalesce timeupdate events while preparing a WebGL shot.
// Decode real media without those notifications. The media clock must keep
// the captions, projection, and stall guard alive until the native end.
import assert from 'node:assert/strict'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'

const { browser, base, engine, close } = await harness()
try {
  const page = await browser.newPage()
  const { errors, warnings } = diagnostics(page)
  const { outputFiles } = await bundle({
    stdin: {
      contents: "import { Cinema } from './src/ui/cinema.js'; window.Cinema=Cinema",
      resolveDir: process.cwd()
    },
    write: false, logLevel: 'error'
  })
  await page.route('**/rehearsal', r => r.fulfill({ contentType: 'text/html',
    body: '<!doctype html><main id="game"><div id="board"></div><div hidden id="cinema"></div></main>' }))
  await page.goto(base + 'rehearsal')
  await page.addScriptTag({ content: outputFiles[0].text })
  const info = await page.evaluate(() => new Promise(resolve => {
    const room = document.getElementById('cinema')
    const stats = { updates: 0, ended: 0, poster: false, clock: 0, captions: false, frames: 0 }
    const projection = {
      ready: Promise.resolve(true), attach() {}, close() {}, inspect() {},
      draw(t) {
        stats.frames++
        if (room.querySelector('.film-sub').textContent) stats.captions = true
      }
    }
    const check = new MutationObserver(() => {
      if (room.dataset.state === 'poster') stats.poster = true
    })
    check.observe(room, { attributes: true, attributeFilter: ['data-state'] })
    document.addEventListener('timeupdate', event => {
      if (event.target.tagName !== 'VIDEO') return
      stats.clock = Math.max(stats.clock, event.target.currentTime)
      stats.updates++
      event.stopImmediatePropagation()
    }, true)
    document.addEventListener('ended', () => { stats.ended++ }, true)
    const hud = { game: document.getElementById('game'), pick: (ko, en) => en }
    const cinema = new Cinema(hud, { muted: true, pause() {} }, () => {}, () => projection)
    cinema.play('teaser', () => {
      check.disconnect()
      resolve(stats)
    })
  }))
  console.log(engine, info)
  assert.ok(info.updates > 0 && info.frames > 3)
  assert.equal(info.poster, false)
  assert.equal(info.ended, 1)
  assert.equal(info.captions, true)
  assert.deepEqual(errors, [])
  console.log('PASS', engine, warnings.size, 'warnings')
} finally {
  await close()
}

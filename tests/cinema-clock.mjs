// Some webviews coalesce timeupdate events during playback.
// Decode real media without those notifications. The media clock must keep
// the captions and stall guard alive until the native end.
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
    const stats = { updates: 0, ended: 0, poster: false, clock: 0, captions: 0 }
    const check = new MutationObserver(() => {
      if (room.dataset.state === 'poster') stats.poster = true
      if (room.querySelector('.film-sub')?.textContent) stats.captions++
    })
    check.observe(room, { attributes: true, attributeFilter: ['data-state'], childList: true, subtree: true })
    document.addEventListener('timeupdate', event => {
      if (event.target.tagName !== 'VIDEO') return
      stats.clock = Math.max(stats.clock, event.target.currentTime)
      stats.updates++
      event.stopImmediatePropagation()
    }, true)
    document.addEventListener('ended', () => { stats.ended++ }, true)
    const hud = { game: document.getElementById('game'), pick: (ko, en) => en }
    const cinema = new Cinema(hud, { muted: true, pause() {} }, () => {})
    cinema.play('clean', () => {
      check.disconnect()
      resolve(stats)
    })
  }))
  console.log(engine, info)
  assert.ok(info.updates > 0 && info.clock > 14)
  assert.equal(info.poster, false)
  assert.equal(info.ended, 1)
  assert.ok(info.captions >= 3)
  assert.deepEqual(errors, [])
  console.log('PASS', engine, warnings.size, 'warnings')
} finally {
  await close()
}

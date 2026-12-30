// Render the score and effects in the browser's own Web Audio engine.
// Only the optional English voice track uses recorded media.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const source = await bundle({ write: false, entryPoints: ['src/sound.js'], globalName: 'AudioTest' })
const score = await bundle({ write: false, entryPoints: ['src/jazz.js'], globalName: 'ScoreTest' })
const { browser, base, engine, close } = await harness()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })
const { errors } = diagnostics(page)
try {
  await page.addScriptTag({ content: source.outputFiles[0].text })
  await page.addScriptTag({ content: score.outputFiles[0].text })
  const rendered = await page.evaluate(async () => {
    const { Sound } = window.AudioTest
    const { jazz } = window.ScoreTest
    const rate = 22050
    function setup(seconds) {
      const sound = new Sound(false)
      const ctx = sound.ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate)
      sound.main = ctx.createGain()
      sound.main.gain.value = .52
      sound.main.connect(ctx.destination)
      sound.noise = ctx.createBuffer(1, 3 * rate, rate)
      const samples = sound.noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      return sound
    }
    const levels = {}
    const peak = data => {
      let loudest = 0
      for (const n of data) loudest = Math.max(loudest, Math.abs(n))
      return loudest
    }
    for (const name of ['light', 'uv', 'magnet', 'acid', 'clue', 'miss', 'impact', 'stamp', 'combo',
      'heartbeat', 'muted']) {
      const sound = setup(1.7)
      if (name === 'muted') {
        sound.setMuted(true)
        sound.play('impact')
        sound.heartbeat(1)
      } else if (name === 'heartbeat') sound.heartbeat(1)
      else sound.play(name)
      const data = (await sound.ctx.startRendering()).getChannelData(0)
      levels[name] = peak(data)
    }
    const pitches = []
    const fx = setup(1)
    fx.tone = hz => pitches.push(hz)
    for (let i = 1; i <= 6; i++) fx.play('clue', i)
    // Fill a full three-chorus cycle and the first downbeat after it.
    // Advancing the scheduler here changes no clock in the playing game.
    const cycle = 3 * 16 * 4 * 60 / 74
    const track = setup(cycle + 2)
    let t = 0
    const clock = new Proxy(track.ctx, {
      get(target, key) {
        if (key === 'currentTime') return t
        const value = target[key]
        return typeof value === 'function' ? value.bind(target) : value
      }
    })
    const schedule = jazz(clock, track.main, track.noise)
    for (; t < cycle + 1; t += .35) schedule()
    const music = (await track.ctx.startRendering()).getChannelData(0)
    let quietest = 1
    for (let i = 0; i + rate <= music.length; i += rate) {
      quietest = Math.min(quietest, peak(music.subarray(i, i + rate)))
    }
    return { levels, pitches: pitches.filter((_, i) => i % 2 === 0), quietest, loudest: peak(music) }
  })
  for (const [key, level] of Object.entries(rendered.levels)) {
    if (key === 'muted') assert.equal(level, 0)
    else assert.ok(level > .001 && level < 1, `${key}: ${level}`)
  }
  assert.ok(rendered.pitches.every((x, i, arr) => !i || x > arr[i - 1]))
  assert.ok(rendered.quietest > .001 && rendered.loudest < 1)
  console.log(engine, rendered)

  await page.addInitScript(() => {
    window.started = 0
    const Constructor = window.AudioContext
    const fail = location.search.includes('fail')
    window.AudioContext = class extends Constructor {
      constructor() {
        super()
        window.started++
        window.live = this
        if (fail) {
          Object.defineProperty(this, 'state', { value: 'suspended' })
          this.resume = () => Promise.reject(new DOMException('Audio disabled', 'NotAllowedError'))
        }
      }
    }
    const connect = GainNode.prototype.connect
    GainNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) window.master = this
      if (target === window.master) {
        if (!window.rainBus) window.rainBus = this
        else if (!window.musicBus) window.musicBus = this
      }
      return connect.call(this, target, ...args)
    }
  })
  await page.goto(base)
  assert.equal(await page.evaluate(() => window.started), 0)
  await page.click('#menu')
  await page.waitForFunction(() => window.live?.state === 'running')
  await page.click('[data-action=close]')
  await page.click('#sound')
  await page.waitForFunction(() => window.master.gain.value < .001)
  await page.click('#sound')
  await page.waitForFunction(() => window.master.gain.value > .51)
  assert.equal(await page.evaluate(() => window.started), 1)
  if (await page.locator('#opening .listen').count()) {
    await page.click('#opening .listen')
    await page.waitForFunction(() => {
      const a = document.querySelector('#voice')
      return !a.paused && a.currentTime > .25 && window.master.gain.value > .51 &&
        window.musicBus.gain.value < .21 && window.rainBus.gain.value < .037 && window.rainBus.gain.value > .03
    })
    await page.click('[data-action=skip-cut]')
    await page.waitForFunction(() => document.querySelector('#voice').paused &&
      window.master.gain.value > .51 && window.musicBus.gain.value > .98 && window.rainBus.gain.value > .046)
    console.log(engine, 'background ducks under speech and returns after skip')
  }
  await page.goto(base + '?fail')
  await page.click('#menu')
  await page.waitForSelector('#sound:disabled')
  await page.click('[data-action=close]')
  await page.click('[data-action=start]')
  await page.waitForSelector('#game[data-phase=intro]')
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
  assert.deepEqual(errors, [])
  console.log(engine, 'gesture, mute, unmute and rejected resume PASS')
} finally {
  await close()
}

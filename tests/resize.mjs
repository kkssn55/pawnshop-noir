// Frames rest while a window covers the counter. Then the player drags the edge
// of the browser, turns the phone or comes back from another app, and the
// canvases behind the window are empty. The next refresh has to show the whole
// counter again, just as if the window had been opened at that size.
import assert from 'node:assert/strict'
import { diagnostics, harness } from './setup.mjs'
import { inspect, phase, press, stage, turn, weighing } from './stage.mjs'

function observe() {
  const get = id => document.getElementById(id)
  const canvases = () => ['scene', 'room', 'rain'].map(get).filter(canvas => !canvas.hidden)
  const empty = canvas => {
    const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d')
    copy.drawImage(canvas, 0, 0)
    return !copy.getImageData(0, 0, canvas.width, canvas.height).data.some(value => value)
  }
  // The page can only read a 3D canvas after the refresh if it keeps its picture.
  const { getContext } = HTMLCanvasElement.prototype
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    return getContext.call(this, type, type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options)
  }
  window.draws = 0
  const { clear } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.clear = function (mask) {
    window.draws++
    clear.call(this, mask)
  }
  // Look at the first frame after each change that the player can see. A
  // canvas that is still empty then would flash, or stay that way. One that
  // still has the old size is stretched.
  const blanks = () => canvases().flatMap(canvas => {
    const { id, width, height, clientWidth, clientHeight } = canvas
    if (Math.abs(width / clientWidth / height * clientHeight - 1) > .01) return id + ' is stretched'
    // A slow device keeps the room on a canvas of its own. In front of it is
    // nothing before the visitor puts the item down.
    if (id === 'scene' && !get('room').hidden && get('game').dataset.phase === 'intro') return []
    return empty(canvas) ? id + ' is empty' : []
  })
  let changed = false
  const change = () => { changed = true }
  window.addEventListener('resize', change)
  document.addEventListener('visibilitychange', change)
  document.addEventListener('DOMContentLoaded', () =>
    new MutationObserver(change).observe(get('game'), { attributeFilter: ['aria-busy'] }))
  window.looks = 0
  window.blanks = []
  window.drag = 0
  window.look = () => {
    const game = get('game')
    if (!changed || document.hidden || !get('cinema').hidden || game.getAttribute('aria-busy') === 'true' ||
        game.dataset.phase === 'opening') return
    changed = false
    window.looks++
    window.blanks.push(...blanks())
    // The next refresh comes with the edge of the window at another place.
    if (!window.drag) return
    game.style.height = --window.drag ? innerHeight - window.drag + 'px' : ''
    window.dispatchEvent(new Event('resize'))
  }
  // A browser may drop a picture that rests, and tell nobody.
  window.drop = () => { for (const canvas of canvases()) canvas.width = canvas.width }
  // A phone can still have the old size at the last event about being turned.
  // The page is laid out anew later, and shown at once. The next frame of the
  // game would be too late.
  window.late = height => new Promise(resolve => {
    window.held = true
    window.refresh(() => window.refresh(() => {
      get('game').style.height = height
      setTimeout(() => {
        window.looks++
        window.blanks.push(...blanks())
        window.held = false
        resolve()
      })
    }))
  })
}

// The veils in front of the counter would hide most differences.
const style = `#scrim, .shade, #ending, .top, .bottom-ui, #incident, #tip, #balance, #effects { visibility: hidden !important }
  * { animation: none !important; transition: none !important }`
const show = ({ page }) => page.screenshot({ style })

async function resize({ page }, [width, height]) {
  await page.setViewportSize({ width, height })
  await page.waitForFunction(size => innerWidth + '/' + innerHeight === size, width + '/' + height, { polling: 20 })
}

async function change(test, label, act) {
  const { page } = test
  await act()
  await page.evaluate(() => window.settle())
  const { looks, blanks } = await page.evaluate(() => {
    const { looks, blanks } = window
    window.looks = 0
    window.blanks = []
    return { looks, blanks }
  })
  assert.ok(looks > 0, label + ': no frame')
  assert.deepEqual(blanks, [], label + ': wrong in the first frame')
  assert.deepEqual(test.errors, [], label)
}

// Each window stays open all the time. "shots" holds the counter as it looks
// when the window is opened at the first and at the second size. Where the deal
// has gone on in between there is only the first one.
async function rounds(test, name, shots) {
  const { page, sizes } = test
  const cover = hidden => page.evaluate(hidden => window.cover(hidden), hidden)
  const away = async act => {
    await cover(true)
    await act()
    await cover(false)
  }
  for (const [round, i, act] of [
    ['new size', 1, () => resize(test, sizes[1])],
    ['old size again', 0, () => resize(test, sizes[0])],
    ['new size while away', 1, () => away(() => resize(test, sizes[1]))],
    ['old size again while away', 0, () => away(() => resize(test, sizes[0]))],
    ['pictures dropped while away', 0, () => away(() => page.evaluate(() => window.drop()))],
    ['new layout after all events', 2, () => page.evaluate(() => window.late('80%'))],
    ['old layout after all events', 0, () => page.evaluate(() => window.late(''))]
  ]) {
    const label = `${test.name}, ${name}, ${round}`
    await change(test, label, act)
    const draws = await page.evaluate(() => window.draws)
    const end = Date.now() + 10000
    let same = !shots[i]
    while (!same && Date.now() < end) same = shots[i].equals(await show(test))
    assert.ok(same, label + ': not the same picture')
    await page.evaluate(() => window.settle())
    assert.equal(await page.evaluate(() => window.draws), draws, label + ': draws on behind the window')
    assert.equal(await page.locator('#room').isHidden(), !!test.phone, label + ': wrong way of drawing')
  }
  console.log(test.name.padEnd(7), name)
}

async function card(test) {
  const { page, sizes } = test
  await inspect(page)
  await page.locator('[data-clue=seconds]:visible').click()
  // The clue ink on the back glows behind the card.
  await press(page, 'dialog.note[open] [data-action=close]')
  await turn(page)
  await page.evaluate(() => window.settle(2000))
  const shots = []
  for (const i of [1, 0]) {
    await resize(test, sizes[i])
    await page.evaluate(() => window.settle())
    await press(page, '#ledger [data-action=note]')
    await page.waitForSelector('dialog.note[open] canvas')
    shots[i] = await show(test)
    if (i) await press(page, 'dialog.note[open] [data-action=close]')
  }
  await rounds(test, 'evidence card', shots)
}

async function deal(test) {
  const { page, sizes } = test
  await weighing(page)
  // Draw everybody at rest, on the copy of a slow device as well.
  await page.evaluate(() => window.settle(2000))
  await change(test, test.name + ', secret', () => resize(test, sizes[1]))
  await change(test, test.name + ', secret', () => resize(test, sizes[0]))
  await press(page, '[data-action=talk]')
  await press(page, '[data-action=start-balance]')
  await page.evaluate(() => window.settle())
  await press(page, '#menu')
  const shots = [await show(test)]
  await rounds(test, 'menu over the deal', shots)
  await press(page, '[data-action=leave]')
  await page.waitForSelector('#cinema:not([hidden])')
  await change(test, test.name + ', new size during the film', async () => {
    await resize(test, sizes[1])
    await press(page, '[data-action=skip-film]')
    await phase(page, 'ending')
  })
  await change(test, test.name + ', ending', () => resize(test, sizes[0]))
  // The scale still stands on the desk, as the deal has left it.
  await rounds(test, 'ending', shots)
}

// The menu is open already when the first visitor is there.
async function loading(test) {
  const { page, sizes } = test
  await change(test, test.name + ', menu while loading', () => phase(page, 'intro'))
  const shot = await show(test)
  await press(page, 'dialog.menu[open] [data-action=close]')
  await page.evaluate(() => window.settle(2000))
  assert.ok(shot.equals(await show(test)), test.name + ', menu closed: the visitor stands elsewhere')
  // Everything drawn anew has to look like this, too.
  await change(test, test.name + ', intro', () => resize(test, sizes[1]))
  await change(test, test.name + ', intro', () => resize(test, sizes[0]))
  assert.ok(shot.equals(await show(test)), test.name + ', intro: the visitor stands elsewhere')
  console.log(test.name.padEnd(7), 'menu while loading')
}

// A display with 120 Hz draws every second refresh. An empty canvas in between
// would flicker all the time while the player drags the edge of the window.
async function drag(test) {
  const { page } = test
  await inspect(page)
  await page.evaluate(() => { window.pace = 1000 / 120 })
  await change(test, test.name + ', back at 120 Hz', () => page.evaluate(() => {
    window.cover(true)
    window.drop()
    window.cover(false)
  }))
  await change(test, test.name + ', dragged at 120 Hz', async () => {
    await page.evaluate(() => {
      window.drag = 9
      window.dispatchEvent(new Event('resize'))
    })
    await page.waitForFunction(() => !window.drag, null, { polling: 50 })
  })
  console.log(test.name.padEnd(7), 'dragged at 120 Hz')
}

// Pages of one browser share a graphics process, and wait for each other there.
const groups = [
  [
    { name: 'phone', phone: true, play: card, sizes: [[390, 700], [700, 390]], context: { isMobile: true, hasTouch: true } },
    { name: 'slow', play: card, sizes: [[800, 500], [640, 480]] }
  ], [
    { name: 'phone', phone: true, play: deal, sizes: [[640, 400], [520, 440]], plain: true, context: { reducedMotion: 'no-preference' } },
    { name: 'slow', play: deal, sizes: [[640, 400], [520, 440]], plain: true }
  ], [
    { name: 'phone', phone: true, play: loading, sizes: [[640, 400], [520, 440]], early: true },
    { name: 'slow', play: loading, sizes: [[640, 400], [520, 440]], early: true },
    { name: 'phone', phone: true, play: drag, sizes: [[640, 400]] }
  ]
]

async function run(tests) {
  const { browser, base, close } = await harness()
  try {
    await Promise.all(tests.map(async test => {
      const [width, height] = test.sizes[0]
      const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US', reducedMotion: 'reduce', ...test.context })
      const page = test.page = await context.newPage()
      test.errors = test.plain ? [] : diagnostics(page).errors
      page.on('pageerror', error => test.errors.push(error.message))
      await page.addInitScript(stage, test)
      await page.addInitScript(observe)
      // Without the scans the way to the last scene is shorter.
      if (test.plain) await page.route('**/*.glb', route => route.abort())
      await page.goto(base + '?lots=watch,jewel_box,chalice')
      await page.locator('[data-action=start]').evaluate((button, early) => {
        button.click()
        if (early) document.getElementById('menu').click()
      }, !!test.early)
      await test.play(test)
      assert.deepEqual(test.errors, [], test.name)
    }))
  } finally {
    await close()
  }
}

await Promise.all(groups.map(run))
console.log('the counter behind a window follows a new size PASS')

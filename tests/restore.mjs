// A phone takes the graphics memory away, for example while another app is
// open. Every canvas loses its pixels: the clue ink, the desk, the light of the
// lamp, the reflections, the rain and the evidence card. The player has to get
// back the very same picture, without touching anything.
import assert from 'node:assert/strict'
import { bundle } from '../tools/build.mjs'
import { diagnostics, harness } from './setup.mjs'

function prepare({ phone }) {
  // A fast graphics chip draws the room anew in every frame. The game takes the
  // software renderer of this machine for a slow one and keeps a copy instead.
  if (phone) {
    const { getParameter } = WebGL2RenderingContext.prototype
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === this.RENDERER ? 'Phone GPU' : getParameter.call(this, name)
    }
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const { getContext } = HTMLCanvasElement.prototype
  const papers = new Set(), context = canvas => getContext.call(canvas, '2d')
  // A picture starts with the size of its canvas, the first time and again.
  window.paints = 0
  const size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    ...size,
    set(width) {
      if (papers.has(this) && !this.isConnected) window.paints++
      size.set.call(this, width)
    }
  })
  // A clock that ticks with the frames, however slow this machine is. There are
  // only a few of them, to leave the renderer to the other pages. settle() can
  // skip the seconds in which a visitor still moves. Painting takes a phone long.
  const refresh = window.requestAnimationFrame.bind(window)
  let time = 0, frames = 0, painted = 0
  performance.now = () => time
  window.requestAnimationFrame = callback => setTimeout(async () => {
    while (document.hidden) await wait(20)
    refresh(() => {
      frames++
      time += window.paints === painted ? 17 : 120
      painted = window.paints
      callback(time)
    })
  }, 80)
  // Another app covers the browser. No frames until the player comes back.
  window.cover = hidden => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }
  window.settle = async (skip = 0) => {
    time += skip
    const enough = frames + 4
    while (frames < enough) await wait(20)
  }
  window.returned = 0
  const back = () => { window.returned++ }
  HTMLCanvasElement.prototype.getContext = function (type, ...options) {
    if (type === '2d') papers.add(this)
    else this.addEventListener('webglcontextrestored', back)
    return getContext.call(this, type, ...options)
  }
  const scene = () => document.getElementById('scene')
  // On a slow device the game copies its room from the 3D canvas. These copies
  // come and go, only the one on the page counts.
  const { drawImage } = CanvasRenderingContext2D.prototype
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...place) {
    if (source === scene()) papers.delete(this.canvas)
    return drawImage.call(this, source, ...place)
  }
  const pictures = () => [...papers].filter(canvas => canvas.width)
  // The room stays for the whole game. A visitor leaves and a card is closed,
  // and nobody needs their pictures any more.
  let room
  const departed = []
  window.furnish = () => { room = new Set(papers) }
  window.depart = width => {
    for (const canvas of pictures()) {
      if (canvas.isConnected || room.has(canvas) || (width && canvas.width !== width)) continue
      papers.delete(canvas)
      departed.push(canvas)
    }
  }
  const pixels = canvas => {
    const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })
    copy.drawImage(canvas, 0, 0)
    return copy.getImageData(0, 0, canvas.width, canvas.height).data
  }
  const empty = data => !data.some(value => value)
  const name = canvas => canvas.id || (canvas.isConnected ? 'card' : canvas.width + 'x' + canvas.height)
  let known
  window.remember = () => {
    known = new Map(pictures().map(canvas => [canvas, pixels(canvas)]))
    return [...known].map(([canvas, data]) => name(canvas) + (empty(data) ? ' is empty' : ''))
  }
  // The browser may round a colour the other way. Anything beyond that counts.
  window.changes = () => [...known].flatMap(([canvas, before]) => {
    const after = pixels(canvas)
    if (after.length === before.length && before.every((value, i) => Math.abs(value - after[i]) <= 2)) return []
    return name(canvas) + (empty(after) ? ' is empty' : ' differs')
  })
  window.leftovers = () => departed.filter(canvas => !empty(pixels(canvas))).length
  const wipe = canvas => {
    const ctx = context(canvas)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }
  const lose = async () => {
    const before = window.returned
    const extension = scene().getContext('webgl2').getExtension('WEBGL_lose_context')
    extension.loseContext()
    await wait(150)
    extension.restoreContext()
    while (window.returned === before) await wait(20)
  }
  // Safari reports the loss on the 3D canvas alone.
  window.wipe = () => pictures().concat(departed).forEach(wipe)
  window.silent = () => {
    window.wipe()
    return lose()
  }
  // The 3D canvas comes back first and gets empty pictures. The others follow one
  // by one: the newest first, and those on the page at the very end, with frames
  // in between.
  window.late = async () => {
    const all = pictures().concat(departed)
    const lost = [...all.filter(canvas => !canvas.isConnected).reverse(), ...all.filter(canvas => canvas.isConnected)]
    lost.forEach(wipe)
    for (const canvas of lost) context(canvas).isContextLost = () => true
    await lose()
    const pause = () => document.hidden ? wait(50) : window.settle()
    await pause()
    for (const canvas of lost) {
      await (canvas.isConnected ? pause() : wait(50))
      wipe(canvas) // Whatever was painted meanwhile went nowhere.
      delete context(canvas).isContextLost
      canvas.dispatchEvent(new Event('contextrestored'))
    }
  }
}

const press = (page, selector) => page.locator(selector).first().evaluate(element => element.click())
const phase = (page, name) => page.waitForSelector(`#game[data-phase=${name}][aria-busy=false]`)

async function inspect(page) {
  await phase(page, 'intro')
  await press(page, '[data-action=approach]')
  await press(page, '[data-action=present]')
  await phase(page, 'inspect')
}
// The back of the watch bears a crack and a number that only shows here.
const turn = async page => {
  await press(page, '[data-action=uv]')
  await press(page, '[data-action=flip]')
  await page.evaluate(() => window.settle())
}
const ultraviolet = async page => {
  await inspect(page)
  await turn(page)
}
const card = async page => {
  // The visitor starts at the discovery. Open the card once more from the
  // notebook, when everybody is at rest.
  await page.locator('[data-clue=seconds]:visible').click()
  const width = await page.locator('dialog.note[open] canvas').evaluate(canvas => canvas.width)
  await press(page, 'dialog.note[open] [data-action=probe]') // Opens a new card.
  await press(page, 'dialog.note[open] [data-action=close]')
  await page.evaluate(width => window.depart(width), width)
  await page.evaluate(() => window.settle(2000))
  await press(page, '#ledger [data-action=note]')
  await page.waitForSelector('dialog.note[open] canvas')
}
const night = async page => {
  for (const choice of ['refuse', 'refuse', 'confront']) {
    await inspect(page)
    await press(page, '[data-action=offer]')
    await press(page, 'dialog.bargain[open] [data-action=argue]')
    await press(page, '[data-action=proceed]')
    await press(page, `dialog.offer[open] [data-choice=${choice}]`)
    await phase(page, 'receipt')
    await press(page, '[data-action=farewell]')
    await page.evaluate(() => window.depart())
    await press(page, '[data-action=next]')
  }
}
const weighing = async page => {
  await night(page)
  await press(page, '[data-action=skip-film]')
  await phase(page, 'secret')
}
// A film covers the room. What gets lost meanwhile comes back after it.
const film = async page => {
  await page.waitForSelector('#cinema:not([hidden])')
  await page.evaluate(() => window.silent())
  await press(page, '[data-action=skip-film]')
  await phase(page, 'ending')
  await page.evaluate(() => window.settle())
}
const ending = async page => {
  await press(page, '[data-action=talk]')
  await press(page, '[data-action=start-balance]')
  await page.evaluate(() => window.settle())
  await press(page, '#menu')
  await press(page, '[data-action=leave]')
  await film(page)
}
const again = async page => {
  await night(page)
  // Decline the deal at once, before the scale is on the desk.
  const early = page.evaluate(() => new Promise(resolve => {
    new MutationObserver(() => {
      const leave = document.querySelector('#balance [data-action=leave]')
      if (!leave) return
      resolve(document.querySelector('#game').getAttribute('aria-busy'))
      leave.click()
    }).observe(document.querySelector('#balance'), { childList: true })
  }))
  await press(page, '[data-action=skip-film]')
  assert.equal(await early, 'true', 'the scale was already there')
  await film(page)
  await press(page, '#ending [data-action=restart]')
  await phase(page, 'opening')
  await page.evaluate(() => window.depart())
  // The title hides the room. What gets lost there comes back with the visitor.
  await page.evaluate(() => window.silent())
  await press(page, '[data-action=start]')
  await inspect(page)
}
// Pages of one browser share a graphics process, and wait for each other there.
const groups = [
  [
    { name: 'ultraviolet ink', phone: true, reach: ultraviolet, size: [390, 700] },
    { name: 'slow device', reach: ultraviolet, size: [800, 500] }
  ], [
    { name: 'evidence card open', phone: true, reach: inspect, then: card, size: [640, 400] },
    { name: 'another app open', phone: true, reach: ultraviolet, size: [640, 400], away: true }
  ], [
    // Without the scans there are more painted pictures, some of them at random.
    { name: 'built-in lighter', reach: inspect, size: [640, 400], lots: 'lighter,jewel_box,chalice', plain: true },
    { name: 'built-in weighing', phone: true, reach: weighing, size: [640, 400], plain: true }
  ], [
    { name: 'ending', phone: true, reach: weighing, then: ending, size: [640, 400], plain: true },
    { name: 'second game', reach: again, then: turn, size: [640, 400], plain: true }
  ]
]

// Everything that changes with the clock is not part of the picture. The ending
// would hide most of the room.
const style = `.top, .bottom-ui, #marks, #incident, #tip, #balance, #effects, #ending { visibility: hidden !important }
  * { animation: none !important; transition: none !important }`

async function open(test, { browser, base }) {
  const [width, height] = test.size
  const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US', reducedMotion: 'reduce' })
  const page = test.page = await context.newPage()
  test.errors = test.plain ? [] : diagnostics(page).errors
  page.on('pageerror', error => test.errors.push(error.message))
  await page.addInitScript(prepare, test)
  if (test.plain) await page.route('**/*.glb', route => route.abort())
  await page.goto(base + '?lots=' + (test.lots || 'watch,jewel_box,chalice'))
  await page.locator('[data-action=start]').evaluate(button => {
    button.click()
    window.furnish()
  })
  await test.reach(page)
  // Draw everybody at rest, the copy of a slow device as well.
  await page.evaluate(() => window.settle(2000))
  await page.setViewportSize({ width, height: height + 2 })
  await page.evaluate(() => window.settle())
  await page.setViewportSize({ width, height })
  await page.evaluate(() => window.settle())
  await test.then?.(page)
  assert.equal(await page.locator('#room').isHidden(), !!test.phone, test.name + ': wrong way of drawing')
  test.shot = await page.screenshot({ style })
  const pictures = await page.evaluate(() => window.remember())
  // The light shaft of the lamp has always been empty, so nothing can be lost there.
  assert.deepEqual(pictures.filter(picture => picture.endsWith('empty')), ['256x512 is empty'], test.name)
}

async function compare(test, round) {
  const { page } = test
  const label = `${test.name}, ${round}`
  // The first frame after a loss builds all shaders again, and a visitor who has
  // waited for long moves for two seconds. Give it time.
  const end = Date.now() + 40000
  let same = false, changes
  while (!same && Date.now() < end) {
    await page.evaluate(() => window.settle())
    changes = await page.evaluate(() => window.changes())
    same = !changes.length && test.shot.equals(await page.screenshot({ style }))
  }
  assert.deepEqual(changes, [], label)
  assert.ok(same, label + ': the screen does not show the same picture')
  assert.equal(await page.evaluate(() => window.leftovers()), 0, label + ': old pictures pile up')
  assert.deepEqual(test.errors, [], label)
  // It is over then: no more painting, and a fast device still counts as one.
  const paints = await page.evaluate(() => window.paints)
  await page.evaluate(() => window.settle())
  assert.equal(await page.evaluate(() => window.paints), paints, label + ': paints again and again')
  assert.equal(await page.locator('#room').isHidden(), !!test.phone, label + ': wrong way of drawing')
}

const everywhere = (tests, act) => Promise.all(tests.map(test => act(test.page)))

// The graphics process of the browser dies, and with it the memory of its pages.
async function crash(tests, { browser }) {
  for (const { page } of tests) await page.evaluate(() => { window.returned = 0 })
  const all = await browser.newBrowserCDPSession()
  await all.send('Browser.crashGpuProcess').catch(() => {}) // It cannot answer.
  await everywhere(tests, page => page.waitForFunction(() => window.returned === 1, null, { polling: 100 }))
}

const rounds = [
  ['graphics process gone', crash],
  ['canvases empty without a word', tests => everywhere(tests, page => page.evaluate(() => window.silent()))],
  ['canvases back after the 3D context', tests => everywhere(tests, page => page.evaluate(() => window.late()))]
]

async function run(tests) {
  const session = await harness()
  const { engine, close } = session
  const cover = hidden => everywhere(tests.filter(test => test.away), page => page.evaluate(hidden => window.cover(hidden), hidden))
  try {
    await Promise.all(tests.map(test => open(test, session)))
    for (const [round, happen] of rounds) {
      if (happen === crash && engine !== 'chromium') continue
      await cover(true)
      await happen(tests, session)
      await cover(false)
      await Promise.all(tests.map(test => compare(test, round)))
      for (const { name } of tests) console.log(engine, name.padEnd(20), round)
    }
  } finally {
    await close()
  }
}

// Build everything that the game can paint, whichever visitor brings it, and
// paint it all once more. A random sequence that goes on would show here.
async function gallery() {
  const { outputFiles: [script] } = await bundle({ write: false, logLevel: 'error', stdin: { resolveDir: 'src', contents: `
    import { Group } from 'three'
    import { reflectionMap } from './scene/craft.js'
    import { makeDesk } from './scene/desk.js'
    import { makeLamp } from './scene/lamp.js'
    import { makeCustomer } from './scene/customer.js'
    import { makeScale } from './scene/scale.js'
    import { makeGood } from './scene/goods.js'
    import { makeMark } from './scene/clues.js'
    import { pieces } from './scene/collection.js'
    import { repaint } from './scene/pictures.js'
    import { GOODS } from './game/balance.js'
    import { pools } from './game/catalog.js'
    reflectionMap()
    makeDesk(new Group())
    makeLamp(new Group())
    makeScale()
    for (let i = 0; i < 4; i++) makeCustomer(i)
    GOODS.forEach(makeGood)
    for (const { model, clues } of pools.flat()) {
      const item = pieces[model]()
      for (const clue of clues) makeMark(new Group(), item, clue, false)
    }
    window.repaint = repaint
  ` } })
  const { engine, browser, base, close } = await harness()
  try {
    const page = await browser.newPage()
    await page.addInitScript(prepare, {})
    await page.route('**/game.min.js*', route => route.fulfill({ contentType: 'text/javascript', body: script.text }))
    await page.goto(base)
    const pictures = await page.evaluate(() => window.remember())
    assert.ok(pictures.length > 90, 'only ' + pictures.length + ' pictures')
    const changes = await page.evaluate(() => {
      window.wipe()
      window.repaint()
      return window.changes()
    })
    assert.deepEqual(changes, [], 'painted again')
    console.log(engine, pictures.length, 'pictures painted twice, no difference')
  } finally {
    await close()
  }
}

await Promise.all([gallery(), ...groups.map(run)])
console.log('the same pictures come back after a loss of graphics memory PASS')

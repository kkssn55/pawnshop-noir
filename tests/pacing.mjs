// Draw the counter on displays this machine does not have. A frame dropped at
// 60 Hz, or an uneven rhythm at any rate, shows as stutter when an item turns.
// Count the refreshes between drawn frames, so a slow machine cannot disturb it.
import assert from 'node:assert/strict'
import { diagnostics, harness } from './setup.mjs'

const { engine, browser, base, close } = await harness()

function simulate() {
  // In Chrome the game notices that this machine draws without a graphics chip,
  // and paints the room only when it changes. WebKit calls every one an Apple
  // GPU. The game would paint the room for each of these ten thousand frames.
  const { getParameter } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.getParameter = function (name) {
    const value = getParameter.call(this, name)
    return value === 'Apple GPU' ? 'llvmpipe' : value
  }
  const refresh = window.requestAnimationFrame.bind(window)
  const clock = performance.now.bind(performance)
  let waiting = [], ids = 0, simulated = null, ahead = 0, drawn = 0
  const run = time => {
    const due = waiting
    waiting = []
    for (const { callback } of due) callback(time)
  }
  const real = time => {
    if (simulated === null) run(time + ahead)
    refresh(real)
  }
  refresh(real)
  performance.now = () => simulated ?? clock() + ahead
  window.requestAnimationFrame = callback => {
    waiting.push({ id: ++ids, callback })
    return ids
  }
  window.cancelAnimationFrame = id => { waiting = waiting.filter(entry => entry.id !== id) }
  // The rain moves on every frame of the game and on no other occasion.
  const clear = CanvasRenderingContext2D.prototype.clearRect
  CanvasRenderingContext2D.prototype.clearRect = function (...area) {
    if (this.canvas.id === 'rain') drawn++
    return clear.apply(this, area)
  }
  // "late" is how long other work holds back each callback at most. Chrome
  // and Firefox still pass the time of the refresh, Safari that of the call.
  // "cost" is the work of the graphics chip for one frame. While two frames
  // wait for it, the browser leaves out the callback. Every tenth frame can
  // take longer, as in a game that loads something.
  window.show = ({ hz, step = 0, late = 0, atCall, cost = 0, tenth = cost, refreshes }) => {
    const start = performance.now(), frames = [], unfinished = []
    const round = time => step ? Math.floor(time / step) * step : time
    let seed = 11
    for (let i = 1; i <= refreshes; i++) {
      const time = start + i * 1000 / hz
      seed = seed * 16807 % 2147483647
      simulated = round(time + late * seed / 2147483647)
      while (unfinished[0] <= simulated) unfinished.shift()
      if (unfinished.length > 1) continue
      const before = drawn
      run(atCall ? simulated : round(time))
      if (drawn === before) continue
      frames.push(i)
      unfinished.push(Math.max(simulated, unfinished.at(-1) || 0) + (frames.length % 10 ? cost : tenth))
    }
    ahead = start + refreshes * 1000 / hz + late + 1 - clock()
    simulated = null
    return [...new Set(frames.slice(1).map((n, i) => n - frames[i]))].sort()
  }
}

async function visit() {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, locale: 'en-US' })
  const { errors } = diagnostics(page)
  await page.addInitScript(simulate)
  await page.goto(base + '?lots=watch,jewel_box,chalice')
  const start = async () => {
    await page.locator('[data-action=start]').click()
    // The customer waits here without a time limit, and the scene keeps moving.
    await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  }
  await start()
  const restart = async () => {
    await page.locator('#menu').click()
    await page.locator('[data-action=confirm-restart]').click()
    await page.locator('[data-action=restart]').click()
    await start()
  }
  return { errors, restart, show: display => page.evaluate(display => window.show(display), display) }
}

try {
  const { errors, show } = await visit()
  const clocks = {
    'exact clock': { step: 0, late: 0 },
    'whole milliseconds': { step: 1, late: 0 },
    'late callbacks': { step: 0, late: 5 },
    'late callbacks, whole milliseconds': { step: 1, late: 5 }
  }
  // Refreshes per drawn frame. Only screens above 100 Hz leave some out.
  for (const [hz, every] of [[30, 1], [59.94, 1], [60, 1], [75, 1], [90, 1], [100, 1],
    [120, 2], [144, 2], [165, 2], [240, 3]]) {
    for (const [name, clock] of Object.entries(clocks)) {
      assert.deepEqual(await show({ hz, ...clock, refreshes: 90 }), [every], `${hz} Hz, ${name}`)
    }
  }
  // Safari reports the time of the call. It offers pages about 60 frames a second.
  assert.deepEqual(await show({ hz: 60, step: 1, late: 4, atCall: true, refreshes: 180 }), [1], '60 Hz, Safari')
  // A 90 Hz phone that keeps up apart from some long frames stays at 90 Hz.
  assert.deepEqual(await show({ hz: 90, cost: 8, tenth: 30, refreshes: 900 }), [1, 2], '90 Hz, some long frames')
  assert.deepEqual(await show({ hz: 90, cost: 8, refreshes: 90 }), [1], '90 Hz after some long frames')
  assert.deepEqual(errors, [])
  // One that cannot keep up jumps between one and two refreshes. It has to
  // settle for every second one within ten seconds. Other rates do not change,
  // and the next game tries the full rate again.
  for (const cost of [14, 15, 19]) {
    const { errors, show, restart } = await visit()
    const name = `90 Hz, ${cost} ms for a frame`
    assert.deepEqual(await show({ hz: 90, cost, refreshes: 900 }), [1, 2], name + ', at first')
    assert.deepEqual(await show({ hz: 90, cost, refreshes: 270 }), [2], name)
    for (const [hz, every] of [[60, 1], [75, 1], [120, 2]]) {
      assert.deepEqual(await show({ hz, refreshes: 90 }), [every], `${hz} Hz after ${name}`)
    }
    await restart()
    assert.deepEqual(await show({ hz: 90, refreshes: 90 }), [1], '90 Hz in the next game after ' + name)
    assert.deepEqual(errors, [])
  }
  console.log(engine, '10 refresh rates with exact, rounded and late clocks, weak 90 Hz phones: even frames PASS')
} finally {
  await close()
}

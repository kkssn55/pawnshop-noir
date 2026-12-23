// What the tests of the pictures share: a device to play on, a clock that waits
// for this machine, and the way to each scene.

// Runs in the page before the game.
export function stage({ phone }) {
  // A fast graphics chip draws the room anew in every frame. The game takes the
  // software renderer of this machine for a slow one and keeps a copy instead.
  // WebKit calls every graphics chip an Apple GPU, this renderer as well.
  const { getParameter } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.getParameter = function (name) {
    if (phone && name === this.RENDERER) return 'Phone GPU'
    const value = getParameter.call(this, name)
    return value === 'Apple GPU' ? 'llvmpipe' : value
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  // A clock that ticks with the frames, however slow this machine is. There are
  // only a few of them, to leave the renderer to the other pages. settle() can
  // skip the seconds in which a visitor still moves. Painting takes a phone long.
  const refresh = window.refresh = window.requestAnimationFrame.bind(window)
  const cancelled = new Set()
  let time = 0, frames = 0, painted = 0
  window.paints = 0
  window.pace = 17
  // A test can stop the frames, and look at each of them. The game has elements
  // with short names, which the window would offer in place of missing values.
  window.held = false
  window.look = () => {}
  performance.now = () => time
  window.requestAnimationFrame = callback => {
    const id = setTimeout(async () => {
      while (document.hidden || window.held) await wait(20)
      refresh(() => {
        if (cancelled.delete(id)) return
        frames++
        time += window.paints === painted ? window.pace : 120
        painted = window.paints
        callback(time)
        window.look()
      })
    }, 80)
    return id
  }
  window.cancelAnimationFrame = id => cancelled.add(id)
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
}

export const press = (page, selector) => page.locator(selector).first().evaluate(element => element.click())
export const phase = (page, name) => page.waitForSelector(`#game[data-phase=${name}][aria-busy=false]`)

export async function inspect(page) {
  await phase(page, 'intro')
  await press(page, '[data-action=approach]')
  await press(page, '[data-action=present]')
  await phase(page, 'inspect')
}

// The back of the watch bears a crack and a number that only shows here.
export async function turn(page) {
  await press(page, '[data-action=uv]')
  await press(page, '[data-action=flip]')
  await page.evaluate(() => window.settle())
}

export async function night(page) {
  for (const choice of ['refuse', 'refuse', 'confront']) {
    await inspect(page)
    await press(page, '[data-action=offer]')
    await press(page, 'dialog.bargain[open] [data-action=argue]')
    await press(page, '[data-action=proceed]')
    await press(page, `dialog.offer[open] [data-choice=${choice}]`)
    await phase(page, 'receipt')
    await press(page, '[data-action=farewell]')
    await page.evaluate(() => window.depart?.())
    await press(page, '[data-action=next]')
  }
}

export async function weighing(page) {
  await night(page)
  await press(page, '[data-action=skip-film]')
  await phase(page, 'secret')
}

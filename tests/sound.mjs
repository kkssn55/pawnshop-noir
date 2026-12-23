// Refuse the speaker, as a phone call or another app does. The game goes on
// without sound, and the next gesture after that has to bring it back.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'

const { browser, base, engine, close } = await harness()

// ?refuse=2 turns down the first two starts. With ?late=250 each answer takes
// that much longer than the one before. ?hold leaves the first context
// waiting until the test calls free(). ?quiet keeps the band silent. It plans
// its next notes every 350 ms, and a slow machine would count them as well.
function speaker() {
  const query = new URLSearchParams(location.search)
  const late = Number(query.get('late') || 0)
  let refusals = Number(query.get('refuse') || 0)
  let delay = 0
  if (query.has('quiet')) {
    const every = window.setInterval
    window.setInterval = (work, ms) => ms === 350 ? 0 : every(work, ms)
  }
  const freed = new Promise(resolve => { window.free = resolve })
  window.notes = 0
  window.contexts = []
  const Constructor = window.AudioContext
  window.AudioContext = class extends Constructor {
    constructor() {
      super()
      window.contexts.push(this)
      this.held = refusals > 0 || (query.has('hold') && window.contexts.length === 1)
    }
    get state() { return window.call || (this.held && super.state !== 'closed' ? 'suspended' : super.state) }
    async resume() {
      if (window.call) return new Promise(() => {})
      if (refusals > 0) {
        refusals--
        delay += late
        if (delay) await new Promise(resolve => setTimeout(resolve, delay))
        throw new DOMException('Failed to start the audio device', 'InvalidStateError')
      }
      if (this === window.contexts[0] && query.has('hold')) await freed
      this.held = false
      return super.resume()
    }
  }
  const connect = GainNode.prototype.connect
  GainNode.prototype.connect = function (target, ...args) {
    if (target === this.context.destination) window.master = this
    return connect.call(this, target, ...args)
  }
  const start = OscillatorNode.prototype.start
  OscillatorNode.prototype.start = function (...args) {
    window.notes++
    return start.apply(this, args)
  }
}

async function visit(query, play) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })
  const { errors } = diagnostics(page)
  page.setDefaultTimeout(9000)
  await page.addInitScript(speaker)
  await page.goto(base + query)
  const button = page.locator('#sound')
  await play({
    page, button,
    shows: on => page.waitForSelector(`#sound:enabled[aria-pressed=${on}]`),
    audible: () => page.waitForFunction(() =>
      window.contexts.at(-1).state === 'running' && window.master.gain.value > .51),
    open: () => page.evaluate(() => window.contexts.filter(context => context.state !== 'closed').length),
    // Open and close the menu. Both make a sound.
    menu: (times = 1) => page.evaluate(times => {
      for (let i = 0; i < times; i++) {
        document.querySelector('#menu').click()
        document.querySelector('[data-action=close]').click()
      }
      return window.notes
    }, times),
  })
  assert.deepEqual(errors, [], query)
  await page.close()
}

try {
  await Promise.all([
    // A speaker that never becomes free. The button says that there is no
    // sound, but it does not give up.
    visit('?refuse=999', async ({ page, button, shows }) => {
      await page.keyboard.press('x')
      await shows(false)
      assert.equal(await button.getAttribute('title'), 'Enable sound')
      await page.click('[data-action=start]')
      await page.waitForSelector('#game[data-phase=intro]')
      await shows(false)
    }),
    // A start that gets no answer at all. A phone can leave it like that.
    visit('?hold', async ({ page, shows, audible, open }) => {
      await page.keyboard.press('x')
      await shows(true)
      await shows(false)
      await page.keyboard.press('x')
      await shows(true)
      await audible()
      assert.equal(await open(), 1)
    }),
  ])

  // One refusal. Any later gesture brings the sound back, also while the
  // sound button still has the focus.
  await visit('?refuse=1', async ({ page, button, shows, audible, open }) => {
    await page.keyboard.press('x')
    await shows(false)
    await button.focus()
    await page.keyboard.press('x')
    await shows(true)
    await audible()
    assert.equal(await open(), 1)
  })

  // Two refusals on one context. The second arrives after a new one has taken
  // over, and must not take that down as well.
  await visit('?refuse=2&late=250', async ({ page, shows, audible, open }) => {
    await page.keyboard.press('x')
    await page.keyboard.press('x')
    await shows(false)
    await page.keyboard.press('x')
    await shows(true)
    await page.waitForTimeout(500)
    await audible()
    await shows(true)
    assert.equal(await open(), 1)
  })

  // The button itself asks again. It must not mute what it has just restored.
  const ways = [button => button.click({ delay: 60 }), button => button.press('Enter')]
  for (const press of ways) {
    await visit('?refuse=1', async ({ page, button, shows, audible }) => {
      await page.keyboard.press('x')
      await shows(false)
      await press(button)
      await shows(true)
      await audible()
      await press(button)
      await shows(false)
      await page.waitForFunction(() => window.master.gain.value < .001)
      await page.reload()
      await shows(false)
      await page.evaluate(() => localStorage.clear())
    })
  }

  // After a phone call the button still says that the sound is on. The first
  // press has to bring it back, not to mute it.
  await visit('', async ({ page, button, shows, audible }) => {
    await page.keyboard.press('x')
    await audible()
    await page.evaluate(() => { window.contexts[0].held = true })
    await button.click()
    await audible()
    await shows(true)
    await button.click()
    await shows(false)
  })

  // The clock of a context that is still starting or interrupted stands still.
  // Nothing may pile up on it, or it would all sound at once afterwards.
  await visit('?hold&quiet', async ({ page, audible, menu }) => {
    await page.keyboard.press('x')
    assert.equal(await menu(20), 0)
    await page.waitForTimeout(2100)
    await page.evaluate(() => window.free())
    await audible()
    assert.equal(await menu(0), 0)
    const once = await menu()
    assert.ok(once > 0)
    await page.evaluate(() => { window.call = 'interrupted' })
    assert.equal(await menu(20), once)
    // The last sound is recent enough to be heard. The others are over.
    await page.evaluate(() => { window.call = '' })
    await page.keyboard.press('x')
    const heard = await menu(0)
    assert.ok(heard > once && heard <= 2 * once, `${heard} notes after the call, ${once} for one visit to the menu`)
    assert.equal(await menu(), heard + once)
  })
  console.log(engine, 'refused and unanswered starts, recovery, sound button and interruption PASS')
} finally {
  await close()
}

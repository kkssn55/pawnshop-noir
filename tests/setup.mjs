import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { chromium, webkit, firefox } from 'playwright'
import { serve } from '../tools/serve.mjs'

export async function harness(engine = process.env.BROWSER || 'chromium', modelDirectory) {
  const driver = { chromium, firefox, webkit }[engine]
  const browser = await driver.launch({
    executablePath: process.env.BROWSER_BIN ||
      (engine === 'chromium' && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : driver.executablePath()),
    headless: process.env.HEADLESS !== 'false',
    args: engine === 'chromium' ? ['--enable-unsafe-swiftshader'] : []
  })
  let server, base = process.env.GAME_URL
  // file:// tests run with no HTTP server at all.
  if (!base) {
    // An extracted release must run without borrowing any source files.
    server = serve(modelDirectory, process.env.GAME_ROOT).listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port + '/'
  }
  return { engine, browser, base, close: async () => {
    await browser.close()
    server?.close()
  } }
}

export function diagnostics(page) {
  const errors = [], warnings = new Set()
  page.on('pageerror', e => errors.push(e.stack || e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'warning') warnings.add(m.text().replace(/0x[\da-f]+/g, 'GL'))
  })
  return { errors, warnings }
}

// Counter benchmarks measure a player who skips the introduction.
// Use the real control so requests and cancellations remain observable.
export async function skipCut(page, mobile=false) {
  const skip = page.locator('#cutscene [data-action=skip-cut]')
  if (await skip.isVisible()) await (mobile ? skip.tap() : skip.click())
}

// A lit preview can be followed by a sequence of private depth/colour
// draws. Observe the draw target instead of guessing a fixed delay. Does
// not poll GL state, alter the game, or count a framebuffer bind as a draw.
export function observeExposure() {
  const gl=WebGL2RenderingContext.prototype
  const targets=new WeakMap()
  const bind=gl.bindFramebuffer
  gl.bindFramebuffer=function(slot,buffer) {
    if (slot!==this.READ_FRAMEBUFFER) targets.set(this,buffer)
    return bind.apply(this,arguments)
  }
  for (const key of ['drawArrays','drawElements']) {
    const draw=gl[key]
    gl[key]=function(...args) {
      if (this.canvas.id==='scene') window.awaitingResolve=!!targets.get(this)
      return draw.apply(this,args)
    }
  }
}

export async function waitForExposure(page) {
  await page.waitForFunction(()=>!window.awaitingResolve)
  // Frame counters flush at the start of the callback after the display draw.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)))
}

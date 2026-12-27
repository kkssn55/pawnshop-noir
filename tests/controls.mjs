// Low-level pointer and gesture tests. The Chromium protocol supplies real
// multi-touch input. All inspection actions go through the published UI.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics, skipCut } from './setup.mjs'

const { browser, base, close } = await harness('chromium')
const capture = process.env.CAPTURE || 'test-results/controls'
await mkdir(capture, { recursive: true })
const results = []

async function exercise(mobile) {
  const profile = mobile ? 'phone' : 'desktop'
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1366, height: 795 }
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, locale: mobile ? 'ko-KR' : 'pt-BR',
    reducedMotion:process.env.REDUCE?'reduce':'no-preference'
  })
  const page = await context.newPage()
  const { errors, warnings } = diagnostics(page)
  const cdp = await context.newCDPSession(page)
  const wait = ms => page.waitForTimeout(ms)
  const show = selector => page.waitForSelector(selector, { state: 'visible', timeout: 13000 })
  const shot = async label => {
    await page.screenshot({ path: `${capture}/${profile}-${label}.png` })
  }
  const target = selector => page.locator(selector).first()
  const press = selector => mobile ? target(selector).tap() : target(selector).click()
  const action = name => press(`[data-action="${name}"]:visible`)
  const visible = id => show(`[data-clue="${id}"]`)
  const latch = name => show(`#game[data-phase="${name}"][aria-busy=false]`)
  const fire = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: points.map(([x, y], id) => ({ x, y, id }))
  })
  const local = (x, y) => mobile ? [(1 - y) * viewport.width, x * viewport.height]
    : [x * viewport.width, y * viewport.height]
  const turn = async () => {
    const start = local(0.36, 0.42), end = local(0.60, 0.42)
    if (mobile) {
      await fire('touchStart', start)
      await fire('touchMove', end)
      await fire('touchEnd')
    } else {
      await page.mouse.move(...start)
      await page.mouse.down()
      await page.mouse.move(...end, { steps: 4 })
      await page.mouse.up()
    }
  }
  try {
    let guideMs
    if (mobile) await page.addInitScript(() => {
      // Measure from the visibility transition itself. Waiting for the page
      // load event also waits for art and fonts, shortening the observation.
      const observer = new MutationObserver(records => {
        for (const { target } of records) {
          if (target.id !== 'orientation') continue
          if (!target.hidden) window.guideShown = performance.now()
          else if (window.guideShown) {
            window.guideDuration = performance.now() - window.guideShown
            observer.disconnect()
          }
        }
      })
      observer.observe(document, { attributes: true, attributeFilter: ['hidden'], subtree: true })
      // Reproduce a mobile webview which refuses native orientation lock.
      Object.defineProperty(document, 'fullscreenEnabled', { value: false })
      Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false })
      screen.orientation.lock = () => Promise.reject(new Error('No orientation lock'))
    })
    await page.goto(base + '?lots=watch,jewel_box,chalice')
    await latch('opening')
    assert.equal(await target('html').getAttribute('lang'), mobile ? 'ko' : 'en')
    if (mobile) {
      await page.waitForFunction(() => !!window.guideShown)
      await page.waitForSelector('#orientation', { state: 'hidden' })
      guideMs = Math.round(await page.evaluate(() => window.guideDuration))
      assert.ok(guideMs >= 1950 && guideMs < 3000, '2s orientation message')
      await page.reload()
      await latch('opening')
      assert.equal(await target('#orientation').isVisible(), false)
    }
    await action('fullscreen')
    await show('#game:not([data-screen=window])')
    await wait(370)
    const screenMode = await target('#game').getAttribute('data-screen')
    if (!mobile && await page.evaluate(() => document.fullscreenEnabled)) {
      assert.equal(screenMode, 'native')
      assert.ok(await page.evaluate(() => document.fullscreenElement === document.documentElement))
    }
    if (mobile) {
      assert.equal(screenMode, 'fit')
      await show('#game.turned')
    }
    await action('fullscreen')
    await show('#game[data-screen=window]')
    await action('start')
    await skipCut(page, mobile)
    await latch('intro')
    if (mobile) {
      await show('#game[data-screen=window]:not(.turned)')
      assert.equal(await target('#fullscreen').getAttribute('aria-label'), '가로 보기')
      await action('fullscreen')
      await show('#game.turned')
      assert.equal(await target('#fullscreen').getAttribute('aria-label'), '세로 보기로 돌아가기')
    }
    await action('approach')
    await skipCut(page, mobile)
    await action('present')
    await latch('inspect')
    await visible('seconds')
    await turn()
    await visible('crack')
    await turn()
    await visible('seconds')
    await action('reset-view')
    await action('flip')
    await visible('crack')
    await action('flip')
    await visible('seconds')
    await action('uv')
    await visible('powder')
    await press('[data-clue=powder]')
    await show('#tip')
    assert.equal(await page.locator('dialog.note[open]').count(), 0)
    if (mobile) {
      await fire('touchStart', local(0.45, 0.54), local(0.55, 0.54))
      await fire('touchMove', local(0.413, 0.54), local(0.587, 0.54))
      await fire('touchEnd')
    } else {
      await page.mouse.move(...local(0.45, 0.53))
      await page.mouse.wheel(0, -280)
    }
    await wait(490)
    await press('[data-clue=powder]')
    await show('[data-action=note]')
    assert.equal(await page.locator('dialog[open]').count(),0)
    await action('note')
    await show('dialog.note[open]')
    await show('[data-action=probe]')
    const clock = await target('#patience').textContent()
    await wait(1150)
    assert.equal(await target('#patience').textContent(), clock)
    await action('close')
    assert.equal(await page.locator('#ledger .known').count(), 1)
    await action('lamp')
    await action('reset-view')
    await visible('seconds')
    const empty = local(0.369, 0.389)
    if (mobile) {
      await fire('touchStart', empty)
      await wait(670)
      await fire('touchEnd')
      await wait(410)
      await page.touchscreen.tap(...empty)
      await page.touchscreen.tap(...empty)
    } else {
      await page.mouse.dblclick(...empty)
    }
    await visible('crack')
    const guards = await page.evaluate(() => ({
      zoom: visualViewport.scale,
      selection: window.getSelection().toString(),
      callout: ['contextmenu', 'selectstart', 'gesturestart', 'dblclick', 'dragstart'].map(type =>
        document.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))),
      style: getComputedStyle(document.body).userSelect
    }))
    assert.equal(guards.zoom, 1)
    assert.equal(guards.selection, '')
    assert.ok(guards.callout.every(ok => !ok))
    assert.equal(guards.style, 'none')
    if (mobile) {
      await page.setViewportSize({ width: 844, height: 390 })
      await show('#game:not(.turned)')
      await wait(400)
      await shot('natural-landscape')
      await press('[data-clue=crack]')
      await press('[data-action=note][data-index="2"]')
      await show('[data-action=probe]')
      await action('close')
      await page.setViewportSize(viewport)
      await show('#game.turned')
      await action('fullscreen')
      await show('#game[data-screen=window]')
      await wait(370)
      await shot('portrait')
      await action('fullscreen')
      await show('#game.turned')
      // Use a new, full 60-second inspection for the rubbing. Changing
      // viewport and orientation repeatedly can consume a customer on
      // software-rendered CI before this test has even started.
      await action('menu')
      await action('confirm-restart')
      await action('restart')
      await latch('opening')
      await action('start')
      await skipCut(page, mobile)
      await latch('intro')
      if (!await target('#game.turned').count())await action('fullscreen')
      await show('#game.turned')
      await action('approach')
      await skipCut(page, mobile)
      await action('present')
      await latch('inspect')
      // Turned screens swap the X and Y axes. Sweep a real touch under
      // UV, then rub side to side at two heights on the rotated canvas.
      await action('reset-view')
      await action('flip')
      await action('uv')
      await action('zoom')
      const label='[data-clue=registry].focused'
      await show(label)
      const area=await target(label).boundingBox()
      const aim=[area.x+area.width/2,area.y+area.height/2]
      await fire('touchStart',[aim[0],aim[1]+47])
      await wait(320)
      await fire('touchMove',aim)
      await fire('touchEnd')
      await wait(175)
      await press(label)
      const surface='.trace-paper canvas'
      await show(surface)
      const q=await target(surface).boundingBox()
      const trace=(x,y)=>[q.x+q.width*(1-y),q.y+q.height*x]
      await fire('touchStart',trace(.03,.33))
      await fire('touchMove',trace(.97,.33))
      await fire('touchMove',trace(.97,.66))
      await fire('touchMove',trace(.03,.66))
      await fire('touchEnd')
      await show('.readings button:enabled')
      const code=(await target(surface).getAttribute('aria-label')).replace(/\D/g,'')
      assert.equal(code.length,3)
      await shot('turned-print')
      await press('[data-action=read-ink][data-code="'+code+'"]')
      // The bulletin is already visible behind the modal. A touchend
      // can precede the click which records the number by one frame.
      await page.waitForSelector('dialog.rubbing[open]', { state:'hidden', timeout:3000 })
      await show('.bulletin small')
      assert.match(await target('.bulletin small').innerText(),new RegExp(code))
    }
    await action('menu')
    await action(mobile ? 'en' : 'ko')
    await action('close')
    await action('offer')
    await show('dialog.pairing[open]')
    await action('inspect-again')
    await latch('inspect')
    await action('menu')
    await action('confirm-restart')
    await action('restart')
    await latch('opening')
    assert.deepEqual(errors, [])
    results.push({ profile, guideMs, screenMode, guards, errors, warnings: [...warnings] })
    console.log(profile, 'PASS', screenMode, guideMs)
  } catch (error) {
    await shot('failure').catch(() => {})
    console.error(profile, errors)
    throw error
  } finally {
    await context.close()
  }
}

try {
  for (const mobile of (process.env.PHONE_ONLY ? [true] : [false, true])) await exercise(mobile)
} finally {
  await writeFile(capture + '/results.json', JSON.stringify(results, null, 2))
  await close()
}

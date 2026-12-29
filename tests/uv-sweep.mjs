// A hold over empty felt and a sideways UV sweep should not resize the
// drawing buffer or relight a stationary watch. Check both edges of real
// UV ink as well, then collect the serial with the normal game controls.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics, skipCut, observeExposure, waitForExposure } from './setup.mjs'

const { engine, base, browser, close } = await harness()
const out = process.env.CAPTURE || 'test-results/sweep-'+engine
const baseline = !!process.env.BASELINE
const touch = engine === 'chromium' && !!process.env.TOUCH
await mkdir(out, { recursive:true })
const page = await browser.newPage({
  viewport:{ width:844, height:390 }, locale:'en-US', deviceScaleFactor:2,
  isMobile:true, hasTouch:true, reducedMotion:'no-preference'
})
const {errors} = diagnostics(page)
const button = action => page.locator('[data-action="'+action+'"]').first()
const delay = ms => page.waitForTimeout(ms)
const photo = id => page.screenshot({path:out+'/'+id+'.jpg',quality:93,scale:'css'})
try {
  await page.addInitScript(observeExposure)
  await page.addInitScript(()=>{
    window.sweep = { frames:[], changes:[] }
    const gl = WebGL2RenderingContext.prototype
    let draws = 0, triangles = 0, last = ''
    for (const key of ['drawArrays','drawElements']) {
      const draw = gl[key]
      gl[key] = function(...args) {
        if (this.canvas.id === 'scene') {
          draws++
          triangles += args[key === 'drawElements' ? 1 : 2] / 3
        }
        return draw.apply(this,args)
      }
    }
    function tick() {
      const c = document.getElementById('scene')
      if (c) {
        const size = c.width+'x'+c.height
        if (size !== last) sweep.changes.push(last=size)
        if (draws) sweep.frames.push({draws,triangles:Math.round(triangles),size})
      }
      draws = triangles = 0
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const take = async () => page.evaluate(()=>({
    frames:sweep.frames.splice(0), changes:sweep.changes.splice(0),
    beam:document.querySelector('#beam').style.transform,
    focus:document.querySelector('#signal')?.dataset.focus
  }))
  await page.goto(base+'?lots=watch,jewel_box,chalice',{waitUntil:'domcontentloaded'})
  await button('start').tap()
  await skipCut(page,true)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await button('approach').tap()
  await skipCut(page,true)
  await button('present').tap()
  await page.waitForSelector('#game[data-phase=inspect]')
  assert.equal(await page.locator('#scene').getAttribute('data-models'),'watch')
  assert.equal(await page.locator('#scene').getAttribute('data-actor'),'luca')
  await delay(1000)
  const [x,y] = await page.evaluate(()=>{
    for (let y=174;y>=81;y-=15) {
      if ([180,200,220,240,260,280].every(x=>document.elementFromPoint(x,y)?.closest('#play')))
        return [180,y]
    }
    throw Error('No clear path over the counter')
  })
  const client = touch && await page.context().newCDPSession(page)
  const finger = (type, dx=0) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints:type === 'touchEnd' ? [] : [{x:x+dx,y,id:1}]
  })
  const down = () => touch ? finger('touchStart') : page.mouse.down()
  const up = () => touch ? finger('touchEnd') : page.mouse.up()
  await page.mouse.move(x,y)
  await take()
  await down()
  await delay(500)
  await up()
  await delay(950)
  const hold = await take()
  await page.keyboard.press('r')
  await page.keyboard.press('f')
  await button('uv').tap()
  const mark = page.locator('[data-clue=serial].focused')
  await mark.waitFor({state:'visible',timeout:8500})
  await delay(950)
  await page.mouse.move(x,y)
  await page.waitForSelector('#signal[data-focus="0.5"]')
  await delay(480)
  // A private UV exposure can outlast the first 950ms on WebKit.
  // Require zero draws after the finished frame, including while held.
  await waitForExposure(page)
  const far = await take()
  await down()
  await delay(380)
  if (touch) {
    for (let i=1;i<=16;i++) await finger('touchMove',Math.round(i*100/16))
  } else await page.mouse.move(x+100,y,{steps:16})
  await up()
  await delay(850)
  const sweep = await take()
  assert.notEqual(far.beam,sweep.beam)
  assert.equal(sweep.focus,'0.5')
  await photo('outside')
  const box = await mark.boundingBox()
  const cx = box.x + box.width/2, cy = box.y + box.height/2
  await page.mouse.move(cx,cy,{steps:8})
  await page.waitForSelector('#signal[data-focus="3"]')
  const lit = await take()
  await photo('inside')
  await page.mouse.move(x,y)
  await page.waitForSelector('#signal[data-focus="0.5"]')
  await page.mouse.move(cx,cy)
  await page.waitForSelector('#signal[data-focus="3"]')
  await page.touchscreen.tap(cx,cy)
  await page.waitForSelector('[data-action=note][data-index="3"]',{state:'attached'})
  const result = { engine, touch, hold, sweep, lit, confirmed:true, errors }
  await writeFile(out+'/results.json',JSON.stringify(result,null,2))
  console.log(engine,'hold',hold.frames.length,hold.changes,'sweep',sweep.frames.length,sweep.changes,'crossing',lit.frames.length,'errors',errors.length)
  assert.deepEqual(errors,[])
  assert.ok(lit.frames.length > 0)
  if (!baseline) {
    assert.deepEqual(hold.changes,[])
    assert.deepEqual(hold.frames,[])
    assert.deepEqual(sweep.changes,[])
    assert.deepEqual(sweep.frames,[])
  }
} catch (error) {
  await photo('failure')
  throw error
} finally { await close() }

// A gradient switches immediately. The former foreground must never fade
// through it, even on a device where the next frame takes a long time.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics, skipCut } from './setup.mjs'

const { browser, base, engine, close } = await harness()
const out = process.env.CAPTURE || 'test-results/lighting-'+engine
const page = await browser.newPage({ viewport:{ width:652,height:394 },locale:'ko-KR',
  hasTouch:true, isMobile:true, reducedMotion:'no-preference' })
const { errors } = diagnostics(page)
const tap = id => page.locator('[data-action="'+id+'"]').first().tap()
const checks = []
try {
  await mkdir(out, { recursive:true })
  await page.goto(base+'?lots=watch,jewel_box,chalice')
  await tap('start')
  await skipCut(page,true)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await tap('approach')
  await skipCut(page,true)
  await tap('present')
  await page.waitForSelector('#game[data-phase=inspect] .lights')
  await page.waitForTimeout(800)
  await page.evaluate(()=>{
    const bar = document.querySelector('.lights')
    const read = () => Array.from(bar.querySelectorAll('button')).slice(0,2).map(button => ({
      action: button.dataset.action, pressed: button.getAttribute('aria-pressed'),
      ink: getComputedStyle(button).color,
      icon: getComputedStyle(button.querySelector('.icon')).color,
      gradient: getComputedStyle(button).backgroundImage!=='none'
    }))
    window.readLamps = read
    window.changes = []
    new MutationObserver(()=>{
      const first = read()
      requestAnimationFrame(()=>window.changes.push({first,frame:read()}))
    }).observe(bar,{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
  })
  for (const id of ['uv','lamp','uv','lamp']) {
    await tap(id)
    await page.waitForFunction(()=>window.changes.length)
    if (checks.length<2) await page.screenshot({path:out+'/'+id+'.jpg',quality:93,scale:'css'})
    await page.waitForTimeout(300)
    const result=await page.evaluate(()=>({...window.changes.splice(0)[0],settled:readLamps()}))
    const active = result.settled.find(button=>button.pressed==='true')
    assert.equal(active?.action,id)
    assert.equal(active.gradient,true)
    checks.push(result)
  }
  await writeFile(out+'/report.json',JSON.stringify({engine,checks,errors},null,2))
  const stale=checks.filter(r=>[r.first,r.frame].some(v=>JSON.stringify(v)!==JSON.stringify(r.settled))).length
  console.log(engine,'stale foregrounds',stale,'of',checks.length,'errors',errors)
  assert.deepEqual(errors,[])
  for (const row of checks) {
    assert.deepEqual(row.first,row.settled)
    assert.deepEqual(row.frame,row.settled)
  }
} finally { await close() }

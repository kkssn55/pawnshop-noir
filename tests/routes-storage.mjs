// Generate an authentic checkpoint via Session, then use the release bundle
// exclusively through visible controls. No game globals or accelerated clock.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { Session } from '../src/game/session.js'
import { RouteBook } from '../src/game/routes.js'

const capture = process.env.CAPTURE || 'test-results/routes-storage'
await mkdir(capture, {recursive:true})
const visit = (s, id) => {
  s.start()
  s.approach(0)
  s.present()
  s.arrive()
  for (const c of s.current.clues) assert.ok(s.discover(c.id, !!c.uv, 1, 1.4))
  const claim = s.file.claims.findIndex(q => q.accepts.some(key => s.found.has(key)))
  assert.ok(s.callOut(claim, s.file.claims[claim].accepts.find(key => s.found.has(key))).correct)
  s.offer()
  s.argue(s.challenge.best)
  s.proceed()
  assert.ok(s.settle(id))
  s.next()
}
const prior = new Session()
for (const id of ['buy','refuse','confront']) visit(prior, id)
prior.secret()
prior.leaveSecret('brief')
const book = new RouteBook()
assert.ok(book.record(prior))
const progress = new Session()
visit(progress,'cut')
visit(progress,'tip')
const save = JSON.stringify(progress)
const { browser, engine, base, close } = await harness()
const phone = !!process.env.PHONE
const page = await browser.newPage({
  viewport: phone ? {width:390,height:844} : {width:1280,height:720},
  locale:'ko-KR', reducedMotion:'reduce', hasTouch:phone, isMobile:phone
})
const { errors } = diagnostics(page)
page.setDefaultTimeout(60000)
const one = selector => page.locator(selector).first()
const press = selector => phone ? one(selector).tap() : one(selector).click()
const act = action => press(`[data-action="${action}"]:visible`)
const phase = value => page.waitForSelector(`#game[data-phase="${value}"]`)
const stored = key => page.evaluate(k => localStorage.getItem('pawnshop.' + k), key)
const runs = async () => JSON.parse(await stored('routes')).runs
const path = root => page.locator(root + ' .route-node.current').evaluateAll(nodes => nodes.map(n => n.dataset.key))
const first = ['buy','refuse','confront','left','clean']
const last = ['cut','tip','contract','left','hook']
const shot = async name => {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({path:capture + '/' + name + '.jpg', quality:92})
}
const film = async name => {
  await page.waitForSelector(`#cinema[data-film="${name}"]`)
  await act('skip-film')
  await page.waitForSelector('#cinema', {state:'hidden'})
}
try {
  if (process.env.NO_MODELS) await page.route('**/models/*.glb', r => r.fulfill({status:204}))
  await page.addInitScript(([snapshot, savedBook]) => {
    if (sessionStorage.getItem('fixture')) return
    sessionStorage.setItem('fixture', 'set')
    localStorage.setItem('pawnshop.landscape-guide','seen')
    localStorage.setItem('pawnshop.save', snapshot)
    localStorage.setItem('pawnshop.routes', savedBook)
  }, [save, JSON.stringify(book)])
  await page.goto(base)
  await phase('opening')
  assert.match(await one('.resume').innerText(), /3\/3/)
  await act('confirm-restart')
  await press('dialog.confirm .text-btn')
  assert.equal(await stored('save'), save)
  await act('demo')
  await phase('secret')
  await act('leave')
  await phase('opening')
  assert.equal(await stored('save'), save)
  assert.deepEqual(await runs(), [first])
  console.log(engine, 'checkpoint and archive survived demo and cancelled restart')
  await act('start')
  await phase('intro')
  assert.ok((await one('#dialogue p').innerText()).startsWith(progress.echo.ko))
  await act('approach')
  assert.match(await one('[data-action=present]').innerText(), /68s/)
  await act('present')
  await phase('inspect')
  await act('offer')
  await act('argue')
  await act('proceed')
  assert.ok(await one('[data-action=interrogate]').isDisabled())
  assert.equal(await page.locator('[data-choice=expose]').count(), 0)
  await press('[data-choice=contract]')
  await act('farewell')
  await act('next')
  await film('teaser')
  await phase('secret')
  await act('leave')
  await film('hook')
  await phase('ending')
  assert.deepEqual(await path('#ending'), last)
  assert.deepEqual(await runs(), [first, last])
  assert.ok(!await stored('save'))
  await shot('ending')
  await press('#ending [data-action=archive]')
  assert.deepEqual(await path('#overlay'), last)
  await press('#overlay [data-step="-1"]')
  assert.deepEqual(await path('#overlay'), first)
  await page.keyboard.press('ArrowRight')
  assert.deepEqual(await path('#overlay'), last)
  await press('#overlay [data-key=ledger]')
  assert.match(await one('#overlay .route-note').innerText(), /15/)
  await shot('archive')
  await press('#overlay .close')
  await press('#ending [data-action=replay][data-film=hook]')
  await film('hook')
  await phase('ending')
  assert.deepEqual(await runs(), [first, last])
  await press('#ending [data-action=restart]')
  await phase('opening')
  await page.reload()
  await phase('opening')
  assert.equal(await page.locator('.resume').count(), 0)
  await act('menu')
  await act('en')
  await act('close')
  await act('archive')
  assert.deepEqual(await path('#overlay'), last)
  assert.equal(await one('#modal-title').textContent(), 'On the Hook')
  assert.deepEqual(await runs(), [first, last])
  assert.deepEqual(errors, [])
  console.log(engine, 'PASS resume, UV lock, settlement, both reels, history, paging, hints, replay, restart, reload and language')
} catch (e) {
  console.error(errors)
  await shot('failure').catch(()=>{})
  throw e
} finally { await close() }

// Black-box test of the distribution. No state injection, time control or
// private Game hooks. Actions travel through touch, mouse or keyboard input.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { pools } from '../src/game/catalog.js'
import { testimony } from '../src/game/testimony.js'

const env = process.env
const {engine, browser, base, close} = await harness()
const phone = env.PHONE === '1'
const width = Number(env.WIDTH || (phone ? 390 : 1280))
const height = Number(env.HEIGHT || (phone ? 844 : 720))
const viewport = {width,height}
const language = env.LOCALE || 'ko-KR'
const capture = env.CAPTURE || `test-results/contest/${engine}-${width}`
const movie = env.RECORD === '1'
await mkdir(capture, {recursive:true})
const context = await browser.newContext({
  viewport, locale:language, deviceScaleFactor:1, hasTouch:phone, isMobile:phone,
  reducedMotion:env.STILL === '1' ? 'reduce' : 'no-preference',
  ...(movie && {recordVideo:{dir:capture, size:viewport}})
})
// Observe the shipped video elements, including playback recovery. A hidden
// poster fallback must never count as proof that a cutscene actually played.
await context.addInitScript(()=>{
  const samples=window.cinemaProbe=[]
  const clips=new WeakMap()
  function record(event){
    const el=event.target
    if(el.tagName!=='VIDEO'||!el.closest('#cinema')) return
    if(!clips.has(el)){
      const clip={id:el.closest('#cinema').dataset.film, start:Math.round(performance.now()),seconds:0,
        ended:false,playing:false,cc:false,states:[]}
      clips.set(el,clip)
      samples.push(clip)
    }
    const clip=clips.get(el)
    if(event.type!=='timeupdate') clip.states.push(event.type)
    if(event.type==='playing') clip.playing=true
    if(event.type==='ended') clip.ended=true
    if(el.closest('#cinema').querySelector('.film-sub')?.textContent.trim()) clip.cc=true
    clip.seconds=Math.max(clip.seconds,Math.round(el.currentTime*10)/10)
  }
  for(const type of ['loadstart','timeupdate','playing','waiting','ended','error']) document.addEventListener(type,record,true)
})
const page = await context.newPage()
const {errors,warnings} = diagnostics(page)
const start = performance.now()
const rows = []
let run = 'opening'
const elapsed = () => Math.round((performance.now() - start)/10)/100
function log(event, data = '') {
  const time = elapsed()
  console.log(engine, width, run, time, event, typeof data === 'string' ? data : JSON.stringify(data))
  rows.push({run,time,event,data})
}
const plans = {
  ledger: ['cut','tip','expose','won','ledger'],
  clean: ['cut','refuse','confront','left','clean'],
  hook: ['refuse','buy','contract','left','hook'],
  marked: ['buy','buy','blind','left','marked'],
  bust: ['cut','refuse','confront','caught','marked']
}
const detail = env.DETAIL === '1'
const linger = Number(env.LINGER || 0)
const delay = ms => page.waitForTimeout(ms)
const visible = selector => page.locator(selector).first()
const phase = name => visible(`#game[data-phase="${name}"]`).waitFor()
const stored = key => page.evaluate(k=>JSON.parse(localStorage.getItem('pawnshop.'+k) || 'null'),key)
const steps = (env.RUNS || 'ledger,clean,hook,marked').split(',')
const summary = {engine,version:browser.version(), viewport, language, phone, steps, paths:[],rows}
page.setDefaultTimeout(45000)
async function shot(name, pause = 0) {
  if (pause) await delay(pause)
  await page.evaluate(()=>document.fonts.ready)
  const file = run+'-'+name+'.jpg'
  await page.screenshot({path:capture+'/'+file,quality:94,timeout:45000})
  log('shot',file)
}
const press = async (selector, fast = false) => {
  const b=visible(selector)
  if (linger && !fast) await delay(linger)
  const timeout = fast ? 5500 : selector.includes('="start"') ? 90000 : 45000
  if (env.TRACE_INPUT) log('press',selector)
  if (phone) await b.tap({timeout})
  else await b.click({timeout})
}
const act = (id,extra='')=>press(`[data-action="${id}"]${extra}:visible`)
const path = root => page.locator(root+' .route-node.current').evaluateAll(els=>els.map(el=>el.dataset.key))
async function film(id) {
  const root=visible(`#cinema[data-film="${id}"]`)
  await root.waitFor()
  if ((env.FILMS || '').split(',').includes(id)) {
    await shot('film-'+id,2400)
    if (await root.isVisible() && detail) await shot('film2-'+id,4400)
  } else if(await root.isVisible()) {
    await act('skip-film')
  }
  await root.waitFor({state:'hidden'})
  const sample=await page.evaluate(id=>window.cinemaProbe.filter(s=>s.id===id).at(-1),id)
  log('film',{id,skip:!(env.FILMS||'').split(',').includes(id),sample})
}
async function weigh() {
  await act('talk')
  if(detail) await shot('rules',450)
  await act('start-balance')
  const read = () => page.evaluate(()=>{
    const b=document.getElementById('balance')
    const num=s=>parseFloat(b.querySelector(s)?.textContent)
    const target=num('.ruler span:first-child b')
    return {...b.dataset, round:num('#round'),left:num('#turn-clock'),target,
      missing:Math.round(5*(target-num('#weight'))), carried:!!b.querySelector('[data-good][aria-pressed=true]')}
  })
  let round=0, retries=0, view=false
  const deadline = elapsed()+255
  while (elapsed()<deadline) {
    const ui=await read()
    if(ui.status==='won'){
      assert.equal(round,3)
      await shot('won',1100)
      return
    }
    if(ui.status==='review'){
      if (detail && !view) { view=true; await shot('seal') }
      else await delay(95)
      continue
    }
    if(ui.status==='haul'){ await act('collect');continue }
    if(ui.status==='gift'){ await act('perk','[data-id=veil]'); continue }
    if(ui.status==='shop'){
      await act('buy','[data-id=alarm]')
      await act('next-lot')
      continue
    }
    if(ui.status==='caught'||ui.status==='timeout'){
      log('retry',ui.status)
      await shot('retry'+retries)
      assert.ok(++retries<=2)
      await act('retry')
      round=0
      continue
    }
    assert.equal(ui.status,'playing')
    if(ui.round!==round) {
      round=ui.round
      log('lot',{round,target:ui.target})
      if (round===1 || detail) await shot('deal-'+round,100)
      continue
    }
    if(ui.gaze!=='away'||ui.left < (phone ? 2.5 : 1.2)||ui.missing===0||!Number.isFinite(ui.missing)){
      await delay(85); continue
    }
    if(ui.missing<0) { await act('undo'); continue }
    const key=ui.missing>=4?3:ui.missing>=2?2:1
    if (phone || env.MOUSE_SCALE) {
      const id=['fake_gem','broken_watch','scrap_iron'][key-1]
      if(!ui.carried) await press(`[data-good="${id}"]`,true)
      if ((await read()).status==='playing') await press('#drop-zone',true)
    } else {
      await page.keyboard.press(String(key))
      await page.keyboard.press('Enter')
    }
    log('placed',{key,remaining:ui.missing,window:ui.left})
    await delay(125)
  }
  assert.fail('did not settle all three deals')
}

async function play(plan, n) {
  const inspect = ['ledger','clean','bust'].includes(run)
  await phase('opening')
  if (n===0) {
    await shot('title',phone ? 2250 : 900)
    log('renderer',await page.evaluate(()=>{
      const gl=document.querySelector('#scene').getContext('webgl2')
      const info=gl.getExtension('WEBGL_debug_renderer_info')
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    }))
    if (env.SETTINGS) {
      await act('menu')
      await act('motion')
      await act('captions-menu')
      await shot('settings')
      await act('captions-menu')
      await press('#overlay [data-action=close]:visible')
      await act('sound')
    }
  }
  log('request-start')
  await act('start')
  log('start')
  const lots = []
  for(let i=0;i<3;i++){
    await phase('intro')
    const scene=visible('#scene')
    await visible('#game[aria-busy=false]').waitFor()
    const model=await scene.getAttribute('data-item')
    const lot=pools[i].find(l=>l.model===model)
    assert.ok(lot,model)
    lots.push(model)
    const models=(await scene.getAttribute('data-models') || '').split(' ')
    if(!env.ALLOW_FALLBACK) assert.ok(models.includes(model) && models.includes(lot.character), 'model fallback '+models)
    log('intro',{model,models})
    if (!i) log('startup',await page.evaluate(()=>({
      paint:performance.getEntriesByType('paint').map(({name,startTime})=>[name,Math.round(startTime)]),
      dom:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
      elapsed:Math.round(performance.now())
    })))
    if (detail || (i===0 && n===0)) await shot('arrival-'+i,450)
    await act('approach','[data-index="0"]')
    if(detail) await shot('question-'+i,400)
    await act('present')
    await phase('inspect')
    log('counter',model)
    if(inspect){
      if(detail || (i===0 && n===0)) await shot('counter-'+i,250)
      const claims=testimony[model].claims
      const clue=lot.clues.find(c=>c.uv && claims.some(q=>q.accepts.includes(c.id)))
      const index=claims.findIndex(q=>q.accepts.includes(clue.id))
      const ask=await visible('#ask-price').textContent()
      await act('hint','[data-guide=true]')
      const marker=`.marker.located[data-clue="${clue.id}"]`
      await visible(marker).waitFor({timeout:12000})
      if (detail || run==='ledger') await shot('uv-'+i,540)
      await press(marker)
      await visible('dialog.note[open]').waitFor()
      if(detail || (run==='ledger' && !i)) await shot('evidence-'+i,330)
      await act('use-proof','[data-proof="'+clue.id+'"]')
      await act('choose-claim','[data-index="'+index+'"]')
      if(detail || (run==='ledger' && !i)) await shot('challenge-'+i,390)
      await act('call-out')
      await visible('#ask-price').waitFor()
      const price=await visible('#ask-price').textContent()
      assert.notEqual(ask,price)
      log('proof',{clue:clue.id,index,ask,price})
      if(detail || (run==='ledger' && !i)) await shot('lie-'+i,300)
    }
    await act('offer')
    await visible('dialog.bargain[open]').waitFor()
    const question=await visible('#modal-title').textContent()
    const q=lot.challenges.find(x=>Object.values(x.prompt).includes(question))
    assert.ok(q,question)
    await act('argue','[data-index="'+q.best+'"]')
    await act('proceed')
    await visible('dialog.offer[open]').waitFor()
    const ask=visible('[data-action=interrogate]')
    assert.equal(await ask.isEnabled(),inspect)
    if(inspect){
      await act('interrogate')
      assert.ok(await visible('#uv-answer').isVisible())
      if(detail || run==='ledger' && i===2) await shot('press-'+i,370)
      await act('interrogate')
    }
    if(detail || i===2) await shot('offer-'+i,280)
    await press(`[data-choice="${plan[i]}"]`)
    await phase('receipt')
    if (phone) {
      const covered=await page.evaluate(()=>{
        const ink=document.querySelector('#effects .stamp')?.getBoundingClientRect()
        const receipt=document.querySelector('#ledger').getBoundingClientRect()
        return ink?.width>0 && ink.bottom>receipt.top && ink.top<receipt.bottom &&
          ink.right>receipt.left && ink.left<receipt.right
      })
      assert.ok(!covered,'receipt hidden by ink stamp')
    }
    const check=await stored('save')
    assert.deepEqual(check.history.map(h=>h.choice.id), plan.slice(0,i+1))
    if(i===2) {
      assert.ok(check.drawer)
      assert.equal(check.cash,check.history.at(-1).cash-1500)
    }
    log('receipt',{id:plan[i],cash:check.cash,rep:check.rep})
    if(detail || run==='ledger') await shot('receipt-'+i,1550)
    if(i===2 && env.RESUME===run){
      await page.reload()
      await phase('opening')
      await shot('checkpoint',1000)
      await act('start')
    }else{
      await act('farewell')
      if(detail) await shot('farewell-'+i,450)
      await act('next')
    }
  }
  if(env.RESUME!==run) await film('teaser')
  await phase('secret')
  await visible('#game[aria-busy=false]').waitFor()
  if(!env.ALLOW_FALLBACK) assert.ok((await visible('#scene').getAttribute('data-models')).includes('scale'))
  if(detail || run==='ledger') await shot('brief',800)
  if(plan[3]==='won') await weigh()
  if(plan[3]==='caught'){
    await act('talk')
    await act('start-balance')
    if(phone) await press('[data-good=broken_watch]',true)
    else await page.keyboard.press('2')
    await visible('#balance[data-status=caught]').waitFor()
    await shot('bust',420)
  }
  await act('leave')
  await film(plan[4])
  await phase('ending')
  await visible(`#ending[data-ending="${plan[4]}"]`).waitFor()
  assert.deepEqual(await path('#ending'),plan)
  assert.equal(await stored('save'),null)
  const {runs}=await stored('routes')
  assert.deepEqual(runs.at(-1),plan)
  assert.equal(runs.length,n+1)
  await shot('end',700)
  const stats=await page.locator('#ending [data-stat]').allTextContents()
  summary.paths.push({run,lots,plan,stats})
  await press('#ending .route-node[data-key=ledger]')
  await shot('hint',280)
  await press('#ending [data-action=archive]')
  assert.deepEqual(await path('#overlay'),plan)
  await shot('archive',300)
  if(n){
    await act('page-run','[data-step="-1"]')
    assert.deepEqual(await path('#overlay'),runs.at(-2))
  }
  await press('#overlay [data-action=close]')
  if (env.REPLAY === run) {
    await act('replay','[data-film="'+plan[4]+'"]')
    await film(plan[4])
    await phase('ending')
    assert.deepEqual((await stored('routes')).runs, runs)
  }
  await press('#ending [data-action=restart]')
  await phase('opening')
  await page.reload()
  await phase('opening')
  assert.equal((await stored('routes')).runs.length,n+1)
  const brief=await visible('.title-block p').innerText()
  assert.match(brief,/첫 물건|First up/)
  if(!n) await shot('next-shift',700)
  log('replay-brief',brief)
  assert.deepEqual(errors,[])
  log('pass',{plan,lots,stats})
}
try {
  await page.goto(base+(env.LOTS?'?lots='+env.LOTS:''),{waitUntil:'domcontentloaded'})
  for(const [n,name] of steps.entries()) { run=name; await play(plans[run],n) }
  await shot('return',750)
  log('complete',summary.paths.length)
} catch(error) {
  summary.failure=error.stack
  console.error(error.message)
  await shot('failure').catch(()=>{})
  console.error(errors)
  throw error
} finally {
  await writeFile(capture+'/report.json', JSON.stringify({...summary,errors,warnings:[...warnings]},null,2))
  await context.close()
  await close()
}

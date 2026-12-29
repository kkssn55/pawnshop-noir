// Exercise the public controls in a fresh browser. No game-state injection,
// mocked timers or programmatic button events, including the graphite lift.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { harness,diagnostics } from './setup.mjs'
import { watchMedia } from './media-watch.mjs'
import { shots, watchRetakes, checkRetakes } from './retake-playback.mjs'
import { listen, evidence } from './listen.mjs'
import plan from '../src/voice/key-scenes.json' with { type: 'json' }
import { pools } from '../src/game/catalog.js'
import { printFor } from '../src/game/ledger.js'
import { testimony } from '../src/game/testimony.js'
import { calibratedProbe } from '../src/scene/tripo.js'
import { Box3,Vector3 } from 'three'

const {scenes}=plan
const env=process.env
const mobile=!!env.IPHONE
const [width,height]=(env.VIEWPORT||(mobile?'844x390':'1280x720')).split('x').map(Number)
const locale=env.LOCALE||(mobile?'ko-KR':'en-US')
const ko=locale.startsWith('ko')
const variant=Number(env.VARIANT || '0')
const route=env.ROUTE || 'clean'
const full=!!env.COMPLETE, paced=!!env.PACED
const noPrint=['marked','hook','idle','expiry'].includes(route)
const cast=pools.map(pool=>printFor(pool[variant],'123','123'))
const {engine,base,browser,close}=await harness()
const out=env.CAPTURE||'test-results/'+engine+'-'+route+(mobile?'-landscape':'')
await mkdir(out,{recursive:true})
const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,locale,
  deviceScaleFactor:Number(env.DPR||1),reducedMotion:env.MOTION || paced?'no-preference':'reduce'})
await page.addInitScript(watchMedia)
if (env.HD_RETAKES) await page.addInitScript(watchRetakes,shots)
if (env.DUB) await page.addInitScript(listen)
page.setDefaultTimeout(16000)
const {errors,warnings}=diagnostics(page)
const requests=new Set(), voices=[], silent=[]
page.on('request',r=>{
  const path=new URL(r.url()).pathname
  requests.add(path)
  if (path.endsWith('.mp3')) voices.push(path.split('/').pop())
})
const quiet = async () => {
  assert.ok(await page.locator('#voice').evaluate(a=>a.paused && !a.hasAttribute('src')))
  assert.equal(await page.locator('.listen:visible, .speaking, #voice-sub:not([hidden])').count(),0)
}
if(env.TRACE_FILM)page.on('console',m=>{if(m.text().startsWith('[film]'))console.log(m.text())})
page.on('pageerror',e=>console.log('script error',e.message))
page.on('response',r=>{if (r.status()>=400)console.log('HTTP',r.status(),r.url())})
// Optional listening pass. Wait for the decoder rather than a fixed delay,
// including the 20.49-second prologue and the long result narrations.
async function finishVoice(take) {
  await page.waitForFunction(id=>window.voiceEvents.some(e=>e.type==='ended' && e.take===id),
    take,{timeout:25000})
  log('finished',take)
}
const el=q=>page.locator(q).first()
const wait=q=>page.waitForSelector(q,{state:'attached'})
const flash=async name=>{
  if (!env.CAPTURE && !name.startsWith('failure')) return
  await page.screenshot({path:out+'/'+name+'.jpg',quality:91,timeout:16000})
}
const btn=(id,q='')=>el(`[data-action="${id}"]${q}`)
const touch=async (x,y)=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y)
const finishCut=async()=>{
  const cut=el('#cutscene:not([hidden])')
  if (!await cut.isVisible()) return
  if (paced || env.LINGER==='1') return cut.waitFor({state:'hidden',timeout:45000})
  const skip=btn('skip-cut')
  await (mobile?skip.tap():skip.click())
}
const select=async node=>{
  await finishCut()
  await node.waitFor({state:'visible'})
  assert.ok(await node.isEnabled(),'Locked '+(await node.innerText()).slice(0,45))
  await (mobile?node.tap():node.click())
}
const hit=(id,q)=>select(btn(id,q))
const phase=id=>wait(`#game[data-phase="${id}"]`)
const text=q=>el(q).innerText()
const key=key=>page.keyboard.press(key)
const pause=ms=>page.waitForTimeout(ms)
const index=i=>'[data-index="'+i+'"]'
const started=Date.now()
let reading=0,discovered=0,began=started
const log=(...args)=>console.log(((Date.now()-began)/1000).toFixed(1),...args)
async function read(...selectors) {
  if (!paced) return
  await finishCut()
  const words=(await Promise.all(selectors.map(text))).join(' ').trim()
  const units=ko ? words.replace(/\s/g,'').length : words.split(/\s+/).length
  // Read each selected line once. For timed beats, leave a short margin
  // for making the choice instead of assuming the player can pause it.
  let ms=Math.round(units*1000/(ko?8:3.5))
  const timer=el('#choice-time:visible,#call-time:visible')
  if(await timer.isVisible())ms=Math.min(ms,Math.max(0,(parseInt(await timer.innerText())-3)*1000))
  if (ms) await pause(ms)
  reading+=ms
}
async function checkView(step) {
  const copy=await text('#surface')
  assert.doesNotMatch(copy,/NaN|undefined|\[object Object\]|Swindler|사기꾼의 저울/,step)
  assert.equal(await page.locator('html').getAttribute('lang'),ko?'ko':'en')
  assert.deepEqual(errors,[])
}
const axisBox=new Box3(new Vector3(),new Vector3(1,1,1))
async function face(c) {
  await finishCut()
  const n=calibratedProbe({userData:{calibrated:true}},c.anchor||c.id,axisBox)?.n || c.n
  const [x,y,z]=n
  await key('r')
  await key('f')
  if(z>-.75) {
    await key('f')
    const pitch=Math.round(Math.asin(y)*8/Math.PI)
    const yaw=Math.round(Math.atan2(-x,z)*8/Math.PI)
    for(let i=0;i<Math.abs(pitch);i++)await key(pitch<0?'ArrowUp':'ArrowDown')
    for(let i=0;i<Math.abs(yaw);i++)await key(yaw<0?'ArrowLeft':'ArrowRight')
  }
  if (c.micro) {await key('=');await key('=')}
  if (!!c.uv!==await btn('uv').evaluate(n=>n.getAttribute('aria-pressed')==='true')) await hit(c.uv?'uv':'lamp')
  const mark=el(`[data-clue="${c.id}"].focused`)
  await mark.waitFor({state:'visible',timeout:6500})
  if (paced||env.MOTION) await pause(365)
  return mark
}
async function recordPrint(label) {
  const canvas=el('.trace-paper canvas')
  await canvas.waitFor()
  const rect=await canvas.boundingBox()
  assert.equal(await page.locator('.readings button:disabled').count(),3)
  if (env.KEYS) {
    await key('Space')
    await key('Space')
  } else {
    // A continuous crossed stroke, using the real hit area of the canvas.
    for(const [i,y] of [.32,.66].entries()) {
      const line=rect.y+rect.height*y
      await page.mouse.move(rect.x+rect.width*(i?.96:.04),line)
      if (!i) await page.mouse.down()
      await page.mouse.move(rect.x+rect.width*(i?.04:.96),line,{steps:paced?21:4})
    }
    await page.mouse.up()
  }
  await wait('.readings button:enabled')
  const code=(await canvas.getAttribute('aria-label')).replace(/\D/g,'')
  assert.match(code,/^\d{3}$/)
  if (env.MISREAD && !codes.length) {
    await hit('read-ink','[data-code]:not([data-code="'+code+'"])')
    assert.match(await text('.rubbing small'),/5/)
  }
  await flash(label+'-lift')
  await read('.rubbing small','.readings')
  await hit('read-ink','[data-code="'+code+'"]')
  return code
}
async function catchIncident() {
  await finishCut()
  if(!await el('#incident').isVisible()) return
  const box=await el('#incident').boundingBox()
  if (!box) return
  await touch(box.x+box.width/2,box.y+box.height/2)
  if (await btn('witness').isVisible()) log('recorded incident')
}
async function collect(lot,clue,idx,stage) {
  const mark=await face(clue)
  const label=stage+lot.model+'-'+clue.id
  const center=async()=>{
    const box=await mark.boundingBox()
    return [box.x+box.width/2,box.y+box.height/2]
  }
  if(clue.uv)await page.mouse.move(...await center())
  if(paced || env.ALL_SHOTS) await pause(355)
  if (env.ALL_SHOTS || clue.id==='registry') await flash(label)
  await touch(...await center())
  const code=clue.id==='registry' ? await recordPrint(label) : ''
  const note=btn('note',index(idx))
  await note.waitFor({timeout:4100})
  assert.equal(await page.locator('#overlay[open]').count(),0,'No automatic clue or accusation popup')
  assert.equal(await text('#ask-price'),'$'+lot.ask.toLocaleString('en-US'))
  discovered++
  log(clue.id,code,await text('#patience'))
  // Pickup runs opt into incidents so another recording cannot interrupt
  // the seal exchange. The alert appears on the first tick after discovery.
  if (route!=='pickups' || env.EVENTS) {
    if (route==='pickups' && idx===lot.clues.length-3 && !await btn('witness').isVisible()) {
      await el('#incident').waitFor({state:'visible',timeout:3000})
    }
    await catchIncident()
  }
  if(paced && clue.id!=='registry'||env.PROBE && !idx) {
    await select(note)
    await read('#modal-title','.exhibit p','blockquote','[data-action=probe]')
    await hit('probe')
    await read('blockquote')
    await hit('close')
  }
  return code
}

async function testTools(lot,tools=['magnet','acid']) {
  for(const tool of tools) {
    await hit(tool)
    const part=testimony[lot.model].sites.findIndex(s=>s.kind===tool)
    await select(el('.sample'+index(part)))
    await read('.assay p','.assay .risk')
    await hit('apply-tool')
    await wait('#game:not([data-tool])')
    await wait(`.test-report[data-tool="${tool}"]`)
    assert.equal(await text('#ask-price'),'$'+lot.ask.toLocaleString('en-US'))
    discovered++
    log(tool,await text('#patience'))
    await catchIncident()
  }
}

async function argue(lot,j,proof) {
  await hit('choose-claim',index(j))
  await hit('choose-proof','[data-proof="'+proof+'"]')
  await read('#comparison',...(j===0?['#stakes']:[]))
  if(env.ALL_SHOTS || paced)await flash(lot.model+'-pair-'+j)
  await hit('call-out')
  await phase('reply')
  assert.ok(await el('.sale-proof').isVisible())
  assert.ok(await el('del').count()>0)
  await read('#dialogue p','.cost-line')
  log('call out',proof)
}
async function endScene(stage,act) {
  await read('#dialogue p',...(stage===1?['#ledger']:['#ledger h2']))
  if(env.ALL_SHOTS||paced)await flash(stage+'-receipt')
  await hit('farewell')
  await read('#dialogue p')
  await hit('next')
  if (stage===3 && await el('#game').getAttribute('data-phase')==='midnight') {
    assert.ok(!env.SHOWDOWN,'Expected the Vault 17 scene')
    return
  }
  if (stage===3)act=env.SHOWDOWN||'quiet'
  await phase('crossroads')
  assert.equal(await el('#wire').getAttribute('data-scene'),stage===3?'duel':cast[stage-1].character)
  await read('.fork-card blockquote','.fork-paths')
  if(!paced)await pause(1450)
  assert.equal(await page.locator('#wire canvas').count(),0)
  log('fork',stage,act,'still')
  await flash(stage+'-crossroads')
  if (act!=='wait') {
    await hit('fork','[data-id="'+act+'"]')
  } else {
    await finishCut()
    await page.waitForSelector('#game[data-phase=aftermath]',{timeout:env.DUB?40000:21000})
  }
  await phase('aftermath')
  await read('.fork-card blockquote')
  await checkView('crossroads')
  await hit('move-on')
  assert.equal(await el('#wire').isVisible(),stage===3)
  if(stage===3) assert.equal(await el('#wire').getAttribute('data-scene'),'phone')
}

const wanted=[],codes=[]
async function visit(lot,i) {
  const stage=i+1, model=lot.model
  await phase('intro')
  await finishCut()
  await wait('#game[aria-busy=false]')
  const models=await el('#scene').getAttribute('data-models')
  if(!env.FALLBACK) assert.ok(models.split(' ').includes(model),'Expected '+model+', received '+models)
  log(model,models)
  await checkView(model)
  if (route==='expiry' && i===1 && env.DUB) {
    const {audit}=await import('../tools/voice-audit.mjs')
    const echo=audit().found.get('pn0703')
    assert.ok((await text('#dialogue .echo')).includes(echo.text[ko?'ko':'en']))
    assert.ok(!voices.includes('pn0703_en.mp3'))
    silent.push('pn0703')
    await flash('2-after-timeout')
  }
  await read('#dialogue')
  await hit('approach',index(i%2))
  if (env.DUB) await page.waitForFunction(()=>{
    const a=document.querySelector('#voice')
    return a.currentTime>.15 && !a.paused && document.querySelector('.first-offer.speaking,#cutscene:not([hidden])')
  })
  await read('#dialogue')
  await hit('present')
  await phase('inspect')
  await quiet()
  const beforeInspection=voices.length
  if(route==='expiry') {
    await page.waitForSelector('#game[data-phase=expired]',{timeout:74000})
    if (env.DUB) {
      const take='pn0'+(605+i)
      await page.waitForFunction(k=>document.getElementById('voice').dataset.take===k &&
        document.querySelector('#overlay p.speaking'),take)
      await flash(take)
      await page.waitForFunction(k=>voiceEvents.some(e=>e.type==='ended' && e.take===k),take)
    }
    await hit('ultimatum')
    if(!i)return
    await hit('settle','[data-choice=refuse]')
    return endScene(stage,i===1?'walk':null)
  }
  const anchor=lot.clues.at(-1).anchor
  if (!noPrint) {
    wanted.push((await text('.bulletin b')).replace(/\D/g,''))
    if(!i) {
      await hit('bulletin')
      await read('.police-file','.wanted > p')
      await hit('close')
    }
    const extra=testimony[model].claims[lot.warrant.sensitive].accepts.find(id=>lot.clues.some(c=>c.id===id))
    const scan=full?lot.clues:lot.clues.filter(c=>c.id===anchor||c.id==='registry'||env.SHOWDOWN && c.id===extra||
       (route==='tape'||route==='boat')&&i===0&&c.uv)
    for(const clue of scan) {
      const code=await collect(lot,clue,lot.clues.indexOf(clue),stage)
      if (code)codes.push(code)
    }
    if (full) await testTools(lot)
    else if (paced) await testTools(lot,[i===1?'acid':'magnet'])
  }
  // The last tool can trigger a voiced incident. Its media request may
  // arrive after the click returns. Finish that cut inside the inspection
  // window so it cannot be counted as speech at the bargaining table.
  await finishCut()
  await checkView('inspection')
  const special=scenes.incident.concat(model==='chalice'?scenes.vault:[]).map(id=>id+'_en.mp3')
  for(const name of voices.slice(beforeInspection)) assert.ok(special.includes(name),name)
  const beforeTable=voices.length
  await hit('offer')
  const proof=page.locator('.proofs [data-proof]:enabled')
  const count=full?lot.clues.length+2:noPrint?0:await page.locator('#ledger ol li button,#ledger .test-report').count()
  assert.equal(await proof.count(),count,'One unlocked exhibit per discovery')
  assert.equal(await page.locator('.proofs button.unfound:disabled').count(),lot.clues.length+2-count)
  assert.equal(await btn('call-out').isEnabled(),false)
  await read('.quotes',...(i?[]:['#comparison']))
  if(full||!noPrint) {
    const claims=testimony[model].claims
    const j=claims.findIndex(c=>c.accepts.includes(anchor))
    await argue(lot,j,anchor)
    if(!full && env.SHOWDOWN && j!==lot.warrant.sensitive) {
      await hit('resume-table')
      const k=lot.warrant.sensitive
      await argue(lot,k,claims[k].accepts.find(id=>lot.clues.some(c=>c.id===id)))
    }
    if(full && (paced||env.ARGUE)) {
      for(const [k,claim] of claims.entries()){
        if(k===j) continue
        await hit('resume-table')
        await argue(lot,k,claim.accepts[0])
      }
    }
  } else assert.equal(await page.locator('[data-action=choose-claim]:enabled').count(),0)
  await hit('proceed')
  assert.equal(await btn('settle','[data-choice=report]').isDisabled(),noPrint)
  assert.equal(await btn('settle','[data-choice=wash]').isDisabled(),noPrint)
  if (full) {
    await hit('bluff')
    await checkView('bluff')
    await hit('back-offer')
  }
  await read('.offer .figures','.ticket-no',...(i ? ['.route-buy','.route-report',i===1?'.route-wash':'.route-contract'] : ['.options','.offer .fine-print']))
  await checkView('offer')
  const act=paced && route==='trap' ? [codes[i]===wanted[i]?'report':'buy','wash','contract'][i]:
    route==='silenced'?'report':route==='arrested'||route==='boat'?'wash':
    (route==='hook'||route==='tape')&&i===2?'contract':'refuse'
  await quiet()
  assert.equal(voices.length,beforeTable,'A routine counteroffer requested speech')
  log('trade',act,'· no routine voices during inspection or negotiation')
  await hit('settle','[data-choice='+act+']')
  const fork=route==='boat'||paced && route==='trap'?['shelter','boat']:route==='tape'?['wire','tape']:
    route==='clean'?['shut','betray']:route==='idle'?['wait','wait']:['shut','walk']
  await endScene(stage,fork[i])
}
async function film(id) {
  const ended=await page.evaluate(()=>window.films.ended.length)
  await page.waitForSelector('#cinema[data-film="'+id+'"]')
  if (!env.FAIL_VIDEO) {
    const video=el('#cinema video')
    const attrs=await video.evaluate(e=>[e.hasAttribute('playsinline'),e.hasAttribute('webkit-playsinline'),e.preload])
    assert.deepEqual(attrs,[true,true,'metadata'])
    await page.waitForFunction(()=>document.querySelector('#cinema video')?.currentTime>.05,null,{timeout:8500})
    // Read the fixed control strip once, then tap it at pointer speed.
    // Waiting for two stable WebGL frames before *each* input can outlast
    // an entire short ending on a CPU renderer. No synthetic DOM events.
    const controls=await page.locator('#cinema').evaluate(root=>Object.fromEntries(
      [...root.querySelectorAll('[data-action]')].map(b=>{
        const r=b.getBoundingClientRect()
        const x=r.x+r.width/2,y=r.y+r.height/2
        return [b.dataset.action,{x,y,front:b.contains(document.elementFromPoint(x,y)),pressed:b.getAttribute('aria-pressed')}]
      })))
    async function press(name) {
      const {x,y,front}=controls[name]
      assert.equal(front,true,name+' must be in front of the film')
      await touch(x,y)
    }
    const check=async reverse=>{
      for (const name of ['captions','film-sound']) {
        const before=controls[name].pressed
        assert.match(before,/^(true|false)$/)
        assert.equal(await btn(name).getAttribute('aria-pressed'),reverse ? String(before==='false'):before)
      }
    }
    await press('film-sound')
    await press('captions')
    await check(true)
    await press('captions')
    await press('film-sound')
    await check(false)
    await pause(405)
    await flash('4-film-'+id)
    assert.equal(await page.locator('#cinema canvas').count(),0)
    log('ending',id,await el('#cinema').getAttribute('data-state'))
    if (env.SCRUB) {
      assert.equal(id,'hook','Use SCRUB=1 DUB=1 ROUTE=hook without PLAY')
      const active = async take => page.waitForFunction(take=>{
        const a=document.querySelector('#voice')
        return a.dataset.take===take && a.currentTime>.1 && !a.paused && a.readyState>=2
      },take,{timeout:6500})
      const quiet = async () => page.waitForFunction(()=>{
        const a=document.querySelector('#voice')
        return a.paused && !a.getAttribute('src')
      })
      await active('pn0616')
      await press('hold-frame')
      await quiet()
      const scrub=el('#cinema input[type=range]')
      const {x,y,width,height}=await scrub.boundingBox()
      const max=Number(await scrub.getAttribute('max'))
      await touch(x+width*6.2/max,y+height/2)
      await page.waitForFunction(()=>{
        const v=document.querySelector('#cinema video')
        return v.paused && v.currentTime>=5.61 && v.currentTime<7 && !v.seeking
      })
      await quiet()
      const sub=el('.film-sub')
      assert.match(await sub.textContent(),ko?/모든 것엔/:/has a price/)
      await flash('4-held')
      await press('captions')
      assert.equal(await sub.textContent(),'')
      await press('hold-frame')
      await active('pn0617')
      const delta=await video.evaluate(v=>Math.abs(v.currentTime/v.playbackRate-5.46-document.getElementById('voice').currentTime))
      assert.ok(delta<.38,'Audio must resume at the seek offset, drift '+delta)
      await press('film-sound')
      await quiet()
      await press('captions')
      await press('film-sound')
      await active('pn0618')
      await flash('4-scrubbed')
      log('scrub, CC, mute and resume verified. Seconds of drift',delta.toFixed(3))
      await press('skip-film')
      assert.ok(!await el('#voice').evaluate(a=>a.dataset.take==='pn0618' && !a.paused))
    } else if(!env.PLAY && !paced)await press('skip-film')
    else if (env.CAPTURE) {
      await page.waitForFunction(t=>document.querySelector('#cinema video')?.currentTime>=t ||
        document.querySelector('#cinema').hidden,id==='hook'?2.25:3.6)
      await flash('4-mid-'+id)
    }
  }
  await page.waitForSelector('#ending[data-ending="'+id+'"]',{timeout:26000})
  await pause(560)
  assert.equal(await el('#cinema').isVisible(),false)
  assert.equal(await text('[data-stat=book]'),String(discovered))
  const clips=await page.evaluate(()=>window.films)
  if(env.FAIL_VIDEO) assert.ok(clips.posters.includes(id))
  else {
    assert.deepEqual(clips.posters,[])
    if(env.PLAY || paced) assert.deepEqual(clips.ended.slice(ended),[id])
  }
  if (env.DUB) await page.waitForFunction(()=>{
    const a=document.querySelector('#voice')
    return a.dataset.actor==='narration' && a.currentTime>.28 && !a.paused
  })
  if (env.DUB && (env.PLAY || paced) && !env.FAIL_VIDEO) {
    const voiced={clean:[613,614,615],hook:[616,617,618],marked:[619,620,621],arrested:[622,623],silenced:[624,625]}
    const {events} = await evidence(page)
    const heard=events.filter(e=>e.film===id && e.playing && e.played>.12)
    for (const code of voiced[id]) {
      const sample=heard.find(e=>e.take==='pn0'+code && e.subtitle)
      assert.ok(sample, 'No live audio for film cue '+code)
      assert.ok(events.some(e=>e.type==='ended' && e.film===id && e.take===sample.take),
        'Film voice stopped before its own ended event '+code)
      assert.ok(sample.subtitle && /[가-힣]/.test(sample.subtitle)===ko,JSON.stringify(sample))
    }
  }
  // A voiced epilogue can still cover the result card. Capture the
  // narration separately, then check the final controls once it closes.
  if (env.DUB && await el('#cutscene').isVisible()) await flash('5-epilogue-'+id)
  if (env.DUB && env.LINGER==='1') {
    await finishVoice('pn0'+({arrested:608,silenced:609,clean:610,hook:611,marked:612})[id])
  }
  await finishCut()
  await el('#cutscene').waitFor({state:'hidden'})
  await el('#ending [data-action=chart]').waitFor({state:'visible'})
  await flash('5-result-'+id)
}
async function play() {
  if(env.FAIL_VIDEO)await page.route('**/*.mp4*',r=>r.fulfill({status:200,contentType:'video/mp4',body:'missing'}))
  if(env.FALLBACK)await page.route('**/assets/models/*.glb*',r=>r.fulfill({status:200,body:'missing'}))
  const url=base+'?lots='+cast.map(c=>c.model).join(',')+(env.LITE?'&lite=1':'')
  await page.goto(url)
  await btn('start').waitFor()
  if (env.DUB) {
    assert.equal(await page.evaluate(()=>window.PawnshopVoice?.revision),plan.revision)
    assert.ok(![...requests].some(url=>url.endsWith('.mp3')))
  }
  if (env.VOICE_OFF) {
    assert.ok(!env.DUB, 'VOICE_OFF checks an installed pack with spoken playback disabled')
    await hit('menu')
    await hit('dub-toggle')
    assert.equal(await btn('dub-toggle').getAttribute('aria-pressed'),'false')
    await hit('close')
    assert.equal(await el('#sound').getAttribute('aria-pressed'),'true')
  }
  began=Date.now()
  await read('#opening')
  if (env.DUB && env.PROLOGUE) {
    await hit('listen')
    await finishVoice('pn0626')
  }
  await hit('start')
  if(route==='pickups') {
    assert.ok(env.DUB, 'Run the pickup route with DUB=1')
    const {checkPickups}=await import('./voice-pickups.mjs')
    return checkPickups({page,cast,hit,phase,wait,text,flash,collect,argue,checkView,log,out})
  }
  for(const [i,lot] of cast.entries())await visit(lot,i)
  await phase('midnight')
  if (env.DUB) await page.waitForFunction(()=>{
    const a=document.querySelector('#voice')
    return a.dataset.take==='pn0690' && a.currentTime>.2 && !a.paused
  })
  if (env.DUB && env.LINGER==='1') await finishVoice('pn0690')
  await read('.last-call')
  await checkView('midnight')
  await hit('answer-phone')
  await phase('phone')
  if (env.DUB) await page.waitForFunction(()=>{
    const a=document.querySelector('#voice')
    return a.dataset.actor==='han' && a.currentTime>.45 && !a.paused
  })
  if (env.DUB && env.LINGER==='1') await finishVoice(await el('#voice').getAttribute('data-take'))
  await read('.call-line',...(route==='trap'?['.rescue']:['.slips']))
  await flash('4-phone')
  if(!noPrint) {
    const same=codes.findIndex((c,i)=>c===wanted[i])
    const different=codes.findIndex((c,i)=>c!==wanted[i])
    assert.ok(same>=0 && different>=0,JSON.stringify({codes,wanted}))
    if(route==='clean'||route==='false')await hit('witness-deal',index(route==='clean'?same:different))
    else if(route==='tape'||route==='boat'||route==='trap')await hit('rescue')
    else await hit('silence')
  } else if(route!=='idle')await hit('silence')
  else {
    await finishCut()
    await page.waitForSelector('#cinema:not([hidden])',{timeout:env.DUB?34000:21000})
  }
  const end=({idle:'marked',expiry:'marked',false:'arrested',boat:'clean',tape:'clean',trap:'clean'})[route]||route
  await film(end)
  const duration=(Date.now()-began)/1000
  await checkView('ending')
  await hit('chart')
  await wait('.chapter-node')
  assert.equal(await page.locator('.chapter-node').count(),3)
  await flash('6-chart')
  await checkView('chart')
  assert.equal(await page.locator('#overlay [data-action=rewind]').count(),4)
  if (env.TAPES) {
    const beforeReading=voices.length
    await hit('tape')
    await wait('.transcript')
    assert.equal(await page.locator('.reel-strip button').count(),8)
    await quiet()
    assert.equal(await page.locator('.transcript p').count(),2)
    await flash('7-transcript')
    await hit('tape','[data-choice="1"]')
    await quiet()
    assert.equal(await page.locator('.transcript p').count(),3)
    await flash('8-answer')
    assert.equal(voices.length,beforeReading)
    await select(el('#overlay [data-action=chart]'))
    await wait('.chapter-node')
    assert.ok(await page.locator('#voice').evaluate(a=>a.paused && !a.hasAttribute('src')))
  }
  if (env.REWIND) {
    assert.equal(route,'clean')
    const cash=await text('[data-stat=coins]')
    for(const id of ['arrested','clean']) {
      await hit('rewind',index(3))
      await phase('midnight')
      await hit('answer-phone')
      await phase('phone')
      const copy=await page.locator('.docket-line').allInnerTexts()
      for(const [i,docket] of copy.entries()) {
        assert.ok(docket.includes(codes[i]) && docket.includes(wanted[i]))
      }
      await hit('witness-deal',index(codes.findIndex((c,i)=>(c===wanted[i])===(id==='clean'))))
      await film(id)
      if (id==='clean') assert.equal(await text('[data-stat=coins]'),cash)
      await hit('chart')
      await wait('.chapter-node')
    }
    assert.equal(await page.locator('.final-nodes span:not(:has(.icon))').count(),2)
    await flash('7-alternate')
    await hit('rewind',index(1))
    await phase('intro')
    await wait('#game[aria-busy=false]')
    await hit('approach')
    await hit('present')
    await phase('inspect')
    assert.equal((await text('.bulletin b')).replace(/\D/g,''),wanted[1])
    assert.equal(await page.locator('#ledger ol li button,#ledger .test-report').count(),0)
    await flash('8-rewind')
    await hit('menu')
    await hit('confirm-restart')
  }
  // After revisiting a scene, the old results panel is still mounted
  // and hidden. Only the open dialog owns this restart action.
  await select(el('#overlay [data-action=restart]'))
  await phase('opening')
  assert.equal([...requests].filter(u=>/teaser-scales|swindler/.test(u)).length,0)
  assert.ok(![...requests].some(url=>/\/(?:boss\.glb|scale\.glb|hd_balance_scale\.glb|motion\.js)$/.test(url)))
  const media=await page.evaluate(()=>window.films)
  if(env.VOICE_OFF || !await page.evaluate(()=>window.PawnshopVoice?.revision)) assert.deepEqual(voices,[])
  assert.equal(media.draws,0)
  assert.equal(media.overlays,0)
  if (env.HD_RETAKES) {
    const rows = await page.evaluate(()=>window.retakeFrames)
    await writeFile(out+'/retakes.json',JSON.stringify(rows,null,2))
    const version = checkRetakes(rows)
    assert.deepEqual(media.ended,['clean'])
    console.log('Retakes',version,shots.length,'moving cuts, ending played through')
  }
  assert.deepEqual(errors,[])
  if (env.DUB) {
    const log = await evidence(page)
    assert.deepEqual(log.errors,[])
    for (const e of log.events) assert.ok(e.file?.startsWith(e.take+'_en.mp3'),JSON.stringify(e))
    assert.ok(log.actors.includes('han') && log.actors.includes('narration'))
    assert.ok(await page.locator('#voice').evaluate(a=>a.paused && !a.hasAttribute('src')))
    console.log('Audible events',log.heard.length,log.actors)
  }
  const result={media,engine,width,height,locale,route,end,variant,discovered,duration,reading:reading/1000,
    full,paced,voiceOff:!!env.VOICE_OFF,assets:requests.size,voices:[...new Set(voices)],silent,errors,warnings:warnings.size,warningMessages:[...warnings]}
  console.log(JSON.stringify(result))
  await writeFile(out+'/result.json',JSON.stringify(result,null,2))
}

try {
  await play()
  const allowed=new Set(Object.values(scenes).flat().map(id=>id+'_en.mp3'))
  for (const file of voices) assert.ok(allowed.has(file),'Unlisted MP3 requested: '+file)
  assert.deepEqual(errors,[])
} catch(error) {
  await flash('failure').catch(()=>{})
  console.error('failure',await el('#game').getAttribute('data-phase'),(await text('#surface')).slice(-640),errors.slice(0,2))
  throw error
} finally {
  if (env.DUB) await writeFile(out+'/play.json',JSON.stringify(await evidence(page),null,2))
  await close()
}

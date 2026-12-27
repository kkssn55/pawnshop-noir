// ROUTE=pickups reuses the normal night controls. Let the actual warrant,
// bluff roll and 60-second deadline decide which customer replies we hear.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { audit } from '../tools/voice-audit.mjs'
import plan from '../src/voice/key-scenes.json' with { type: 'json' }
import { testimony } from '../src/game/testimony.js'
import { leads } from '../src/game/witness.js'
import { evidence } from './listen.mjs'

const env=process.env
const {scenes}=plan
const id=n=>'pn'+String(n).padStart(4,'0')
const fact={watch:716,lighter:717,camera:718,jewel_box:719,dagger:720,perfume:721,chalice:722,ring:723,mask:724}

// Branches take precedence over the sale. Use the actual result on the
// receipt, never a guess about how the warrant or bluff will turn out.
function callbackTake(previous,stage) {
  const {deal,fork,code,wanted,caught,told}=previous
  if(stage===2) {
    if(fork!=='walk') return ({betray:713,tape:714,boat:715})[fork]
    if(deal==='report' && code!==wanted) return
    if(caught) return 682
    if(deal==='refuse' && told) return 684
    return
  }
  if(deal==='expire') return 703
  if(fork==='shelter') return 702
  if(fork==='wire') return
  if(deal==='report' && code!==wanted) return 704
  if(caught) return 705
  if(deal==='buy' && code===wanted) return 706
  if(deal==='refuse' && told) return 707
}

export async function checkPickups({page,cast,hit,phase,wait,text,flash,collect,argue,checkView,log,out}) {
  const deals=(env.DEALS||'wash,wash,wash').split(',')
  const forks=(env.FORKS||'shelter,boat,trap').split(',')
  const {found}=audit()
  const language=await page.locator('html').getAttribute('lang')
  const heard=[], silent=[], facts=[], choices=[]
  const requests=[]
  page.on('request',r=>{if (r.url().includes('.mp3')) requests.push(r.url().split('/').pop().split('?')[0])})
  const clean=s=>s.trim().replace(/\s+/gu,' ')
  async function caption(n,selector,otherLinePlaying=false) {
    const take=id(n), line=found.get(take)
    assert.ok(clean(await text(selector)).includes(clean(line.text[language])),take+' missing caption')
    if (!otherLinePlaying) {
      assert.ok(await page.locator('#voice').evaluate(a=>a.paused && !a.hasAttribute('src')),take)
      assert.equal(await page.locator('.listen:visible, .speaking').count(),0)
    }
    assert.ok(!requests.includes(take+'_en.mp3'),take+' should be text only')
    silent.push(take)
    log('caption only',take)
  }
  // In a slower walkthrough, identify the actual branch from the subtitle.
  async function readScene(selector,group) {
    const spoken=clean(await text(selector))
    const take=scenes[group].find(key=>spoken.includes(clean(found.get(key).text[language])))
    assert.ok(take,'No '+group+' take for '+spoken)
    await hear(Number(take.slice(2)),env.LINGER==='sample')
  }
  let cursor=0

  async function hear(n, interrupt=false) {
    const take=id(n)
    const line=found.get(take)
    log('listening for',take,line.speaker)
    await page.waitForFunction(([from,take])=>window.voiceEvents.slice(from).some(e=>
      e.take===take && e.type==='timeupdate' && e.playing && e.played>.1),[cursor,take])
    if (n===369) {
      const [text,bonus]=await Promise.all([
        page.locator('#dialogue .statements .speaking').boundingBox(),
        page.locator('#tip').boundingBox()
      ])
      assert.ok(text && bonus && (text.x>=bonus.x+bonus.width || bonus.x>=text.x+text.width ||
        text.y>=bonus.y+bonus.height || bonus.y>=text.y+text.height),'Bonus covers the seal reply')
    }
    if(!interrupt) {
      await flash(take)
      await page.waitForFunction(([from,take])=>window.voiceEvents.slice(from).some(e=>
        e.type==='ended' && e.take===take),[cursor,take],{timeout:25000})
    }
    const {events,errors}=await evidence(page)
    assert.deepEqual(errors,[])
    const samples=events.slice(cursor).filter(e=>e.take===take)
    const sample=samples.find(e=>e.playing && e.played>.1 && e.subtitle)
    assert.ok(sample,'No visible caption for '+take)
    assert.equal(sample.actor,line.speaker)
    assert.equal(sample.rate,1)
    assert.ok(sample.file.startsWith(take+'_en.mp3'))
    assert.ok(clean(sample.subtitle).includes(clean(line.text[sample.lang])),JSON.stringify(sample))
    assert.ok(samples.some(e=>e.type==='playing'))
    cursor=events.indexOf(samples.at(-1))+1
    if (!interrupt) heard.push(take)
  }

  for (const [i,lot] of cast.entries()) {
    await phase('intro')
    const echo=i && callbackTake(choices.at(-1),i)
    if(echo) await caption(echo,'#dialogue .echo',true)
    if(env.LINGER) await readScene('#dialogue .spoken','intro')
    if(!deals[i]) break
    await wait('#game[aria-busy=false]')
    if (!i && env.IPHONE && await page.locator('#game').getAttribute('data-screen')!=='window') await hit('fullscreen')
    await hit('approach')
    if(env.LINGER) await readScene('#dialogue .first-offer','intro')
    await hit('present')
    await phase('inspect')
    const before=requests.length
    const deal=deals[i]
    if (deal==='expire') {
      assert.equal(i,0)
      await page.waitForSelector('#game[data-phase=expired]',{timeout:85000})
      await hear(605)
      await hit('ultimatum')
      choices.push({deal})
      continue
    }
    const detail=!!env.DETAIL
    const tell=Number(env.OMIT)!==i
    const file=testimony[lot.model], j=lot.warrant.sensitive
    const proof=file.claims[j].accepts.filter(key=>lot.clues.some(c=>c.id===key))
    const needed=new Set(tell ? proof.slice(0,detail?2:1) : [])
    if (deal==='bluff') needed.add(file.original.id)
    if (['wire','tape','boat'].includes(forks[i])) needed.add(leads[lot.model][0])
    if (detail || ['wash','report','buy'].includes(deal)) needed.add('registry')
    if (env.EVENTS) for(const c of lot.clues.slice(0,-2)) needed.add(c.id)
    const wanted=(await text('.bulletin b')).replace(/\D/g,'')
    let code, witnessed=false
    for (const [idx,c] of lot.clues.entries()) {
      if (!needed.has(c.id)) continue
      const digits=await collect(lot,c,idx,i+1)
      if(env.SEAL && c.id==='vault') {
        await hear(369)
        await hit('note','[data-index="'+idx+'"]')
        await hear(366)
        await hit('probe')
        await hear(367)
        await hear(368)
        await hit('close')
      }
      if (env.EVENTS && !witnessed && await page.locator('[data-action=witness]').isVisible()) {
        witnessed=true
        const event=596+i*3+Number(env.VARIANT||0)
        await hear(event)
        await hit('witness')
        await hear(event,true)
        await hit('close')
      }
      if (digits) {
        code=digits
        if(detail && !i) {
          await hit('note','[data-index="'+idx+'"]')
          await caption(691,'#overlay [data-action=probe]')
          await hit('probe')
          await hit('close')
        }
      }
    }
    if(env.EVENTS) assert.ok(witnessed,'Incident was not reached')
    const exceptional=scenes.incident.concat(lot.model==='chalice'?scenes.vault:[]).map(k=>k+'_en.mp3')
    for(const name of requests.slice(before)) assert.ok(exceptional.includes(name),name)
    const table=requests.length
    await hit('offer')
    if (detail) {
      await hit('choose-claim','[data-index="3"]')
      await caption([692,697,708][i],'[data-action=choose-claim][data-index="3"]')
    }
    if (tell) {
      await argue(lot,j,proof[0])
      facts.push(fact[lot.model])
      if (detail) {
        await hit('resume-table')
        await argue(lot,j,proof[1])
        await caption([696,701,712][i],'#dialogue .spoken')
      }
    }
    await hit('proceed')
    if (deal==='bluff') await hit('bluff')
    assert.equal(requests.length,table,'Bargaining fetched a take')
    await hit('settle','[data-choice="'+deal+'"]')
    await phase('receipt')
    const receipt=await text('#ledger h2')
    const caught=deal==='bluff' && ['허세 적발','Bluff exposed'].includes(receipt)
    choices.push({deal,model:lot.model,wanted,code,receipt,caught,told:tell,fork:forks[i]})
    if (caught) await hear([582,588,594][i])
    const confront=i===2 && deal==='refuse' && tell
    if (confront) await readScene('#dialogue .spoken','confront')
    await hit('farewell')
    if (confront) await readScene('#dialogue .spoken','confront')
    if (deal==='wash') await caption([694,699,710][i],'#dialogue .spoken')
    if (deal==='report') {
      if(wanted===code) await caption([693,698,709][i],'#dialogue .spoken')
      else await caption([695,700,711][i],'#dialogue .spoken')
    }
    await hit('next')
    await phase('crossroads')
    if (i===2) {
      assert.ok(facts.length>=2,'The pickup route needs at least two admissions')
      const sequence=[...facts,facts.length===3?726:725]
      const from=cursor
      if (env.CUT_VAULT) await hear(facts[0],true)
      else for (const n of sequence) await hear(n)
      assert.ok(parseInt(await text('#choice-time')) >= 15, 'Vito consumed the response window')
      await hit('fork','[data-id="'+forks[i]+'"]')
      await phase('aftermath')
      await page.waitForFunction(()=>document.querySelector('#voice').currentTime>.35)
      const {events}=await evidence(page)
      const started=events.slice(from).filter(e=>e.type==='playing' && e.phase==='crossroads' && e.take>='pn0716')
      assert.deepEqual(started.map(e=>e.take),(env.CUT_VAULT ? facts.slice(0,1) : sequence).map(id))
      assert.ok(await page.locator('#voice').evaluate(a=>a.dataset.take<'pn0716'))
      if(env.LINGER) await readScene('.fork-card blockquote','confront')
    } else {
      if(env.LINGER) await readScene('.fork-card blockquote','confront')
      await hit('fork','[data-id="'+forks[i]+'"]')
      await phase('aftermath')
      if(env.LINGER) await readScene('.fork-card blockquote','confront')
    }
    await hit('move-on')
    if(i===2 && env.LINGER) {
      await hear(690,env.LINGER==='sample')
      await hit('answer-phone')
      await readScene('.call-line','phone')
    }
  }
  await checkView('pickups')
  const result={browser:page.context().browser().browserType().name(),viewport:page.viewportSize(),language,
    choices,heard,silent,requests:[...new Set(requests)]}
  await writeFile(out+'/result.json',JSON.stringify(result,null,2))
  console.log('Natural ends',heard)
}

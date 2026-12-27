// ROUTE=pickups reuses the normal night controls. Let the actual warrant,
// bluff roll and 60-second deadline decide which customer replies we hear.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { audit } from '../tools/voice-audit.mjs'
import { testimony } from '../src/game/testimony.js'
import { leads } from '../src/game/witness.js'
import { evidence } from './listen.mjs'

const env=process.env
const id=n=>'pn0'+n
const fact={watch:716,lighter:717,camera:718,jewel_box:719,dagger:720,perfume:721,chalice:722,ring:723,mask:724}

// Branches take precedence over the sale. Use the actual result on the
// receipt, never a guess about how the warrant or bluff will turn out.
function callbackTake(previous,stage) {
  const {deal,fork,code,wanted,caught,told}=previous
  if(stage===2) return ({betray:713,tape:714,boat:715})[fork]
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
  const heard=[], facts=[], choices=[]
  let cursor=0

  async function hear(n, interrupt=false) {
    const take=id(n)
    const line=found.get(take)
    log('listening for',take,line.speaker)
    await page.waitForFunction(([from,take])=>window.voiceEvents.slice(from).some(e=>
      e.take===take && e.type==='timeupdate' && e.playing && e.played>.1),[cursor,take])
    if(!interrupt) {
      await flash(take)
      await page.waitForFunction(([from,take])=>window.voiceEvents.slice(from).some(e=>
        e.type==='ended' && e.take===take),[cursor,take])
    }
    const {events,errors}=await evidence(page)
    assert.deepEqual(errors,[])
    const samples=events.slice(cursor).filter(e=>e.take===take)
    const sample=samples.find(e=>e.playing && e.played>.1 && e.subtitle)
    assert.ok(sample,'No visible caption for '+take)
    assert.equal(sample.actor,line.speaker)
    assert.ok(sample.file.startsWith(take+'_en.mp3'))
    assert.ok(sample.subtitle.includes(line.text[sample.lang]),JSON.stringify(sample))
    assert.ok(samples.some(e=>e.type==='playing'))
    cursor=events.indexOf(samples.at(-1))+1
    if (!interrupt) heard.push(take)
  }

  for (const [i,lot] of cast.entries()) {
    await phase('intro')
    const echo=i && callbackTake(choices.at(-1),i)
    if(echo) await hear(echo)
    if(!deals[i]) break
    await wait('#game[aria-busy=false]')
    if (!i && env.IPHONE && await page.locator('#game').getAttribute('data-screen')!=='window') await hit('fullscreen')
    await hit('approach')
    await hit('present')
    await phase('inspect')
    const deal=deals[i]
    if (deal==='expire') {
      assert.equal(i,0)
      await page.waitForSelector('#game[data-phase=expired]',{timeout:85000})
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
    const wanted=(await text('.bulletin b')).replace(/\D/g,'')
    let code
    for (const [idx,c] of lot.clues.entries()) {
      if (!needed.has(c.id)) continue
      const digits=await collect(lot,c,idx,i+1)
      if (digits) {
        code=digits
        if(detail && !i) {
          await hit('note','[data-index="'+idx+'"]')
          await hit('probe')
          await hear(691)
          await hit('close')
        }
      }
    }
    await hit('offer')
    if (detail) {
      await hit('choose-claim','[data-index="3"]')
      await hear([692,697,708][i])
    }
    if (tell) {
      await argue(lot,j,proof[0])
      facts.push(fact[lot.model])
      if (detail) {
        await hit('resume-table')
        await argue(lot,j,proof[1])
        await hear([696,701,712][i])
      }
    }
    await hit('proceed')
    if (deal==='bluff') await hit('bluff')
    await hit('settle','[data-choice="'+deal+'"]')
    await phase('receipt')
    const receipt=await text('#ledger h2')
    const caught=deal==='bluff' && ['허세 적발','Bluff exposed'].includes(receipt)
    choices.push({deal,model:lot.model,wanted,code,receipt,caught,told:tell,fork:forks[i]})
    await hit('farewell')
    if (deal==='wash') await hear([694,699,710][i])
    if (deal==='report') await hear((wanted===code ? [693,698,709] : [695,700,711])[i])
    await hit('next')
    await phase('crossroads')
    if (i===2) {
      const sequence=[...facts,facts.length===3?726:725]
      const from=cursor
      if (env.CUT_VAULT) await hear(facts[0],true)
      else for (const n of sequence) await hear(n)
      await hit('fork','[data-id="'+forks[i]+'"]')
      await phase('aftermath')
      await page.waitForFunction(()=>document.querySelector('#voice').currentTime>.35)
      const {events}=await evidence(page)
      const started=events.slice(from).filter(e=>e.type==='playing' && e.phase==='crossroads' && e.take>='pn0716')
      assert.deepEqual(started.map(e=>e.take),(env.CUT_VAULT ? facts.slice(0,1) : sequence).map(id))
      assert.ok(await page.locator('#voice').evaluate(a=>a.dataset.take<'pn0716'))
    } else {
      await hit('fork','[data-id="'+forks[i]+'"]')
      await phase('aftermath')
    }
    await hit('move-on')
  }
  await checkView('pickups')
  const result={browser:page.context().browser().browserType().name(),viewport:page.viewportSize(),language,choices,heard}
  await writeFile(out+'/result.json',JSON.stringify(result,null,2))
  console.log('Natural ends',heard)
}

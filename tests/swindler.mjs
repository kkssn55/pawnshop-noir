// Play the public demo from a cold load. All timing and targeting comes
// from visible controls, including the animated, perspective-mapped pan.
import assert from 'node:assert/strict'
import { devices } from 'playwright'
import { mkdir,writeFile } from 'node:fs/promises'
import { harness,diagnostics } from './setup.mjs'

const engine=process.env.BROWSER||'chromium'
const phone=!!process.env.PHONE
const ko=process.env.LANG_KO!=='0'
const viewport={
  width:+(process.env.WIDTH||(phone?390:1280)),height:+(process.env.HEIGHT||(phone?844:720))
}
const { browser,base,close }=await harness(engine)
const folder=process.env.CAPTURE || 'test-results/swindler'
await mkdir(folder,{recursive:true})
const page=await browser.newPage({
  ...(phone?devices['iPhone 15']:{}),
  viewport,locale:ko?'ko-KR':'de-DE',reducedMotion:process.env.QUIET?'reduce':'no-preference'
})
page.setDefaultTimeout(26000)
const {errors,warnings}=diagnostics(page)
page.on('pageerror', e=>console.error('pageerror',e.message.slice(0,300)))
page.on('console', m=>{ if(m.type()==='error') console.error(m.text().slice(-500)) })
const button=a=>'[data-action="'+a+'"]:visible'
const press=selector=>phone?page.locator(selector).first().tap():page.locator(selector).first().click()
const act=a=>press(button(a))
const state=status=>page.waitForSelector('#balance[data-status="'+status+'"]')
const first=performance.now()
const log=(...args)=>console.log(((performance.now()-first)/1000).toFixed(1),...args)
const measurements=[]
async function shot(name){
  if(/^(ready|gift|bought|shop|caught|watching)/.test(name)) await page.waitForTimeout(470)
  const stats=await page.evaluate(()=>{
    const {width,height}=document.querySelector('#scene')
    const objects=[...document.querySelectorAll('#balance button,.settings button')]
      .filter(n=>n.offsetWidth>0).map(n=>{
        const r=n.getBoundingClientRect()
        const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
        return {id:n.dataset.good||n.dataset.id||n.dataset.action,box:[r.left,r.top,r.right,r.bottom].map(Math.round),
          target:target?.closest('button')===n, overflow:n.scrollWidth-n.clientWidth}
      })
    return {buffer:[width,height],objects,state:document.querySelector('#balance').dataset.status}
  })
  log('shot',name,stats.buffer)
  measurements.push({name,...stats})
  await page.screenshot({path:folder+'/'+name+'.jpg',quality:94,scale:'css'})
  assert.deepEqual(errors,[])
  const outside=stats.objects.filter(({box:[x,y,w,h]})=>x< -1||y< -1||w>viewport.width+1||h>viewport.height+1)
  if(outside.length)console.log('outside',outside)
  if(!process.env.DIAG)assert.deepEqual(outside,[])
}
async function swap(id){
  const item=page.locator('[data-good="'+id+'"]')
  const zone=page.locator('#drop-zone')
  if(phone) {
    await item.tap()
    if(await item.getAttribute('aria-pressed')==='true')await zone.tap()
    return
  }
  const dest=await zone.boundingBox()
  await item.hover()
  await page.mouse.down()
  await page.mouse.move(dest.x+dest.width*.5,dest.y+dest.height*.52,{steps:3})
  await page.mouse.up()
}
const read=()=>page.evaluate(()=>{
  const b=document.querySelector('#balance')
  const mass=id=>Math.round(5*parseFloat(b.querySelector(id)?.textContent))
  return { ...b.dataset, left:parseFloat(b.querySelector('#turn-clock')?.textContent),
    delta:mass('.ruler b')-mass('#weight'), round:Number(b.querySelector('#round')?.textContent),
    bars:!b.querySelector('[data-good=gilt_bar]')?.disabled }
})
try {
  await page.goto(base+(process.env.TITLE?'':'?demo=scales'))
  if(process.env.TITLE) await act('demo')
  await state('brief')
  await page.waitForSelector('#game[aria-busy=false] #scene[data-balance=salon]')
  await page.waitForFunction(()=>document.querySelector('#scene').dataset.dressing?.split(' ').length===28)
  await page.waitForFunction(()=>document.fonts.ready)
  await page.waitForTimeout(650)
  await shot('brief')
  await act('talk')
  await shot('ready')
  await act('start-balance')
  await state('playing')
  if(process.env.RESCUE){
    await press('[data-good=fake_gem]')
    await state('caught')
    await shot('caught')
    await act('rewind')
    await state('playing')
  }else await shot('watching')
  if(!process.env.SHORT){
    await page.waitForSelector('#balance[data-gaze=away]')
    await shot('live')
    let settled=0, swaps=0
    for(let n=0;n<370;n++) {
      const b=await read()
      if(b.status==='won') break
      if(b.status==='haul'){
        settled++
        await page.waitForTimeout(1100)
        await shot('haul'+settled)
        await act('collect')
        await state('gift')
        await shot('gift'+settled)
        await press('[data-action=perk][data-id=veil]')
        await state('shop')
        await shot('shop'+settled)
        await press('[data-action=buy][data-id=bars]')
        await press('[data-action=buy][data-id=alarm]')
        await shot('bought'+settled)
        await act('next-lot')
        continue
      }
      if(b.status==='review'){
        await page.waitForTimeout(760)
        await shot('seal'+(settled+1))
        await page.waitForFunction(()=>document.querySelector('#balance').dataset.status!=='review')
        continue
      }
      assert.equal(b.status,'playing')
      if(b.gaze==='away' && b.left>1.34){
        if(b.delta>0){
          const id=b.delta>=4?'scrap_iron':b.delta===3&&b.bars?'gilt_bar':b.delta>=2?'broken_watch':'fake_gem'
          await swap(id)
          log('swap',b.round,b.delta,id)
          swaps++
          if(swaps===1)await shot('first')
        } else if(b.delta<0)await act('undo')
        else if(await page.locator('[data-good=velvet]').isEnabled()){
          await swap('velvet')
          await page.waitForTimeout(285)
          await shot('center'+b.round)
        }
      }
      await page.waitForTimeout(133)
    }
    assert.equal((await read()).status,'won')
    assert.equal(settled,2)
    await shot('burst')
    await page.waitForTimeout(1931)
    await shot('teaser')
    await act('leave')
    await page.waitForSelector('#game[data-phase=opening]')
    await page.waitForTimeout(549)
    await shot('exit')
  }
  assert.deepEqual(errors,[])
  log('PASS',engine,viewport,errors,warnings.size)
}finally{
  await writeFile(folder+'/result.json',JSON.stringify({engine,viewport,ko,measurements,errors,warnings:[...warnings]},null,2))
  if(errors.length)console.log(errors.slice(-1)[0].slice(0,750))
  await close()
}

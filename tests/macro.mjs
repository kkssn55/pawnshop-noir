// Use only the on-screen controls. Compare the displayed object, projection,
// native pixel buffer and resource bindings across the two focal lengths.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { harness,diagnostics,skipCut } from './setup.mjs'
const {CAPTURE='test-results/macro',TOUCH,VIEW=TOUCH?'844x390':'1280x720',DPR=TOUCH?'2':'1',LOCALE=TOUCH?'ko-KR':'en-US'}=process.env
const [width,height]=VIEW.split('x').map(Number)
const host=await harness()
const page=await host.browser.newPage({viewport:{width,height},screen:{width,height},
  reducedMotion:process.env.MOTION?'no-preference':'reduce',
  locale:LOCALE,deviceScaleFactor:+DPR,isMobile:!!TOUCH,hasTouch:!!TOUCH})
page.setDefaultTimeout(360000)
await mkdir(CAPTURE,{recursive:true})
const {errors,warnings}=diagnostics(page)
const press=async action=>{
  console.log('press',action)
  await page.locator('[data-action="'+action+'"]:visible').first()[TOUCH?'tap':'click']()
}
const shot=name=>page.screenshot({path:CAPTURE+'/'+name+'.png'})
const results=[]
const check=async(name,on)=>{
  await page.waitForFunction(flag=>{
    const c=pawnshop.counter
    return c.macro===+flag && !c.inMotion && !pawnshop.voice.cut.active
  },on,{timeout:18000})
  const info=await page.evaluate(()=>{
    const c=pawnshop.counter,v=c.renderer.domElement,b=c.subject
    const controls={}
    for(const key of ['macro','lamp','uv','magnet','acid','zoom','reset-view','flip']){
      const button=document.querySelector('[data-action="'+key+'"]')
      const {x,y,width:w,height:h}=button.getBoundingClientRect()
      controls[key]={x,y,w,h,top:button.contains(document.elementFromPoint(x+w*.5,y+h*.5))}
    }
    const first=b.children[0].children[0]
    return {time:performance.now(),lot:c.current.model,phase:pawnshop.session.phase,
      seconds:pawnshop.session.patience,subject:b.uuid,geometry:first.geometry.uuid,
      triangles:first.geometry.index.count/3,map:first.material.map.uuid,
      mapSize:first.material.map.image.width,pose:c.pivot.rotation.toArray().slice(0,3),
      pan:[c.panX,c.panY],shift:!!c.camera.view?.enabled,
      magnification:c.zoom,zoom:c.effectiveZoom,optics:c.camera.zoom,viewport:[v.width,v.height],
      loupe:document.querySelector('.loupe').getAttribute('aria-pressed'),controls}
  })
  console.log(name,info.lot,info.magnification,info.optics,info.seconds.toFixed(1))
  results.push({name,...info})
  await shot(name)
  assert.equal(info.phase,'inspect')
  assert.equal(info.loupe,String(on))
  assert.equal(info.lot,'camera')
  assert.equal(info.triangles,198248)
  assert.equal(info.mapSize,4096)
  assert.deepEqual(info.viewport,[width*DPR,height*DPR])
  for(const [k,r] of Object.entries(info.controls)){
    assert.ok(r.w>0&&r.h>0&&r.top,k+' control obstructed '+JSON.stringify(r))
  }
  for(const k of ['subject','geometry','map']) assert.equal(info[k],results[0][k])
  return info
}
try {
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  await press('start')
  await skipCut(page,!!TOUCH)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await page.waitForFunction(()=>!pawnshop.counter.director.move)
  await press('approach')
  await skipCut(page,!!TOUCH)
  await page.waitForFunction(()=>!pawnshop.counter.director.move)
  await press('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  page.setDefaultTimeout(24000)
  const wide=await check('01-desk',false)
  await press('macro')
  const close=await check('02-barrel',true)
  assert.deepEqual(wide.pose,close.pose)
  assert.ok(close.zoom>2.3)
  assert.equal(close.optics,2.38)
  const x=Math.round(width*.51),y=Math.round(height*.465)
  if (!TOUCH) {
    await page.mouse.move(x,y)
    await page.keyboard.down('Shift')
    await page.mouse.down()
    await page.mouse.move(x-100,y+40,{steps:3})
    await page.mouse.up()
    await page.keyboard.up('Shift')
  } else if (process.env.BROWSER==='chromium') {
    const cd=await page.context().newCDPSession(page)
    const fingers=async(type,dx,dy)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:
      type==='touchEnd'?[]:[-70,70].map((d,id)=>({x:x+d+dx,y:y+dy,id}))})
    await fingers('touchStart',0,0)
    await fingers('touchMove',-28,9)
    await fingers('touchMove',-59,18)
    await fingers('touchEnd')
  }
  if (!TOUCH || process.env.BROWSER==='chromium') {
    await page.waitForFunction(()=>pawnshop.counter.camera.view?.enabled)
    const offset=await check('02-pan',true)
    assert.deepEqual(offset.pose,close.pose)
    assert.ok(offset.pan[0]<-.04 && offset.pan[1]>.02)
    assert.ok(offset.shift)
  }
  await press('flip')
  await press('uv')
  const ink=page.locator('[data-clue=film].focused')
  await ink.waitFor({timeout:12000})
  const reverse=await check('03-film',true)
  const box=await ink.boundingBox()
  await page[TOUCH?'touchscreen':'mouse'][TOUCH?'tap':'click'](box.x+box.width/2,box.y+box.height/2)
  await page.waitForSelector('[data-action=note]',{state:'attached',timeout:12000})
  await press('macro')
  const back=await check('04-evidence',false)
  assert.deepEqual(back.pose,reverse.pose)
  assert.equal(back.shift,false)
  assert.equal(back.zoom,wide.zoom)
  assert.ok(back.seconds<wide.seconds)
  if(TOUCH) await press('macro')
  else await page.keyboard.press('z')
  await page.waitForSelector('#game[data-macro]')
  if(TOUCH) await press('reset-view')
  else await page.keyboard.press('Escape')
  await page.waitForSelector('#game:not([data-macro])')
  await press('offer')
  await page.waitForSelector('.proofs [data-proof]:enabled',{timeout:18000})
  assert.equal(await page.locator('.proofs [data-proof]:enabled').count(),1)
  assert.equal(await page.locator('.proofs .unfound:disabled').count(),6)
  await page.locator('dialog[open]').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))))
  await shot('05-proof')
  assert.deepEqual(errors,[])
} catch(e) {
  await shot('failure').catch(()=>{})
  throw e
} finally {
  await writeFile(CAPTURE+'/lens.json',JSON.stringify({results,errors,warnings:[...warnings]},null,2))
  await host.close()
}

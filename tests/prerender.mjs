// Exercise the real launch, cinematic skip, live UV and negotiation.
// No internal game object, timers or seeded GPU results.
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {harness,diagnostics,skipCut} from './setup.mjs'

const {browser,base,engine,close}=await harness()
const out=process.env.CAPTURE || 'test-results/prerender-'+engine
await mkdir(out,{recursive:true})
const cases={
  desktop:{width:1280,height:720},
  hd:{width:1920,height:1080,hd:true},
  phone:{width:844,height:390,touch:true},
  absent:{width:652,height:394,touch:true,missing:true},
  bypass:{width:844,height:390,touch:true,skip:true}
}
// DOM hit regions survive a discarded WebGL drawing buffer. Inspect the
// actual composite, including the moment a private detail pass is active.
// Never use readPixels here as it can change presentation on WebKit.
async function visibleWatch(page,jpeg) {
  const counts=await page.evaluate(async data=>{
    const photo=new Image()
    photo.src='data:image/jpeg;base64,'+data
    await photo.decode()
    const c=document.createElement('canvas')
    // The mat centre is at .518 W / .5952 H independent of screen ratio.
    c.width=Math.floor(photo.height*.31)
    c.height=Math.floor(photo.height*.262)
    const ctx=c.getContext('2d')
    ctx.drawImage(photo,-Math.floor(photo.width*.518-c.width/2),-Math.floor(photo.height*.47))
    const pixels=ctx.getImageData(0,0,c.width,c.height).data
    let brass=0,ink=0
    for(let i=0;i<pixels.length;i+=4){
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
      if(r>b*1.35 && r>93) brass++
      if(g>75 && g>r*1.25 && b>64) ink++
    }
    return {brass,ink,area:c.width*c.height}
  },jpeg.toString('base64'))
  assert.ok(counts.brass>counts.area*.01 && counts.ink>counts.area*.01,
    'Missing watch case or UV writing on the screen '+JSON.stringify(counts))
  return counts
}

const reports=[]
try {
  for (const name of (process.env.RUNS || 'desktop,hd,phone,absent').split(',')) {
    const {width,height,hd,touch=false,missing,skip}=cases[name]
    const context=await browser.newContext({viewport:{width,height},screen:{width,height},isMobile:touch,
      hasTouch:touch,deviceScaleFactor:touch?3:1,locale:touch?'ko-KR':'en-US'})
    const page=await context.newPage()
    page.setDefaultTimeout(35000)
    const {errors,warnings}=diagnostics(page)
    const requests=[]
    context.on('request',r=>requests.push(new URL(r.url()).pathname))
    if (missing) {
      assert.ok(base.startsWith('http'))
      // The embedded still is part of the bundle, so optional pictures
      // must not be a dependency of the shader pass or the first sale.
      await context.route(/\/assets\/(actors|present)\/.*\.webp/,route=>route.fulfill({status:204}))
    }
    const shot=key=>page.screenshot({path:out+'/'+name+'-'+key+'.jpg',quality:93,scale:'css'})
    const click=async key=>{
      await skipCut(page,touch)
      const button=page.locator('[data-action="'+key+'"]:visible').first()
      if (touch) await button.tap()
      else await button.click()
    }
    try {
      if (skip) await page.addInitScript(()=>{
        // An unsignalled driver fence must still leave a working skip.
        const gl=WebGL2RenderingContext.prototype
        const wait=gl.clientWaitSync
        gl.clientWaitSync=function(...args){
          if(document.querySelector('#preparing[data-pass]')) return this.TIMEOUT_EXPIRED
          return wait.apply(this,args)
        }
      })
      await page.addInitScript(()=>{
        const log=window.primer={phases:[],draws:0,drawn:0}
        const gl=WebGL2RenderingContext.prototype
        const draw=gl.drawElements
        gl.drawElements=function(...args) {
          if(this.canvas.id==='scene') {
            log.draws++
            log.drawn+=args[1]/3
          }
          return draw.apply(this,args)
        }
        new MutationObserver(()=>{
          const badge=document.querySelector('#preparing[data-pass]')
          if (!badge || badge.dataset.pass===log.phases.at(-1)?.pass) return
          const board=document.getElementById('game')
          const rect=badge.getBoundingClientRect()
          log.phases.push({pass:badge.dataset.pass,at:Math.round(performance.now()),state:board.dataset.phase,
            busy:board.getAttribute('aria-busy'),timer:!!document.querySelector('#patience'),
            caption:document.getElementById('preparing-text').textContent,
            fits:rect.x>=0&&rect.y>=0&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight+1})
        }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-pass']})
      })
      await page.goto(base+'?lots=watch,jewel_box,chalice',{waitUntil:'domcontentloaded'})
      await click('start')
      await skipCut(page,touch)
      const pending=page.locator('#preparing[data-pass]')
      await page.waitForFunction(()=>primer.phases.length>0)
      if(await pending.isVisible()) await shot('loading')
      if (skip) {
        await page.waitForSelector('#preparing[data-pass] #quick:visible')
        await click('quick')
      }
      await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
      const scene=page.locator('#scene')
      await page.waitForSelector('#scene[data-actor=luca][data-models=watch][data-backdrop='+(missing?'portrait':'prerender')+']')
      await shot('guest')
      const {draws,phases}=await page.evaluate(()=>primer)
      if (skip) assert.ok(phases.length<3)
      else assert.deepEqual(phases.map(p=>p.pass),['turn','lamp','uv'])
      assert.ok(phases.every(p=>p.state==='intro' && p.busy==='true' && p.fits && !p.timer),JSON.stringify(phases))
      assert.ok(draws>0 || skip)
      assert.ok(!requests.some(s=>/\/(luca|mara|vito)\.glb$/.test(s)))
      assert.equal(requests.some(s=>s.includes('/plates-hd/')),!!hd)
      await click('approach')
      await click('present')
      await page.waitForSelector('#game[data-phase=inspect] #patience')
      if (!missing) await page.waitForSelector('#scene[data-present=watch]')
      await shot('mat')
      const handoff=await page.evaluate(()=>primer.draws)
      if (!missing) assert.equal(handoff,draws,'The lamp photograph must carry the complete handoff')
      await page.keyboard.press('f')
      await click('uv')
      await page.waitForSelector('#scene[data-mat]:not([data-present])')
      await page.waitForSelector('[data-clue=serial].focused',{state:'visible'})
      await page.waitForFunction(n=>primer.draws>n,handoff)
      const box=await scene.evaluate(c=>{
        const r=c.getBoundingClientRect()
        return {width:c.width,height:c.height,ratio:r.width*r.height/(innerWidth*innerHeight),x:r.x,y:r.y}
      })
      assert.ok(box.ratio>0 && box.ratio<.45,JSON.stringify(box))
      await page.waitForTimeout(1250)
      const pixels=await visibleWatch(page,await shot('serial'))
      await click('offer')
      await page.waitForSelector('.pairing[open]')
      await shot('table')
      const row={name,width,height,engine,phases,draws,handoff,box,pixels,errors,warnings:[...warnings]}
      reports.push(row)
      console.log(name,'primed draws',draws,'handoff',handoff-draws,'live area',(100*box.ratio).toFixed(1)+'%','errors',errors)
      assert.deepEqual(errors,[])
    } catch (err) {
      console.error(name,errors,await page.evaluate(()=>window.primer))
      await shot('failed').catch(()=>{})
      throw err
    } finally {
      await context.close()
    }
  }
} finally {
  await writeFile(out+'/results.json',JSON.stringify(reports,null,2))
  await close()
}

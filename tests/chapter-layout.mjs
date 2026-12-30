// Render the real HUD with the fullest version of each branching form.
// This is a fast layout fixture. tests/night.mjs plays the actual game.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness,diagnostics } from './setup.mjs'
const sizes=[[1280,720],[1024,768],[1180,820],[820,672],[844,320],[852,310],[667,375],
  [932,430],[844,390],[652,394],[568,320],[960,540],[1366,625],[2560,1080]]
const moreCalls=[[768,640],[490,370],[896,414],[780,360],[812,375],[667,312],[640,360],
  [653,317],[570,511],[914,512],[932,513],[1194,847]]
const modes=['luca','mara','duel','midnight','phone','bargain','deal','chart']
const capture=process.env.CAPTURE||'test-results/branches'
await mkdir(capture,{recursive:true})
const {outputFiles}=await bundle({stdin:{resolveDir:process.cwd(),contents:`
  import { HUD } from './src/ui/hud.js'
  import { Session } from './src/game/session.js'
  import { pools } from './src/game/catalog.js'
  import { fork,chart,nightCall,deal } from './src/ui/book.js'
  const hud=new HUD('ko')
  window.show=(mode,lang)=>{
    const s=new Session(pools.map((p,i)=>p[[2,1,2][i]]))
    hud.close()
    hud.lang=lang
    s.start()
    for (let i=0;i<3;i++) {
      s.approach(0);s.present();s.arrive()
      s.found=new Set(s.current.clues.map(c=>c.id))
      s.tests=new Set(['acid','magnet'])
      s.offer()
      if(i===2&&mode==='bargain')break
      const k=s.current.warrant.sensitive
      s.callOut(k,s.claims[k].accepts[0])
      s.proceed()
      if(i===2&&mode==='deal') break
      s.settle(i===2?'contract':'refuse');s.farewell();s.next()
      if (mode===['luca','mara','duel'][i]) break
      s.choose(['wire','tape','trap'][i]);s.moveOn()
    }
    if(mode==='chart'||mode==='phone')s.answerPhone()
    if(mode==='chart') {
      s.finish('rescue')
      s.record=new Set([s.ending,'marked','hook','silenced','arrested'])
    }
    hud.draw(s,false,false)
    switch(mode){
      case 'midnight':case 'phone':return nightCall(hud,s)
      case 'deal':return deal(hud,s)
      case 'bargain':
        hud.inquiry.open(s)
        return hud.inquiry.select(s,0,s.evidence[0])
      case 'chart':return chart(hud,s)
      default:fork(hud,s)
    }
  }
`},logLevel:'error',write:false})
const {browser,base,close,engine}=await harness()
const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,locale:'ko-KR',reducedMotion:'reduce'})
const {errors}=diagnostics(page)
const checks=[],failures=[]
try {
  await page.route('**/assets/game.min.js*',r=>r.fulfill({contentType:'text/javascript',body:outputFiles[0].text}))
  await page.goto(base)
  await page.waitForFunction(()=>typeof window.show==='function')
  for(const [width,height] of [...sizes,...moreCalls]) {
    const pages=sizes.some(([w,h])=>w===width&&h===height)?modes:['midnight','phone']
    await page.setViewportSize({width,height})
    for (const lang of ['en','ko']) for(const mode of pages) {
      const stats=await page.evaluate(async ([mode,lang])=>{
        window.show(mode,lang)
        await document.fonts.ready
        await new Promise(resolve=>requestAnimationFrame(resolve))
        const root=document.querySelector('#overlay')
        const panel=root.querySelector('.fork-card') || root
        const bad=[]
        if (panel.scrollWidth>panel.clientWidth+3) bad.push('horizontal overflow')
        if(/undefined|NaN|\[object Object\]/.test(panel.textContent))bad.push('missing text')
        const timed=['luca','mara','duel','midnight','phone'].includes(mode)
        const scroll=panel.scrollHeight-panel.clientHeight
        if(timed && scroll>3) bad.push('timed scroll '+scroll)
        const controls=[...panel.querySelectorAll('button')].filter(b=>b.offsetWidth && !b.disabled)
        for(const b of controls) {
          const r=b.getBoundingClientRect()
          if(!timed)continue
          if((mode==='midnight'||mode==='phone')&&r.height<39.8)bad.push('small '+b.dataset.action)
          const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
          if (!b.contains(hit)||r.x<0||r.y<0||r.bottom>innerHeight+1||r.right>innerWidth+1)bad.push(b.dataset.action)
        }
        return {bad,controls:controls.length,scroll,left:panel.getBoundingClientRect().left/innerWidth,
          hit:controls.length?Math.min(...controls.map(b=>b.getBoundingClientRect().height)):null}
      },[mode,lang])
      const key=[width,height,mode,lang].join('-')
      checks.push({key,...stats})
      if (stats.bad.length)failures.push(key+' '+stats.bad.join(','))
      if ((stats.bad.length&&process.env.SHOTS!=='0')||process.env.ALL_SHOTS||
          (process.env.CALL_SHOTS && ['midnight','phone'].includes(mode))) {
        await page.screenshot({path:capture+'/'+key+'.jpg',quality:87})
      }
    }
  }
  console.log(engine,checks.length,'layouts',failures.length,'failures',errors)
  assert.deepEqual(errors,[])
  assert.deepEqual(failures,[])
} finally {
  await writeFile(capture+'/checks.json',JSON.stringify({checks,failures,errors},null,2))
  await close()
}

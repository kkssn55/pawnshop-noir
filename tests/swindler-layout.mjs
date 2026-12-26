// Exercise every state of the secret deal, including the narrow iPhone
// browser and short landscape case. The simulator imports the same view
// and rules. swindler.mjs also targets the actual moving 3D pan.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'

const sizes = [
  [1280,720],[1024,768],[768,1024],[720,720],[390,844],[394,652],[320,568],
  [430,932],[844,390],[652,394],[568,320],[960,540],[1366,625],[2560,1080]
]
const modes = ['brief','ready','playing','carry','review','haul','gift','shop','won','caught','collapse','timeout']
const capture=process.env.CAPTURE || 'test-results/swindler-layout'
await mkdir(capture,{recursive:true})
const {outputFiles}=await bundle({stdin:{resolveDir:process.cwd(),contents:`
  import { HUD } from './src/ui/hud.js'
  import { BalanceView } from './src/ui/balance.js'
  import { Balance } from './src/game/balance.js'
  const hud=new HUD('ko')
  const view=new BalanceView(hud)
  window.show=(mode,lang)=>{
    hud.lang=lang
    hud.header({index:2,cash:1799,rep:2,phase:'secret'},false)
    hud.game.dataset.phase='secret'
    hud.stakes='ledger'
    for (const el of [hud.opening,hud.dialogue,hud.ledger,hud.toolbar])el.hidden=true
    hud.balance.hidden=false
    const b=new Balance(()=>.938)
    b.round=1
    b.gold=1040
    b.safe=true
    b.extra=90
    b.targets[1]=10
    b.cloth=5
    b.bars=4
    b.goods=['scrap_iron','gilt_bar','fake_gem','broken_watch']
    b.setGaze('away',7.5)
    b.cover=2
    b.angle=0
    b.change('playing')
    b.seal()
    b.stamp()
    b.age=2.68
    b.status=mode
    if(mode==='carry'){
      b.status='playing'
      b.pick('gilt_bar')
    }
    if(mode==='collapse'){
      b.status='caught'
      b.reason='collapse'
    }
    if(mode==='won')b.round=2
    view.build(b,false)
    view.position({x:.717,y:.522,width:.118})
  }
`},logLevel:'error',write:false})
const {browser,base,close,engine}=await harness()
const page=await browser.newPage({
  ...devices['iPhone 15'],deviceScaleFactor:1,locale:'ko-KR',reducedMotion:'reduce'
})
const {errors,warnings}=diagnostics(page)
const checks=[],failures=[]
try{
  await page.route('**/assets/game.min.js*',r=>r.fulfill({contentType:'text/javascript',body:outputFiles[0].text}))
  await page.goto(base)
  await page.waitForFunction(()=>typeof window.show==='function')
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    for(const lang of ['ko','en']){
      for(const mode of modes){
        const key=lang+'-'+width+'x'+height+'-'+mode
        const {controls,bad}=await page.evaluate(async ([name,locale])=>{
          show(name,locale)
          const root=document.getElementById('balance')
          root.getBoundingClientRect()
          await document.fonts.ready
          const all=[...document.querySelectorAll('#balance button,.settings button')]
          const bad=[]
          for(const b of all){
            const r=b.getBoundingClientRect()
            const at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
            // The pan's caption sits just below its round touch target.
            // Measure that label against the screen separately.
            const clipping=b.id!=='drop-zone'&&(b.scrollWidth>b.clientWidth+3||b.scrollHeight>b.clientHeight+3)
            if(!b.contains(at)||r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||clipping){
              bad.push({id:b.dataset.id||b.dataset.good||b.dataset.action,top:at?.closest('button')?.dataset.action,
                box:[r.left,r.top,r.right,r.bottom].map(Math.round),
                clip:[b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight]})
            }
          }
          const hints=[...root.querySelectorAll('.trial-title,.stake,#gaze,#drop-zone span,.purse,.recovery,.stock,.payout,.teaser,.review-clock,.brief,.busted .result,.readout')]
          for (const h of hints){
            const r=h.getBoundingClientRect()
            if(r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1)
              bad.push({id:h.id||h.className,box:[r.left,r.top,r.right,r.bottom].map(Math.round)})
          }
          return {controls:all.length,bad}
        },[mode,lang])
        checks.push({key,controls})
        if(bad.length){
          failures.push({key,bad})
          if (failures.length<=24)console.log(key,bad.map(b=>[b.id,b.clip]))
        }
        if(process.env.ALL_SHOTS || bad.length && failures.length<=24){
          await page.screenshot({path:capture+'/'+key+'.jpg',scale:'css'})
        }
      }
    }
  }
  console.log(engine,checks.length,'layouts',checks.reduce((n,v)=>n+v.controls,0),'controls',failures.length,'failures')
  assert.deepEqual(errors,[])
  assert.equal(failures.length,0)
} finally {
  await writeFile(capture+'/results.json',JSON.stringify({checks,failures,errors,warnings:[...warnings]},null,2))
  await close()
}

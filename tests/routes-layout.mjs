// Render the production HUD without needing to play a whole shift at each
// screen size. tests/browser.mjs separately runs the shipped WebGL bundle.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'

const sizes = [[1280,720],[1920,1080],[1366,625],[1024,768],[768,1024],[720,720],
  [390,844],[394,652],[320,568],[430,932],[844,390],[652,394],[568,320],[960,540],[2560,1080]]
const capture = process.env.CAPTURE || 'test-results/routes'
await mkdir(capture, {recursive:true})
const {outputFiles} = await bundle({stdin:{resolveDir:process.cwd(),contents:`
  import { HUD } from './src/ui/hud.js'
  import { Session } from './src/game/session.js'
  import { RouteBook } from './src/game/routes.js'
  const hud = new HUD('ko')
  const paths = [
    ['buy','refuse','confront','left','clean'],
    ['refuse','buy','contract','timeout','hook'],
    ['cut','bluff','blind','caught','marked'],
    ['cut','tip','expose','won','ledger']
  ]
  window.show = (lang, mode, count) => {
    hud.lang = lang
    hud.close()
    hud.book = new RouteBook(JSON.stringify({v:1, runs:paths.slice(0,count)}))
    const s = new Session()
    if (mode === 'ending') {
      s.phase = 'ending'
      s.cash = count === 3 ? -1345 : 234
      s.rep = 5
      s.history = s.lineup.map((lot,i) => ({choice:{id:paths[count-1][i]},found:lot.clues.map(c=>c.id),tests:['magnet','acid']}))
      s.ending = paths[count-1].at(-1)
      s.scaleResult = paths[count-1][3]
    } else if (mode === 'resume') s.index = 2
    if (mode === 'offer') {
      s.start()
      for (let i = 0; i < 3; i++) {
        s.approach(0)
        s.present()
        s.arrive()
        for (const c of s.current.clues) {
          if (!c.uv || count || i < 2) s.discover(c.id, !!c.uv, 1, 1.4)
        }
        const slot = s.file.sites.findIndex(site => site.kind === 'magnet')
        s.test('magnet', slot)
        s.callOut(s.file.claims.findIndex(q => q.accepts.includes('magnet')), 'magnet')
        s.offer()
        s.argue(s.challenge.best)
        s.proceed()
        if (i < 2) {
          if (!s.settle(i ? 'tip' : 'cut')) throw new Error('route setup failed')
          s.next()
        }
      }
    }
    hud.draw(s, true, false)
    if (mode === 'archive') hud.archive(count-1)
    if (mode === 'offer') {
      hud.offer(s)
      if (count) hud.toggleInterrogation(s)
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-action]')
    if (button?.dataset.action==='route-hint') hud.routeHint(+button.dataset.stage,button.dataset.key)
  })
`}, write:false, logLevel:'error'})
const {browser,base,close,engine} = await harness()
const page = await browser.newPage({locale:'ko-KR',reducedMotion:'reduce',deviceScaleFactor:1})
const {errors} = diagnostics(page)
const failures = [], reports = []
try {
  await page.route('**/assets/game.min.js*',r=>r.fulfill({contentType:'text/javascript',body:outputFiles[0].text}))
  await page.goto(base)
  await page.waitForFunction(()=>typeof window.show==='function')
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    for (const lang of ['ko','en']) {
      for (const [mode,count] of [['ending',1],['ending',2],['ending',3],['ending',4],['replay',1],['replay',4],['archive',3],['resume',1],['offer',0],['offer',1]]) {
        const name = [lang, width+'x'+height, mode, count].join('-')
        const info = await page.evaluate(async ([lang,mode,count])=>{
          show(lang,mode,count)
          const root = document.querySelector(mode==='archive'||mode==='offer'?'#overlay':mode==='ending'?'#ending':'#opening')
          root.getBoundingClientRect()
          await document.fonts.ready
          await new Promise(resolve => requestAnimationFrame(resolve))
          const failures=[]
          const check = [...root.querySelectorAll('button:enabled')].filter(el=>el.offsetWidth>0)
          // Portrait uses normal vertical scrolling for the epilogue.
          const scroll = root.scrollHeight - root.clientHeight
          const xover = root.scrollWidth - root.clientWidth
          if (xover>2) failures.push('overflow '+xover)
          for (const el of check) {
            if (scroll>0) el.scrollIntoView({block:'center',behavior:'instant'})
            const r=el.getBoundingClientRect()
            const at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
            if (r.left< -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 || r.top< -1 ||
                !el.contains(at) || el.scrollWidth>el.clientWidth+2 || el.scrollHeight>el.clientHeight+2) {
              failures.push([el.dataset.key || el.dataset.action, at?.closest('button')?.dataset.action || at?.id || at?.tagName,
                ...[r.left,r.top,r.right,r.bottom,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight].map(Math.round)])
            }
          }
          root.scrollTop=0
          if(mode==='offer'){
            const uv=root.querySelector('[data-action=interrogate]')
            if(uv.disabled===!!count || !!root.querySelector('#uv-answer:not([hidden])')!==!!count ||
                !!root.querySelector('[data-choice=expose]')!==!!count || !uv.innerText.includes(count?'3/3':'2/3'))
              failures.push('UV condition')
          } else if (mode==='replay') {
            const text=root.querySelector('.title-block p').innerText
            if(!text.includes(count===1?'UV':lang==='ko'?'열다섯':'15')) failures.push('replay lead')
          } else if(mode!=='resume'){
            const current=root.querySelectorAll('.route-node.current')
            if(current.length!==5 || root.querySelectorAll('.route-node').length!==22 ||
               root.querySelectorAll('.fork path.current').length!==9) failures.push('missing graph')
            const legend=root.querySelector('.route-legend')
            if(legend.scrollWidth>legend.clientWidth+1 || !legend.querySelector('.route-leaning').textContent)
              failures.push('legend overflow or missing tendency')
            for (const [key,ko,en] of [['cut','고철','Scrap'],['refuse','신고','Report']]) {
              const node=root.querySelector('[data-stage="1"][data-key="'+key+'"]')
              if (!node.textContent.includes(lang==='ko'?ko:en)) failures.push('wrong action '+key)
            }
            const hint=root.querySelector('.route-note span')
            const note=hint.textContent
            root.querySelector('.route-node.locked').click()
            if(!hint.textContent || hint.textContent===note) failures.push('no hint')
            show(lang,mode,count)
          }
          return {controls:check.length,scroll,failures}
        },[lang,mode,count])
        reports.push({name,...info})
        if(info.failures.length) failures.push({name,...info})
        if (process.env.SHOTS && [1280,390,320,844,568,1024,1920].includes(width) && (lang==='ko'||[1280,320,568].includes(width))) {
          await page.screenshot({path:`${capture}/${name}.jpg`,quality:89})
        }
      }
    }
  }
} finally {
  await close()
  await writeFile(capture+'/layout.json',JSON.stringify({engine,errors,failures,reports},null,2))
}
console.log(engine, reports.length, 'layouts,',reports.reduce((n,r)=>n+r.controls,0),'buttons,',failures.length,'failures')
if(failures.length) console.log(JSON.stringify(failures.slice(0,4)))
assert.deepEqual(errors,[])
assert.equal(failures.length,0)

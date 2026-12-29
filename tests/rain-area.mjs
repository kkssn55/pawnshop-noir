// Compare the weather overlay with a full-frame render from the same seed,
// at identical exposure times. Exercise the actual resize path on one board.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const { browser, base, engine, close } = await harness()
try {
  const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:3})
  const {errors} = diagnostics(page)
  await page.route('**/rain-test',r=>r.fulfill({contentType:'text/html',body:
    '<!doctype html><style>*{margin:0}div{position:relative}canvas{position:absolute;inset:0;width:100%;height:100%}</style><div><canvas></canvas><canvas></canvas></div>'}))
  await page.goto(base+'rain-test')
  const {outputFiles} = await bundle({
    write:false,logLevel:'error',stdin:{resolveDir:process.cwd(),contents:`
      import { Rain } from './src/scene/rain.js'
      import { weatherAt } from './src/scene/exposure.js'
      const board = document.querySelector('div')
      const [full, area] = [...board.children].map(c => new Rain(c))
      full.fit = () => Rain.prototype.fit.call(full, [0,0,full.width,full.height])
      window.checkWeather = ({w,h}) => {
        board.style.cssText = 'width:'+w+'px;height:'+h+'px'
        full.resize()
        area.resize()
        const entries = []
        for (const index of [0,1,2,null,0]) {
          const weather = index === null ? null : weatherAt(index,w/h)
          for (const t of [0,.68,2.93]) {
            full.draw(t,weather)
            area.draw(t,weather)
            const a = full.ctx.getImageData(0,0,w,h).data
            const c = area.canvas
            const x = c.offsetLeft, y = c.offsetTop
            if (c.offsetWidth !== c.width || c.offsetHeight !== c.height) throw Error('Weather stretched')
            const b = area.ctx.getImageData(-x,-y,w,h).data
            let clipped = 0, max = 0, changed = 0
            for (let i=0;i<a.length;i+=4) {
              const alpha=i+3
              if (!a[alpha] && !b[alpha]) continue
              const column=i/4%w, row=Math.floor(i/4/w)
              if (a[alpha] && (column<x || column>=x+c.width || row<y || row>=y+c.height)) clipped++
              // Compare premultiplied colour. A channel divided by nearly
              // zero alpha is meaningless on an antialiased drop edge.
              let delta=Math.abs(a[alpha]-b[alpha])
              for (let k=0;k<3;k++)
                delta=Math.max(delta,Math.abs(a[i+k]*a[alpha]-b[i+k]*b[alpha])/255)
              if (delta) changed++
              max=Math.max(max,delta)
            }
            entries.push({index,t,px:c.width*c.height,clipped,changed,max,x,y,w:c.width,h:c.height})
          }
        }
        return entries
      }
    `}})
  await page.addScriptTag({content:outputFiles[0].text})
  for (const [w,h] of [[844,390],[1280,720],[390,844],[1366,600],[812,375],[844,390]]) {
    const rows = await page.evaluate(size=>window.checkWeather(size), {w,h})
    const areas = rows.filter(r=>r.index!==null)
    const clipped=rows.reduce((n,r)=>n+r.clipped,0)
    const changed=Math.max(...rows.map(r=>r.changed))
    const max=Math.max(...rows.map(r=>r.max))
    const pixels=Math.max(...areas.map(r=>r.px))
    console.log(JSON.stringify({engine,w,h,frames:rows.length,clipped,changed,max,pixels,full:w*h}))
    assert.equal(clipped,0)
    // A translated antialiased edge may round to its neighbouring byte.
    assert.ok(max <= 2.1, 'visible colour changed')
    assert.ok(changed < w*h*.001, 'too many affected pixels')
    assert.equal(rows.find(r=>r.index===null).px,w*h)
    if (w>h) assert.ok(pixels<w*h*.60)
  }
  assert.deepEqual(errors,[])
} finally { await close() }

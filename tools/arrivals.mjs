// Photograph the shipped Tripo cast with the ordinary game camera. The
// first exposure remains visible until the real GLBs present a frame, even
// on a phone that loses its network between the title and the counter.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { bundle } from './build.mjs'
import { harness, diagnostics } from '../tests/setup.mjs'

const {base,browser,close} = await harness('chromium')
const folder = process.env.CAPTURE || 'src/arrivals'
try {
  const {outputFiles} = await bundle({
    stdin: { resolveDir:process.cwd(), contents:`
      import { Counter } from './tools/review-counter.js'
      import { Balance } from './src/game/balance.js'
      const stage = new Counter(scene, room, undefined, venue)
      // Capture the actual WebGL paints in a single turn, before the
      // compositor discards the transparent foreground.
      stage.economy = false
      window.shoot = async (i, width, height) => {
        scene.style.width=width+'px'
        scene.style.height=height+'px'
        stage.resize()
        if (!await stage.venue.ready) throw Error('Missing Tripo set')
        const scale = i>=3
        await (scale ? stage.showScale() : stage.showCase(Math.max(i,0)))
        if(!stage.performer || !stage.tripo || scale && !stage.bout) throw Error('Missing scan')
        stage.enter=1
        stage.lift=0
        if(i===4){
          stage.bout.close()
          stage.bout=null
          stage.scale=null
        }
        stage.render(0,i===3 ? new Balance() : null,false)
        const out = document.createElement('canvas')
        out.width=width
        out.height=height
        const c=out.getContext('2d')
        if(i!==3)c.drawImage(venue,0,0,width,height)
        if(i>=0)c.drawImage(scene,0,0,width,height)
        return out.toDataURL('image/webp',.79)
      }` },
    write:false,logLevel:'error'
  })
  await mkdir(folder,{recursive:true})
  const page = await browser.newPage({viewport:{width:1320,height:1000}})
  const {errors} = diagnostics(page)
  await page.route('**/arrival',route=>route.fulfill({contentType:'text/html',body:
    '<!DOCTYPE html><body style="margin:0"><canvas id="scene"></canvas><canvas hidden id="venue"></canvas><canvas hidden id="room"></canvas></body>'}))
  await page.goto(base+'arrival')
  await page.addScriptTag({content:outputFiles[0].text})
  for(const [i,slot] of ['luca','mara','vito','boss','owner','shop'].entries()){
    if(process.env.ONLY && process.env.ONLY!==slot) continue
    for(const tall of [true,false]){
      const empty = slot==='shop'
      const bytes = await page.evaluate(([i,w,h])=>window.shoot(i,w,h),
        [empty ? -1 : i,...(tall ? [empty ? 790 : 516,900] : [empty ? 1296 : 960,540])])
      assert.deepEqual(errors,[])
      assert.ok(bytes.startsWith('data:image/webp;base64,'))
      const image=Buffer.from(bytes.split(',')[1],'base64')
      assert.ok(image.length>3500)
      const name=slot+(tall?'-tall':'')+'.webp'
      await writeFile(folder+'/'+name,image)
      console.log(name,image.length)
    }
  }
}finally{await close()}

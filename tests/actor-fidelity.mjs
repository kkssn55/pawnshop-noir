// Recreate each photographed pose with the shipped GLB. Read pixels in
// this test only, outside both the game and the frame measurements.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'
import takes from '../src/scene/actors.json' with { type:'json' }

const { browser, base, engine, close } = await harness()
const out = process.env.CAPTURE || 'test-results/actor-fidelity-'+engine
await mkdir(out,{recursive:true})
const {width,height,cast,poses} = takes
const report=[]
try {
  const page = await browser.newPage({viewport:{width,height}})
  const {errors} = diagnostics(page)
  await page.route('**/cast-check',route=>route.fulfill({contentType:'text/html',body:
    '<!doctype html><body style="margin:0"><canvas id="scene" style="width:100vw;height:100vh"></canvas></body>'}))
  await page.goto(base+'cast-check')
  const {outputFiles} = await bundle({write:false,logLevel:'error',stdin:{resolveDir:process.cwd(),contents:`
    import { Counter } from './src/scene/room.js'
    import { ActorPlate } from './src/scene/actor-plate.js'
    import { pools } from './src/game/catalog.js'
    import takes from './src/scene/actors.json'
    const scene = document.getElementById('scene')
    const canvas = () => document.createElement('canvas')
    const view = new Counter(scene,canvas(),undefined,canvas(),{priority:Promise.resolve(),progress(){}})
    view.touch = view.economy = view.softwareAA = false
    view.fullRatio = 1
    view.setResolution(1)
    const pair=canvas()
    const ctx=pair.getContext('2d',{willReadFrequently:true})
    let actor
    window.sit = async index=>{
      await view.venue.ready
      await view.showCase(index)
      await Promise.all(view.venue.plates.map(img=>img.decode()))
      if (!view.performer?.userData.calibrated) throw Error('Expected original actor')
      view.lift = 0
      actor = new ActorPlate(pools[index][0])
      await actor.cover.decode()
      return view.performer.name
    }
    window.compare = async ({uv,kind,time,record})=>{
      const {width,height,cast} = takes
      const [x,y,w,h] = cast[actor.name].rect
      if (!kind) {
        view.uv=uv
        view.render(0,null,false)
      } else await actor.prepare(uv,kind).decode()
      view.acting(kind,time,false)
      view.renderer.clear()
      view.drawVisitor(false)
      pair.width=2*w
      pair.height=h
      ctx.drawImage(scene,x,y,w,h,0,0,w,h)
      actor.select(uv,kind ? {time,duration:1,kind} : null)
      ctx.save()
      ctx.translate(w-x,-y)
      actor.exposure(width,height)(ctx,width,height)
      ctx.restore()
      const a=ctx.getImageData(0,0,w,h).data
      const b=ctx.getImageData(w,0,w,h).data
      let pixels=0,diff=0,edge=0,before=0,after=0
      for(let p=0;p<a.length;p+=4){
        const u=a[p+3], v=b[p+3]
        if (!u && !v) continue
        pixels++
        if ((u>127)!==(v>127)) edge++
        // Ignore RGB hidden by transparency. Measure horizontal contrast
        // only across neighbours fully covered in both photographs.
        const interior=p%(w*4) && u>251 && v>251 && a[p-1]>251 && b[p-1]>251
        for(let k=p;k<p+3;k++){
          diff+=Math.abs(a[k]*u-b[k]*v)/255
          if (interior) {
            before+=Math.abs(a[k]-a[k-4])
            after+=Math.abs(b[k]-b[k-4])
          }
        }
      }
      if (record) {
        ctx.globalCompositeOperation='destination-over'
        ctx.fillStyle='#181416'
        ctx.fillRect(0,0,w*2,h)
      }
      return {pixels,edge:edge/pixels,mae:diff/(3*pixels),contrast:after/before,
        png:record ? pair.toDataURL('image/png') : null}
    }
  `}})
  await page.addScriptTag({content:outputFiles[0].text})
  for (const [index,name] of Object.keys(cast).entries()) {
    assert.equal(await page.evaluate(i=>window.sit(i),index),name)
    for (const uv of [0,1]) {
      for(const [key,times] of Object.entries({intro:[0],...poses})) {
        for(const [i,time] of times.entries()){
          const record=(key==='intro' || i===6) && (!uv || key==='lie')
          const data={uv,kind:key==='intro'?null:key,time,record}
          const {png,...row}=await page.evaluate(inputs=>window.compare(inputs),data)
          report.push({name,uv,key,time,...row})
          if (png) await writeFile(out+'/'+name+'-'+key+(uv?'-uv':'')+'.png',Buffer.from(png.split(',')[1],'base64'))
          const context=JSON.stringify(report.at(-1))
          assert.ok(row.pixels>30000 && row.edge<.02 && row.mae<6,context)
          assert.ok(row.contrast>.85 && row.contrast<1.15,context)
        }
      }
    }
    console.log(name,report.length,'pairs checked')
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/results.json',JSON.stringify({engine,errors,report},null,2))
} finally { await close() }

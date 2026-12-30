// Compare the complete artist's index stream against the visible ranges.
// The same real, warmed program deforms the original mesh in both draws.
// readPixels belongs to this test only and is excluded from timings.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { opening, seat, lens } from '../src/live/rail.js'

const {CAPTURE='test-results/culling',VIEW='1280x720',LOT='camera'}=process.env
const [width,height]=VIEW.split('x').map(Number)
const host=await harness()
await mkdir(CAPTURE,{recursive:true})
try {
  const page=await host.browser.newPage({viewport:{width,height},locale:'ko-KR'})
  page.setDefaultTimeout(300000)
  const {errors,warnings}=diagnostics(page)
  await page.goto(host.base+'?trace=live&lots='+LOT+',jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
  const shots={title:opening(0),street:opening(3.8),opening:opening(5.12),passage:opening(6.7),
    crossing:opening(8.2),phone:opening(11.91),turn:opening(17.52),face:opening(20.49)}
  for(const name of ['wide','inspect','present','eyes']) shots[name]={view:lens[name],guest:seat,door:0,lift:-1,outside:0}
  shots.tilt={...shots.wide,reaction:{kind:'lie',time:.39,duration:1.2}}
  const summary=[]
  for(const [name,state] of Object.entries(shots)){
    const row=await page.evaluate(({state,name})=>{
      const v=pawnshop.counter.venue,r=v.renderer,gl=r.getContext()
      const actor=v.subject.children[0].children[0]
      if(!actor?.isBatchedMesh)throw Error('no packet culling')
      const {width,height}=v.canvas
      const pass=()=>{
        const focus=v.pose(state,0)
        v.visibility.update(v.camera,state)
        r.info.reset()
        v.composite.draw(v.set.scene,v.camera,focus,null)
        const pixels=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        return {pixels,triangles:r.info.render.triangles}
      }
      const actual=pass()
      const current=actor.onBeforeRender, n=actor._multiDrawCount
      const starts=actor._multiDrawStarts, counts=actor._multiDrawCounts
      let reference
      try{
        actor.onBeforeRender=function(...args){
          current.apply(this,args)
          actor._multiDrawCount=1
          actor._multiDrawStarts=new Int32Array([0])
          actor._multiDrawCounts=new Int32Array([actor.geometry.index.count])
        }
        reference=pass()
      }finally {
        Object.assign(actor,{onBeforeRender:current,_multiDrawStarts:starts,
          _multiDrawCounts:counts,_multiDrawCount:n})
      }
      let pixels=0, maximum=0, significant=0,luma=0
      for(let i=0;i<actual.pixels.length;i+=4) {
        let delta=0
        for(let j=0;j<3;j++) {
          const c=actual.pixels[i+j]
          luma+=c
          delta=Math.max(delta,Math.abs(c-reference.pixels[i+j]))
        }
        if(delta>0)pixels++
        if(delta>4)significant++
        maximum=Math.max(maximum,delta)
      }
      return {name,width,height,reference:reference.triangles,submitted:actual.triangles,pixels,
        significant,maximum,average:luma/(width*height*3)}
    },{state,name})
    console.log(name,row.reference,row.submitted,row.pixels,row.maximum)
    summary.push(row)
    await writeFile(CAPTURE+'/cull.json',JSON.stringify({summary,errors,warnings:[...warnings]},null,2))
  }
  assert.deepEqual(errors,[])
  for(const r of summary){
    assert.ok(r.average>3&&r.reference>=r.submitted,r.name)
    assert.equal(r.significant,0,r.name)
  }
} finally {await host.close()}

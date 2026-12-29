// Actual desk surface versus the Tripo source. Never read pixels in the game.
import {mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {bundle} from '../tools/build.mjs'
import {harness, diagnostics} from './setup.mjs'

const {browser,base,engine,close} = await harness()
const dir = process.env.CAPTURE || 'test-results/lod-'+engine
await mkdir(dir,{recursive:true})
try {
  const page = await browser.newPage({viewport:{width:496,height:496}})
  const {errors}=diagnostics(page)
  await page.route('**/inspection-mat',route=>route.fulfill({contentType:'text/html',body:
    '<!doctype html><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'}))
  await page.goto(base+'inspection-mat')
  const {outputFiles} = await bundle({
    write:false,logLevel:'error',stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {pools} from './src/game/catalog.js'
    import {printFor} from './src/game/ledger.js'
    import exposures from './src/scene/present.json'
    import {Counter} from './src/scene/room.js'
    import {loadModel} from './src/scene/models.js'
    import {SettledLot} from './src/scene/settled-lot.js'
    const el=document.querySelector('canvas'), canvas=()=>document.createElement('canvas')
    const read=slot=>['luca','mara','vito'].includes(slot)?null:loadModel(slot)
    if (!${!!process.env.AA}) el.getContext("webgl2",{alpha:true,antialias:false})
    const detail=new SettledLot()
    const view=new Counter(el,canvas(),read,canvas(),{light:true,progress(){}})
    view.touch=view.economy=false
    view.fullRatio=1
    view.setResolution(1)
    window.slots=pools.flat().map(c=>c.model)
    window.compare=async slot=>{
      const original=pools.flat().find(c=>c.model===slot)
      const item=printFor(original,731,713)
      await view.showCase(pools.findIndex(p=>p.includes(original)),item)
      if (!view.subject.userData.calibrated) throw Error(slot)
      const {marks,subject,renderer,camera,evidence,focus,pivot}=view
      // Independently verify the camera manifest against the decoded
      // positions, including the registry, reverse-side ink and UV glows.
      pivot.updateWorldMatrix(true,true)
      const center=pivot.getWorldPosition(new T.Vector3())
      const unit=pivot.getWorldScale(new T.Vector3()).x
      const point=new T.Vector3()
      let reach=0
      pivot.traverse(obj=>{
        if (!obj.isMesh) return
        const p=obj.geometry.attributes.position
        for (let k=0;k<p.count;k++) {
          point.fromBufferAttribute(p,k).applyMatrix4(obj.matrixWorld)
          reach=Math.max(reach,point.distanceTo(center)/unit)
        }
      })
      const limit=exposures.prints[slot].radius
      if (!(reach>0 && reach<=limit && limit-reach<.01)) throw Error('Turn radius '+slot+' '+reach+' / '+limit)
      const {width:w,height:h}=el
      const copy=canvas()
      copy.width=2*w
      copy.height=h
      const c=copy.getContext('2d',{willReadFrequently:true})
      const stats=[]
      for (let i=-1;i<marks.length;i++) {
        const mark=marks[i]
        if(mark) pivot.quaternion.setFromUnitVectors(new T.Vector3(...mark.normal),new T.Vector3(0,0,1))
        view.uv=+(!!item.clues[i]?.uv)
        view.lastFrame=null
        view.evidence.visible=false
        view.render(0,null,false)
        view.evidence.visible=true
        const lens=camera.clone()
        lens.position.set(focus.position.x,focus.position.y,camera.position.z)
        lens.zoom=10/(focus.scale.x*2.94)
        lens.updateProjectionMatrix()
        view.shadow.visible=false
        detail.cancel()
        detail.start(view,lens)
        if (!detail.pending) throw Error('Missing surface: '+slot)
        const paint=async(cached,ink)=>{
          for(const m of marks) m.ink.visible=ink&&m===mark
          renderer.clear()
          if (!cached) renderer.render(evidence,lens)
          else if (detail.valid) detail.show(view)
          else while (detail.pending) {
            if (detail.fence) await new Promise(requestAnimationFrame)
            detail.step(view)
            if (detail.mesh.geometry.drawRange.count!==Infinity) throw Error(slot+' range not restored')
          }
          const x=cached?w:0
          c.clearRect(x,0,w,h)
          c.drawImage(el,x,0)
          return c.getImageData(x,0,w,h).data
        }
        const a=await paint(false,false), b=await paint(true,false)
        const A=mark ? await paint(false,true) : a, B=mark ? await paint(true,true) : b
        let edge=0,n=0,err=0,ink=0,newInk=0,solid=0,newSolid=0,raw=0,newRaw=0
        // getImageData returns straight RGB. A pixel with 1/255 coverage
        // otherwise counts as much as a fully opaque one. Measure the
        // light contributed by the ink, including glows beyond the edge.
        // Retain the original straight-RGB diagnostic for comparison.
        const shown=(img,p,k)=>img[k]*img[p+3]/255
        for(let p=0;p<a.length;p+=4) {
          if (!(a[p+3]||b[p+3]||A[p+3]||B[p+3])) continue
          for (let k=p;k<p+3;k++) {
            const ref=Math.abs(shown(a,p,k)-shown(A,p,k))
            const test=Math.abs(shown(b,p,k)-shown(B,p,k))
            ink+=ref
            newInk+=test
            if(a[p+3]===255 && b[p+3]===255) { solid+=ref; newSolid+=test }
          }
          if (!(a[p+3]||b[p+3])) continue
          n++
          if ((a[p+3]>127)!==(b[p+3]>127)) edge++
          for(let k=p;k<p+3;k++) {
            err+=Math.abs(A[k]-B[k])
            raw+=Math.abs(a[k]-A[k])
            newRaw+=Math.abs(b[k]-B[k])
          }
        }
        stats.push({id:mark?.id||'lot',reach,limit,n,edge,mae:err/(3*n),ink,retained:ink?newInk/ink:1,
          solid,opaqueRatio:solid?newSolid/solid:1,raw,straightRatio:raw?newRaw/raw:1,
          pair:copy.toDataURL('image/png')})
      }
      return stats
    }`}})
  await page.addScriptTag({content:outputFiles[0].text})
  const output={}
  for (const slot of await page.evaluate(()=>window.slots)) {
    const rows = await page.evaluate(s=>window.compare(s),slot)
    for(const [i,r] of rows.entries()) {
      await writeFile(dir+'/'+slot+'-'+i+'.png',Buffer.from(r.pair.split(',')[1],'base64'))
      delete r.pair
    }
    output[slot]=rows
    console.log(slot,'MAE', Math.max(...rows.map(r=>r.mae)).toFixed(2),
      'edge',Math.max(...rows.map(r=>r.edge/r.n)).toFixed(4),
      'ink',rows.slice(1).map(r=>r.retained.toFixed(3)).join(' '))
  }
  await writeFile(dir+'/quality.json',JSON.stringify({output,errors},null,2))
  assert.deepEqual(errors,[])
  assert.equal(Object.keys(output).length,9)
  for(const rows of Object.values(output)) for(const r of rows) {
    assert.ok(r.n>500 && r.mae<(process.env.AA ? 10 : .2) && r.edge/r.n<.01,JSON.stringify(r))
    if (r.id!=='lot') assert.ok(r.ink>0,'Missing ink '+r.id)
    if(r.ink>5000) assert.ok(r.retained>.94 && r.retained<1.06,JSON.stringify(r))
    if(r.solid>5000) assert.ok(r.opaqueRatio>.94 && r.opaqueRatio<1.06,JSON.stringify(r))
  }
} finally {await close()}

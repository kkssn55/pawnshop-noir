// Material regression. Reuse the real visit loader and use fixed angles
// so screen-space coverage, projections and all active probes are comparable.
// For a gesture-driven playthrough use HANDS=1 COMPLETE=1 with tests/night.mjs.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'

const {CAPTURE='test-results/minuit', TOUCH, BASELINE, SPLIT}=process.env
const bottles={
  booth:[.175,.362,1,0,0],
  first:[.175,.362,1,1,0],
  edge:[.093,.977,1.1,1,0],
  side:[-.056,1.57,1,1,0],
  label:[0,0,1.4,1,0],
  crest:[0,0,1.4,1,1],
  reverse:[-.073,Math.PI-.54,1,1,0],
  batch:[0,Math.PI,1.33,1,0],
  rubbing:[0,Math.PI,1.33,1,1],
  spill:[.054,-Math.PI/2,1,1,1],
  cork:[Math.PI/2,0,1.46,1,0],
  stolen:[-Math.PI/2,0,1.46,1,1]
}
const silver={
  chain:[-.24,-.30,1,0,0,-.19],
  first:[-.24,-.30,1,1,0,-.19],
  dial:[0,0,1.16,1,0],
  pivot:[0,0,1.52,1,0],
  powder:[0,0,1.16,1,1],
  bent:[-.23,-.66,1.3,1,0],
  turn:[.259,.846,1.24,1,0],
  profile:[.029,1.52,1.24,1,0],
  batch:[0,Math.PI,1,1,0],
  register:[0,Math.PI,1,1,1]
}
const host=await harness()
const rows=[]
const viewport=TOUCH?{width:844,height:390}:{width:1280,height:720}
const page=await host.browser.newPage({
  viewport,hasTouch:!!TOUCH,isMobile:!!TOUCH,deviceScaleFactor:TOUCH?2:1,locale:'ko-KR'
})
const {errors,warnings}=diagnostics(page)
await mkdir(CAPTURE,{recursive:true})
page.setDefaultTimeout(345000)
try {
  await page.addInitScript(()=>{
    let state=431
    Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  })
  await page.goto(host.base+'?trace=live&lots=watch,perfume,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
  for(const [slot,angles]of Object.entries({watch:silver,perfume:bottles})){
    if(SPLIT&&slot!==SPLIT)continue
    if(slot==='perfume')await page.evaluate(async()=>{
      await pawnshop.counter.prepare(1,pawnshop.session.lineup[1])
    })
    const ids=new Set()
    for(const [name,values] of Object.entries(angles)){
      const {png,...shot}=await page.evaluate(([pitch,yaw,zoom,macro,uv,twist=0])=>{
        const c=pawnshop.counter,r=c.renderer
        c.pivot.rotation.set(pitch,yaw,twist)
        Object.assign(c,{zoom,macro,lastFrame:null,panX:0,panY:0})
        const pose=c.director.rest('inspect')
        pose.uv=uv
        const points=c.paint(pose,1,pose.view)
        const probes=points.map((p,i)=>p&&{id:c.marks[i].id,...p}).filter(Boolean)
        const mesh=c.subject.children[0].children[0]
        const maps=['map','normalMap','roughnessMap','metalnessMap','print'].map(k=>{
          const t=mesh.material[k]
          return t?[k,t.image.width,t.image.height]:null
        })
        return {serial:c.current.warrant.ink,visible:probes,png:r.domElement.toDataURL().split(',')[1],
          calls:r.info.render.calls,triangles:mesh.geometry.index.count/3,submitted:r.info.render.triangles,
          geometry:mesh.geometry.uuid,maps,projection:c.camera.projectionMatrix.toArray(),
          object:mesh.matrixWorld.toArray(),size:[r.domElement.width,r.domElement.height]}
      },values)
      assert.match(shot.serial,/^\d{3}$/)
      assert.equal(shot.triangles,slot==='watch'?196906:199668)
      assert.deepEqual(shot.size,TOUCH?[1688,780]:[1280,720])
      assert.ok(shot.maps.slice(0,4).every(([,w,h])=>w===4096&&h===4096))
      if(!BASELINE)assert.deepEqual(shot.maps[4],['print',1024,1024])
      for(const p of shot.visible)ids.add(p.id)
      if(name==='crest')assert.deepEqual(shot.visible.map(p=>p.id),['label'])
      if(name==='dial')assert.deepEqual(shot.visible.map(p=>p.id),['seconds'])
      if(name==='batch'&&slot==='perfume')assert.deepEqual(shot.visible.map(p=>p.id),['lot'])
      if(name==='rubbing')assert.deepEqual(shot.visible.map(p=>p.id),['registry'])
      const data=Buffer.from(png,'base64')
      assert.ok(data.length>4000)
      await writeFile(CAPTURE+'/'+slot+'-'+name+'.png',data)
      rows.push({slot,name,values,...shot})
    }
    assert.deepEqual([...ids].sort(),slot==='watch'?['crack','powder','registry','seconds','serial']:['bottle_dye','label','lot','registry','stopper','violet'])
    assert.equal(new Set(rows.filter(r=>r.slot===slot).map(r=>r.geometry)).size,1)
    assert.deepEqual(errors,[])
    console.log(slot,Object.keys(angles).length,'angles',ids.size,'clues',rows.at(-1).triangles,'triangles',errors.length,'errors')
  }
} finally {
  await writeFile(CAPTURE+'/shots.json',JSON.stringify({rows,errors,warnings:[...warnings]},null,2))
  await host.close()
}

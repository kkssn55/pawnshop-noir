// Fixed-angle material regression, separate from the manual controls in
// macro.mjs. Read the actual transparent foreground directly after drawing.
// Run once per build/engine and compare the two sets with check-lens.py.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'

const {CAPTURE='test-results/rangefinder'}=process.env
const views={
  dial:[.868,-.291,1.16,1],
  close:[1.432,-.035,1.49,1,0,.133],
  ring:[.16,-.051,1.24,1],
  tilt:[1.04,-.52,1.4,1,.04,.136],
  scale:[.476,-1.17,1.47,1,.15,.19],
  side:[.09,-1.528,1.46,1,.125,.166],
  range:[-.892,-2.436,1.41,1,.092,.058],
  edge:[-.51,-1.94,1.34,1,.12,.008],
  desk:[.214,-.445,1,0],
  ultraviolet:[.124,Math.PI,1,0,0,0,1]
}
const host=await harness()
const rows=[]
const page=await host.browser.newPage({viewport:{width:1280,height:720},locale:'ko-KR'})
const {errors,warnings}=diagnostics(page)
page.setDefaultTimeout(360000)
await mkdir(CAPTURE,{recursive:true})
try {
  // A fixed lot still gets a fresh police bulletin each night. Its tiny
  // UV serial is printed on the top dial and peeks out even in the back
  // view. Repeat the draw in this isolated page and check the ink too.
  await page.addInitScript(()=>{
    let state=431
    Math.random=()=>{
      state=(Math.imul(state,1664525)+1013904223)>>>0
      return state/4294967296
    }
  })
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
  for(const [name,values] of Object.entries(views)) {
    const {png,...shot}=await page.evaluate(([pitch,yaw,zoom,macro,panX=0,panY=0,uv=0])=>{
      const c=pawnshop.counter, r=c.renderer
      c.pivot.rotation.set(pitch,yaw,0)
      Object.assign(c,{zoom,macro,panX,panY,lastFrame:null})
      const pose=c.director.rest('inspect')
      pose.uv=uv
      c.paint(pose,1,pose.view)
      const mesh=c.subject.children[0].children[0]
      const slots=['map','normalMap','roughnessMap','metalnessMap','dials','engraving']
      const maps=slots.map(key=>[key,mesh.material[key].image.width,mesh.material[key].image.height])
      return {serial:pawnshop.session.current.warrant.ink,png:r.domElement.toDataURL().split(',')[1],calls:r.info.render.calls,
        triangles:mesh.geometry.index.count/3,submitted:r.info.render.triangles,
        geometry:mesh.geometry.uuid,maps,projection:c.camera.projectionMatrix.toArray(),
        object:mesh.matrixWorld.toArray(),size:[r.domElement.width,r.domElement.height]}
    },values)
    assert.match(shot.serial,/^\d{3}$/)
    assert.equal(shot.triangles,198248)
    assert.deepEqual(shot.size,[1280,720])
    assert.ok(shot.maps.slice(0,4).every(([,w,h])=>w===4096&&h===4096))
    const data=Buffer.from(png,'base64')
    assert.ok(data.length>4000)
    await writeFile(CAPTURE+'/'+name+'.png',data)
    rows.push({name,values,...shot})
  }
  assert.equal(new Set(rows.map(r=>r.geometry)).size,1)
  assert.deepEqual(errors,[])
  console.log('Lens ring',rows.length,'views',rows[0].triangles,'triangles',errors.length,'errors')
} finally {
  await writeFile(CAPTURE+'/reads.json',JSON.stringify({rows,errors,warnings:[...warnings]},null,2))
  await host.close()
}

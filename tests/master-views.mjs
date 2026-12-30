// Send the artist file and then the distribution file through the same
// gallery code. Each pass uses a separate local server, profile and decoder.
// No substitute model, rendered background, or image registration.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { exhibits } from '../src/game/exhibits.js'
import { harness, diagnostics } from './setup.mjs'

const { ORIGINAL, CAPTURE='test-results/masters', ONLY, GAME_URL } = process.env
assert.ok(ORIGINAL && !GAME_URL, 'Provide a local ORIGINAL directory of the 51 originals by slot')
const sources=JSON.parse(await readFile(new URL('../docs/masters.json',import.meta.url),'utf8'))
const details={
  camera:[['dial',.868,-.291,1.27],['rim',.135,-.031,1.77],['back',.06,Math.PI,1.15]],
  hd_telephone:[['dial',.717,.21,1.43]],
  hd_safe:[['handle',.13,-.455,1.57]],
  hd_contract_set:[['paper',1.17,.04,1.64]],
  hd_door:[['trim',.09,.11,1.88]],
  hd_wall_panel:[['wall',.01,.13,1.89]],
  hd_hand_closeup:[['paw',.51,-.43,1.39]]
}
const out=resolve(CAPTURE)
for (const role of ['artist','master']) {
  if (ONLY && role!==ONLY)continue
  const folder=join(out,role)
  await mkdir(folder,{recursive:true})
  const { browser,base,close }=await harness('chromium',role==='artist'?resolve(ORIGINAL):undefined)
  const report=[]
  const page=await browser.newPage({viewport:{width:1512,height:982},locale:'en-US',deviceScaleFactor:1})
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(360000)
  const press=action=>page.locator('[data-action="'+action+'"]').first().click()
  try {
    await page.goto(base+'?trace=live&lots=watch,jewel_box,chalice')
    await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
    await press('vault')
    for (const [i,{slot}] of exhibits.entries()) {
      if(i)await press('later')
      const ref=sources[slot+'.glb']
      const response=await fetch(base+'assets/models/'+slot+'.glb',{method:'HEAD'})
      assert.equal(response.status,200,slot)
      assert.equal(response.headers.get('etag'),'"'+ref[role].sha256+'"',role+' '+slot)
      assert.equal(+response.headers.get('content-length'),ref[role].bytes,slot)
      await page.waitForSelector('.turntable[data-slot="'+slot+'"] #scene[data-exhibit="'+slot+'"]')
      const save=async (view,angles=null)=>{
        const {png,...row}=await page.evaluate(angles=>{
          const v=pawnshop.vault
          if(angles)[v.pitch,v.yaw,v.magnification]=angles
          v.paint()
          let triangles=0
          const maps=new Set(), normalAxes=new Set()
          v.current.traverse(n=>{
            if(!n.isMesh)return
            const geo=n.geometry
            triangles+=geo.userData.sourceTriangles??(geo.index?.count??geo.attributes.position.count)/3
            for(const m of [n.material].flat()){
              if(m.normalMap)normalAxes.add(m.normalScale.toArray().join('/'))
              if(m.clearcoatNormalMap)normalAxes.add('coat/'+m.clearcoatNormalScale.toArray().join('/'))
              for(const name of ['map','normalMap','metalnessMap','roughnessMap']){
                const image=m[name]?.image
                if(image)maps.add([name,image.width,image.height].join('/'))
              }
            }
          })
          const gl=v.renderer.getContext()
          return {
            triangles,maps:[...maps].sort(),normalAxes:[...normalAxes].sort(),raster:[v.canvas.width,v.canvas.height],
            angles:[v.pitch,v.yaw,v.magnification],exposure:v.renderer.toneMappingExposure,
            antialias:gl.getContextAttributes().antialias,projection:v.camera.projectionMatrix.toArray(),
            pivot:v.pivot.matrixWorld.toArray(),object:v.current.matrixWorld.toArray(),
            png:v.canvas.toDataURL('image/png').split(',')[1]
          }
        },angles)
        assert.equal(row.triangles,ref.geometry.triangles,slot)
        const file=slot+'-'+view+'.png'
        const buf=Buffer.from(png,'base64')
        assert.ok(buf.length>4000,'empty image '+file)
        await writeFile(join(folder,file),buf)
        report.push({slot,view,file,sha256:ref[role].sha256,...row})
      }
      await save('full')
      if (i<4) {
        await press('portrait')
        await page.waitForSelector('.turntable[data-view=portrait] #scene[data-exhibit="'+slot+'"]')
        await save('face')
        await press('portrait')
        await page.waitForSelector('.turntable[data-view=full]')
      }
      for(const [name,...angles] of details[slot]||[])await save(name,angles)
      console.log(role,i+1,slot,report.length)
    }
    assert.deepEqual(errors,[])
    assert.equal(new Set(report.map(r=>r.slot)).size,51)
    assert.equal(report.length,64)
  } finally {
    await writeFile(join(folder,'views.json'),JSON.stringify({role,report,errors,warnings:[...warnings]},null,2))
    await close()
  }
}

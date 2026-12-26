// Render actual shots at the same times as the reference films. This path
// has no video, backdrop image, HUD or caption element to hide a missing mesh.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'
import storyboard from '../tools/storyboard.json' with { type: 'json' }

const capture = process.env.CAPTURE || 'test-results/dailies'
const width = Number(process.env.WIDTH || 1280)
const height = width*9/16
const economy = !!process.env.ECONOMY
const times = Object.fromEntries(Object.entries(storyboard)
  .map(([id,shots])=>[id,shots.map(([time])=>time)]))
const {browser,base,close} = await harness()
const results = []
const sequence = {}
let grip

// Optional frame-by-frame proof at the source clips' 24 fps. A readback
// blocks for each image here. This is intentionally NOT an FPS benchmark.
async function sample(page,id,errors) {
  const folder=capture+'/'+id
  await mkdir(folder,{recursive:true})
  const rows=[]
  for(let frame=0;frame<360;frame++) {
    const {image,ms,eye,triangles,meshes,stones,coins}=await page.evaluate(
      options=>window.frame(options),{id,time:frame/24,economy})
    assert.deepEqual(errors,[])
    assert.ok(eye.every(Number.isFinite) && meshes>15 && triangles>1000)
    const jpg=Buffer.from(image.split(',')[1],'base64')
    if(frame>=10 && frame<=348) assert.ok(jpg.length>width*8,'Black frame '+id+' '+frame)
    await writeFile(folder+'/'+String(frame).padStart(4,'0')+'.jpg',jpg)
    rows.push({frame,ms,eye,triangles,meshes,stones,coins})
    if((frame+1)%48===0)console.log(id,frame+1,'of 360')
  }
  await writeFile(folder+'/camera.json',JSON.stringify(rows))
  sequence[id]=rows.length
}
try {
  await mkdir(capture,{recursive:true})
  const page = await browser.newPage({ viewport:{width,height} })
  const {errors,warnings} = diagnostics(page)
  const {outputFiles} = await bundle({entryPoints:['tests/dailies.js'],write:false,logLevel:'error'})
  await page.route('**/dailies', route=>route.fulfill({contentType:'text/html',
    body:'<!DOCTYPE html><style>body{margin:0;background:black}</style><body>'}))
  await page.goto(base+'dailies')
  await page.addScriptTag({content:outputFiles[0].text})
  assert.equal(await page.evaluate(()=>window.stage),34)
  for (const id of (process.env.RUNS || Object.keys(times).join(',')).split(',')) {
    let last, first, book
    // The artist comparison set keeps the four recorded clips. The fourth
    // ending is available separately through RUNS=clean,ledger.
    const marks = times[id === 'ledger' ? 'clean' : id]
    for (const [i,time] of marks.entries()) {
      const {image,...stats}=await page.evaluate(options=>window.frame(options),{id,time,economy})
      assert.deepEqual(errors,[])
      assert.ok(stats.meshes>15 && stats.triangles>1000)
      if (id==='teaser') {
        assert.equal(stats.stones, i===0 ? 2 : 5)
        assert.equal(stats.coins, i===0 ? 6 : 11)
      }
      if (id==='clean' || id==='ledger') {
        assert.equal(stats.notes,15,'Missing payment')
        assert.ok(stats.latch,'Missing shop key')
        assert.equal(stats.signed,i===0,'Receipt should leave the frame with the hand')
      }
      if (id==='hook') {
        assert.equal(stats.paws,2)
        book ??= stats.ledger
        if (i===2) assert.ok(stats.ledger[2]-book[2]>.2,'The contract never reached the player')
      }
      if (last) assert.notDeepEqual(stats.eye,last)
      last=stats.eye
      results.push(stats)
      console.log(id, time, stats.meshes,stats.triangles,stats.ms+'ms')
      const jpg=Buffer.from(image.split(',')[1],'base64')
      first ??= image
      assert.ok(jpg.length>width*8,'Black frame')
      await writeFile(capture+'/'+id+'-'+i+'.jpg',jpg)
    }
    const {eye}=await page.evaluate(options=>window.frame(options),{id,time:marks[2],economy,orbit:{x:.75,y:-.6}})
    assert.notDeepEqual(eye,last,'Orbit did not move the camera')
    // A seek backwards must undo turns, casts, the beam, dawn and camera
    // offsets. The unedited view should be reproducible down to its pixels.
    const again=await page.evaluate(options=>window.frame(options),{id,time:marks[0],economy})
    assert.ok(first===again.image,'First pose changed after seek in '+id)
    if(id==='hook') {
      grip=await page.evaluate(()=>window.grip())
      const pushing=grip.filter(p=>p.moving)
      for(const row of grip) {
        for(const contact of [row.left,row.right]) {
          assert.ok(contact.hits>0 && Math.abs(contact.clearance)<(economy ? .006 : .001),
            'Paw lost contact at '+row.time+'s, distance '+contact.clearance)
        }
      }
      for (const {right} of pushing) {
        assert.ok(right.local.every((p,i)=>Math.abs(p-pushing[0].right.local[i])<1e-5),'Grip slipped')
      }
    }
    if(process.env.SEQUENCE) await sample(page,id,errors)
  }
  await page.evaluate(()=>window.strike())
  assert.deepEqual(errors,[])
  await writeFile(capture+'/results.json',JSON.stringify({width,height,economy,sequence,grip,results,errors,warnings:[...warnings]},null,2))
} finally { await close() }

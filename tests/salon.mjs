import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'

const {browser,base,close,engine}=await harness()
const capture=process.env.CAPTURE || 'test-results/salon'
const viewport=process.env.PHONE?{width:390,height:844}:{width:1280,height:720}
const poses=[
  {name:'intro',status:'brief',round:0,goods:[],angle:.18},
  {name:'empty',round:0,goods:[],angle:.18,turn:1},
  {name:'over',angle:-.18},
  {name:'level'},
  {name:'inspection',status:'review',age:1.17},
  {name:'cloth',status:'review',age:1.17,cover:4},
  {name:'stamp',status:'review',age:3.19},
  {name:'egg',status:'haul',round:1},
  {name:'chest',status:'won'}
]
const results=[]
try{
  const page=await browser.newPage({viewport})
  const {errors,warnings}=diagnostics(page)
  const {outputFiles}=await bundle({entryPoints:['tests/salon.js'],write:false,logLevel:'error'})
  await mkdir(capture,{recursive:true})
  await page.route('**/trays',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0">'}))
  await page.goto(base+'trays')
  await page.addScriptTag({content:outputFiles[0].text})
  assert.equal(await page.evaluate(()=>window.stage),34)
  for(const full of [true,false]){
    assert.equal(await page.evaluate(full=>window.setTable(full),full),full?2:0)
    const table={}
    for(const pose of poses){
      const {image,...stats}=await page.evaluate(p=>window.frame(p),pose)
      console.log(stats.name,stats.stamp||'',stats.gaps.map(v=>v.toFixed(5)).join(' '),stats.finger??'')
      assert.deepEqual(errors,[])
      const path=capture+'/'+(full?'salon-':'spare-')+pose.name+'.jpg'
      const jpg=Buffer.from(image.split(',')[1],'base64')
      assert.ok(jpg.length>viewport.width*7)
      assert.ok(stats.triangles>60000 && stats.calls>=12)
      assert.equal(stats.sources.includes('balance_scale'),full)
      await writeFile(path,jpg)
      table[pose.name]=stats
    }
    assert.ok(table.empty.left<table.empty.right && table.over.left>table.over.right)
    assert.ok(Math.abs(table.level.left-table.level.right)<1e-6)
    assert.ok(Math.abs(table.empty.turn-table.level.turn)>1)
    assert.ok(table.inspection.paw[0]>.2 && table.cloth.paw[1]>table.inspection.paw[1]+.015)
    for(const {finger} of [table.inspection,table.cloth]){
      assert.ok(Number.isFinite(finger) && Math.abs(finger)<.001,'fingertip clearance '+finger)
    }
    assert.equal(table.stamp.stamp,full?'contract_set':'scale')
    assert.ok(Math.abs(table.stamp.seal)<.0001,'stamp missed paper by '+table.stamp.seal)
    assert.equal(table.chest.sources.includes('treasure_pile'),full)
    assert.equal(table.egg.sources.includes('fake_treasure'),full)
    if(full){
      assert.equal(table.level.gaps.length,7)
      for(const d of table.level.gaps)assert.ok(Number.isFinite(d)&&Math.abs(d)<.005,'prop clearance '+d)
    }
    results.push({full,table})
  }
  // Re-enter after a fallback game and verify source draw ranges once again.
  assert.equal(await page.evaluate(()=>window.setTable(true)),2)
  assert.deepEqual(errors,[])
  await writeFile(capture+'/results.json',JSON.stringify({engine,viewport,results,errors,warnings:[...warnings]},null,2))
  console.log('PASS',engine,viewport,errors,warnings.size)
} finally {
  await close()
}

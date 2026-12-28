// Compare real Tripo lots at matching poses. Exposure, normals and UI
// positions must agree exactly. Check raster differences separately as
// the multisampled depth buffer resolves to a single depth at fine edges.
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const env=process.env
const {base,browser,engine,close}=await harness()
const mobile=!!env.IPHONE || !!env.TOUCH
const viewport=mobile ? {width:844,height:390} : {width:1280,height:720}
const out=env.CAPTURE || 'test-results/ink-'+engine+(mobile?'-mobile':'')
try {
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({viewport,deviceScaleFactor:mobile?3:1,isMobile:mobile,hasTouch:mobile})
  const {errors}=diagnostics(page)
  await page.route('**/uv-check*',route=>route.fulfill({contentType:'text/html',
    body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<body style="margin:0"><canvas id="scene" style="width:100vw;height:100vh"></canvas></body>'}))
  await page.goto(base+'uv-check'+(mobile && engine==='chromium'?'?flat':''))
  const {outputFiles}=await bundle({entryPoints:['tests/ink-viewer.js'],write:false,logLevel:'error'})
  await page.addScriptTag({content:outputFiles[0].text})
  const rows=[]
  for(let i=0;i<(env.ALL?9:1);i++){
    const model=await page.evaluate(i=>seat(i),i)
    assert.ok(model.lights.length)
    const shots=[]
    for(const id of model.lights) {
      for(const [angle,zoom] of env.ALL ? [[0,1],[.65,1.23],[-.38,1.55]] : [[0,1]]) {
        const name=await page.evaluate(a=>align(a),[id,angle,zoom])
        const results=await page.evaluate(()=>compareInk())
        for(const r of results) {
          assert.ok(r.sameMarks && !r.glError)
          if (!r.cached) {
            assert.equal(r.peak,0)
            continue
          }
          const pixels=r.cached[0]*r.cached[1]
          assert.ok(pixels*(1+model.samples)<=1048576)
          assert.ok(r.absolute/(4*pixels)<.10,model.name+' '+name)
          if (r!==results[0]) assert.ok(r.triangles<r.reference/4)
        }
        shots.push({name,angle,zoom,results})
      }
    }
    assert.equal(await page.evaluate(()=>recover()),0)
    rows.push({model,shots})
    console.log(engine,model.name,shots.length,'poses')
    assert.deepEqual(errors,[])
  }
  assert.ok(rows[0].shots[0].results.every(a=>a.cached))
  const timing=[]
  if (env.PROFILE) {
    const model=await page.evaluate(()=>seat(0))
    await page.evaluate(id=>align([id,0,1]),model.lights[0])
    for (const cached of [false,true,true,false,false,true]) {
      const trial=await page.evaluate(args=>exercise(args),[cached,16])
      assert.equal(trial.glError,0)
      assert.ok(trial.samples.every(s=>s.triangles>0 && !!s.cached===cached))
      timing.push(trial)
      console.log(engine,cached?'reuse':'direct',trial.total,'ms')
    }
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/report.json',JSON.stringify({engine,viewport,rows,timing,errors},null,2))
} finally { await close() }

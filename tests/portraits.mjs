import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { devices } from 'playwright'
import { bundle } from '../tools/build.mjs'
import { diagnostics, harness } from './setup.mjs'

const target = process.env.CAPTURE || 'test-results/portraits'
const phone = !!process.env.IPHONE
const { base, browser, close } = await harness()
const rows = []
try {
  await mkdir(target,{recursive:true})
  const page = await browser.newPage(phone ? devices['iPhone 15'] : {})
  const {errors} = diagnostics(page)
  const requests = []
  page.context().on('request',r=>{if (/\/(vito|boss)\.glb\b/.test(r.url())) requests.push(r.url())})
  const {outputFiles} = await bundle({entryPoints:['tests/portraits.js'],write:false,logLevel:'error'})
  await page.route('**/portraits', r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><body>'}))
  await page.goto(base+'portraits')
  await page.addScriptTag({content:outputFiles[0].text})
  for (const id of ['luca','mara','vito','boss']) {
    const {images,...stats} = await page.evaluate(id=>window.check(id), id)
    for (const [view, image] of Object.entries(images)) {
      const data = Buffer.from(image.split(',')[1],'base64')
      assert.ok(data.length>12000)
      await writeFile(`${target}/${id}-${view}.jpg`,data)
    }
    assert.ok(images.quarter === images.motion, id+' changed during a camera move')
    console.log(JSON.stringify(stats))
    rows.push(stats)
  }
  await writeFile(target+'/portraits.json',JSON.stringify({rows,errors,requests},null,2))
  const stars=rows.filter(r=>r.id==='vito' || r.id==='boss')
  for (const {id,rejected} of stars) {
    assert.equal(rejected,4)
    assert.ok(requests.some(path=>path.endsWith('/'+id+'.glb?v=3.3.2')),id+' cache key')
  }
  assert.deepEqual(errors,[])
  for (const row of rows) {
    if (phone) assert.equal(row.rgba,true)
    assert.ok(row.vertices>100)
    assert.deepEqual(row.issues,{weights:0,uv:0,normal:0})
    assert.equal(row.overlays,0)
    assert.ok(row.movingTriangles>4000)
    assert.ok(row.stable)
    assert.ok(row.error<.000001, row.id+' face changed '+row.error)
  }
} finally {
  await close()
}

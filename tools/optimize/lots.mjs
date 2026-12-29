// Photograph the single known pose before a hand touches the lot. The rest
// of the appraisal uses the original mesh with the live light and ink.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { bundle } from '../build.mjs'
import { harness, diagnostics } from '../../tests/setup.mjs'

const dir = process.env.CAPTURE || 'assets/present'
const table = process.env.TABLE || 'src/scene/present.json'
const params = {span:3.6,size:720}
const prints = {}
const {base,browser,close} = await harness('chromium')
try {
  const {outputFiles} = await bundle({
    entryPoints:['tools/optimize/lot-camera.js'], write:false, logLevel:'error'
  })
  await mkdir(dir,{recursive:true})
  const side=params.size*2
  const page = await browser.newPage({viewport:{width:side,height:side}})
  const {errors} = diagnostics(page)
  await page.route('**/lots',route=>route.fulfill({contentType:'text/html',body:
    '<!DOCTYPE html><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'}))
  await page.goto(base+'lots')
  await page.addScriptTag({content:outputFiles[0].text})
  for (const slot of await page.evaluate(()=>window.lots)) {
    const {pose,radius,picture} = await page.evaluate(data=>window.arrange(data),{...params,slot})
    assert.deepEqual(errors,[])
    const data=await readFile('assets/models/'+slot+'.glb')
    assert.ok(Number.isFinite(radius) && radius>0,slot)
    prints[slot]={pose,radius,sha256:createHash('sha256').update(data).digest('hex')}
    assert.ok(picture.startsWith('data:image/webp;base64,'))
    const bytes = Buffer.from(picture.split(',')[1],'base64')
    assert.ok(bytes.length>5000)
    await writeFile(dir+'/'+slot+'.webp',bytes)
    console.log(slot,bytes.length,radius)
  }
  await writeFile(table,JSON.stringify({...params,prints},null,2)+'\n')
} finally {await close()}

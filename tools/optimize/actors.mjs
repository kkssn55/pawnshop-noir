// Render the counter cast with the shipped rigs, wardrobe, light map and depth
// mask. Only the actor is photographed. The player still orbits the real lot.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { bundle } from '../build.mjs'
import { harness, diagnostics } from '../../tests/setup.mjs'

const dir = process.env.CAPTURE || 'assets/actors'
const table = process.env.TABLE || 'src/scene/actors.json'
const size = { width:1920, height:1080 }
// The head accelerates first, holds, then eases back into the idle pose.
// Spend more samples on the recoil than on its brief, nearly still hold.
const poses = {
  wait:[.03,.064,.097,.13,.186,.27,.39,.55,.724,.803,.887,.956],
  lie:[.028,.056,.09,.125,.176,.242,.343,.5,.728,.807,.891,.958],
  caught:[.033,.067,.098,.13,.183,.261,.365,.514,.73,.81,.894,.96]
}
const columns = 4
const cast = {}
const {base,browser,close} = await harness('chromium')
try {
  const {outputFiles} = await bundle({
    entryPoints:['tools/optimize/actor-camera.js'], write:false, logLevel:'error'
  })
  await mkdir(dir,{recursive:true})
  const page = await browser.newPage({viewport:size})
  const {errors} = diagnostics(page)
  await page.route('**/portraits',route=>route.fulfill({contentType:'text/html',body:
    '<!DOCTYPE html><body style="margin:0"><canvas id="scene" style="width:100vw;height:100vh"></canvas></body>'}))
  await page.goto(base+'portraits')
  await page.addScriptTag({content:outputFiles[0].text})
  for (const [index,slot] of ['luca','mara','vito'].entries()) {
    const {name, rect, plates} = await page.evaluate(data=>window.shootActor(data),{index, poses, columns, ...size})
    assert.deepEqual(errors,[])
    assert.equal(name,slot)
    const scan=await readFile('assets/models/'+slot+'.glb')
    cast[slot]={rect,sha256:createHash('sha256').update(scan).digest('hex')}
    for (const [suffix,image] of Object.entries(plates)) {
      assert.ok(image.startsWith('data:image/webp;base64,'))
      const bytes = Buffer.from(image.split(',')[1],'base64')
      assert.ok(bytes.length>10000)
      const path = dir+'/'+slot+suffix+'.webp'
      console.log(path,rect,bytes.length)
      await writeFile(path,bytes)
    }
  }
  await writeFile(table,JSON.stringify({...size,columns,poses,cast},null,2)+'\n')
} finally {await close()}

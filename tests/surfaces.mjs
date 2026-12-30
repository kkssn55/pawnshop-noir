// Run the reference and accelerated projections on real decoded GLBs.
// The reference uses identical values in a Float64 attribute. Only packed
// Float32 geometry is eligible for the range index in surface.js.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { harness, diagnostics } from './setup.mjs'

const folder = process.env.CAPTURE || 'test-results/surfaces'
await mkdir(folder,{recursive:true})
const { browser, base, engine, close } = await harness()
try {
  const page = await browser.newPage()
  const { errors } = diagnostics(page)
  await page.route('**/projection', r => r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(base+'projection')
  const {outputFiles} = await bundle({
    write:false, logLevel:'error', stdin:{resolveDir:process.cwd(),contents:`
      import * as T from 'three'
      import { pools } from './src/game/catalog.js'
      import { testimony } from './src/game/testimony.js'
      import { locateClue, readModel } from './src/scene/models.js'
      import { projectInk } from './src/scene/decal.js'
      import { contacts } from './src/scene/assay.js'
      import { disposeObject } from './src/scene/craft.js'
      import { surfaceRuns } from './src/scene/surface.js'

      const lots = pools.flat()
      window.lots = lots.map(lot => lot.model)
      function trace(model, lot) {
        const start = performance.now()
        const result = []
        for (const clue of lot.clues) {
          const {point,normal,size=clue.size,surface} = locateClue(model,clue)
          const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal)
          const ink = surface && projectInk(surface,point,rotation,size)
          result.push([clue.id,point.toArray(),normal.toArray(),size,
            ink?.attributes.position.array, ink?.attributes.uv.array, ink?.index.array])
          ink?.dispose()
        }
        const sites = contacts(model, testimony[lot.model].sites)
        const elapsed = performance.now()-start
        for (const site of sites) result.push(['site',site.position.toArray(),site.surface])
        return { result, elapsed }
      }
      window.check = async id => {
        const lot = lots.find(lot => lot.model === id)
        const model = await readModel(id)
        if (!model?.userData.calibrated) throw Error('Cannot load ' + id)
        const mesh = model.children[0].children[0], g = mesh.geometry
        const original = g.attributes.position
        g.setAttribute('position', new T.BufferAttribute(Float64Array.from(original.array),3))
        if (surfaceRuns(mesh)) throw Error('Unexpected accelerated reference')
        const slow = trace(model, lot)
        g.setAttribute('position',original)
        const fast = trace(model, lot)
        if (!surfaceRuns(mesh)) throw Error('Missing index for ' + id)
        const warm = trace(model, lot)
        for (const actual of [fast,warm]) {
          if (actual.result.length !== slow.result.length) throw Error('Inconsistent probe count')
          actual.result.forEach((row, i) => row.forEach((value, j) => {
            const expected = slow.result[i][j]
            if (value === expected) return
            if (!value || !expected || value.length !== expected.length ||
                !value.every((v,k) => v === expected[k] && Number.isFinite(v))) {
              throw Error(id+' '+row[0]+' changed field '+j)
            }
          }))
        }
        if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) throw Error('Unrestored draw range')
        disposeObject(model)
        return {id, probes:fast.result.length, corners:fast.result.reduce((n,r)=>n+(r[6]?.length||0),0),
          vertices:fast.result.reduce((n,r)=>n+(r[4]?.length||0)/3,0),
          baseline:slow.elapsed, indexed:fast.elapsed, warm:warm.elapsed }
      }
    `}
  })
  await page.addScriptTag({ content:outputFiles[0].text })
  const rows = []
  for (const lot of await page.evaluate(() => window.lots)) {
    rows.push(await page.evaluate(id => window.check(id),lot))
  }
  await writeFile(folder+'/rays.json',JSON.stringify({ engine, rows, errors }, null, 2))
  console.table(rows)
  assert.equal(rows.length,9)
  assert.equal(rows.reduce((n,r) => n + r.probes,0),72)
  assert.ok(rows.every(r => r.vertices > 0 && r.vertices < r.corners))
  assert.deepEqual(errors,[])
} finally { await close() }

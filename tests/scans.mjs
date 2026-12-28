import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { devices } from 'playwright'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'
import { pools } from '../src/game/catalog.js'

// The v4.2.1 calibrated web scans and projection sizes are fixed. A lost
// triangle patch can still appear as a glint on a flat fallback plane.
const surfaces = {
  watch: [2048, 3269, 4263, 1394],
  lighter: [6874, 1704, 1217, 3095],
  camera: [5691, 1598, 547, 5017],
  jewel_box: [380, 1395, 3290, 3465, 1208],
  dagger: [2308, 2126, 3211, 2290, 9324],
  perfume: [1863, 4781, 1279, 1360, 4708],
  chalice: [12039, 4813, 1686, 4130, 10228, 8541],
  ring: [30479, 3353, 2696, 2003, 1815, 951],
  mask: [1112, 1030, 3647, 3900, 2151, 378],
  scale: []
}
const manifest = JSON.parse(await readFile('docs/model-manifest.json', 'utf8'))
const original = process.env.ORIGINAL_MODELS
const capture = process.env.CAPTURE || 'test-results/scans'
await mkdir(capture, { recursive: true })
const data = await bundle({ entryPoints: ['tests/scan-viewer.js'], write: false })
// Stream both sets through the same local HTTP server. In particular,
// do not pass the 4K source files through Playwright's base64 routing.
const iphone = !!process.env.IPHONE
const { engine, browser, base, close } = await harness(iphone ? 'webkit' : undefined, original)
const stats = []
const assets = new Set()
try {
  const page = await browser.newPage(iphone
    ? { ...devices['iPhone 15 landscape'], viewport: { width: 652, height: 394 } }
    : { viewport: { width: 1280, height: 760 } })
  const { errors, warnings } = diagnostics(page)
  await page.route(/\/assets\/game\.min\.js(?:\?.*)?$/, route => route.fulfill({
    contentType: 'text/javascript', body: Buffer.from(data.outputFiles[0].contents)
  }))
  await page.goto(base + (original ? '#original' : ''))
  for (const slot of [...pools.flat().map(c => c.model), 'scale']) {
    const report = await page.evaluate(name => window.inspectScan(name), slot)
    for (const model of report.models) {
      const file = model.name + '.glb'
      const expected = manifest[file]
      assert.equal(model.triangles, original && expected.sourceTriangles || expected.triangles)
      if(expected.original.file) assert.equal(model.portrait+'.glb',expected.original.file)
      assert.equal(model.panTriangles, original ? undefined : expected.panTriangles)
      const widths = original ? Array(3).fill(['boss','vito'].includes(model.name) ? 2048 : 4096) : expected.mapWidths
      if (iphone) {
        const maxSide = ['fake_gem', 'broken_watch', 'scrap_iron'].includes(model.name) ? 512
          : ['luca', 'mara', 'vito', 'boss', 'scale'].includes(model.name) ? 1024 : 1536
        assert.ok(model.pixels, 'Missing raw RGBA maps on ' + file)
        assert.deepEqual(model.mapWidths, widths.map((x,i) => Math.min(x, i && maxSide > 512 ? (maxSide === 1024 ? 768 : 1024) : maxSide)))
      } else assert.deepEqual(model.mapWidths, widths)
      const packed = await readFile(join(original || 'assets/models', file))
      assert.equal(createHash('sha256').update(packed).digest('hex'), expected[original ? 'original' : 'web'].sha256)
      assets.add(file)
    }
    assert.equal(report.models.length, slot === 'scale' ? 5 : 2)
    if (!original) {
      assert.equal(report.set, 'tripo')
      assert.equal(Object.keys(report.probes).length, slot === 'scale' ? 0 : 2)
      assert.deepEqual(report.clues.map(c => c.contactTriangles), surfaces[slot], slot + ' projection')
    }
    stats.push(report)
    if (process.env.SCENE_SHOTS) await page.screenshot({ path: join(capture, slot + '.png') })
    console.log(slot, report.decodeMs, report.shownMs, report.clues.length, 'clues')
  }
  assert.equal(assets.size, 17)
  assert.equal(stats.flatMap(s => s.clues).length, 45)
  let motion
  if (!original && process.env.MOTION) {
    motion = await page.evaluate(() => window.profileScale())
    assert.ok(motion[1].triangles < motion[0].triangles / 5)
    console.log('Scale frames', motion.map(s => [s.triangles, s.medianMs]))
  }
  assert.deepEqual(errors, [])
  await writeFile(join(capture, 'results.json'), JSON.stringify({
    engine, iphone, original: !!original, stats, motion, errors, warnings: [...warnings]
  }, null, 2))
} finally {
  await close()
}

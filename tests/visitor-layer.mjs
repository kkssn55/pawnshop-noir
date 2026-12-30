// Sample the real antialiased default framebuffer. Comparing a canvas
// screenshot with CSS underneath would hide a broken alpha channel.
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const { browser, base, engine, close } = await harness()
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true })
  const { errors, warnings } = diagnostics(page)
  await page.route('**/actor', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }))
  await page.goto(base + 'actor')
  const { outputFiles } = await bundle({
    write: false, logLevel: 'error', stdin: { resolveDir: process.cwd(), contents: `
      import * as T from 'three'
      import { VisitorLayer } from './src/scene/visitor-layer.js'
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      renderer.autoClear = false
      renderer.setClearColor(0, 0)
      document.body.append(renderer.domElement)
      const gl = renderer.getContext()
      const layer = new VisitorLayer()
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 4)
      camera.position.z = 2
      const scene = new T.Scene()
      const material = new T.MeshBasicMaterial()
      scene.add(new T.Mesh(new T.CircleGeometry(.71, 38), material))
      let draws = 0
      const samples = [], captures = [], calls = [], pixels = []
      function paint(index, color) {
        captures.push(layer.paint(renderer, index, () => {
          draws++
          material.color.setHex(color)
          renderer.render(scene, camera)
        }))
        const { width, height } = renderer.domElement
        const data = new Uint8Array(width*height*4)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data)
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error in visitor pass')
        calls.push(draws)
        const center = 4 * (Math.floor(height/2)*width + Math.floor(width/2))
        samples.push([...data.subarray(center, center+4), data[3]])
        pixels.push(data)
      }
      function delta(a, b) {
        return pixels[a].reduce((diff, v, i) => Math.max(diff, Math.abs(v-pixels[b][i])), 0)
      }
      renderer.setSize(337, 151)
      paint(0, 0xbd8365)
      paint(1, 0x686bb4)
      paint(-1, 0xe69112)
      paint(0)
      paint(1)
      renderer.setSize(153, 69)
      paint(0)
      renderer.setSize(337, 151)
      paint(0)
      layer.invalidate()
      paint(1, 0x88aafe)
      renderer.setSize(519, 223)
      paint(1, 0x665588)
      paint(1)
      layer.invalidate()
      window.report = { calls, captures, samples, textureCount: renderer.info.memory.textures,
        deltas: [delta(0,3), delta(1,4), delta(0,6), delta(8,9)] }
      renderer.dispose()
    ` }
  })
  await page.addScriptTag({ content: outputFiles[0].text })
  const report = await page.evaluate(() => window.report)
  console.log(engine, browser.version(), JSON.stringify({ report, errors, warnings: [...warnings] }))
  assert.deepEqual(errors, [])
  assert.deepEqual(report.calls, [1,2,3,3,3,3,3,4,5,5])
  assert.deepEqual(report.captures, [true,true,false,false,false,false,false,true,true,false])
  assert.ok(report.deltas.every(delta => delta <= 2), 'Cached RGBA changed')
  for (const [i, rgb] of [0xbd8365,0x686bb4,0xe69112,0xbd8365,0x686bb4,0xbd8365,0xbd8365,0x88aafe,0x665588,0x665588].entries()) {
    const expected = [rgb >> 16, rgb >> 8 & 255, rgb & 255, 255, 0]
    assert.ok(report.samples[i].every((value, j) => Math.abs(value - expected[j]) <= 1))
  }
  assert.equal(report.textureCount, 0)
} finally { await close() }

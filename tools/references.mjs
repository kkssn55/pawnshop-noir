import { build } from 'esbuild'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { join, basename } from 'node:path'
import { GOODS } from '../src/game/balance.js'

const dir = process.env.OUTPUT || 'dist/references'
const names = Object.keys(JSON.parse(await readFile('src/slots.json')))
const script = await build({ entryPoints: ['tools/studio.js'], write: false, bundle: true, format: 'iife' })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()),
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage()
  page.on('pageerror', err => { throw err })
  // A local, intercepted origin lets us load large originals without
  // serializing hundreds of megabytes across Playwright as base64.
  const directory = process.env.MODELS || 'assets/models'
  await page.route('http://127.0.0.1/**', route => {
    const name = basename(new URL(route.request().url()).pathname)
    if (name.endsWith('.glb')) return route.fulfill({ path: join(directory, name) })
    if (name.startsWith('draco_')) return route.fulfill({ path: join('node_modules/three/examples/jsm/libs/draco/gltf', name) })
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Studio</title>' })
  })
  await page.goto('http://127.0.0.1/')
  await page.addScriptTag({ content: script.outputFiles[0].text })
  const save = async (path, ...parameters) => {
    const png = await page.evaluate(params => window.still(...params), parameters)
    await writeFile(path, Buffer.from(png, 'base64'))
  }
  for (const id of [...GOODS, ...names.filter(id => !GOODS.includes(id))]) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue
    const path = join(directory, id + '.glb')
    const glb = !process.env.FALLBACK && existsSync(path) ? id + '.glb' : null
    await page.evaluate(args => window.install(...args), [id, glb])
    if (GOODS.includes(id) && process.env.SPRITES_ONLY) {
      await mkdir('assets/props', { recursive: true })
      await save(`assets/props/${id}.png`, id === 'fake_gem' ? 0.14 : 0.54, -0.58, 224, true)
    }
    if (process.env.SPRITES_ONLY) continue
    const folder = join(dir, id)
    await mkdir(folder, { recursive: true })
    const half = Math.PI / 2
    const front = GOODS.includes(id) ? 0.38 : 0
    const poses = { front: [front, 0], quarter: [front + 0.17, -0.57], back: [front, Math.PI], side: [0, -half] }
    if (['jewel_box', 'camera', 'perfume', 'ring', 'lighter'].includes(id)) poses.lid = [half, 0]
    if (['chalice', 'lighter', 'perfume', 'ring', 'jewel_box'].includes(id)) poses.base = [-half, 0]
    for (const [view, angles] of Object.entries(poses)) {
      await save(join(folder, view + '.png'), ...angles, Number(process.env.SIZE || 1024))
    }
    console.log(id, Object.keys(poses).length, 'views')
  }
} finally {
  await browser.close()
}

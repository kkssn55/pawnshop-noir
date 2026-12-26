// Every clue shows its own picture: the print on the item, and the photo on the
// evidence card. The two tests of a claim show theirs as well.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bundle } from '../tools/build.mjs'
import { diagnostics, harness } from './setup.mjs'
import { pools } from '../src/game/catalog.js'

const lots = pools.flat()
// The real game, but the test decides when it draws.
const main = (await readFile('src/main.js', 'utf8')).replace('new Game(renderer)', 'globalThis.app = new Game(renderer)')
const { outputFiles: [script] } = await bundle({
  write: false, logLevel: 'error', stdin: { contents: main, resolveDir: 'src' }
})

// The photos arrive when the test lets them, if there is a connection.
async function open({ browser, base }, photos) {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, locale: 'en-US', reducedMotion: 'reduce' })
  const { errors } = diagnostics(page)
  await page.route('**/game.min.js*', route => route.fulfill({ contentType: 'text/javascript', body: script.text }))
  await page.route('**/assets/clues/*', async route => {
    await photos.held
    return photos.connected ? route.continue() : route.abort()
  })
  await page.goto(base)
  await page.locator('[data-action=start]').click()
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false]')
  await page.evaluate(() => {
    app.frame = () => {}
    const copy = (source, w, h) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(source, 0, 0, w, h)
      return ctx.getImageData(0, 0, w, h).data
    }
    // The picture on a canvas and the one it should be, as an average distance
    // of their colours.
    window.distance = (canvas, image) => {
      const { width, height } = canvas
      const one = copy(canvas, width, height), two = copy(image, width, height)
      return one.reduce((sum, value, i) => sum + Math.abs(value - two[i]), 0) / one.length
    }
    window.fetched = async source => {
      const image = new Image()
      image.src = source
      await image.decode()
      return image
    }
    window.draw = () => {
      app.counter.lastFrame = null
      app.counter.render(1, null, false)
      const { width, height } = app.counter.renderer.domElement
      return copy(app.counter.renderer.domElement, width, height)
    }
    const apart = (a, i, b, j) => Math.abs(a[i] - b[j]) + Math.abs(a[i + 1] - b[j + 1]) + Math.abs(a[i + 2] - b[j + 2])
    window.differ = (a, b) => {
      let count = 0
      for (let i = 0; i < a.length; i += 4) if (apart(a, i, b, i) > 36) count++
      return count
    }
    // How much of the card is not its plain ground.
    window.covered = () => {
      const card = document.querySelector('dialog.note[open] canvas')
      const data = copy(card, card.width, card.height)
      let count = 0
      for (let i = 0; i < data.length; i += 4) if (apart(data, i, data, 0) > 60) count++
      return count
    }
  })
  return { page, errors }
}

async function show(page, { model }, index) {
  await page.evaluate(async ([index, model]) => {
    while (app.session.current.model !== model) {
      app.restart()
      app.session.index = index
    }
    const { counter } = app
    await counter.showCase(index, app.session.current)
    counter.enter = counter.lift = counter.reveal = 1
    counter.zoom = 1.6
  }, [index, model])
  assert.ok((await page.locator('#scene').getAttribute('data-models')).split(' ').includes(model), model + ': not the scan')
}

async function clue(page, model, i, { id, uv }, arrive) {
  const label = `${model} ${id}`
  const source = 'data:image/webp;base64,' + await readFile(`src/prints/${id}.webp`, 'base64')
  const { print, pixels } = await page.evaluate(async ([i, uv, source]) => {
    const { counter } = app, mark = counter.marks[i]
    const image = await fetched(source)
    const [x, y, z] = mark.normal
    counter.pivot.rotation.set(Math.asin(Math.max(-1, Math.min(1, y))), Math.hypot(x, z) < 1e-6 ? 0 : Math.atan2(-x, z), 0)
    counter.uv = uv ? 1 : 0
    counter.ledgerFloor = -Infinity
    const drawn = draw()
    const { opacity } = mark.ink.material
    mark.ink.geometry.setDrawRange(0, 0) // Its glow stays, only the picture is gone.
    const without = draw()
    mark.ink.geometry.setDrawRange(0, Infinity)
    return { print: opacity ? distance(mark.ink.material.map.image, image) : NaN, pixels: differ(drawn, without) }
  }, [i, !!uv, source])
  assert.ok(print < 2, `${label}: the item shows another picture (${print})`)
  assert.ok(pixels > 100, `${label}: only ${pixels} pixels of it are on the item`)
  await page.evaluate(i => {
    const { session, hud } = app
    session.found.add(session.current.clues[i].id)
    hud.note(session, i)
  }, i)
  // Until the photo is here the print is on the card, on a plain ground.
  if (arrive) {
    const covered = await page.evaluate(() => window.covered())
    assert.ok(covered > 1000, `${label}: the card is empty without its photo (${covered})`)
  }
  if (arrive?.()) arrive = null
  if (!arrive) {
    const card = () => page.evaluate(async source => distance(document.querySelector('dialog.note[open] canvas'), await fetched(source)),
      `./assets/clues/${id}.webp`)
    let away
    for (const end = Date.now() + 5000; Date.now() < end && !((away = await card()) < 2);) await page.waitForTimeout(50)
    assert.ok(away < 2, `${label}: the card shows another picture (${away})`)
  }
  await page.evaluate(() => app.hud.close())
}

// The drop, the foam and its fumes, and the sparks of the magnet.
async function assay(page) {
  const seen = await page.evaluate(() => {
    const { counter } = app, seen = {}
    counter.uv = 0
    counter.pivot.rotation.set(0, 0, 0)
    for (const [tool, moments] of [['magnet', { sparks: .25 }], ['acid', { drop: .1, foam: .45, later: .8 }]]) {
      for (const [name, progress] of Object.entries(moments)) {
        counter.assayMode(tool, 0, { hit: true })
        counter.assay.progress = progress
        const drawn = draw()
        const effects = []
        counter.kit.root.traverseVisible(node => { if (node.material?.map && node.material.map.image.width >= 256) effects.push(node) })
        effects.forEach(node => { node.visible = false })
        const { place } = counter.kit
        counter.kit.place = () => {} // It would show them again.
        seen[name] = effects.length && differ(drawn, draw())
        counter.kit.place = place
        effects.forEach(node => { node.visible = true })
      }
      counter.assayMode(null)
    }
    return seen
  })
  for (const [name, pixels] of Object.entries(seen)) assert.ok(pixels > 60, `${name}: only ${pixels} pixels`)
  return seen
}

const session = await harness()
try {
  const run = async (lots, connected) => {
    const photos = { connected }
    photos.held = new Promise(resolve => { photos.release = resolve })
    const { page, errors } = await open(session, photos)
    // The first card is open before its photo arrives.
    const arrive = () => {
      photos.release()
      return photos.connected
    }
    if (!connected) photos.release()
    for (const lot of lots) {
      await show(page, lot, pools.findIndex(pool => pool.includes(lot)))
      for (const [i, each] of lot.clues.entries()) {
        await clue(page, lot.model, i, each, connected && (i || lot !== lots[0]) ? null : arrive)
      }
      if (lot === lots[0]) console.log(session.engine, lot.model, JSON.stringify(await assay(page)))
    }
    if (!connected) {
      // The connection is back, and the same card opened again has its photo.
      photos.connected = true
      await clue(page, lots[0].model, 0, lots[0].clues[0], arrive)
    }
    assert.deepEqual(errors.filter(error => connected || !/Failed to load resource|assets\/clues/.test(error)), [])
    await page.close()
  }
  await run(lots, true)
  await run(lots.slice(0, 1), false)
  console.log(session.engine, lots.length, 'items,', lots.flatMap(lot => lot.clues).length, 'clues with their own pictures PASS')
} finally {
  await session.close()
}

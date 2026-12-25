import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { serve } from '../tools/serve.mjs'

test('the home screen manifest and all three app icons are served', async t => {
  const server = serve().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/`
  const response = await fetch(base + 'manifest.webmanifest')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Content-Type'), 'application/manifest+json')
  const manifest = await response.json()
  assert.equal(manifest.display, 'fullscreen')
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512'])
  for (const src of ['./assets/icons/apple-touch-icon.png', ...manifest.icons.map(icon => icon.src)]) {
    const icon = await fetch(new URL(src, base))
    assert.equal(icon.status, 200)
    assert.equal(icon.headers.get('Content-Type'), 'image/png')
    assert.deepEqual(Buffer.from(await icon.arrayBuffer()), await readFile(src))
  }
})

test('the local server streams all four films and supports iOS byte-range probes', async t => {
  const films = JSON.parse(await readFile('src/movies.json', 'utf8'))
  assert.deepEqual(films, {
    clean: 'ending-clean-exit', hook: 'ending-on-the-hook', ledger: 'ending-clean-exit', marked: 'ending-marked', teaser: 'teaser-scales'
  })
  const server = serve().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/assets/video/`
  for (const name of Object.values(films)) {
    const data = await readFile(`assets/video/${name}.mp4`)
    const url = base + name + '.mp4'
    const head = await fetch(url, { method: 'HEAD' })
    assert.equal(head.headers.get('Content-Type'), 'video/mp4')
    assert.equal(head.headers.get('Accept-Ranges'), 'bytes')
    assert.equal(Number(head.headers.get('Content-Length')), data.length)
    for (const [range, start, end] of [['0-1', 0, 1], ['-8', data.length - 8, data.length - 1],
      [`${data.length - 12}-`, data.length - 12, data.length - 1]]) {
      const chunk = await fetch(url, { headers: { range: 'bytes=' + range } })
      assert.equal(chunk.status, 206)
      assert.equal(chunk.headers.get('Content-Range'), `bytes ${start}-${end}/${data.length}`)
      assert.deepEqual(Buffer.from(await chunk.arrayBuffer()), data.subarray(start, end + 1))
    }
    const invalid = await fetch(url, { headers: { range: `bytes=${data.length}-` } })
    assert.equal(invalid.status, 416)
    const poster = await fetch(base + name + '-poster.jpg')
    assert.equal(poster.headers.get('Content-Type'), 'image/jpeg')
    assert.deepEqual(Buffer.from(await poster.arrayBuffer()), await readFile(`assets/video/${name}-poster.jpg`))
  }
})

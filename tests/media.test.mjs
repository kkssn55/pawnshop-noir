import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { serve } from '../tools/serve.mjs'

test('the local server streams all five films and supports iOS byte-range probes', async t => {
  const films = JSON.parse(await readFile('src/movies.json', 'utf8'))
  assert.deepEqual(films, {
    clean: 'ending-clean-exit', hook: 'ending-on-the-hook', ledger: 'ending-ledger', marked: 'ending-marked', teaser: 'teaser-scales'
  })
  const server = serve().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/assets/video/`
  for (const name of new Set(Object.values(films))) {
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
  }
  for (const name of new Set(Object.values(films))) {
    const poster = await fetch(base + name + '-poster.jpg')
    assert.equal(poster.headers.get('Content-Type'), 'image/jpeg')
    assert.deepEqual(Buffer.from(await poster.arrayBuffer()), await readFile(`assets/video/${name}-poster.jpg`))
  }
})

test('the true ledger has a dedicated film, poster and timed bilingual captions', async () => {
  const subtitles = JSON.parse(await readFile('src/subtitles.json', 'utf8'))
  const cues = subtitles.ledger
  assert.ok(cues.length)
  let previous = 0
  for (const cue of cues) {
    assert.ok(cue.in >= previous && cue.in < cue.out && cue.out <= 15)
    assert.ok(cue.ko && cue.en)
    previous = cue.out
  }
  for (const lang of ['ko','en']) {
    assert.notDeepEqual(cues.map(c => c[lang]), subtitles.clean.map(c => c[lang]))
  }
  const video = await readFile('assets/video/ending-ledger.mp4')
  assert.equal(video.toString('ascii',4,8), 'ftyp')
  assert.equal(video.equals(await readFile('assets/video/ending-clean-exit.mp4')), false)
  const poster = await readFile('assets/video/ending-ledger-poster.jpg')
  assert.ok(poster.length > 8000 && poster.readUInt16BE(0) === 0xffd8)
  assert.equal(poster.equals(await readFile('assets/video/ending-clean-exit-poster.jpg')), false)
})

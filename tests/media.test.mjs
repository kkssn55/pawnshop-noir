import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { serve } from '../tools/serve.mjs'

test('the local server streams the three ending films and supports iOS byte-range probes', async t => {
  const films = JSON.parse(await readFile('src/movies.json', 'utf8'))
  assert.deepEqual(films, {
    clean: 'ending-clean-exit', hook: 'ending-on-the-hook', marked: 'ending-marked'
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

test('distribution launches only the crime story, with six real-time fallbacks and no demo assets', async () => {
  const game=(await Promise.all(['index.html','style.css','assets/game.min.js'].map(name=>readFile(name,'utf8')))).join('\n')
  assert.doesNotMatch(game,/teaser-scales|swindler\.png|demo=scales|start-balance|Coming to Steam|Scales of the Swindler|사기꾼의 저울/i)
  const images=new Set([...game.matchAll(/night-([a-z]+)\.webp/g)].map(match=>match[1]))
  assert.deepEqual([...images].sort(),['arrested','duel','luca','mara','phone','silenced'])
  for (const key of images) {
    const buffer=await readFile('assets/night-'+key+'.webp')
    assert.equal(buffer.toString('ascii',8,12),'WEBP')
    assert.ok(buffer.byteLength<180*1024)
  }
})

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { isMovie } from './recording-audit.mjs'
import test from 'node:test'
import { serve } from '../tools/serve.mjs'

test('the local server streams the five ending films and supports iOS byte-range probes', async t => {
  const films = JSON.parse(await readFile('src/movies.json', 'utf8'))
  assert.deepEqual(films, {
    clean: 'ending-clean-exit', hook: 'ending-on-the-hook', marked: 'ending-marked',
    arrested: 'ending-arrested', silenced: 'ending-silenced'
  })
  const server = serve().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/assets/video/`
  for (const name of Object.values(films)) {
    const data = await readFile(`assets/video/${name}.mp4`)
    assert.ok(data.indexOf('moov') > 0 && data.indexOf('moov') < data.indexOf('mdat'), name+' needs fast start')
    assert.ok(data.includes('avc1') && data.includes('mp4a'), name+' needs H.264 and AAC')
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

test('the playable release uses a live shop for the story, decisions and endings', async () => {
  const game=(await Promise.all(['index.html','style.css','assets/game.min.js'].map(name=>readFile(name,'utf8')))).join('\n')
  assert.doesNotMatch(game,/teaser-scales|swindler\.png|demo=scales|start-balance|Coming to Steam|Scales of the Swindler|사기꾼의 저울/i)
  assert.doesNotMatch(game,/data-projected|film-mode|motion\.js|film-lens|film-drag|#(?:cinema|wire) #scene/)
  assert.doesNotMatch(game,/assets\/(?:video|plates(-hd)?|actors|cuts|present|detail)\/|night-[a-z]+\.webp|\.(?:mp4|webm)\b|<video\b/)
  assert.match(game,/id="scope"/)
  assert.match(game,/id="venue"/)
  assert.match(game,/id="scene"/)
  const pack=await readFile('tools/package.py','utf8')
  assert.doesNotMatch(pack,/assets\/(?:video|plates|actors|cuts|present|detail)\//)
})

test('every cut has timed bilingual captions and an independent poster', async () => {
  const films = JSON.parse(await readFile('src/movies.json','utf8'))
  const lines = JSON.parse(await readFile('src/subtitles.json','utf8'))
  assert.deepEqual(Object.keys(lines).sort(),Object.keys(films).sort())
  assert.equal(new Set(Object.values(films)).size,5)
  for (const [id,slug] of Object.entries(films)) {
    const duration = ['arrested','silenced'].includes(id) ? 8 : 15
    let last = 0
    assert.ok(lines[id].length)
    for (const cue of lines[id]) {
      assert.ok(cue.in>=last && cue.in<cue.out && cue.out<=duration,id)
      assert.match(cue.ko,/[가-힣]/)
      assert.match(cue.en,/[a-z]/i)
      last = cue.out
    }
    const poster = await readFile('assets/video/'+slug+'-poster.jpg')
    assert.equal(poster.readUInt16BE(0),0xffd8)
    assert.equal(poster.readUInt16BE(poster.length-2),0xffd9)
  }
})

test('the counter serves every insert and still locally without spooling them at the title', async t => {
  const names = Object.keys(JSON.parse(await readFile('src/direction/footage.json','utf8')))
  assert.equal(names.length,26)
  const server = serve().listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const base = `http://127.0.0.1:${server.address().port}/assets/cuts/`
  assert.doesNotMatch(await readFile('index.html','utf8'),/assets\/cuts\//)
  for (const key of names) {
    const probe = await fetch(base+key+'.mp4', {headers:{Range:'bytes=0-1'}})
    assert.equal(probe.status,206,key)
    assert.equal(probe.headers.get('content-type'),'video/mp4')
    assert.equal((await probe.arrayBuffer()).byteLength,2)
    const poster = await fetch(base+key+'.webp')
    assert.equal(poster.status,200,key)
    assert.equal(poster.headers.get('content-type'),'image/webp')
    assert.equal(Buffer.from(await poster.arrayBuffer()).toString('ascii',8,12),'WEBP')
  }
})

test('capture audit separates the WebKit install manifest from movie requests', () => {
  for(const file of ['manifest.webmanifest', 'assets/voice.js?name=ending.mp4', 'assets/movie.webmp']) {
    assert.equal(isMovie(file), false, file)
  }
  for(const file of ['intro.webm', 'clip.MP4?v=2.1', 'assets/ending.mp4#t=2', 'folder/'.repeat(30)+'video.WeBM']) {
    assert.equal(isMovie(file), true, file)
  }
})

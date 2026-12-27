import test from 'node:test'
import assert from 'node:assert/strict'
import { audit } from '../tools/voice-audit.mjs'
import plan from '../src/voice/key-scenes.json' with { type:'json' }
import score from '../src/direction/score.json' with { type:'json' }
import footage from '../src/direction/footage.json' with { type:'json' }
import subtitles from '../src/subtitles.json' with { type:'json' }
import { activeAt, filmPrint, timeline } from '../src/direction/timeline.js'

const {found} = audit()
const normalize = text => text.trim().replace(/\s+/gu, ' ')
const shots = id => timeline(found.get(id)).cuts.map(c => c.name)

test('204 timed phrases reconstruct both game scripts without rewording a line', () => {
  assert.deepEqual(Object.keys(score).sort(), Object.values(plan.scenes).flat().sort())
  const used = new Set()
  let count=0, seconds=0, movies=0
  for (const [id,entry] of Object.entries(score)) {
    const cue = found.get(id)
    const { captions, cuts, duration } = timeline(cue)
    count += captions.length
    seconds += duration
    for (const lang of ['ko','en']) {
      const text = captions.map(c=>c[lang]).join(' ')
      assert.equal(text, normalize(cue.text[lang]), id+' '+lang)
    }
    let last = 0
    for (const part of captions) {
      assert.ok(part.start >= last && part.end > part.start && part.end <= entry.duration, id)
      assert.ok(part.ko && part.en, id)
      assert.equal(activeAt(captions, part.start), part)
      assert.equal(activeAt(captions, part.end), undefined)
      last = part.end
    }
    if (!cuts.length) {
      assert.ok(id >= 'pn0613' && id <= 'pn0625', id)
      movies++
      continue
    }
    let cursor = 0
    for (const cut of cuts) {
      assert.equal(cut.start, cursor)
      assert.ok(cut.end > cursor && footage[cut.name] > 0)
      used.add(cut.name)
      cursor = cut.end
    }
    assert.equal(cursor, duration)
  }
  assert.equal(count,204)
  assert.equal(movies,13)
  assert.equal(seconds.toFixed(2),'660.91')
  assert.deepEqual([...used].sort(), Object.keys(footage).sort())
})

test('the insert follows the actual pawned item, with the face and phone on the confession', () => {
  const lots = ['watch','lighter','camera','jewel_box','dagger','perfume','chalice','ring','mask']
  const price = [2,50,97,144,204,263,323,385,446]
  for (const [i,lot] of lots.entries()) {
    assert.deepEqual(shots('pn0'+(716+i)),[lot])
    assert.ok(shots('pn'+String(price[i]).padStart(4,'0')).includes(lot))
  }
  const { cuts, captions } = timeline(found.get('pn0627'))
  assert.equal(activeAt(cuts,1).name,'watch')
  assert.equal(activeAt(cuts,5.457).name,'confession')
  assert.equal(activeAt(captions,4.9),undefined)
  assert.equal(activeAt(captions,5.456).ko,'내가 먼저 쐈지.” …이봐.')
  assert.equal(activeAt(captions,8.583).en,'How long has that line been open?')
  assert.equal(activeAt(captions,10.556),undefined)
  assert.deepEqual(shots('pn0690'),['shutter','street','telephone'])
})

test('dubbed prints fit the five masters and retain the gunshot in picture time', () => {
  const copy = JSON.stringify(subtitles)
  let n = 613
  for (const [id,lines] of Object.entries(subtitles)) {
    assert.deepEqual(filmPrint(id, lines, false), {rate:1, cues:lines})
    const {rate,cues} = filmPrint(id,lines,true)
    assert.ok(rate <= 1 && rate >= .5)
    let last=0
    for (const line of cues) {
      assert.ok(line.in>=last && line.out>line.in)
      assert.ok(line.out <= (['arrested','silenced'].includes(id) ? 8 : 15))
      last=line.out
      if (!line.rate) {
        assert.equal(id,'silenced')
        assert.equal(line,lines.at(-1))
        assert.equal(line.in,6.5)
        continue
      }
      const cue = found.get('pn0'+n++)
      assert.equal(cue.text.en,line.en)
      assert.ok((line.out-line.in)/rate >= score[cue.id].duration+.4, cue.id)
    }
  }
  assert.equal(n,626)
  assert.equal(JSON.stringify(subtitles),copy)
})

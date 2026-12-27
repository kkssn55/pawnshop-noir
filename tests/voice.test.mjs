import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { audit } from '../tools/voice-audit.mjs'
import { serve } from '../tools/serve.mjs'
import { cueSheet, exchange, filmCue, phoneLine } from '../src/voice/lines.js'
import { alignTake } from '../src/voice/player.js'
import { Session } from '../src/game/session.js'
import { pools } from '../src/game/catalog.js'
import { printFor, callback } from '../src/game/ledger.js'

const pack = globalThis.PawnshopVoice
const take = cueSheet(pack)
const clean = value => value.trim().replace(/\s+/gu, ' ')

test('English v2 cue sheet covers active story and post-credit interviews, with eight miscasts held out', () => {
  const {found,unused,pickups} = audit()
  assert.equal(new Set(pack.keys).size,690)
  assert.equal(found.size,682)
  assert.equal([...found.values()].filter(c=>!c.tape).length,486)
  assert.deepEqual(unused,['pn0656','pn0657','pn0658','pn0675','pn0676','pn0677','pn0678','pn0679'])
  assert.equal(pickups.length,36)
  assert.ok(pickups.every(row=>row.en && row.ko && row.voice && !take(row.speaker,row)))
})

test('take selection uses the actor as well as the line and never substitutes an unrecorded speaker', () => {
  const serial = printFor(pools[0][0],'123','123').clues.at(-1)
  assert.deepEqual(['luca','mara','vito'].map(role=>take(role,serial.reply).id),['pn0653','pn0654','pn0655'])
  assert.equal(take('owner',serial.question),null)
  assert.equal(take('narration',serial.description),null)
  assert.equal(take('vito',callback({branch:{id:'betray'}},2)),null)
  assert.equal(cueSheet(null)('luca',pools[0][0].entrance),null)
  assert.equal(take('luca',{en:'Never recorded.'}),null)
})

test('both subtitle languages use the same English sequence on all nine lots', () => {
  const s = new Session()
  assert.equal(exchange(take,s)[0].id,'pn0626')
  for (const [stage,pool] of pools.entries()) for(const c of pool) {
    s.index=stage
    s.lineup[stage]=printFor(c,'173','163')
    for (const index of [0,1]) {
      s.phase='intro'
      s.question=null
      s.echo=null
      s.line=c.entrance
      assert.equal(exchange(take,s).at(-1).speaker,c.character)
      s.approach(index)
      const q=exchange(take,s)
      assert.deepEqual(q.map(cue=>cue.speaker),['owner',c.character])
      assert.deepEqual(q.map(cue=>cue.text),c.questions[index])
      s.present()
      assert.equal(exchange(take,s)[0].text,c.opening)
    }
  }
  assert.equal(take('han',phoneLine({lifeline:'confession'})).id,'pn0685')
  assert.equal(take('han',phoneLine({suspicion:4})).id,'pn0686')
  assert.equal(take('han',phoneLine({heat:4})).id,'pn0687')
  assert.equal(take('han',phoneLine({dirty:1})).id,'pn0688')
  assert.equal(take('han',phoneLine({})).id,'pn0689')
})

test('thirteen film voices follow five bilingual reels, leaving the gunshot to the effects track', async () => {
  const films = JSON.parse(await readFile('src/subtitles.json'))
  const cues = Object.entries(films).flatMap(([id,lines])=>lines.map(line=>filmCue(take,id,line)?.id))
  assert.deepEqual(cues,[...Array.from({length:13},(_,i)=>'pn0'+(613+i)),undefined])
})

test('a film lets the last syllable finish but never replays an expired line on seek', () => {
  // WebKit played Silenced 150 ms behind the film clock on a cold decoder.
  const audio = { duration:2.35, currentTime:2.2, seeking:false, playbackRate:1 }
  assert.ok(alignTake(audio,2.36,2.65))
  assert.equal(audio.currentTime,2.2)
  audio.currentTime=0
  assert.equal(alignTake(audio,2.5,2.65),false)
  assert.ok(alignTake(audio,1.1,2.65))
  assert.equal(audio.currentTime,1.1)
  audio.seeking=true
  assert.ok(alignTake(audio,1.7,2.65))
  assert.equal(audio.currentTime,1.1)
  assert.equal(audio.playbackRate,1)
  // The first frame of Marked arrived at 0.87 s on a busy WebKit
  // decoder. The subtitle has time for the whole line without a seek.
  Object.assign(audio,{duration:1.15,currentTime:0,seeking:false})
  assert.ok(alignTake(audio,.27,1.7))
  assert.equal(audio.currentTime,0)
  assert.ok(alignTake(audio,.6,1.7))
  assert.equal(audio.currentTime,.6)
})

test('the optional local session agrees with both subtitle columns, all context labels and all MP3 paths', async () => {
  if (!pack.revision) {
    assert.equal(pack.revision,null)
    await assert.rejects(readFile('assets/voice/en/pn0001_en.mp3'),{code:'ENOENT'})
    return
  }
  assert.equal(pack.revision,'d5a78da21604e37f')
  const rows = JSON.parse(await readFile('assets/voice/dialogue.json'))
  const {found} = audit()
  assert.equal(rows.length,690)
  for (const row of rows) {
    assert.equal(take(row.speaker,row).id,row.id)
    const cue=found.get(row.id)
    if (cue) {
      assert.equal(cue.speaker,row.speaker)
      for (const lang of ['ko','en']) assert.equal(clean(cue.text[lang]),clean(row[lang]),row.id)
      assert.deepEqual([...cue.contexts].sort(),row.context.split('; ').sort(),row.id)
    }
    assert.ok((await readFile('assets/voice/en/'+row.id+'_en.mp3')).length>512)
  }
})

test('MP3 serving understands iPhone media byte probes and does not require any remote recording service', async t => {
  const server=serve().listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const root='http://127.0.0.1:'+server.address().port
  const url=root+'/assets/voice/en/pn0001_en.mp3?v='+pack.revision
  const probe=await fetch(url,{headers:{Range:'bytes=0-1'}})
  if (!pack.revision) {
    assert.equal(probe.status,404)
    return
  }
  assert.equal(probe.status,206)
  assert.equal(probe.headers.get('content-type'),'audio/mpeg')
  assert.equal(probe.headers.get('accept-ranges'),'bytes')
  assert.match(probe.headers.get('content-range'),/^bytes 0-1\/\d+$/)
  assert.equal((await probe.arrayBuffer()).byteLength,2)
  assert.equal((await fetch(url,{headers:{Range:'bytes=9999999-'}})).status,416)
  assert.equal((await fetch(url.replace('/en/pn0001_en','/ko/pn0001_ko'))).status,404)
})

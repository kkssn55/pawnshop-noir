import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { audit } from '../tools/voice-audit.mjs'
import plan from '../src/voice/key-scenes.json' with { type: 'json' }
import { serve } from '../tools/serve.mjs'
import { cueSheet, exchange, filmCue, phoneLine } from '../src/voice/lines.js'
import { filmPrint } from '../src/direction/timeline.js'
import { Dialogue, alignTake } from '../src/voice/player.js'
import { confrontation } from '../src/game/witness.js'
import { Session } from '../src/game/session.js'
import { pools } from '../src/game/catalog.js'
import { printFor, callback } from '../src/game/ledger.js'

const pack = globalThis.PawnshopVoice
const take = cueSheet(pack)
const {scenes}=plan
const clean = value => value.trim().replace(/\s+/gu, ' ')

test('the script still maps 718 dialogue IDs, with eight miscasts held out', () => {
  const {found,unused,pickups} = audit()
  assert.equal(new Set(pack.keys).size,726)
  assert.equal(found.size,718)
  assert.equal([...found.values()].filter(c=>!c.tape).length,522)
  assert.equal([...found.values()].filter(c=>c.tape).length,196)
  assert.deepEqual(unused,['pn0656','pn0657','pn0658','pn0675','pn0676','pn0677','pn0678','pn0679'])
  assert.equal(pickups.length,0)
})

test('take selection uses the actor as well as the line and never substitutes an unrecorded speaker', () => {
  const serial = printFor(pools[0][0],'123','123').clues.at(-1)
  assert.deepEqual(['luca','mara','vito'].map(role=>take(role,serial.reply).id),['pn0653','pn0654','pn0655'])
  assert.equal(take('owner',serial.question)?.id, 'pn0691')
  assert.equal(take('narration',serial.description),null)
  assert.equal(take('vito',callback({branch:{id:'betray'}},2))?.id,'pn0713')
  assert.deepEqual(['luca','mara','vito'].map(role=>take(role, printFor(pools[0][0],'123','123').warrant.claim.words)?.id),
    ['pn0692','pn0697','pn0708'])
  assert.equal(cueSheet(null)('luca',pools[0][0].entrance),null)
  assert.equal(take('luca',{en:'Never recorded.'}),null)
})

test('the 36 pickups fill precisely the English v2 omissions with their assigned speakers', () => {
  const {pickups} = audit({keys:pack.keys.slice(0,690)})
  assert.equal(pickups.length,36)
  assert.equal(pickups.at(-1).voice,'Ronald')
  assert.equal(plan.cast.vito,'Ronald')
  const {found}=audit()
  for (const row of pickups) {
    const cue = take(row.speaker,row)
    assert.equal(cue.id,row.proposed_id)
    assert.ok(found.get(cue.id).contexts.has(row.context))
    assert.deepEqual(found.get(cue.id).text,{ko:row.ko,en:row.en})
  }
})

test('Vault 17 speaks only the recorded admissions in receipt order across 54 possible accusations', () => {
  const facts={watch:716,lighter:717,camera:718,jewel_box:719,dagger:720,perfume:721,chalice:722,ring:723,mask:724}
  const scripts=new Set()
  for(const a of pools[0]) for(const b of pools[1]) for(const c of pools[2]) {
    for(const omitted of [-1,0,1,2]) {
      const history=[a,b,c].map(({model},i)=>({model,told:i!==omitted}))
      const ids=history.filter(r=>r.told).map(r=>facts[r.model])
      const fork=confrontation({history,admissions:ids.length})
      const seq=exchange(take,{phase:'crossroads',current:c,fork})
      const expected=[...ids,ids.length===3 ? 726 : 725]
      scripts.add(fork.intro.en)
      assert.deepEqual(seq.map(cue=>cue.id),expected.map(n=>'pn0'+n))
      assert.ok(seq.every((cue,i)=>cue.speaker==='vito' && cue.target==='.fork-card [data-vault-line="'+i+'"]'))
      for(const lang of ['ko','en']) assert.equal(seq.map(cue=>cue.text[lang]).join(' '),fork.intro[lang])
    }
  }
  assert.equal(scripts.size,54)
})

test('entrances and first offers play once. Follow-up questions and bargaining stay silent', () => {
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
      const arrival=exchange(take,s)
      assert.equal(arrival.length,1)
      assert.equal(arrival[0].speaker,c.character)
      assert.equal(arrival[0].text,c.entrance)
      s.approach(index)
      const [price]=exchange(take,s)
      assert.equal(price.text,c.opening)
      assert.equal(price.target,'#dialogue .first-offer')
      s.present()
      assert.deepEqual(exchange(take,s),[])
      s.arrive()
      assert.deepEqual(exchange(take,s),[])
      for(const phase of ['inspect','bargain','reply','offer','tapes']) {
        // Even a known cast and a whitelisted sentence do not enable other screens.
        assert.deepEqual(exchange(take,{phase,current:c,line:c.entrance}),[])
      }
    }
  }
  assert.equal(take('han',phoneLine({lifeline:'confession'})).id,'pn0685')
  assert.equal(take('han',phoneLine({suspicion:4})).id,'pn0686')
  assert.equal(take('han',phoneLine({heat:4})).id,'pn0687')
  assert.equal(take('han',phoneLine({dirty:1})).id,'pn0688')
  assert.equal(take('han',phoneLine({})).id,'pn0689')
})

test('every selected ID matches its in-game beat and every other mapped line stays out', async () => {
  const {found}=audit()
  const ids=Object.values(scenes).flat()
  assert.deepEqual(Object.values(scenes).map(g=>g.length),[19,24,15,6,12,18])
  assert.equal(new Set(ids).size,94)
  assert.deepEqual(ids.filter(id=>id>'pn0690'),Array.from({length:11},(_,i)=>'pn0'+(716+i)))
  for(const id of ids) {
    const entry=found.get(id)
    assert.ok(entry && !entry.tape,id)
  }
  const allowed=new Set(ids)
  const heard=new Set()
  const collect=rows=>rows.forEach(r=>heard.add(r.id))
  const films=JSON.parse(await readFile('src/subtitles.json'))
  for(const [ending,lines] of Object.entries(films)) {
    collect(exchange(take,{phase:'ending',ending}))
    for (const line of lines) {
      const cue=filmCue(take,ending,line)
      if (cue) heard.add(cue.id)
    }
  }
  for(const row of [ {phase:'opening'}, {phase:'midnight'}, {}, {heat:4}, {suspicion:4}, {dirty:1}, {lifeline:'confession'} ]) {
    collect(exchange(take,{phase:'phone',...row}))
  }
  for(const [index,pool] of pools.entries()) {
    collect(exchange(take,{phase:'expired',index}))
    for(const current of pool) {
      const state={phase:'inspect',current,found:new Set(current.clues.map(c=>c.id))}
      collect(exchange(take,{phase:'intro',current,question:0}))
      for (const event of ['witness','intercept']) {
        assert.deepEqual(exchange(take,state,event),[])
        const seq=exchange(take,{...state,witness:true},event)
        assert.equal(seq.length,1)
        collect(seq)
      }
      for(const clue of current.clues) {
        for(const event of ['note','probe','discover']) {
          const seq=exchange(take,state,event,clue)
          if(current.model==='chalice' && clue.id==='vault') {
            assert.deepEqual(seq.map(c=>c.id),{note:['pn0366'],probe:['pn0367','pn0368'],discover:['pn0369']}[event])
            assert.deepEqual(exchange(take,{...state,found:new Set()},event,clue),[])
            collect(seq)
          } else assert.deepEqual(seq,[])
        }
      }
    }
  }
  for (const {id,speaker,text,contexts} of found.values()) {
    const current={character:speaker}
    const session={current,line:text}
    const kind=[...contexts][0]
    if (kind.endsWith(' entrance')) collect(exchange(take,{...session,phase:'intro',question:null}))
    if (kind==='ledger:callback' || kind==='ledger:door-echo') {
      const lot=pools.flat().find(l=>l.character===speaker)
      const seq=exchange(take,{current:lot,phase:'intro',question:null,line:lot.entrance,echo:text})
      assert.equal(seq.length,1)
      assert.equal(seq[0].text,lot.entrance)
      collect(seq)
    }
    if (/^(reaction:|deal:|farewell:)| (option:|farewell:)/.test(kind)) {
      collect(exchange(take,{...session,phase:'receipt'}))
    }
    if (kind.startsWith('witness:')) {
      const fork=speaker==='vito'?{introLines:[]}:{intro:text}
      const phase=['pn0630','pn0631','pn0635','pn0636','pn0637'].includes(id)?'crossroads':'aftermath'
      collect(exchange(take,{...session,phase,fork}))
    }
    if (kind.startsWith('vault:')) collect(exchange(take,{...session,phase:'crossroads',fork:{introLines:[text]}}))
    if(!allowed.has(id)) {
      assert.deepEqual(exchange(take,{...session,phase:'receipt'}),[],id)
      assert.deepEqual(exchange(take,{...session,phase:'intro',question:null}),[],id)
    }
  }
  assert.deepEqual(heard,allowed)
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

test('the local 94 match both subtitle columns, casting, film windows and MP3 paths', async () => {
  if (!pack.revision) {
    assert.equal(pack.revision,null)
    await assert.rejects(readFile('assets/voice/en/pn0001_en.mp3'),{code:'ENOENT'})
    return
  }
  assert.equal(pack.revision,plan.revision)
  const rows = JSON.parse(await readFile('assets/voice/dialogue.json'))
  const {found} = audit()
  assert.deepEqual(rows.map(row=>row.id),Object.values(scenes).flat().sort())
  const subtitles=JSON.parse(await readFile('src/subtitles.json'))
  const seconds=new Map()
  for (const row of rows) {
    assert.equal(take(row.speaker,row).id,row.id)
    const cue=found.get(row.id)
    assert.ok(cue)
    assert.equal(plan.cast[cue.speaker],row.voice)
    assert.ok(scenes[row.scene].includes(cue.id))
    seconds.set(row.id,row.final_seconds)
    assert.equal(cue.speaker,row.speaker)
    for (const lang of ['ko','en']) assert.equal(clean(cue.text[lang]),clean(row[lang]),row.id)
    assert.deepEqual([...cue.contexts].sort(),row.context.split('; ').sort(),row.id)
    assert.ok((await readFile('assets/voice/en/'+row.id+'_en.mp3')).length>512)
  }
  for (const [film,lines] of Object.entries(subtitles)) for (const line of filmPrint(film,lines,true).cues) {
    const cue=filmCue(take,film,line)
    if (cue) assert.ok((line.out-line.in)/line.rate>=seconds.get(cue.id)+.4,'Leave decoding headroom for '+cue.id)
  }
  await assert.rejects(readFile('assets/voice/en/pn0691_en.mp3'),{code:'ENOENT'})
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
  assert.equal((await fetch(url.replace('pn0001_en','pn0691_en'))).status,404)
  assert.equal((await fetch(url.replace('/en/pn0001_en','/ko/pn0001_ko'))).status,404)
})

test('a cold GPU cannot expire a loading take in a single delayed timer turn', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  let dropped = 0
  const player = { attempt:1, paused:false, unvoiced:()=>dropped++ }
  Dialogue.prototype.watch.call(player)
  // A 10 s synchronous first render can precede the loadstart event.
  t.mock.timers.tick(10043)
  assert.equal(dropped,0)
  clearTimeout(player.timeout) // playing
  t.mock.timers.tick(9000)
  assert.equal(dropped,0)

  Dialogue.prototype.watch.call(player)
  for (let i=0;i<5;i++) t.mock.timers.tick(1000)
  assert.equal(dropped,0)
  t.mock.timers.tick(1000)
  assert.equal(dropped,1,'an actual stall still falls back to text')
  Dialogue.prototype.watch.call(player)
  player.attempt++
  for (let i=0;i<7;i++) t.mock.timers.tick(1000)
  assert.equal(dropped,1,'skip invalidates an older request')
})

test('a film seek can resume decoding without another WebKit playing event', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  let dropped = 0, recovered = 0
  const voice = Object.create(Dialogue.prototype, {paused:{value:false}})
  Object.assign(voice, {
    player:{currentTime:.433, paused:false, seeking:true, readyState:2, src:'take', currentSrc:'take'},
    attempt:1, current:{id:'pn0613'}, film:{}, unvoiced(){ dropped++ },
    playing(){ recovered++; this.buffering=false; clearTimeout(this.timeout) }
  })
  voice.watch()
  voice.progress()
  voice.player.seeking = false
  voice.progress()
  assert.equal(recovered,0,'a seek alone is not playback')
  for (let i=0;i<24;i++) {
    voice.player.currentTime += .25
    voice.progress()
    t.mock.timers.tick(250)
  }
  assert.deepEqual([recovered,dropped],[1,0],'finish the last syllable')

  for (const reason of ['stalled','other source','paused','seeking','ended','not ready']) {
    Object.assign(voice.player,{currentTime:1, currentSrc:'take', paused:false, seeking:false, ended:false, readyState:2})
    const before = dropped
    voice.watch()
    voice.progress()
    Object.assign(voice.player, {
      'other source':{currentSrc:'other'}, paused:{paused:true}, seeking:{seeking:true},
      ended:{ended:true}, 'not ready':{readyState:1}
    }[reason])
    for (let i=0;i<6;i++) {
      if (reason!=='stalled') voice.player.currentTime += .2
      voice.progress()
      t.mock.timers.tick(1000)
    }
    assert.equal(recovered,1,reason)
    assert.equal(dropped,before+1,reason)
  }
})

test('a delayed wait at the end of one breath cannot mute the rest of the narration', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const voice=Object.create(Dialogue.prototype,{paused:{value:false}})
  let dropped=0
  Object.assign(voice,{
    current:{id:'pn0626'},attempt:4,unvoiced:()=>dropped++,
    player:{src:'bound',currentSrc:'bound',ended:false,currentTime:6.112,duration:10.019},
    segment:{i:2,from:6.112,to:10.019}
  })
  voice.watch()
  // A late playing or waiting event can be queued at the same boundary.
  // The decoder has finished. The lens still has to catch up to it.
  voice.player.currentTime=voice.segment.to
  voice.player.ended=true
  voice.segment.done=true
  for(let i=0;i<7;i++)t.mock.timers.tick(2300)
  assert.equal(dropped,0)
  voice.watch()
  for(let i=0;i<7;i++)t.mock.timers.tick(2300)
  assert.equal(dropped,0)
  voice.segment={i:3,from:10.019,to:12.741}
  voice.player.ended=false
  voice.attempt++
  voice.watch()
  for(let i=0;i<6;i++)t.mock.timers.tick(1000)
  assert.equal(dropped,1,'a different, genuinely stalled fragment can still fall back')
})

test('the entrance shows both sides of a recorded breath on separate paint callbacks',t=>{
  const pending=new Map()
  let id=0
  const api=globalThis
  const {requestAnimationFrame:request,cancelAnimationFrame:cancel}=api
  t.after(()=>{
    if(request)api.requestAnimationFrame=request
    else delete api.requestAnimationFrame
    if(cancel)api.cancelAnimationFrame=cancel
    else delete api.cancelAnimationFrame
  })
  api.requestAnimationFrame=f=>{pending.set(++id,f);return id}
  api.cancelAnimationFrame=i=>pending.delete(i)
  const step=()=>{
    const callbacks=[...pending.values()]
    pending.clear()
    assert.equal(callbacks.length,1)
    callbacks[0]()
  }
  // Reproduce the two protected decoder events at Luca's door. Pretend
  // "playing" for the next phrase is ready immediately in the same task.
  const time=3.179, boundary=3.398
  const parts=[{i:0,from:0,end:3.14,to:boundary,done:true},
               {i:1,from:boundary,end:5.9,to:6.1,tail:true}]
  const rendered=[],submitted=[]
  const director={welcome:true,protect:true,time,submitted(){submitted.push(this.time)}}
  const voice=Object.create(Dialogue.prototype,{paused:{value:false}})
  Object.assign(voice,{parts,player:{currentTime:boundary,paused:false},url:'blob:part',
    current:{id:'pn0626'},print:{duration:6.1},seconds:time,segment:parts[0],
    cut:{active:true,director,at(seconds){rendered.push(seconds);director.time=seconds}},
    playPart(i,at) {
      assert.equal(i,1)
      assert.equal(at,boundary)
      this.segment=parts[1]
      this.player.currentTime=5
      this.startClock()
    }
  })
  voice.startClock()
  assert.equal(rendered.length,0)
  step()
  assert.deepEqual(rendered,[boundary])
  assert.deepEqual(submitted,rendered)
  step()
  assert.equal(rendered.length,2)
  assert.equal(rendered[1],boundary+.38)
  assert.deepEqual(submitted,rendered)
  // Normal playback has no extra scheduling delay.
  director.protect=false
  voice.segment=null
  voice.startClock()
  assert.equal(rendered.at(-1),5)
  assert.equal(pending.size,1)
})

test('an unstarted private WAV can be opened again once with the identical cue boundaries',()=>{
  const v=Object.create(Dialogue.prototype)
  const opened=[]
  let silent=0
  Object.assign(v,{current:{id:'pn0626'},url:'blob:old',samples:{},
    player:{currentTime:0,readyState:0},segment:{i:4,from:12.741,to:15.9},
    playPart(i,from,retried){opened.push([i,from,retried]);this.segment.retried=retried},
    unvoiced(){silent++}})
  v.openFailed({code:4})
  assert.deepEqual(opened,[[4,12.741,true]])
  assert.equal(silent,0)
  v.openFailed({code:4})
  assert.equal(silent,1)
  assert.equal(opened.length,1)
  v.segment.retried=false
  v.openFailed({name:'NotAllowedError'})
  v.segment.started=true
  v.openFailed({code:4})
  v.segment.started=false
  v.player.currentTime=12.9
  v.openFailed({name:'NotSupportedError'})
  v.player.currentTime=0
  v.player.readyState=2
  v.openFailed({code:4})
  assert.equal(silent,5)
  v.player.readyState=0
  v.segment.done=true
  v.openFailed({code:4})
  v.current=null
  v.openFailed({code:4})
  assert.equal(silent,5)
  assert.equal(opened.length,1)
})

test('a late rejection cannot reopen a phrase after the next gesture has replaced it',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const deferred=Promise.withResolvers()
  const v=Object.create(Dialogue.prototype,{paused:{value:false},audible:{value:true}})
  let failed=0
  Object.assign(v,{attempt:3,current:{id:'pn0626'},player:{play:()=>deferred.promise},openFailed(){failed++}})
  v.resume()
  ++v.attempt
  deferred.reject(new DOMException('No source','NotSupportedError'))
  await Promise.resolve()
  assert.equal(failed,0)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, START_CASH, DEBT, CHAIN_TIME, INSPECTION_TIME, initialLanguage } from '../src/game/session.js'
import { pools, drawCases, incidents } from '../src/game/catalog.js'
import { INK, LAST_CALL, LIMIT } from '../src/game/ledger.js'
import { leads, WINDOW } from '../src/game/witness.js'
import { endings } from '../src/game/cases.js'
import { localPoint } from '../src/ui/display.js'

function inspect(s) {
  s.start()
  assert.equal(s.phase, 'intro')
  s.present()
  assert.equal(s.phase, 'intro')
  s.approach(1)
  s.present()
  assert.equal(s.phase, 'arrival')
  s.arrive()
  assert.equal(s.phase, 'inspect')
  assert.equal(s.found.size, 0)
  assert.equal(s.patience, 60)
}

function record(s,id) {
  if (id===INK) {
    assert.ok(s.startPrint(true,1,1.24))
    s.rubbing.developed=true
    assert.ok(s.readPrint(s.current.warrant.ink))
    return
  }
  const clue=s.current.clues.find(c=>c.id===id)
  assert.ok(s.discover(id,!!clue.uv,1,1.24))
}
function negotiate(s,id='refuse') {
  if (s.phase==='inspect') assert.ok(s.offer())
  assert.ok(s.proceed())
  assert.ok(s.settle(id))
  assert.equal(s.settle(id),false)
  s.farewell()
  assert.ok(s.next())
}
function choose(s,id) {
  assert.equal(s.phase,'crossroads')
  assert.ok(s.choose(id))
  assert.equal(s.choose(id),false)
  assert.ok(s.moveOn())
  assert.equal(s.moveOn(),false)
}

test('regional language selection and portrait-to-landscape input projection', () => {
  for (const code of ['ko', 'ko-KR', 'KO']) assert.equal(initialLanguage(code), 'ko')
  for (const code of [undefined, '', 'en', 'ja-JP', 'fr', 'zh-CN']) assert.equal(initialLanguage(code), 'en')
  const rect = { left: 20, right: 410, top: 12 }
  assert.deepEqual(localPoint(130, 48, rect, false), { x: 110, y: 36 })
  assert.deepEqual(localPoint(130, 48, rect, true), { x: 36, y: 280 })
})

test('different lots on replay, explicit slots only in their correct stage', () => {
  for (let i = 0; i < 3; i++) {
    const draw = drawCases([], [], () => (i + 0.5) / 3)
    assert.deepEqual(draw, pools.map(pool => pool[i]))
    const previous = draw.map(item => item.model)
    for (const n of [0, 0.999]) {
      const next = drawCases(previous, [], () => n)
      assert.ok(next.every((item, j) => item.character === draw[j].character && item !== draw[j]))
    }
    assert.deepEqual(drawCases(previous, previous), draw)
  }
  assert.deepEqual(drawCases([], ['mask', 'bad', 'camera'], () => 0), pools.map(p => p[0]))
})

test('all nine lots have individual dialogue, interrogations and 45 usable clues', () => {
  const ids = new Set()
  const bilingual = text => {
    for (const lang of ['ko', 'en']) assert.ok(text[lang]?.trim().length)
  }
  for (const [i, pool] of pools.entries()) {
    assert.equal(pool.length, 3)
    for (const key of ['entrance', 'opening', 'question', 'story', 'parting']) {
      assert.equal(new Set(pool.map(c => c[key].en)).size, pool.length)
    }
    for (const item of pool) {
      assert.equal(item.clues.length, i + 4)
      assert.ok(item.clues.some(c => c.uv))
      assert.ok(item.clues.some(c => c.micro))
      for (const choice of item.options) {
        bilingual(item.farewell[choice.id])
        bilingual(choice.reply)
      }
      assert.equal(item.challenges.length, i ? 3 : 2)
      for (const q of item.challenges) {
        assert.equal(q.answers.length, 3)
        assert.ok(q.answers[q.best])
        for (const value of [q.reason, q.deflect, q.claim, q.concession, q.prompt, ...q.answers]) bilingual(value)
      }
      for (const clue of item.clues) {
        assert.ok(!ids.has(clue.id))
        assert.ok(Math.abs(Math.hypot(...clue.n) - 1) < 0.002)
        assert.ok(clue.p.every(Number.isFinite))
        for (const field of ['hint', 'title', 'description', 'question', 'story', 'reply']) bilingual(clue[field])
        ids.add(clue.id)
      }
    }
  }
  assert.equal(ids.size, 45)
})

test('each lot gets one distinct, optional eight-second interruption with bilingual evidence', () => {
  const all = pools.flat()
  assert.deepEqual(new Set(Object.keys(incidents)), new Set(all.map(c => c.model)))
  for (const lang of ['ko', 'en']) {
    for (const key of ['title', 'act', 'result']) {
      const labels = all.map(c => incidents[c.model][key][lang])
      assert.ok(labels.every(t => t?.trim()))
      assert.equal(new Set(labels).size, 9)
    }
  }
  for (const item of all) {
    const missed = new Session([item])
    inspect(missed)
    missed.advance(24.9)
    assert.equal(missed.incident, 0)
    missed.advance(0.2)
    assert.equal(missed.incident, 8)
    missed.advance(8)
    assert.equal(missed.seizeChance(), false)
    assert.equal(missed.proof, false)
    missed.offer()
    assert.equal(missed.phase, 'bargain')
    const seen = new Session([item])
    inspect(seen)
    for (const c of item.clues.slice(0,-1)) record(seen,c.id)
    seen.advance(0.2)
    const before = seen.fees
    assert.equal(seen.incident, 8)
    assert.equal(seen.seizeChance(), true)
    assert.equal(seen.witness, true)
    seen.advance(27)
    assert.equal(seen.seizeChance(), false)
    assert.equal(seen.fees, before + 20)
  }
})

test('wrong lighting, grazing angles, insufficient zoom and duplicate taps never farm fees or proof',()=>{
  for (const lot of pools.flat()) {
    const s=new Session([lot])
    inspect(s)
    const before=s.price
    for (const c of lot.clues) {
      assert.equal(s.discover(c.id,!c.uv,1,1.4),false)
      assert.equal(s.discover(c.id,!!c.uv,.75,1.4),false)
      if (c.micro) assert.equal(s.discover(c.id,!!c.uv,1,1),false)
      assert.ok(s.discover(c.id,!!c.uv,1,1.2))
      const fees=s.fees
      assert.equal(s.discover(c.id,!!c.uv,1,1.2),false)
      assert.equal(s.fees,fees)
      assert.equal(s.callOut(0,c.id),false)
      assert.equal(s.price,before)
    }
    assert.equal(s.discover(INK,true,1,1.4),false)
    assert.equal(s.startPrint(true,.92,1.32),false)
    assert.equal(s.startPrint(false,1,1.32),false)
    assert.equal(s.startPrint(true,1,1),false)
    assert.ok(s.startPrint(true,1,1.25))
    assert.equal(s.offer(),false)
    assert.equal(s.readPrint(s.current.warrant.ink),false)
    s.rubbing.developed=true
    assert.equal(s.readPrint(''),false)
    assert.equal(s.patience,INSPECTION_TIME-5)
    assert.ok(s.readPrint(s.current.warrant.ink))
    assert.ok(s.complete)
    assert.equal(s.price,before)
    assert.equal(s.startPrint(true,1,1.4),false)
  }
})

test('a warrant is a new physical impression, with a match and a near miss every night',()=>{
  for (const rnd of [0,.09,.47,.61,.76,.92,.9999]) {
    const s=new Session(undefined,()=>rnd)
    assert.ok(s.lineup.some(l=>l.warrant.hot))
    assert.ok(s.lineup.some(l=>!l.warrant.hot))
    assert.equal(new Set(s.lineup.map(l=>l.warrant.wanted)).size,3)
    for (const c of s.lineup) {
      const {ink,wanted,hot}=c.warrant
      assert.match(ink,/^[1-9]\d\d$/)
      assert.equal(ink.split('').filter((v,i)=>v!==wanted[i]).length,hot?0:1)
      assert.equal(c.clues.at(-1).ink,ink)
    }
  }
})

test('36 claims and every proof require a real discovery followed by final negotiation',()=>{
  for (const c of pools.flat()) {
    const blank=new Session([c])
    inspect(blank)
    blank.offer()
    assert.equal(blank.choices.some(o=>['report','wash','bluff'].includes(o.id)),false)
    for (const [index,claim] of blank.claims.entries()) for (const proof of claim.accepts) {
      assert.equal(blank.canPress(index),false)
      assert.equal(blank.callOut(index,proof),false)
      const s=new Session([c])
      inspect(s)
      if (['magnet','acid'].includes(proof)) assert.ok(s.test(proof,s.file.sites.findIndex(o=>o.kind===proof)).hit)
      else record(s,proof)
      assert.equal(s.callOut(index,proof),false)
      assert.ok(s.offer())
      assert.equal(s.canPress(index),true)
      assert.equal(s.discover('test',false),false)
      assert.equal(s.callOut(index,'missing'),false)
      assert.ok(s.callOut(index,proof).correct)
      assert.ok(s.price<c.ask)
      assert.equal(s.takeBack(),false)
      assert.ok(s.returnToTable())
      assert.equal(s.callOut(index,proof),false)
      assert.ok(s.proceed())
      assert.equal(s.callOut(index,proof),false)
      if (proof===INK) {
        assert.equal(s.settle('wash'),false)
        assert.ok(s.settle('report'))
      }
    }
  }
})

test('a bad match burns that exhibit, never an unfound one. Two strikes stop cross-examination',()=>{
  const s=new Session()
  inspect(s)
  for (const id of ['seconds','powder','crack','serial']) record(s,id)
  s.offer()
  assert.equal(s.callOut(1,'seconds'),false)
  assert.equal(s.used.size,0)
  assert.equal(s.callOut(0,'serial').correct,false)
  assert.equal(s.rep,1)
  assert.equal(s.streak,0)
  assert.equal(s.price,s.current.ask)
  s.returnToTable()
  assert.equal(s.callOut(2,'serial'),false)
  assert.equal(s.callOut(2,'crack').correct,false)
  assert.equal(s.rep,0)
  s.returnToTable()
  assert.equal(s.canPress(0),false)
  negotiate(s)
  assert.equal(s.history[0].missed,2)
})

test('unspent testimony can be re-examined. A second exhibit earns corroboration and one chain bonus',()=>{
  for (const remaining of [29.99,30,48]) {
    const s=new Session()
    inspect(s)
    s.advance(60-remaining)
    s.offer()
    assert.ok(s.takeBack())
    assert.ok(s.ask())
    assert.equal(s.ask(),false)
    record(s,'seconds')
    record(s,'crack')
    assert.equal(s.price,s.current.ask)
    s.offer()
    s.advance(600)
    assert.equal(s.patience,remaining)
    assert.equal(s.callOut(0,'seconds').bonus,remaining>=30?100:0)
    const first=s.price
    s.returnToTable()
    assert.equal(s.callOut(0,'crack').bonus,0)
    assert.equal(s.price,first-10)
    assert.equal(s.called.size,1)
    assert.equal(s.used.size,2)
  }
  const s=new Session()
  inspect(s)
  record(s,'seconds')
  s.advance(CHAIN_TIME+.01)
  assert.equal(s.streak,0)
})

test('tool risks, authenticated premium, counterfeit evidence and reimbursement are independent',()=>{
  for (const c of pools.flat()) for (const tool of ['magnet','acid']) {
    const s=new Session([c])
    const target=kind=>s.file.sites.findIndex(o=>o.kind===kind)
    const wrong=tool==='magnet'?'acid':'magnet'
    assert.equal(s.test(tool,0),false)
    inspect(s)
    const base=s.value
    assert.equal(s.canBluff,false)
    record(s,s.file.original.id)
    assert.ok(s.value>base && s.canBluff)
    assert.ok(s.quote({id:'buy'},false,true).police===3)
    assert.equal(s.test('lamp',0),false)
    assert.equal(s.test(tool,-1),false)
    assert.equal(s.test(tool,target(wrong)).hit,false)
    assert.equal(s.patience,56)
    assert.ok(s.test(tool,target(tool)).hit)
    assert.equal(s.test(tool,target(tool)),false)
    assert.ok(s.test(tool,target('original')).damaged)
    assert.equal(s.patience,36)
    assert.equal(s.canBluff,false)
    assert.equal(s.test(wrong,target('original')),false)
    const q=s.quote({id:'buy'})
    assert.equal(q.net,base+s.fees-s.price-s.damage)
    s.offer()
    assert.ok(s.callOut(s.claims.findIndex(x=>x.accepts.includes(tool)),tool).correct)
    s.proceed()
    assert.equal(s.settle('bluff'),false)
    assert.ok(s.settle('refuse'))
    assert.equal(s.cash,START_CASH+s.fees-s.damage)
  }
})

test('bluffs roll only on commitment, in either direction, and the next customer remembers it',()=>{
  for (const roll of [0,.999]) {
    let count=0
    const s=new Session(undefined,()=>{count++;return roll})
    const before=count
    inspect(s)
    record(s,s.file.original.id)
    const opt=s.choices.find(c=>c.id==='bluff')
    const good=s.quote(opt), bad=s.quote(opt,true)
    assert.equal(count,before)
    negotiate(s,'bluff')
    assert.equal(count,before+1)
    const caught=!!roll
    assert.equal(s.cash,(caught?bad:good).cash)
    assert.equal(s.suspicion,caught?2:0)
    assert.equal(s.exposed,Number(caught))
    choose(s,'shut')
    assert.match(s.echo.en,caught?/bluff/:/Luca/)
  }
})

test('witness routes need uncovered evidence; a previous decision actually changes the scene and escape',()=>{
  for (const branch of ['shut','shelter','wire']) for (let i=0;i<3;i++) {
    const s=new Session(pools.map(p=>p[i]))
    inspect(s)
    record(s,leads[s.current.model][0])
    negotiate(s)
    choose(s,branch)
    inspect(s)
    record(s,leads[s.current.model][1])
    negotiate(s)
    const id=branch==='wire'?'tape':'boat'
    assert.equal(s.choose(id==='tape'?'boat':'tape'),false)
    choose(s,id)
    assert.equal(s.lifeline,id)
    inspect(s)
    negotiate(s,'contract')
    assert.equal(s.phase,'midnight')
    s.answerPhone()
    assert.ok(s.finish('rescue'))
    assert.equal(s.heat+s.suspicion,0)
    assert.equal(s.ending,id==='tape'?'clean':'hook')
  }
  const empty=new Session()
  inspect(empty)
  negotiate(empty)
  assert.equal(empty.choose('wire'),false)
  choose(empty,'shut')
  inspect(empty)
  negotiate(empty)
  assert.equal(empty.choose('boat'),false)
  choose(empty,'walk')
  inspect(empty)
  negotiate(empty)
  empty.answerPhone()
  assert.equal(empty.finish('rescue'),false)
  assert.equal(empty.finish('sell'),false)
  for(let i=0;i<3;i++) assert.equal(empty.finish('witness',i),false)
  assert.ok(empty.finish('silence'))
})

test('warrant comparisons are left to the player. Public, reported and erased numbers cannot be reused',()=>{
  for(const act of ['buy','report','wash','refuse','show']) for (const rnd of [0,.999]){
    const s=new Session(undefined,()=>rnd)
    inspect(s)
    record(s,INK)
    const {hot}=s.current.warrant
    if(act==='show'){
      s.offer()
      s.callOut(3,INK)
    }
    negotiate(s,act==='show'?'refuse':act)
    const row=s.history[0]
    assert.equal(row.sealed,['buy','refuse'].includes(act))
    if(act==='wash') {
      assert.equal(s.heat,2)
      assert.equal(s.dirty,1)
    }
    if(act==='report') {
      assert.equal(row.falseTip,!hot)
      assert.equal(row.income,hot?s.terms.bounty:-125)
      assert.equal(s.suspicion,hot?2:1)
    }
    choose(s,'shut')
    inspect(s)
    negotiate(s)
    choose(s,'walk')
    inspect(s)
    negotiate(s)
    s.answerPhone()
    const before=s.cash
    assert.equal(s.finish('witness',0),row.sealed)
    if(row.sealed) {
      assert.equal(s.cash,before-DEBT+(hot?120:0))
      if(!hot) assert.equal(s.ending,'arrested')
      assert.equal(s.finish('witness',0),false)
    }
  }
})

test('60s: snatched, denied more argument, final offer. The player can always complete the story',()=>{
  const s=new Session()
  for(let i=0;i<3;i++) {
    inspect(s)
    assert.ok(s.startPrint(true,1,1.25))
    s.advance(60)
    assert.equal(s.phase,'expired')
    assert.equal(s.rubbing,null)
    assert.equal(s.offer(),false)
    assert.equal(s.callOut(0,'seconds'),false)
    s.ultimatum()
    if (!i) {
      assert.ok(s.history[0].rushed)
      assert.equal(s.history[0].branch.id,'ran')
    } else {
      assert.equal(s.phase,'offer')
      assert.equal(s.returnToTable(),false)
      assert.ok(s.settle('refuse'))
      s.farewell()
      s.next()
      if(i===1) choose(s,'walk')
    }
  }
  assert.equal(s.phase,'midnight')
  assert.equal(s.phoneTick(90),false)
  s.answerPhone()
  assert.ok(s.phoneTick(LAST_CALL))
  assert.ok(s.resolution.timedOut)
  assert.equal(s.ending,'marked')
})

test('silence counts as a decision, all 27 lineups support no-clue routes and the debt is paid exactly once',()=>{
  for(const a of pools[0]) for(const b of pools[1]) for(const c of pools[2]) {
    for (const first of ['buy','refuse']) for(const second of ['buy','refuse']) for(const third of ['buy','refuse','contract']) {
      const s=new Session([a,b,c],()=>.33)
      for(const act of [first,second,third]) {
        inspect(s)
        assert.equal(s.choices.find(o=>o.id==='report'),undefined)
        negotiate(s,act)
        if (s.index===2) break
        assert.equal(s.hesitate(WINDOW-.1),false)
        assert.ok(s.hesitate(.2))
        assert.equal(s.hesitate(1),false)
        s.moveOn()
      }
      assert.equal(s.history.length,3)
      assert.ok(s.history[0].branch.timedOut && s.history[1].branch.timedOut)
      assert.equal(s.next(),false)
      const cash=s.cash
      assert.equal(s.finish('silence'),false)
      s.answerPhone()
      assert.ok(s.finish('silence'))
      assert.equal(s.finish('sell'),false)
      assert.ok(s.ending in endings)
      assert.equal(s.cash,cash-DEBT)
    }
  }
})

test('all five endings remain reachable for all 27 combinations and all six warrant patterns',()=>{
  const paths={honest:'clean',short:'marked',launder:'hook',raid:'arrested',informer:'silenced'}
  const counts=new Map()
  for (const a of pools[0]) for (const b of pools[1]) for (const c of pools[2]) {
    for (let mask=1;mask<7;mask++) {
      const matches=[1,2,4].map(bit=>!!(mask&bit))
      const hot=matches.indexOf(true), near=matches.indexOf(false)
      const first=(hot+.5)/3, second=(near-hot+3)%3===1?.25:.75
      for(const [path,expected] of Object.entries(paths)) {
        // The first two draws place the guaranteed match and near miss.
        // The rest select the third status and the numbers themselves.
        const rolls=[first,second]
        const s=new Session([a,b,c],()=>rolls.shift()??(matches.filter(Boolean).length===2?.25:.75))
        assert.deepEqual(s.lineup.map(lot=>lot.warrant.hot),matches)
        for(let i=0;i<3;i++) {
          inspect(s)
          if (path==='honest') {
            const id=s.current.clues.find(c=>s.claims[0].accepts.includes(c.id)).id
            record(s,id)
            record(s,INK)
            s.offer()
            assert.ok(s.callOut(0,id).correct)
          } else if (path!=='short') record(s,INK)
          negotiate(s,({honest:'refuse',short:'refuse',launder:i===2?'contract':i===1?'wash':'refuse',raid:'wash',informer:'report'})[path])
          if (i!==2) choose(s,i===0?'shut':'walk')
          else if(s.showdown) choose(s,'quiet')
        }
        s.answerPhone()
        s.finish('silence')
        assert.equal(s.ending,expected)
        if(path==='raid') assert.equal(s.heat,LIMIT)
        counts.set(s.ending,(counts.get(s.ending)||0)+1)
      }
    }
  }
  assert.deepEqual([...counts.values()],[162,162,162,162,162])
})

test('Vault 17 depends on distinct admissions, with a live choice to risk exposure, sell evidence or keep silent', () => {
  const transcripts={ko:new Set(),en:new Set()}
  for(const luca of pools[0]) for(const mara of pools[1]) for(const vito of pools[2]){
    for (const act of ['trap','bribe','quiet','timeout','two','one']) {
      const s=new Session([luca,mara,vito])
      for (let i=0;i<3;i++) {
        inspect(s)
        record(s,INK)
        if (i<(act==='two'?2:act==='one'?1:3)) {
          const k=s.current.warrant.sensitive
          const proof=s.claims[k].accepts.find(id=>s.current.clues.some(c=>c.id===id))
          record(s,proof)
          s.offer()
          assert.ok(s.callOut(k,proof).correct)
        }
        negotiate(s)
        if (i!==2)choose(s,i?'walk':'shut')
      }
      if(act==='one') {
        assert.equal(s.phase,'midnight')
        assert.equal(s.choose('trap'),false)
        continue
      }
      assert.equal(s.phase,'crossroads')
      assert.equal(s.answerPhone(),false)
      assert.equal(s.admissions,act==='two'?2:3)
      if(act==='trap') {
        for (const lang of ['ko','en']) transcripts[lang].add(s.fork.intro[lang])
      }
      if(act==='two'){
        assert.equal(s.choose('trap'),false)
        choose(s,'quiet')
        assert.equal(s.lifeline,null)
        continue
      }
      if(act==='timeout'){
        assert.equal(s.hesitate(WINDOW+.01),true)
        assert.equal(s.history.at(-1).branch.id,'quiet')
        assert.ok(s.moveOn())
      } else choose(s,act)
      assert.equal(s.phase,'midnight')
      assert.equal(s.history.length,3)
      assert.ok(s.answerPhone())
      if(act==='trap') {
        assert.equal(s.lifeline,'confession')
        assert.equal(s.suspicion,LIMIT)
        assert.ok(s.finish('rescue'))
        assert.equal(s.ending,'clean')
      } else if (act==='bribe') {
        assert.equal(s.finish('witness',0),false)
        assert.ok(s.history.every(row=>row.soldPrint && !row.sealed))
        assert.ok(s.finish('silence'))
        assert.equal(s.ending,'hook')
      } else {
        assert.ok(s.finish('silence'))
        assert.equal(s.ending,'silenced')
      }
    }
  }
  for (const lang of ['ko','en']) assert.equal(transcripts[lang].size,27)
})

test('the night ledger restores the exact timeline, including secret prints surrendered in a later chapter',()=>{
  const s=new Session()
  const tickets=s.lineup.map(row=>row.warrant)
  assert.equal(s.rewind(0),false)
  for (let i=0;i<3;i++) {
    inspect(s)
    record(s,INK)
    const k=s.current.warrant.sensitive
    const proof=s.claims[k].accepts.find(id=>s.current.clues.some(c=>c.id===id))
    record(s,proof)
    s.offer()
    s.callOut(k,proof)
    negotiate(s)
    choose(s,['shelter','betray','bribe'][i])
  }
  assert.ok(s.history.every(row=>!row.sealed && row.soldPrint))
  const before=s.cash
  assert.equal(s.rewind(1),false)
  s.answerPhone()
  assert.equal(s.heat,LIMIT-1)
  s.finish('sell')
  assert.equal(s.ending,'arrested') // Selling the ledger draws the fourth bar.
  for (const id of [-1,4,NaN,'1',.5]) assert.equal(s.rewind(id),false)
  assert.equal(s.rewind(3),true)
  assert.equal(s.phase,'midnight')
  assert.equal(s.remaining,LAST_CALL)
  assert.equal(s.cash,before)
  assert.deepEqual([s.ending,s.resolution],[null,null])
  s.answerPhone()
  assert.equal(s.finish('witness',0),false)
  assert.ok(s.finish('silence'))
  assert.equal(s.cash,before-DEBT)
  assert.equal(s.ending,'hook')
  assert.equal(s.rewind(2),true)
  const earlier=s.history[1].branch
  assert.deepEqual([s.cash,s.heat,s.suspicion],[earlier.cash,earlier.heat,earlier.suspicion])
  assert.ok(s.history.every(row=>row.sealed && !row.soldPrint))
  assert.equal(s.history.length,2)
  assert.equal(s.dirty,1)
  assert.equal(s.phase,'intro')
  assert.deepEqual(s.evidence,[])
  assert.deepEqual(s.lineup.map(c=>c.warrant),tickets)
  inspect(s)
  negotiate(s)
  choose(s,'quiet')
  s.answerPhone()
  assert.ok(s.finish('silence'))
  assert.ok(s.rewind(0))
  assert.equal(s.phase,'intro')
  assert.deepEqual([s.cash,s.heat,s.suspicion,s.history.length,s.dirty,s.admissions],[1200,0,0,0,0,0])
  assert.deepEqual(s.lineup.map(c=>c.warrant),tickets)
})

test('returning to the phone can change the ending but never collect a second bounty',()=>{
  const s=new Session()
  for (let i=0;i<3;i++){
    inspect(s)
    record(s,INK)
    negotiate(s)
    if (i!==2) choose(s,i?'betray':'shut')
  }
  const atMidnight=s.cash
  const wanted=s.history.findIndex(r=>r.hot)
  const wrong=s.history.findIndex(r=>!r.hot)
  for (const index of [wanted,wrong,wanted]) {
    assert.equal(s.cash,atMidnight)
    assert.equal(s.heat,1)
    assert.ok(s.answerPhone())
    assert.equal(s.rewind(0),false)
    assert.ok(s.finish('witness',index))
    assert.equal(s.ending,index===wanted?'clean':'arrested')
    assert.equal(s.cash,atMidnight-DEBT+(index===wanted?120:0))
    assert.ok(s.rewind(3))
  }
})

test('a replay keeps the same bluff draw until a new night',()=>{
  let draws=0
  const s=new Session(undefined,()=>{draws++;return .999})
  const initial=draws
  for(let i=0;i<2;i++) {
    inspect(s)
    record(s,s.file.original.id)
    negotiate(s,'bluff')
    assert.equal(s.exposed,1)
    assert.equal(draws,initial+1)
    choose(s,'shut')
    inspect(s); negotiate(s); choose(s,'walk')
    inspect(s); negotiate(s)
    s.answerPhone()
    s.finish('silence')
    assert.ok(s.rewind(0))
    assert.equal(s.exposed,0)
  }
})

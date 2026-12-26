import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, START_CASH, DEBT, CHAIN_TIME, INSPECTION_TIME, initialLanguage } from '../src/game/session.js'
import { pools, drawCases, incidents } from '../src/game/catalog.js'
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
  assert.equal(s.patience, s.limit)
  assert.equal(s.limit, INSPECTION_TIME + s.goodwill * 8)
}

function negotiate(s, correct = true) {
  s.offer()
  while (s.phase === 'bargain') {
    const q = s.challenge
    s.argue(correct ? q.best : (q.best + 1) % 3)
    s.proceed()
  }
  assert.equal(s.phase, 'offer')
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
    for (const c of item.clues.slice(0, -2)) seen.discover(c.id, true, 1, 1.4)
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

test('precision streak, UV and zoom gates, duplicate and oblique discoveries', () => {
  const s = new Session()
  assert.equal(s.discover('seconds', true), false)
  inspect(s)
  assert.equal(s.ask(), true)
  assert.equal(s.ask(), false)
  assert.equal(s.ask(s.current.clues[2]), false)
  assert.equal(s.discover('unknown', true), false)
  assert.equal(s.discover('seconds', false, 0.66), false)
  assert.equal(s.discover('seconds', false, 0.9), true)
  assert.equal(s.discover('seconds', false), false)
  assert.equal(s.ask(), true)
  assert.equal(s.fees, 10)
  assert.equal(s.discover('powder', false, 1, 1.4), false)
  assert.equal(s.discover('powder', true, 1, 1.1), false)
  assert.equal(s.discover('powder', true, 1, 1.12), true)
  assert.equal(s.multiplier, 1.5)
  s.advance(0.1)
  assert.ok(s.seizeChance())
  assert.equal(s.seizeChance(), false)
  assert.ok(s.discover('serial', true))
  assert.equal(s.multiplier, 2)
  s.advance(CHAIN_TIME)
  assert.equal(s.multiplier, 1)
  assert.ok(s.discover('crack', false, 0.78))
  assert.equal(s.streak, 0)
  assert.equal(s.fees, 10 + 15 + 20 + 20 + 5)
  const patience = s.patience
  s.advance(1)
  assert.equal(s.patience, patience - 1)
  assert.equal(s.phase, 'inspect')
})

test('a lead, witness and final question do not discount an item or allow repeated fees', () => {
  const s = new Session()
  inspect(s)
  s.offer()
  s.takeBack()
  assert.equal(s.phase, 'inspect')
  s.advance(25)
  assert.ok(s.seizeChance())
  s.discover('crack', false)
  s.offer()
  s.argue(s.challenge.best)
  s.argue(s.challenge.best)
  s.takeBack()
  assert.equal(s.phase, 'bargain')
  assert.equal(s.fees, 45)
  s.proceed()
  assert.equal(s.settle('cut'), false)
  assert.equal(s.price, 360)
  s.takeBack()
  assert.equal(s.callOut(0, 'seconds'), false)
  assert.equal(s.callOut(0, 'crack').after, 210)
  negotiate(s)
  assert.equal(s.fees, 45)
  assert.ok(s.settle('cut'))
  assert.equal(s.settle('cut'), false)
  assert.equal(s.cash, START_CASH + 70 + 45)
  s.next()
  assert.equal(s.asked.size + s.found.size + s.called.size, 0)
  assert.equal(s.secret(), false)
  assert.equal(s.phase, 'intro')
})

test('27 claims can only be rebutted with discovered evidence, once per sentence', () => {
  for (const c of pools.flat()) {
    const s = new Session([c])
    inspect(s)
    assert.equal(s.file.claims.length, 3)
    for (const { id, uv } of c.clues) assert.ok(s.discover(id, uv, 1, 1.4))
    assert.ok(s.authentic)
    assert.equal(s.price, c.ask)
    assert.equal(s.proof, false)
    const steel = s.file.sites.findIndex(site => site.kind === 'magnet')
    assert.ok(s.test('magnet', steel).hit)
    for (const [i, claim] of s.file.claims.entries()) {
      for (const lang of ['ko', 'en']) assert.ok(claim.words[lang] && claim.reply[lang])
      for (const id of claim.accepts) assert.ok(s.found.has(id) || ['magnet', 'acid'].includes(id))
      const key = claim.accepts[0]
      const previous = s.price
      assert.ok(s.callOut(i, key).correct)
      assert.ok(s.price < previous)
      assert.equal(s.callOut(i, key), false)
    }
    assert.equal(s.price, s.terms.prices[2])
  }
})

test('false pairings cost time and reputation, clear streak and can force expiry', () => {
  const s = new Session()
  inspect(s)
  assert.equal(s.callOut(1, 'magnet'), false)
  assert.equal(s.callOut(4, 'powder'), false)
  s.discover('seconds', false)
  assert.equal(s.callOut(1, 'seconds').correct, false)
  assert.equal(s.patience, 54)
  assert.equal(s.streak, 0)
  assert.equal(s.rep, 1)
  assert.equal(s.proof, false)
  assert.equal(s.price, s.current.ask)
  s.advance(50)
  s.callOut(1, 'seconds')
  assert.equal(s.phase, 'expired')
  assert.equal(s.rep, 0)
  assert.equal(s.fees, 0)
})

test('both physical tools, wrong substrates, genuine damage and duplicate guards on all nine lots', () => {
  for (const c of pools.flat()) for (const tool of ['magnet', 'acid']) {
    const s = new Session([c])
    const sites = s.file.sites
    const target = kind => sites.findIndex(o => o.kind === kind)
    const wrong = tool === 'magnet' ? 'acid' : 'magnet'
    assert.equal(s.test(tool, 0), false)
    inspect(s)
    assert.equal(s.test('lamp', 0), false)
    assert.equal(s.test(tool, -1), false)
    assert.equal(s.test(tool, target(wrong)).hit, false)
    assert.equal(s.patience, 56)
    assert.equal(s.damage, 0)
    assert.equal(s.test(tool, target(wrong)), false)
    assert.ok(s.test(tool, target(tool)).hit)
    assert.equal(s.test(tool, target(tool)), false)
    assert.equal(s.price, c.ask)
    assert.ok(s.callOut(s.file.claims.findIndex(x => x.accepts.includes(tool)), tool).correct)
    const before = s.value
    assert.ok(s.test(tool, target('original')).damaged)
    assert.equal(s.patience, 36)
    assert.equal(s.value, before - s.damage)
    assert.ok(s.damage >= 70)
    assert.equal(s.test(wrong, target('original')), false)
    negotiate(s)
    const q = s.quote(s.choices[0])
    assert.equal(q.net, q.income + q.fees - q.cost - s.damage)
  }
})

test('a single $100–200 chain payout per visitor, inclusive at 30s, never below it', () => {
  for (const elapsed of [0, 30, 30.001]) for (const n of [1, 2, 3, 4]) {
    const s = new Session()
    inspect(s)
    s.advance(elapsed)
    for (const c of s.current.clues.slice(0, n)) s.discover(c.id, true, 1, 1.4)
    const before = s.fees
    const expected = elapsed > 30 || n < 2 ? 0 : 50 * n
    assert.equal(s.callOut(0, 'seconds').bonus, expected)
    assert.equal(s.fees, before + expected)
    if (n >= 2) assert.equal(s.callOut(2, 'powder').bonus, 0)
    assert.equal(s.bonus, expected)
  }
  const s = new Session()
  inspect(s)
  s.discover('seconds', false)
  s.discover('crack', false)
  s.advance(CHAIN_TIME)
  assert.equal(s.callOut(0, 'seconds').bonus, 0)
})

test('lowballs require authentication, roll once on commit and carry the boss’s reaction forward', () => {
  for (const roll of [0, 0.9999]) {
    let calls = 0
    const s = new Session(undefined, () => { calls++; return roll })
    for (let i = 0; i < 3; i++) {
      inspect(s)
      assert.ok(!s.canBluff)
      const key = s.file.original.id
      s.discover(key, true, 1, 1.3)
      assert.ok(s.canBluff)
      negotiate(s)
      const choice = s.choices.find(c => c.id === 'bluff')
      assert.ok(choice)
      const good = s.quote(choice), bad = s.quote(choice, true)
      assert.ok(good.net - bad.net >= 250)
      assert.equal(calls, i)
      const prev = s.rep
      assert.ok(s.settle('bluff'))
      assert.equal(s.settle('bluff'), false)
      assert.equal(calls, i + 1)
      assert.equal(s.cash, roll ? bad.cash : good.cash)
      if (roll) {
        assert.equal(s.exposed, i + 1)
        assert.equal(s.hostility, s.exposed)
        assert.equal(s.rep, Math.max(0, prev - 2))
        assert.equal(s.line, s.voice.caught)
      }
      s.farewell()
      s.next()
    }
    assert.equal(s.settlement, roll ? 'marked' : 'clean')
  }
})

test('60s deadlines snatch a lot or give a final ultimatum, then lead into the scale', () => {
  const s = new Session()
  for (let i = 0; i < 3; i++) {
    inspect(s)
    s.discover(s.current.clues[0].id, true, 1, 1.3)
    s.advance(s.limit - 0.5)
    assert.equal(s.phase, 'inspect')
    s.advance(0.5)
    assert.equal(s.phase, 'expired')
    assert.equal(s.fees, 0)
    assert.equal(s.seizeChance(), false)
    assert.equal(s.discover(s.current.clues[1].id, true, 1, 1.3), false)
    s.ultimatum()
    if (!i) {
      assert.equal(s.index, 1)
      assert.equal(s.rep, 1)
      assert.equal(s.history[0].choice.id, 'refuse')
      continue
    }
    s.takeBack()
    assert.equal(s.phase, 'offer')
    assert.equal(s.settle('cut'), false)
    assert.equal(s.settle('bluff'), false)
    assert.ok(s.settle(i === 1 ? 'refuse' : 'confront'))
    assert.equal(s.history[i].income, 0)
    s.next()
  }
  assert.equal(s.phase, 'handoff')
  assert.equal(s.history.length, 3)
  assert.ok(s.history.every(entry => entry.rushed))
})

test('all 27 lineups, every base choice, no-clue routes and scale resolutions settle debt once', () => {
  let full = 0, empty = 0, runs = 0
  const seen = new Set()
  for (const a of pools[0]) for (const b of pools[1]) for (const c of pools[2]) {
    for (const discover of [false, true]) {
      for (const x of a.options) for (const y of b.options) for (const z of [...c.options, { id: 'contract' }]) {
        if (!discover && [x.id, y.id].includes('cut')) continue
        const s = new Session([a, b, c])
        for (const opt of [x, y, z]) {
          inspect(s)
          if (discover) {
            for (const clue of s.current.clues) assert.ok(s.discover(clue.id, !!clue.uv, 1, 1.4))
            const i = s.file.claims.findIndex(q => s.found.has(q.accepts[0]))
            assert.ok(s.callOut(i, s.file.claims[i].accepts[0]).correct)
          }
          negotiate(s, discover)
          const projected = s.quote(s.choices.find(o => o.id === opt.id))
          assert.ok(s.settle(opt.id))
          assert.equal(s.cash, projected.cash)
          assert.ok(s.rep >= 0 && s.rep <= 5)
          s.farewell()
          assert.equal(s.line, s.current.farewell[opt.id] || s.voice.exit)
          s.next()
        }
        assert.equal(s.phase, 'handoff')
        assert.equal(s.ending, null)
        assert.equal(s.cash, START_CASH + s.history.reduce((t, h) => t + h.net, 0) - DEBT)
        assert.equal(s.history.length, 3)
        assert.equal(s.discoveries, discover ? 15 : 0)
        if (z.id === 'contract') assert.equal(s.settlement, 'hook')
        if (!discover && z.id !== 'contract') assert.equal(s.settlement, 'marked')
        assert.ok(s.secret())
        assert.equal(s.secret(), false)
        assert.ok(s.leaveSecret(runs++ % 2 ? 'timeout' : 'won'))
        assert.equal(s.leaveSecret('caught'), false)
        assert.equal(s.phase, 'ending')
        assert.ok(endings[s.ending])
        seen.add(s.ending)
        if (discover) full++
        else empty++
      }
    }
  }
  assert.deepEqual([full, empty, seen.size], [729, 324, 4])
})

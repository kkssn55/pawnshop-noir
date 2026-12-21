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
  assert.equal(s.patience, 60)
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
  s.advance(3600)
  assert.equal(s.patience, patience)
  assert.equal(s.phase, 'inspect')
})

test('no evidence, return to inspection, no farming, no second settlement', () => {
  const s = new Session()
  inspect(s)
  assert.ok(!s.choices.some(c => c.id === 'cut'))
  s.offer()
  s.takeBack()
  assert.equal(s.phase, 'inspect')
  s.offer()
  s.argue(s.challenge.best)
  s.argue(s.challenge.best)
  s.takeBack()
  assert.equal(s.phase, 'bargain')
  assert.equal(s.fees, 15)
  s.proceed()
  s.takeBack()
  negotiate(s)
  assert.equal(s.fees, 30)
  assert.equal(s.settle('cut'), false)
  s.takeBack()
  s.advance(25)
  assert.ok(s.seizeChance())
  negotiate(s)
  assert.equal(s.fees, 50)
  assert.equal(s.settle('cut'), true)
  assert.equal(s.settle('cut'), false)
  assert.equal(s.cash, START_CASH + 120 + 50)
  assert.equal(s.history.length, 1)
  s.next()
  assert.equal(s.asked.size, 0)
  assert.equal(s.found.size, 0)
  s.secret()
  assert.equal(s.phase, 'intro')
})

test('exact 60s deadlines snatch a lot, force a price or bar payment for testimony', () => {
  const s = new Session()
  for (let i = 0; i < 3; i++) {
    inspect(s)
    s.discover(s.current.clues[0].id, true, 1, 1.3)
    s.advance(INSPECTION_TIME - 0.5)
    assert.equal(s.phase, 'inspect')
    assert.ok(s.fees > 0)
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
    assert.ok(s.settle(i === 1 ? 'refuse' : 'confront'))
    assert.equal(s.history[i].income, i === 1 ? 100 : 0)
    s.next()
  }
  assert.equal(s.phase, 'ending')
  assert.equal(s.history.length, 3)
  assert.ok(s.history.every(entry => entry.rushed))
})

test('all 27 lineups × 18 fully investigated routes and zero-clue routes reach the epilogue', () => {
  let full = 0, empty = 0
  const seen = new Set()
  for (const a of pools[0]) for (const b of pools[1]) for (const c of pools[2]) {
    for (const discover of [false, true]) {
      for (const x of a.options) for (const y of b.options) for (const z of c.options) {
        if (!discover && [x.id, y.id].includes('cut')) continue
        const s = new Session([a, b, c])
        for (const opt of [x, y, z]) {
          inspect(s)
          if (discover) for (const clue of s.current.clues) {
            assert.equal(s.discover(clue.id, !!clue.uv, 1, 1.4), true)
          }
          negotiate(s, discover)
          const projected = s.quote(opt)
          assert.ok(s.settle(opt.id))
          assert.equal(s.cash, projected.cash)
          assert.ok(s.rep >= 0 && s.rep <= 5)
          s.farewell()
          assert.equal(s.line, s.current.farewell[opt.id])
          s.next()
        }
        assert.equal(s.phase, 'ending')
        assert.equal(s.cash, START_CASH + s.history.reduce((t, h) => t + h.net, 0) - DEBT)
        assert.equal(s.history.length, 3)
        assert.ok(endings[s.ending])
        const trust = discover && x.id !== 'refuse' && y.id === 'refuse'
        assert.equal(s.ending, z.id === 'blind' ? 'bankrupt' : trust ? 'trust' : 'traitor')
        seen.add(s.ending)
        s.secret()
        assert.equal(s.phase, 'secret')
        s.leaveSecret()
        assert.equal(s.phase, 'ending')
        if (discover) full++
        else empty++
      }
    }
  }
  assert.deepEqual([full, empty, seen.size], [486, 216, 3])
})

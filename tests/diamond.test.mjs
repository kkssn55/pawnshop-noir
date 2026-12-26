// The diamond: shared opening -> a deal with each of three visitors (branch) ->
// the next visitor hears about it (merge) -> ... -> one of four endings.
// docs/diamond-branch.md draws the same graph; keep both in step.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, DEBT, WITNESS_FEE, RUTHLESS_SURCHARGE, GOODWILL_TIME, INSPECTION_TIME } from '../src/game/session.js'
import { pools } from '../src/game/catalog.js'
import { endings } from '../src/game/cases.js'
import { RouteBook, readSave, stages, alignment } from '../src/game/routes.js'

const lineup = () => [pools[0][0], pools[1][0], pools[2][0]]

// Plays one visitor: `full` finds every clue and calls out a claim.
function visit(s, choice, full = true) {
  s.start()
  s.present(); s.approach(1); s.present(); s.arrive()
  assert.equal(s.phase, 'inspect')
  if (full) {
    for (const c of s.current.clues) assert.ok(s.discover(c.id, !!c.uv, 1, 1.4))
    const i = s.file.claims.findIndex(q => s.found.has(q.accepts[0]))
    s.callOut(i, s.file.claims[i].accepts[0])
  }
  s.offer()
  while (s.phase === 'bargain') { s.argue(s.challenge.best); s.proceed() }
  assert.ok(s.settle(choice), choice)
  s.farewell()
  s.next()
}

function run(choices, { full = true, scale = 'won' } = {}) {
  const s = new Session(lineup(), () => 0.01)
  choices.forEach(id => visit(s, id, full))
  assert.equal(s.phase, 'handoff')
  assert.ok(s.secret())
  assert.ok(s.leaveSecret(scale))
  assert.equal(s.phase, 'ending')
  return s
}

test('four endings are each reachable through their own route, with distinct text', () => {
  const routes = {
    ledger: run(['buy', 'refuse', 'confront']),
    clean: run(['buy', 'refuse', 'confront'], { scale: 'timeout' }),
    hook: run(['buy', 'refuse', 'contract']),
    marked: run(['buy', 'refuse', 'confront'], { scale: 'caught' })
  }
  for (const [name, s] of Object.entries(routes)) assert.equal(s.ending, name)
  assert.equal(run(['cut', 'tip', 'expose']).ending, 'ledger')
  assert.equal(run(['refuse', 'refuse', 'blind'], { full: false }).ending, 'marked')
  assert.deepEqual(Object.keys(endings).sort(), ['clean', 'hook', 'ledger', 'marked'])
  const titles = Object.values(endings).map(e => e.title.en)
  assert.equal(new Set(titles).size, 4)
  assert.equal(new Set(Object.values(endings).map(e => e.text.ko)).size, 4)
  assert.equal(new Set(Object.values(endings).map(e => e.number)).size, 4)
})

test('the full-collection route needs three honest deals, every clue and a won scale', () => {
  // each missing ingredient drops the ending back to Clean Exit
  assert.equal(run(['cut', 'refuse', 'confront']).ending, 'ledger')
  assert.equal(run(['buy', 'refuse', 'confront'], { scale: 'timeout' }).ending, 'clean')
  const s = new Session(lineup(), () => 0.01)
  visit(s, 'buy'); visit(s, 'refuse')
  // skip one clue with the last visitor
  s.start(); s.present(); s.approach(1); s.present(); s.arrive()
  const [skip, ...rest] = s.current.clues
  for (const c of rest) s.discover(c.id, !!c.uv, 1, 1.4)
  const i = s.file.claims.findIndex(q => s.found.has(q.accepts[0]))
  s.callOut(i, s.file.claims[i].accepts[0])
  s.offer(); while (s.phase === 'bargain') { s.argue(s.challenge.best); s.proceed() }
  assert.ok(s.settle('confront')); s.next()
  assert.equal(s.settlement, 'clean')
  s.secret(); s.leaveSecret('won')
  assert.ok(skip)
  assert.equal(s.ending, 'clean')
})

test('earlier choices change dialogue, choices, clues, patience and prices at both merge points', () => {
  const honest = new Session(lineup(), () => 0.01), harsh = new Session(lineup(), () => 0.01)
  visit(honest, 'buy'); visit(harsh, 'refuse', false)
  assert.deepEqual(honest.stances, ['honest'])
  assert.deepEqual(harsh.stances, ['ruthless'])
  // Merge 1 dialogue & patience
  assert.notEqual(honest.echo.en, harsh.echo.en)
  assert.ok(honest.line.en.startsWith(honest.echo.en))
  assert.ok(harsh.line.ko.startsWith(harsh.echo.ko))
  assert.ok(honest.line.en.endsWith(honest.current.entrance.en))
  for (const s of [honest, harsh]) {
    s.start(); s.present(); s.approach(1); s.present(); s.arrive()
    for (const c of s.current.clues) s.discover(c.id, !!c.uv, 1, 1.4)
    const i = s.file.claims.findIndex(q => s.found.has(q.accepts[0]))
    s.callOut(i, s.file.claims[i].accepts[0])
  }
  assert.equal(honest.patience, INSPECTION_TIME + GOODWILL_TIME)
  assert.equal(harsh.patience, INSPECTION_TIME - GOODWILL_TIME)
  // Merge 1 branch-exclusive choice: Mara's informant tip only opens after honest Luca
  assert.ok(honest.choices.some(c => c.id === 'tip'))
  assert.equal(harsh.choices.some(c => c.id === 'tip'), false)

  // Merge 2: Vito depends on both previous deals (dialogue, witness clue, choices, prices)
  const a = new Session(lineup(), () => 0.01), b = new Session(lineup(), () => 0.01), m = new Session(lineup(), () => 0.01)
  visit(a, 'cut'); visit(a, 'tip')
  visit(b, 'refuse', false); visit(b, 'cut')
  visit(m, 'buy'); visit(m, 'cut')
  assert.equal(a.honesty, 2); assert.equal(b.ruthless, 2); assert.equal(m.honesty, 1)
  assert.equal(a.informant, true); assert.equal(b.informant, false)
  assert.equal(new Set([a.echo.en, b.echo.en, m.echo.en]).size, 3)
  assert.equal(a.goodwill, 1); assert.equal(b.goodwill, -1); assert.equal(m.goodwill, 0)
  // Mara's tip grants Vito's incident witness clue immediately at Merge 2
  assert.equal(a.witness, true)
  assert.equal(b.witness, false)
  for (const s of [a, b]) {
    s.start(); s.present(); s.approach(1); s.present(); s.arrive()
    const i = s.file.claims.findIndex(q => q.accepts.length)
    const key = s.file.claims[i].accepts[0]
    s.found.add(key)
    s.callOut(i, key)
    const uv = s.current.clues.find(c => c.uv && c.id !== key)
    assert.ok(s.discover(uv.id, true, 1, 1.4))
  }
  // Branch-unlocked Vito choice (`expose`) only opens on double-honest route
  assert.ok(a.choices.some(c => c.id === 'expose'))
  assert.equal(b.choices.some(c => c.id === 'expose'), false)
  const confront = s => s.choices.find(c => c.id === 'confront')
  const blind = s => s.choices.find(c => c.id === 'blind')
  assert.equal(a.quote(confront(a)).income, confront(a).income + WITNESS_FEE * 2)
  assert.equal(b.quote(confront(b)).income, 0)
  // Double-ruthless notoriety raises Vito's silence price by RUTHLESS_SURCHARGE ($120)
  assert.equal(b.quote(blind(b)).cost - a.quote(blind(a)).cost, RUTHLESS_SURCHARGE)
})

test('a choice never leaves the run in a state with only one outcome: every deal is reachable and ruthless play is punished', () => {
  const seen = new Set()
  for (const x of ['buy', 'cut', 'refuse']) for (const y of ['buy', 'cut', 'refuse', 'tip']) for (const z of ['confront', 'expose', 'blind', 'contract']) {
    for (const full of [true, false]) for (const scale of ['won', 'timeout', 'caught']) {
      const s = new Session(lineup(), () => 0.01)
      let ok = true
      for (const id of [x, y, z]) {
        s.start(); s.present(); s.approach(1); s.present(); s.arrive()
        if (full) {
          for (const c of s.current.clues) s.discover(c.id, !!c.uv, 1, 1.4)
          const i = s.file.claims.findIndex(q => s.found.has(q.accepts[0]))
          s.callOut(i, s.file.claims[i].accepts[0])
        }
        s.offer(); while (s.phase === 'bargain') { s.argue(s.challenge.best); s.proceed() }
        if (!s.settle(id)) { ok = false; break }
        s.next()
      }
      if (!ok) continue
      s.secret(); s.leaveSecret(scale)
      seen.add(s.ending)
      if (s.ending === 'ledger') assert.deepEqual(s.stances, ['honest', 'honest', 'honest'])
    }
  }
  assert.deepEqual([...seen].sort(), ['clean', 'hook', 'ledger', 'marked'])
})

test('progress, flags and scores survive a save (both receipt and next), and legacy or damaged saves fall back safely', () => {
  const s = new Session(lineup(), () => 0.01)
  visit(s, 'cut'); visit(s, 'tip')
  const saved = JSON.parse(JSON.stringify(s))
  assert.equal(saved.v, 1)
  assert.equal(saved.index, 2)
  const r = new Session(lineup(), () => 0.01)
  assert.ok(r.restore(saved))
  assert.equal(r.phase, 'opening')
  assert.deepEqual([r.index, r.cash, r.rep, r.exposed, r.hostility], [s.index, s.cash, s.rep, s.exposed, s.hostility])
  assert.deepEqual(r.stances, ['honest', 'honest'])
  assert.equal(r.informant, true)
  assert.equal(r.witness, true)
  assert.equal(r.echo.en, s.echo.en)
  assert.equal(r.goodwill, 1)
  // resume at the third visitor and finish into the true ledger via expose
  r.start()
  assert.equal(r.phase, 'intro')
  assert.equal(r.index, 2)
  assert.ok(r.line.en.startsWith(r.echo.en))
  visit(r, 'expose')
  assert.equal(r.history.length, 3)
  r.secret(); r.leaveSecret('won')
  assert.equal(r.ending, 'ledger')

  // Mid-receipt save (before clicking next) also advances index to history.length
  const mid = new Session(lineup(), () => 0.01)
  mid.start(); mid.present(); mid.approach(0); mid.present(); mid.arrive()
  mid.offer(); while (mid.phase === 'bargain') { mid.argue(mid.challenge.best); mid.proceed() }
  assert.ok(mid.settle('buy'))
  assert.equal(mid.phase, 'receipt')
  const midSaved = JSON.parse(JSON.stringify(mid))
  assert.equal(midSaved.index, 1)
  const midRestored = new Session(lineup(), () => 0.01)
  assert.ok(midRestored.restore(midSaved))
  assert.equal(midRestored.index, 1)
  assert.deepEqual(midRestored.stances, ['honest'])

  // Different lineup, garbage, and corrupted v1 saves reject safely
  assert.equal(new Session([pools[0][1], pools[1][0], pools[2][0]]).restore(saved), false)
  for (const bad of [null, 5, 'x', {}, { lots: 3 }, { ...saved, lots: [] }, { ...saved, index: 1 }, { ...saved, history: [{}] }]) {
    const t = new Session(lineup())
    assert.equal(t.restore(bad), false)
    assert.equal(t.index, 0)
    assert.equal(t.cash, 150 * 8)
  }

  // Legacy v0 saves without v or history (at index 0 or mid-run index 1) restore safely with neutral defaults
  const legacy0 = new Session(lineup())
  assert.ok(legacy0.restore({ lots: saved.lots, index: 0 }))
  assert.deepEqual([legacy0.cash, legacy0.rep, legacy0.exposed, legacy0.hostility, legacy0.stances.length], [1200, 2, 0, 0, 0])
  const legacy1 = new Session(lineup())
  assert.ok(legacy1.restore({ lots: saved.lots, index: 1, cash: 1380, rep: 3 }))
  assert.deepEqual([legacy1.index, legacy1.cash, legacy1.rep, legacy1.stances], [1, 1380, 3, ['neutral']])
  assert.equal(DEBT, 1500)
})

test('store only five route IDs, allow repeat plays and never double-count the same ending', () => {
  const book = new RouteBook()
  const deals = [
    [['cut', 'tip', 'expose'], 'won', 'ledger'],
    [['buy', 'refuse', 'confront'], 'timeout', 'clean'],
    [['refuse', 'buy', 'contract'], 'brief', 'hook'],
    [['buy', 'refuse', 'confront'], 'caught', 'marked'],
    [['cut', 'tip', 'expose'], 'won', 'ledger']
  ]
  const sessions = deals.map(([choices, scale]) => run(choices, { scale }))
  for (const s of sessions) {
    assert.equal(book.record(s), true)
    assert.equal(book.record(s), false)
  }
  assert.equal(book.record(sessions[0]), false)
  const raw = JSON.stringify(book)
  const reloaded = new RouteBook(raw)
  assert.equal(reloaded.count, 5)
  assert.equal(reloaded.unlocked, 4)
  assert.deepEqual(reloaded.runs.map(alignment), [3, 3, -2, 3, 3])
  assert.deepEqual(readSave(raw), { v: 1, runs: deals.map(([choices, scale, end]) =>
    [...choices, scale === 'brief' ? 'left' : scale, end]) })
  assert.deepEqual(reloaded.seen, book.seen)
  assert.ok(reloaded.seen[1].has('tip') && !reloaded.seen[0].has('tip'))
  assert.deepEqual(reloaded.seen[3], new Set(stages[3]))
})

test('practice, partially played shifts and corrupt paths never unlock an ending', () => {
  const book = new RouteBook()
  const s = new Session(lineup())
  assert.equal(book.record(s), false)
  s.secret(true)
  assert.equal(book.record(s), false)
  assert.equal(s.leaveSecret('won'), false)
  const t = new Session(lineup())
  visit(t, 'buy')
  assert.equal(book.record(t), false)
  assert.equal(book.count, 0)
  for (const raw of [undefined, '{bad', 'null', '[]', '{"v":1}', '{"v":2,"runs":[[]]}']) {
    assert.equal(new RouteBook(raw).count, 0)
  }
  const valid = ['buy','refuse','confront','left','clean']
  const invalid = valid.map((_, i) => valid.with(i, 'bad'))
  const raw = JSON.stringify({v:1, runs:[null, 42, [], valid, [...valid,'ledger'], ...invalid]})
  const restored = new RouteBook(raw)
  assert.deepEqual(restored.runs, [valid])
  assert.equal(restored.unlocked, 1)
})

test('resume rejects duplicate clues, invalid tests and deals that belong to another stage', () => {
  const played = new Session(lineup())
  visit(played, 'cut')
  const saved = readSave(JSON.stringify(played))
  const h = saved.history[0]
  for (const invalid of [null, {...h, tests:['acid','acid']}, {...h, tests:['blood']},
    {...h, found:h.found.with(0, h.found[1])}, {...h, found:h.found.with(0, 'unknown')},
    {...h, choice:{id:'expose'}}, {...h, model:'mask'}]) {
    const s = new Session(lineup())
    assert.equal(s.restore({...saved, history:[invalid]}), false)
    assert.equal(s.index, 0)
    assert.deepEqual(s.history, [])
  }
  assert.equal(new Session(lineup()).restore({...saved, v:2}), false)
})

test('pre-history saves can finish without unlocking fictional deals or the true ledger', () => {
  const s = new Session(lineup())
  assert.ok(s.restore({lots:s.lineup.map(c => c.model), index:2, rep:5, cash:1600}))
  visit(s, 'confront')
  s.secret()
  s.leaveSecret('won')
  const book = new RouteBook()
  assert.ok(book.record(s))
  const loaded = new RouteBook(JSON.stringify(book))
  assert.deepEqual(loaded.runs, [['legacy','legacy','confront','won','clean']])
  assert.equal(loaded.seen[0].size + loaded.seen[1].size, 0)
  assert.equal(alignment(loaded.runs[0]), null)
  assert.equal(alignment(['cut','buy','blind','left','hook']), 0)
})

test('UV interrogations require a discovered hidden mark and count each visitor once across reloads', () => {
  for (const first of pools[0]) for (const second of pools[1]) for (const third of pools[2]) {
    const items = [first, second, third]
    let s = new Session(items)
    for (const [i, deal] of ['cut', 'tip', 'expose'].entries()) {
      s.start()
      s.approach(0)
      s.present()
      s.arrive()
      const marks = s.current.clues.filter(c => c.uv)
      assert.ok(marks.length)
      assert.equal(s.discover(marks[0].id, false, 1, 1.4), false)
      const plain = s.current.clues.find(c => !c.uv)
      assert.ok(s.discover(plain.id, true, 1, 1.4))
      assert.equal(s.truthCount, i)
      const sample = s.file.sites.findIndex(site => site.kind === 'magnet')
      assert.ok(s.test('magnet', sample).hit)
      const claim = s.file.claims.findIndex(c => c.accepts.includes('magnet'))
      assert.ok(s.callOut(claim, 'magnet').correct)
      s.offer()
      s.argue(s.challenge.best)
      s.proceed()
      assert.equal(s.interrogation, null)
      if (i) assert.equal(s.settle(deal), false, 'special deal still locked with physical proof only')
      s.takeBack()
      for (const c of marks) assert.ok(s.discover(c.id, true, 1, 1.4))
      assert.equal(s.truthCount, i + 1)
      assert.equal(s.interrogation, null)
      s.offer()
      assert.ok(s.interrogation.ko && s.interrogation.en)
      assert.equal(s.settle(deal), true)
      assert.equal(s.truthCount, i + 1)
      assert.equal(s.interrogation, null)
      if (i < 2) {
        const saved = readSave(JSON.stringify(s))
        s = new Session(items)
        assert.ok(s.restore(saved))
      } else s.next()
      assert.equal(s.truthCount, i + 1)
    }
  }
})

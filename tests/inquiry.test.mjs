import test from 'node:test'
import assert from 'node:assert/strict'
import { probeLabels } from '../src/ui/inquiry.js'
import { pools } from '../src/game/catalog.js'
import { reactions, testimony } from '../src/game/testimony.js'
import { DEBT, Session } from '../src/game/session.js'

test('physical labels separate colliding targets and preserve the exact contact points', () => {
  for (const [w, h, floor] of [[390, 844, 528], [652, 394, 315], [320, 568, 344]]) {
    for (const points of [
      [{ x: .5, y: .65 }, { x: .5, y: .65 }, { x: .5, y: .65 }],
      [{ x: .518, y: .438 }, { x: .515, y: .713 }, { x: .518, y: .495 }],
      [{ x: .52, y: .70 }, { x: .52, y: .60 }, { x: .57, y: .53 }]
    ]) {
      const labels = probeLabels(points, w, h, floor, 46)
      assert.equal(labels.length, points.length)
      labels.forEach(({ left, top, angle, length }, i) => {
        assert.ok(top + 23 < floor)
        assert.ok(Math.abs(left + Math.cos(angle) * length - points[i].x * w) < 1e-6)
        assert.ok(Math.abs(top + Math.sin(angle) * length - points[i].y * h) < 1e-6)
        for (const p of labels.slice(0, i)) assert.ok(Math.hypot(left - p.left, top - p.top) >= 45.9)
      })
    }
  }
})

test('both languages cover the sites, authentication, bluff, lies and character responses', () => {
  const both = text => {
    assert.match(text.ko, /[가-힣]/)
    assert.match(text.en, /[a-zA-Z]/)
    assert.doesNotMatch(text.en, /[가-힣]/)
  }
  for (const actor of Object.values(reactions)) Object.values(actor).forEach(both)
  for (const c of pools.flat()) {
    const { original, claims, sites } = testimony[c.model]
    both(original.proof)
    both(original.bluff)
    assert.ok(c.clues.some(clue => clue.id === original.id))
    assert.deepEqual(sites.map(x => x.kind).sort(), ['acid', 'magnet', 'original'])
    sites.forEach(site => {
      both(site.name)
      both(site.hint)
      assert.ok(site.x > 0 && site.x < 1 && site.y > 0 && site.y < 1)
    })
    for (const claim of claims) {
      both(claim.words)
      both(claim.reply)
    }
  }
})

test('a genuine test can expire the clock, but the reimbursement still applies once', () => {
  const s = new Session()
  s.start()
  s.approach(0)
  s.present()
  s.arrive()
  s.advance(44)
  const index = s.file.sites.findIndex(site => site.kind === 'original')
  const cash = s.cash
  const loss = s.terms.damage
  assert.ok(s.test('magnet', index).damaged)
  assert.equal(s.phase, 'expired')
  assert.equal(s.test('magnet', index), false)
  s.ultimatum()
  s.ultimatum()
  assert.equal(s.cash, cash - loss)
  assert.equal(s.history.length, 1)
})

test('a single detected lowball still binds a solvent player to the boss', () => {
  const s = new Session(undefined, () => .99)
  for (const choice of ['bluff', 'refuse', 'confront']) {
    s.start()
    s.approach(0)
    s.present()
    s.arrive()
    for (const c of s.current.clues) s.discover(c.id, true, 1, 1.35)
    const index = s.file.claims.findIndex(q => q.accepts.some(k => s.found.has(k)))
    s.callOut(index, s.file.claims[index].accepts.find(k => s.found.has(k)))
    s.offer()
    s.argue(s.challenge.best)
    s.proceed()
    assert.ok(s.settle(choice))
    s.next()
  }
  assert.equal(s.detections, 1)
  assert.equal(s.hostility, 1)
  assert.ok(s.cash > 0)
  assert.ok(s.history.at(-1).cash > DEBT)
  assert.ok(s.secret())
  assert.ok(s.leaveSecret('won'))
  assert.equal(s.ending, 'hook')
})

test('every relic and deal gives Vito a spoken handoff to the brass scale', () => {
  for (const relic of pools[2]) {
    for (const id of ['blind', 'confront', 'contract', 'bluff']) {
      const s = new Session([pools[0][0], pools[1][0], relic], () => .1)
      for (const option of ['buy', 'refuse', id]) {
        s.start()
        s.approach(0)
        s.present()
        s.arrive()
        assert.ok(s.discover(s.file.original.id, true, 1, 1.3))
        s.offer()
        s.argue(0)
        s.proceed()
        assert.ok(s.settle(option))
        s.farewell()
        if (s.current === relic) {
          assert.match(s.line.ko, /저울/)
          assert.match(s.line.en, /scale/)
        }
        s.next()
      }
      assert.equal(s.phase, 'handoff')
      assert.ok(s.secret())
    }
  }
})

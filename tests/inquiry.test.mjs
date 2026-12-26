import test from 'node:test'
import assert from 'node:assert/strict'
import { probeLabels } from '../src/ui/inquiry.js'
import { pools } from '../src/game/catalog.js'
import { reactions, testimony } from '../src/game/testimony.js'
import { Session } from '../src/game/session.js'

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


test('every trace and chemical test can support at least one genuine argument',()=>{
  for (const c of pools.flat()) {
    const s=new Session([c])
    for (const id of [...s.current.clues.map(a=>a.id),'magnet','acid']) {
      assert.ok(s.claims.some(q=>q.accepts.includes(id)),c.model+' / '+id)
    }
    for (const claim of s.claims) for (const lang of ['en','ko']) {
      assert.ok(claim.reply[lang])
      assert.ok(claim.words[lang])
    }
  }
})

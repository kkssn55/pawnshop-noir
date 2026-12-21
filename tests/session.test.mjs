import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, START_CASH } from '../src/game/session.js'
import { cases, endings } from '../src/game/cases.js'

function inspect(game) {
  assert.equal(game.phase, 'arrival')
  assert.equal(game.complete, false)
  game.arrive()
  for (const clue of game.current.clues) {
    assert.equal(game.discover(clue.id, !!clue.uv), true)
  }
  assert.equal(game.complete, true)
  game.offer()
  assert.equal(game.phase, 'offer')
}

test('arrival, UV gates, duplicate evidence, cancelling and a single settlement', () => {
  const game = new Session()
  assert.equal(game.discover('crack', false), false)
  game.arrive()
  game.ask()
  assert.equal(game.line, game.current.story)
  assert.equal(game.discover('unknown', true), false)
  assert.equal(game.discover('serial', false), false)
  assert.equal(game.discover('crack', false), true)
  assert.equal(game.discover('crack', false), false)
  game.offer()
  assert.equal(game.phase, 'inspect')
  assert.equal(game.settle('cut'), false)
  assert.equal(game.cash, START_CASH)
  assert.equal(game.discover('serial', true), true)
  game.ask()
  assert.equal(game.line, game.current.clues[1].story)
  game.offer()
  game.takeBack()
  assert.equal(game.found.size, 2)
  game.offer()
  assert.equal(game.settle('wrong'), false)
  assert.equal(game.settle('cut'), true)
  assert.equal(game.settle('cut'), false)
  assert.equal(game.cash, 1040)
  assert.equal(game.rep, 3)
  game.next()
  game.next()
  assert.equal(game.index, 1)
  assert.equal(game.found.size, 0)
  assert.equal(game.asked, false)
  game.secret()
  assert.notEqual(game.phase, 'secret')
})

test('all 18 routes, branches and secret-deal eligibility', () => {
  const counts = { trust: 0, traitor: 0, bankrupt: 0 }
  for (const a of cases[0].options) for (const b of cases[1].options) for (const c of cases[2].options) {
    const game = new Session()
    for (const choice of [a, b, c]) {
      inspect(game)
      assert.equal(game.settle(choice.id), true)
      assert.equal(game.phase, 'receipt')
      assert.ok(game.rep >= 0 && game.rep <= 5)
      game.next()
    }
    assert.equal(game.cash, START_CASH - a.cost - b.cost - c.cost)
    assert.equal(game.history.length, 3)
    assert.equal(game.phase, 'ending')
    const wasTrusted = b.id === 'refuse' && a.id !== 'refuse'
    const expected = c.id === 'confront' ? (wasTrusted ? 'trust' : 'traitor')
      : (a.id === 'refuse' && b.id !== 'buy' ? 'traitor' : 'bankrupt')
    assert.equal(game.ending, expected, [a.id, b.id, c.id].join(' > '))
    assert.ok(endings[game.ending])
    counts[game.ending]++
    game.secret()
    assert.equal(game.phase, 'secret')
    game.leaveSecret()
    assert.equal(game.phase, 'ending')
    assert.equal(game.ending, expected)
  }
  assert.deepEqual(counts, { trust: 2, traitor: 9, bankrupt: 7 })
})

test('all clue IDs and local normals are usable', () => {
  const seen = new Set()
  for (const stage of cases) {
    assert.ok(stage.clues.length >= 2 && stage.clues.length <= 3)
    assert.ok(stage.clues.some(c => c.uv))
    for (const clue of stage.clues) {
      assert.ok(!seen.has(clue.id))
      assert.ok(Math.abs(Math.hypot(...clue.n) - 1) < 0.001)
      assert.ok(clue.p.every(Number.isFinite))
      for (const field of ['hint', 'title', 'description', 'question', 'story', 'reply']) {
        for (const lang of ['ko', 'en']) assert.ok(clue[field][lang].length)
      }
      seen.add(clue.id)
    }
  }
  assert.equal(seen.size, 8)
})

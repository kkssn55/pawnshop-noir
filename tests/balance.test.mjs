import test from 'node:test'
import assert from 'node:assert/strict'
import { Balance, LIMIT, ROUNDS, WARNING, GOODS } from '../src/game/balance.js'

function deal(random = () => 0) {
  const b = new Balance(random)
  b.talk()
  b.start()
  return b
}
function place(b, id) {
  assert.ok(b.pick(id))
  assert.ok(b.drop(true))
}

test('the boss speaks before the clock starts, then the deal lasts 60 real seconds', () => {
  const b = new Balance()
  b.start()
  assert.equal(b.status, 'brief')
  b.advance(90)
  assert.equal(b.pick('fake_gem'), false)
  b.talk()
  b.advance(99)
  assert.equal(b.remaining, LIMIT)
  b.start()
  b.advance(59.999)
  assert.equal(b.status, 'playing')
  b.advance(0.001)
  assert.equal(b.status, 'timeout')
  assert.equal(b.remaining, 0)
  b.start()
  assert.equal(b.pick('broken_watch'), false)
})

test('caught stealing, holding too long, or removing a fake under observation', () => {
  const b = deal()
  assert.equal(b.pick('unknown'), false)
  assert.equal(b.pick('scrap_iron'), false)
  assert.equal(b.status, 'caught')
  const held = deal()
  held.advance(2.5)
  assert.equal(held.gaze, 'away')
  assert.ok(held.pick('fake_gem'))
  held.advance(5.5)
  assert.equal(held.gaze, 'warning')
  held.advance(WARNING - 0.1)
  assert.ok(held.alertness > 0.9)
  held.advance(0.11)
  assert.equal(held.status, 'caught')
  assert.equal(held.carry, null)
  const takeBack = deal()
  takeBack.advance(3)
  place(takeBack, 'scrap_iron')
  takeBack.advance(7)
  assert.equal(takeBack.undo(), false)
  assert.equal(takeBack.status, 'caught')
})

test('missed drops, cancelling, tilt and removing a piece before the warning ends', () => {
  const b = deal()
  b.advance(3)
  assert.ok(b.angle > 0)
  b.pick('broken_watch')
  assert.equal(b.pick('fake_gem'), false)
  b.cancel()
  assert.equal(b.drop(true), false)
  b.pick('fake_gem')
  assert.equal(b.drop(false), false)
  assert.equal(b.total, 0)
  place(b, 'scrap_iron')
  b.advance(5)
  assert.ok(b.angle < 0)
  assert.equal(b.gaze, 'warning')
  assert.ok(b.undo())
  assert.equal(b.total, 0)
  place(b, 'broken_watch')
  place(b, 'fake_gem')
  assert.equal(b.difference, 0)
  b.advance(0.9)
  assert.ok(b.held > 0)
  assert.ok(b.undo())
  assert.equal(b.held, 0)
  b.advance(2)
  assert.equal(b.status, 'playing')
  assert.equal(b.round, 0)
})

test('every sequence of three targets is solvable using only gaze and relative tilt', () => {
  let played = 0
  for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) {
    const values = [a / 2, b / 3, c / 3]
    const s = deal(() => values.shift() ?? 0)
    assert.deepEqual(s.targets, [3 + a, 5 + b, 8 + c])
    let round = -1, guess = 2
    while (s.status === 'playing') {
      if (round !== s.round) {
        round = s.round
        guess = 2
      }
      if (s.gaze === 'away' && s.lookLeft > 0.3 && s.difference !== 0) {
        if (s.difference < 0) {
          assert.ok(s.undo())
          guess--
        } else place(s, GOODS[guess])
      }
      s.advance(0.42)
    }
    assert.equal(s.status, 'won')
    assert.equal(s.round, ROUNDS - 1)
    assert.equal(s.progress, 1)
    const left = s.remaining
    s.advance(360)
    assert.equal(s.remaining, left)
    assert.equal(s.undo(), false)
    played++
  }
  assert.equal(played, 18)
})

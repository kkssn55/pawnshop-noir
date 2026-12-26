import test from 'node:test'
import assert from 'node:assert/strict'
import { Balance, LIMIT, ROUNDS, WARNING, GOODS, REQUIRED_HOLD } from '../src/game/balance.js'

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
    let watchdog=300
    while (!s.terminal && --watchdog) {
      if (s.status === 'review') { s.advance(4); continue }
      if (s.status === 'haul') { s.collect(); continue }
      if (s.status === 'gift') { s.choose('gift'); continue }
      if (s.status === 'shop') { s.next(); continue }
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

test('cover, stamp, optional purchases and free perk are single use and off the clock', () => {
  const s = deal()
  assert.equal(s.pick('velvet'), false)
  s.advance(3)
  place(s, 'gilt_bar')
  assert.equal(s.bars, 1)
  assert.ok(s.undo())
  assert.equal(s.bars, 2)
  place(s, 'gilt_bar')
  assert.equal(s.seal(), false)
  place(s, 'velvet')
  assert.equal(s.cloth, 0)
  assert.equal(s.cover, 1)
  assert.equal(s.pick('velvet'), false)
  s.advance(1.31)
  assert.ok(s.seal())
  const remaining=s.remaining
  assert.equal(s.status, 'review')
  assert.equal(s.stamp(), true)
  assert.equal(s.receipts.length, 1)
  assert.equal(s.gold, 300+120+35+25)
  assert.equal(s.stamp(), false)
  assert.equal(s.pick('fake_gem'), false)
  assert.equal(s.choose('gift'), false)
  assert.equal(s.collect(), true)
  assert.equal(s.choose('rewind'), false)
  assert.equal(s.buy('rewind'), false)
  assert.equal(s.choose('veil'), true)
  assert.equal(s.choose('gift'), false)
  assert.equal(s.cloth, 1)
  assert.equal(s.buy('alarm'), true)
  assert.equal(s.buy('alarm'), false)
  assert.equal(s.buy('constructor'), false)
  assert.equal(s.gold, 405)
  s.advance(630)
  assert.equal(s.remaining, remaining)
  assert.ok(s.next())
  assert.equal(s.next(), false)
  assert.equal(s.round, 1)
  assert.equal(s.total, 0)
  assert.equal(s.cover, 0)
  s.advance(1.72)
  assert.equal(s.gaze, 'away')
  assert.equal(s.lookDuration, 6.75)
})

test('rescuing a collapse refunds the removed bar and consumes the only rewind', () => {
  const s = deal()
  assert.equal(s.pick('fake_gem'),false)
  assert.equal(s.status,'caught')
  assert.ok(s.rewind())
  assert.equal(s.remaining,LIMIT)
  place(s,'scrap_iron')
  place(s,'gilt_bar')
  s.advance(1.61)
  assert.equal(s.status,'caught')
  assert.equal(s.reason,'collapse')
  assert.equal(s.rewind(),false)
  assert.equal(s.rewinds,0)
  const b = deal()
  b.advance(2.8)
  place(b,'scrap_iron')
  place(b,'gilt_bar')
  b.advance(1.61)
  const left=b.remaining
  assert.ok(b.rewind())
  assert.equal(b.bars,2)
  assert.deepEqual(b.goods,['scrap_iron'])
  assert.ok(b.undo())
  assert.equal(b.remaining,left)
  assert.equal(b.rewind(),false)
})

test('a bought pass covers one mistake and cannot be redeemed twice',()=>{
  const s=deal()
  s.advance(3)
  place(s,'gilt_bar')
  s.advance(3)
  assert.equal(s.status,'review')
  s.advance(4)
  s.collect()
  s.choose('gift')
  assert.ok(s.buy('tip'))
  assert.equal(s.buy('tip'),false)
  assert.ok(s.next())
  assert.equal(s.pick('fake_gem'),false)
  assert.equal(s.status,'playing')
  assert.equal(s.safe,false)
  assert.equal(s.gaze,'away')
  s.advance(4.35)
  assert.equal(s.pick('fake_gem'),false)
  assert.equal(s.status,'caught')
})

test('a photo finish cannot start another deal with an empty clock', () => {
  const s = deal()
  s.advance(3)
  place(s, 'gilt_bar')
  s.advance(.9)
  assert.ok(s.level)
  s.remaining = 1 / 120
  s.held = REQUIRED_HOLD - s.remaining
  s.advance(1)
  assert.equal(s.status, 'review')
  assert.ok(s.stamp())
  assert.ok(s.collect())
  assert.ok(s.choose('veil'))
  assert.ok(s.next())
  assert.equal(s.status, 'timeout')
  assert.equal(s.pick('fake_gem'), false)
})

test('one cloth stays with the pile and returns only when the pan is empty', () => {
  const s = deal()
  s.advance(3)
  s.cloth = 2
  const value = s.award
  place(s, 'fake_gem')
  place(s, 'velvet')
  s.advance(.5)
  place(s, 'broken_watch')
  assert.equal(s.award, value+35)
  assert.equal(s.cover, 2)
  assert.equal(s.pick('velvet'), false)
  assert.equal(s.cloth, 1)
  assert.ok(s.undo())
  assert.equal(s.cover, 1)
  assert.equal(s.cloth, 1)
  assert.ok(s.rewind())
  assert.equal(s.cover, 0)
  assert.equal(s.cloth, 2)
  assert.equal(s.award, value)
  assert.equal(s.undo(), false)
  assert.equal(s.cloth, 2)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { Balance, LIMIT, ROUNDS, WEIGHTS } from '../src/game/balance.js'

test('the weight controls reflect the current capacity', () => {
  const state = new Balance()
  assert.equal(state.canAdjust(10), false)
  state.start()
  assert.equal(state.canAdjust('undo'), false)
  for (const w of [10, 10, 10, 5, 2]) assert.ok(state.adjust(w))
  assert.equal(state.canAdjust(2), false)
  assert.equal(state.adjust(2), false)
  assert.equal(state.adjust(1), true)
  assert.equal(state.canAdjust(1), false)
  assert.equal(state.total, 38)
  assert.equal(state.adjust('clear'), true)
  assert.equal(state.canAdjust(10), true)
})

test('the 60s clock starts on demand and stops permanently at timeout', () => {
  const state = new Balance()
  state.advance(80)
  assert.equal(state.remaining, LIMIT)
  assert.equal(state.adjust(1), false)
  state.start()
  state.advance(59.999)
  assert.equal(state.status, 'playing')
  state.advance(0.001)
  assert.equal(state.status, 'lost')
  assert.equal(state.remaining, 0)
  state.start()
  assert.equal(state.status, 'lost')
  assert.equal(state.adjust(2), false)
})

test('hold resets, weights can be removed, uneven pans have opposite tilt', () => {
  const state = new Balance(() => 0)
  state.start()
  state.advance(1)
  assert.ok(state.angle > 0)
  assert.equal(state.adjust(0), false)
  assert.equal(state.adjust('undo'), false)
  state.adjust(5)
  state.adjust(1)
  assert.equal(state.difference, 0)
  state.advance(1.1)
  assert.ok(state.held > 0)
  state.adjust(2)
  assert.equal(state.held, 0)
  state.advance(1.5)
  assert.ok(state.angle < 0)
  state.adjust('undo')
  assert.equal(state.difference, 0)
  state.adjust('clear')
  assert.equal(state.total, 0)
  assert.equal(state.round, 0)
  state.advance(0)
  state.advance(-1)
  assert.ok(Number.isFinite(state.angle))
})

test('every target range can be solved, without reading the hidden weight', () => {
  for (let n = 0; n < 80; n++) {
    const state = new Balance(() => n / 80)
    state.start()
    for (let round = 0; round < ROUNDS; round++) {
      assert.equal(state.round, round)
      for (const weight of WEIGHTS.slice().reverse()) {
        while (state.difference > 0) {
          assert.equal(state.adjust(weight), true)
          state.advance(0.28)
        }
        if (state.difference === 0) break
        state.adjust('undo')
      }
      assert.equal(state.status, 'playing')
      assert.equal(state.difference, 0)
      state.advance(2.6)
    }
    assert.equal(state.status, 'won')
    const left = state.remaining
    state.advance(90)
    assert.equal(state.remaining, left)
    assert.equal(state.adjust('clear'), false)
  }
})

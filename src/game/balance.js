// The scale measures junk, not currency. Only relative mass and tilt are
// visible to the player. Every parcel can be matched in at most four moves.
export const LIMIT = 60
export const REQUIRED_HOLD = 0.85
export const ROUNDS = 3
export const WARNING = 1.7
export const MASS = { fake_gem: 1, broken_watch: 2, scrap_iron: 4 }
export const GOODS = Object.keys(MASS)

export class Balance {
  constructor(random = Math.random) {
    this.random = random
    this.targets = [3 + Math.floor(random() * 2), 5 + Math.floor(random() * 3), 8 + Math.floor(random() * 3)]
    this.round = 0
    this.remaining = LIMIT
    this.status = 'brief'
    this.goods = []
    this.carry = null
    this.held = 0
    this.angle = 0.18
    this.speed = 0
    this.setGaze('watching', 2.5)
  }

  get target() { return this.targets[this.round] }
  get total() { return this.goods.reduce((sum, item) => sum + MASS[item], 0) }
  get difference() { return this.target - this.total }
  get progress() { return this.held / REQUIRED_HOLD }
  get alertness() {
    if (this.gaze === 'watching') return 1
    if (this.gaze === 'warning') return 1 - 0.28 * this.lookLeft / WARNING
    return 0.72 * (1 - this.lookLeft / this.lookDuration)
  }

  talk() {
    if (this.status === 'brief') this.status = 'ready'
  }

  start() {
    if (this.status === 'ready') this.status = 'playing'
  }

  setGaze(gaze, duration) {
    this.gaze = gaze
    this.lookDuration = this.lookLeft = duration
  }

  turn() {
    if (this.gaze === 'watching') this.setGaze('away', 5.5 + this.random() * 1.7)
    else if (this.gaze === 'away') this.setGaze('warning', WARNING)
    else {
      this.setGaze('watching', 2.1 + this.random() * 1.4)
      if (this.carry) this.catchPlayer()
    }
  }

  catchPlayer() {
    this.status = 'caught'
    this.carry = null
    return false
  }

  pick(id) {
    if (this.status !== 'playing' || this.carry || !GOODS.includes(id) || this.goods.length >= 12) return false
    if (this.gaze === 'watching') return this.catchPlayer()
    this.carry = id
    return true
  }

  cancel() { this.carry = null }

  drop(onDish) {
    if (this.status !== 'playing' || !this.carry) return false
    const piece = this.carry
    this.cancel()
    if (!onDish) return false
    if (this.gaze === 'watching') return this.catchPlayer()
    this.goods.push(piece)
    this.held = 0
    return true
  }

  undo() {
    if (this.status !== 'playing' || this.carry || !this.goods.length) return false
    if (this.gaze === 'watching') return this.catchPlayer()
    this.goods.pop()
    this.held = 0
    return true
  }

  // Real active time, including frames spent dragging. Substeps bound both
  // the damped beam and gaze transitions even when frames are dropped.
  advance(seconds) {
    if (this.status !== 'playing' || !(seconds > 0)) return
    let delta = Math.min(seconds, this.remaining)
    while (delta > 0 && this.status === 'playing') {
      const dt = Math.min(delta, 1 / 120, this.lookLeft)
      const goal = Math.tanh(this.difference / 3.1) * 0.268
      this.speed += (84 * (goal - this.angle) - 11.5 * this.speed) * dt
      this.angle += this.speed * dt
      this.held = !this.carry && !this.difference && Math.abs(this.angle) < 0.014 && Math.abs(this.speed) < 0.069
        ? this.held + dt : 0
      this.remaining -= dt
      this.lookLeft -= dt
      delta -= dt
      if (this.lookLeft <= 1e-8) this.turn()
      if (this.status === 'caught') break
      if (this.held >= REQUIRED_HOLD) {
        if (this.round === ROUNDS - 1) {
          this.status = 'won'
          this.held = REQUIRED_HOLD
          return
        }
        this.round++
        this.held = 0
        this.goods = []
      }
      if (this.remaining <= 1e-8) {
        this.remaining = 0
        this.status = 'timeout'
        this.cancel()
      }
    }
  }
}

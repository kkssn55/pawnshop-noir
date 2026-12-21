export const LIMIT = 60
export const REQUIRED_HOLD = 1.2
export const WEIGHTS = [1, 2, 5, 10]
export const ROUNDS = 3

export class Balance {
  constructor(random = Math.random) {
    this.targets = [6 + Math.floor(random() * 5), 11 + Math.floor(random() * 8), 19 + Math.floor(random() * 10)]
    this.round = 0
    this.remaining = LIMIT
    this.status = 'ready'
    this.weights = []
    this.held = 0
    this.angle = 0.18
    this.speed = 0
  }

  get target() { return this.targets[this.round] }
  get total() { return this.weights.reduce((sum, g) => sum + g, 0) }
  get difference() { return this.target - this.total }
  get progress() { return this.held / REQUIRED_HOLD }

  start() {
    if (this.status === 'ready') this.status = 'playing'
  }

  canAdjust(action) {
    if (this.status !== 'playing') return false
    if (action === 'undo' || action === 'clear') return this.weights.length > 0
    return WEIGHTS.includes(action) && this.total + action <= 38
  }

  adjust(action) {
    if (!this.canAdjust(action)) return false
    if (action === 'undo') this.weights.pop()
    else if (action === 'clear') this.weights.length = 0
    else this.weights.push(action)
    this.held = 0
    return true
  }

  // A damped beam with limited travel. The stopwatch consumes real active
  // time, even on a slow GPU. Small substeps keep the spring stable.
  advance(seconds) {
    if (this.status !== 'playing' || !(seconds > 0)) return
    let delta = Math.min(seconds, this.remaining)
    const imbalance = this.difference
    const goal = Math.tanh(imbalance / 6.2) * 0.275
    while (delta > 0) {
      const dt = Math.min(delta, 1 / 120)
      this.speed += (84 * (goal - this.angle) - 11.5 * this.speed) * dt
      this.angle += this.speed * dt
      this.held = !imbalance && Math.abs(this.angle) < 0.014 && Math.abs(this.speed) < 0.069
        ? this.held + dt : 0
      this.remaining -= dt
      delta -= dt
      if (this.held >= REQUIRED_HOLD) {
        if (this.round === ROUNDS - 1) {
          this.status = 'won'
          this.held = REQUIRED_HOLD
        } else {
          this.round++
          this.held = 0
          this.weights = []
          this.advance(delta)
        }
        return
      }
    }
    if (this.remaining <= 1e-8) {
      this.remaining = 0
      this.status = 'lost'
    }
  }
}

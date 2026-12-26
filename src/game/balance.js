// One minute of live trading. Paperwork, choosing a perk and shopping
// happen between lots, off the clock. G is local to this table, so playing
// the demo again can never pay or duplicate Chapter Zero's dollar debt.
export const LIMIT = 60
export const REQUIRED_HOLD = 1.65
export const ROUNDS = 3
export const WARNING = 1.7
export const REVIEW = 3.36
export const GOODS = ['fake_gem', 'broken_watch', 'scrap_iron']
export const MASS = { fake_gem: 1, broken_watch: 2, scrap_iron: 4, gilt_bar: 3 }
export const INVENTORY = [...GOODS, 'gilt_bar', 'velvet']
export const MARKET = {
  bars: 40, veil: 50, alarm: 75, rewind: 105, polish: 70, tip: 100
}
export const PERKS = ['gift', 'veil', 'alarm']
export const kg = units => (units / 5).toFixed(1) + ' kg'

export const TIP_SECONDS = 1.5

export class Balance {
  constructor(random = Math.random, tipped = false) {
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
    this.gold = 300
    this.age = this.running = 0
    this.landed = []
    this.bars = 2
    this.cloth = 1
    this.rewinds = 1
    this.tipSeconds = tipped ? TIP_SECONDS : 0
    this.grace = this.tipSeconds
    this.extra = 0
    this.safe = false
    this.slips = this.mistakes = 0
    this.overload = this.cover = this.peak = 0
    this.purchases = []
    this.receipts = []
    this.setGaze('watching', 2.5)
  }

  get target() { return this.targets[this.round] }
  get total() { return this.goods.reduce((sum, item) => sum + MASS[item], 0) }
  get difference() { return this.target - this.total }
  get progress() { return Math.min(1, this.held / REQUIRED_HOLD) }
  get level() { return !this.carry && !this.difference && Math.abs(this.angle) < .014 && Math.abs(this.speed) < .069 }
  get closing() { return ['review','haul','gift','shop','won'].includes(this.status) }
  get terminal() { return ['won','caught','timeout'].includes(this.status) }
  get canRewind() { return this.rewinds > 0 && this.remaining > 0 && (this.status === 'caught' ||
    this.status === 'playing' && !this.carry && this.goods.length > 0) }
  get award() { return [120,165,220][this.round] + this.extra + (this.cover ? 35 : 0) + (this.safe ? 55 : 0) }
  get alertness() {
    if (this.gaze === 'watching') return 1
    if (this.gaze === 'warning') return 1 - 0.28 * this.lookLeft / WARNING
    return 0.72 * (1 - this.lookLeft / this.lookDuration)
  }

  change(status) {
    this.status = status
    this.age = 0
    this.cancel()
  }

  talk() {
    if (this.status === 'brief') this.change('ready')
  }

  start() {
    if (this.status === 'ready') this.change('playing')
  }

  setGaze(gaze, duration) {
    this.gaze = gaze
    this.lookDuration = this.lookLeft = duration
  }

  turn() {
    if (this.gaze === 'watching') this.setGaze('away', 5.5 + this.random() * 1.7 + this.grace)
    else if (this.gaze === 'away') this.setGaze('warning', WARNING)
    else {
      this.setGaze('watching', 2.1 + this.random() * 1.4)
      if (this.carry) this.catchPlayer()
    }
  }

  catchPlayer(reason = 'caught') {
    this.reason = reason
    this.slips++
    if (this.safe) {
      this.safe = false
      if (reason === 'collapse') this.returnLast()
      this.overload = 0
      this.setGaze('away', 2.5)
      this.cancel()
    } else this.change('caught')
    return false
  }

  usable(id) {
    if (this.status !== 'playing') return false
    if (id === 'velvet') return this.cloth > 0 && this.goods.length > 0 && !this.cover
    return Object.hasOwn(MASS, id) && this.goods.length < 12 && (id !== 'gilt_bar' || this.bars > 0)
  }

  pick(id) {
    if (this.carry || !this.usable(id)) return false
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
    if (piece === 'velvet') {
      this.cover = this.goods.length
      this.hiddenAt = this.running
      this.cloth--
      return true
    }
    if (piece === 'gilt_bar') this.bars--
    this.goods.push(piece)
    this.landed.push(this.running)
    // Only one cloth pays per lot. Lift the same piece of velvet when
    // slipping another item underneath it, without consuming a second.
    if (this.cover) {
      this.cover = this.goods.length
      this.hiddenAt = this.running
    }
    if (this.difference < 0) this.mistakes++
    this.held = 0
    this.speed -= MASS[piece] * .103
    return true
  }

  returnLast() {
    if (this.goods.pop() === 'gilt_bar') this.bars++
    this.landed.pop()
    if (this.cover && !this.goods.length) {
      this.cloth++
      this.hiddenAt = undefined
    }
    this.cover = Math.min(this.cover, this.goods.length)
    this.held = this.overload = 0
  }

  undo() {
    if (this.status !== 'playing' || this.carry || !this.goods.length) return false
    if (this.gaze === 'watching') return this.catchPlayer()
    this.returnLast()
    return true
  }

  // One rescue at the table. It opens a short distraction, never adds
  // time to the minute, and cannot unseal a paid lot or duplicate stock.
  rewind() {
    if (!this.canRewind) return false
    this.rewinds--
    if (this.status === 'playing' || this.reason === 'collapse') this.returnLast()
    this.change('playing')
    this.setGaze('away', 4.1 + this.grace)
    this.reason = null
    this.runningAtRewind = this.running
    return true
  }

  seal() {
    if (this.status !== 'playing' || !this.level) return false
    this.angle = this.speed = 0
    this.held = REQUIRED_HOLD
    this.change('review')
    this.setGaze('watching', REVIEW)
    return true
  }

  stamp() {
    if (this.status !== 'review') return false
    const prize = this.award + (this.mistakes || this.slips ? 0 : 25)
    this.receipts.push({
      prize, mass: this.target, count: this.goods.length, cover: this.cover, peak: this.peak,
      slips: this.slips, mistakes: this.mistakes, goods: [...this.goods]
    })
    this.gold += prize
    this.change(this.round === ROUNDS - 1 ? 'won' : 'haul')
    return true
  }

  collect() {
    if (this.status !== 'haul') return false
    this.change('gift')
    return true
  }

  apply(id) {
    switch (id) {
      case 'gift': this.gold += 55; break
      case 'bars': this.bars += 2; break
      case 'veil': this.cloth++; break
      case 'alarm': this.grace += 1.25; break
      case 'rewind': this.rewinds++; break
      case 'polish': this.extra += 45; break
      case 'tip': this.safe = true; break
    }
  }

  choose(id) {
    if (this.status !== 'gift' || !PERKS.includes(id)) return false
    this.apply(id)
    this.change('shop')
    return true
  }

  buy(id) {
    if (this.status !== 'shop' || !Object.hasOwn(MARKET, id) || this.purchases.includes(id) ||
        MARKET[id] > this.gold || (id === 'tip' && this.safe)) return false
    this.gold -= MARKET[id]
    this.purchases.push(id)
    this.apply(id)
    return true
  }

  next() {
    if (this.status !== 'shop' || this.round >= ROUNDS - 1) return false
    this.round++
    this.held = this.peak = this.mistakes = this.slips = 0
    this.cover = this.overload = 0
    this.hiddenAt = undefined
    this.goods = []
    this.landed = []
    this.purchases = []
    this.runningAtRewind = undefined
    this.change('playing')
    this.setGaze('watching', 1.72)
    if (this.remaining <= 1e-8) this.change('timeout')
    return true
  }

  // Real active time, including time spent dragging. Substeps bound the
  // damped beam and gaze transitions on slower mobile GPUs.
  advance(seconds) {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return
    if (this.status !== 'playing') {
      this.age += seconds
      if (this.status === 'review' && this.age >= REVIEW) this.stamp()
      return
    }
    let delta = Math.min(seconds, this.remaining)
    while (delta > 0 && this.status === 'playing') {
      const dt = Math.min(delta, 1 / 120, this.lookLeft)
      const goal = Math.tanh(this.difference / 3.1) * 0.268
      this.speed += (84 * (goal - this.angle) - 11.5 * this.speed) * dt
      this.angle += this.speed * dt
      this.peak = Math.max(this.peak, Math.abs(this.angle))
      this.held = this.level ? this.held + dt : 0
      this.overload = this.difference <= -4 ? this.overload + dt : 0
      this.age += dt
      this.running += dt
      this.remaining -= dt
      this.lookLeft -= dt
      delta -= dt
      if (this.lookLeft <= 1e-8) this.turn()
      if (this.status === 'caught') break
      if (this.overload >= 1.6) this.catchPlayer('collapse')
      if (this.held >= REQUIRED_HOLD && this.seal()) return
      if (this.remaining <= 1e-8) {
        this.remaining = 0
        this.change('timeout')
      }
    }
  }
}

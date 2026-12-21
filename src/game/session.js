import { cases } from './cases.js'

export const START_CASH = 1200
export const START_REP = 2

// All economy changes happen once, at the transition from offer to receipt.
export class Session {
  constructor() {
    this.index = 0
    this.cash = START_CASH
    this.rep = START_REP
    this.found = new Set()
    this.phase = 'arrival'
    this.history = []
    this.ending = null
    this.asked = false
    this.topic = this.current
    this.line = this.current.opening
  }

  get current() { return cases[this.index] }
  get complete() { return this.found.size === this.current.clues.length }

  arrive() {
    if (this.phase === 'arrival') this.phase = 'inspect'
  }

  ask() {
    if (this.phase !== 'inspect' || this.asked) return
    this.asked = true
    this.line = this.topic.story
  }

  discover(id, uv) {
    const clue = this.current.clues.find(c => c.id === id)
    if (this.phase !== 'inspect' || !clue || (clue.uv && !uv) || this.found.has(id)) return false
    this.found.add(id)
    this.topic = clue
    this.asked = false
    this.line = clue.reply
    return true
  }

  offer() {
    if (this.phase === 'inspect' && this.complete) this.phase = 'offer'
  }

  takeBack() {
    if (this.phase === 'offer') this.phase = 'inspect'
  }

  settle(id) {
    const choice = this.current.options.find(option => option.id === id)
    if (this.phase !== 'offer' || !choice || !this.complete) return false
    const before = this.rep
    this.cash -= choice.cost
    this.rep = Math.max(0, Math.min(5, this.rep + choice.rep))
    if (this.index === cases.length - 1) {
      if (this.cash <= 0) this.ending = 'bankrupt'
      else if (id === 'confront' && this.rep >= 3) {
        this.rep = Math.min(this.rep + 1, 5)
        this.ending = 'trust'
      } else {
        this.rep = 0
        this.ending = 'traitor'
      }
    }
    this.history.push({ choice, cash: this.cash, rep: this.rep, delta: this.rep - before })
    this.line = choice.reply
    this.phase = 'receipt'
    return true
  }

  next() {
    if (this.phase !== 'receipt') return
    if (this.ending) {
      this.phase = 'ending'
      return
    }
    this.index++
    this.found.clear()
    this.asked = false
    this.topic = this.current
    this.line = this.current.opening
    this.phase = 'arrival'
  }

  secret() {
    if (this.phase === 'ending') this.phase = 'secret'
  }

  leaveSecret() {
    if (this.phase === 'secret') this.phase = 'ending'
  }
}

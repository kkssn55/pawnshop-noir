import { cases } from './cases.js'

export const START_CASH = 1200
export const START_REP = 2
export const DEBT = 1500
export const CHAIN_TIME = 16
export const PRECISION = 0.9
export const INSPECTION_TIME = 60
export const ARGUMENT_FEE = 15
export const INCIDENT_TIME = 8

export function initialLanguage(locale) {
  return /^ko/i.test(locale || '') ? 'ko' : 'en'
}

export class Session {
  constructor(lineup = cases) {
    this.lineup = lineup
    this.index = 0
    this.cash = START_CASH
    this.rep = START_REP
    this.history = []
    this.ending = null
    this.prepare()
    this.phase = 'opening'
  }

  get current() { return this.lineup[this.index] }
  get complete() { return this.found.size === this.current.clues.length }
  get limit() { return INSPECTION_TIME }
  get multiplier() { return this.streak > 2 ? 2 : this.streak === 2 ? 1.5 : 1 }
  get challenge() { return this.current.challenges[this.round] }
  get proof() { return this.found.size > 0 || this.witness }
  get choices() {
    return this.current.options.filter(c => c.id !== 'cut' || (this.proof && !this.rushed))
  }

  prepare() {
    this.found = new Set()
    this.asked = new Set()
    this.phase = 'intro'
    this.topic = this.current
    this.line = this.current.entrance
    this.question = null
    this.patience = this.limit
    this.idle = this.fees = this.streak = this.chain = this.round = 0
    this.rushed = this.witness = this.departing = this.eventSeen = false
    this.incident = this.argumentsWon = 0
    this.lastFind = this.answer = null
  }

  start() {
    if (this.phase === 'opening') this.prepare()
  }

  approach(index) {
    const q = this.current.questions[index]
    if (this.phase !== 'intro' || !q || this.question !== null) return
    this.question = index
    this.line = q[1]
  }

  present() {
    if (this.phase !== 'intro' || this.question === null) return
    this.phase = 'arrival'
    this.line = this.current.opening
  }

  arrive() {
    if (this.phase === 'arrival') this.phase = 'inspect'
  }

  // The clock covers only hands-on inspection. A pending find, notebook
  // page, menu or hidden tab pauses both patience and the precision streak.
  advance(seconds) {
    if (this.phase !== 'inspect' || !(seconds > 0)) return
    if (!this.complete) this.patience = Math.max(0, this.patience - seconds)
    this.idle += seconds
    this.chain = Math.max(0, this.chain - seconds)
    if (!this.chain) this.streak = 0
    this.incident = Math.max(0, this.incident - seconds)
    if (!this.patience) {
      this.phase = 'expired'
      this.rushed = true
      this.fees = this.incident = this.streak = this.chain = 0
    } else if (!this.complete && !this.eventSeen && (this.found.size >= this.current.clues.length - 2 || this.patience <= 35)) {
      this.eventSeen = true
      this.incident = INCIDENT_TIME
    }
  }

  seizeChance() {
    if (this.phase !== 'inspect' || !this.incident) return false
    this.incident = 0
    this.witness = true
    this.fees += 20
    return true
  }

  ask(topic = this.topic) {
    if (this.phase !== 'inspect' || this.asked.has(topic) ||
        (topic !== this.current && !this.found.has(topic.id))) return false
    this.topic = topic
    this.asked.add(topic)
    this.line = topic.story
    return true
  }

  discover(id, uv, facing = 1, zoom = 1) {
    const clue = this.current.clues.find(c => c.id === id)
    if (this.phase !== 'inspect' || !clue || (clue.uv && !uv) || this.found.has(id) ||
        (clue.micro && zoom < 1.12) || facing < 0.67) return false
    this.found.add(id)
    this.topic = clue
    this.line = clue.reply
    this.idle = 0
    const precise = facing >= PRECISION
    this.streak = precise ? this.streak + 1 : 0
    this.chain = precise ? CHAIN_TIME : 0
    const fee = precise ? 10 * this.multiplier : 5
    this.lastFind = { precise, fee, multiplier: this.multiplier }
    this.fees += fee
    return true
  }

  offer() {
    if (this.phase === 'inspect') this.phase = this.challenge ? 'bargain' : 'offer'
  }

  argue(index) {
    if (this.phase !== 'bargain' || this.answer !== null || !this.challenge?.answers[index]) return
    this.answer = index
    if (index === this.challenge.best) {
      this.argumentsWon++
      this.fees += ARGUMENT_FEE
    }
  }

  proceed() {
    if (this.phase !== 'bargain' || this.answer === null) return
    this.answer = null
    this.round++
    if (!this.challenge) this.phase = 'offer'
  }

  takeBack() {
    if (!this.rushed && (this.phase === 'offer' || (this.phase === 'bargain' && this.answer === null))) {
      this.phase = 'inspect'
    }
  }

  ultimatum() {
    if (this.phase !== 'expired') return
    this.phase = 'offer'
    if (this.index === 0) {
      this.settle('refuse')
      this.next()
    }
  }

  // No minimum number of clues is required to reach the ending. A bluff
  // does not earn a bounty and cannot persuade the family on its own.
  quote(choice) {
    const bluff = (choice.id === 'confront' || choice.id === 'refuse') && !this.proof
    const unpaid = choice.id === 'confront' && (this.rep < 3 || this.rushed)
    const income = bluff || unpaid ? 0 : choice.income
    const net = income + this.fees - choice.cost
    return { income, fees: this.fees, net, cash: this.cash + net }
  }

  settle(id) {
    const choice = this.choices.find(option => option.id === id)
    if (!choice || this.phase !== 'offer') return false
    const before = this.rep
    const quote = this.quote(choice)
    this.cash = quote.cash
    const accusation = this.index === 1 && id === 'refuse' && !this.proof
    this.rep = Math.max(0, Math.min(5, this.rep + (accusation ? 0 : choice.rep)))
    if (this.index === this.lineup.length - 1) {
      if (id === 'confront' && (this.rep < 3 || !this.proof)) {
        this.rep = 0
        this.ending = 'traitor'
      } else if (this.cash < DEBT) {
        this.ending = 'bankrupt'
      } else {
        this.rep = Math.min(this.rep + 1, 5)
        this.ending = 'trust'
      }
    }
    this.history.push({ ...quote, choice, rushed: this.rushed, rep: this.rep, delta: this.rep - before,
      model: this.current.model, found: [...this.found], argumentsWon: this.argumentsWon })
    this.line = choice.reply
    this.phase = 'receipt'
    return true
  }

  farewell() {
    if (this.phase !== 'receipt') return
    this.departing = true
    this.line = this.current.farewell[this.history.at(-1).choice.id]
  }

  next() {
    if (this.phase !== 'receipt') return
    if (this.ending) {
      this.cash -= DEBT
      this.phase = 'ending'
      return
    }
    this.index++
    this.prepare()
  }

  secret() {
    if (this.phase === 'ending') this.phase = 'secret'
  }

  leaveSecret() {
    if (this.phase === 'secret') this.phase = 'ending'
  }
}

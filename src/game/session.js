import { cases } from './cases.js'
import { line } from './story.js'
import { reactions, testimony } from './testimony.js'

export const START_CASH = 1200
export const START_REP = 2
export const DEBT = 1500
export const CHAIN_TIME = 16
export const PRECISION = 0.9
export const INSPECTION_TIME = 60
export const ARGUMENT_FEE = 15
export const INCIDENT_TIME = 8
export const MISS_COST = 6
export const INERT_TIME = 4
export const DAMAGE_TIME = 20
export const BONUS_THRESHOLD = 30
const clamp = (x, low, high) => Math.max(low, Math.min(high, x))

// Values are in whole dollars. The broker covers any damage, even if
// returning the item. A successful lie buys the real part for scrap.
const terms = {
  luca: { prices: [210, 180, 160], damage: 90, resale: 280, part: 310, low: 30, odds: 69 },
  mara: { prices: [140, 85, 60], damage: 70, resale: 95, part: 380, low: 40, odds: 50 },
  vito: { prices: [640, 420, 260], damage: 180, resale: 750, part: 750, low: 125, odds: 32 }
}

export function initialLanguage(locale) {
  return /^ko/i.test(locale || '') ? 'ko' : 'en'
}

export class Session {
  constructor(lineup = cases, random = Math.random) {
    this.lineup = lineup
    this.random = random
    this.index = 0
    this.cash = START_CASH
    this.rep = START_REP
    this.history = []
    this.exposed = this.hostility = 0
    this.settlement = this.ending = this.scaleResult = null
    this.prepare()
    this.phase = 'opening'
  }

  get current() { return this.lineup[this.index] }
  get terms() { return terms[this.current.character] }
  get file() { return testimony[this.current.model] }
  get voice() { return reactions[this.current.character] }
  get complete() { return this.found.size === this.current.clues.length }
  get limit() { return INSPECTION_TIME }
  get multiplier() { return this.streak > 2 ? 2 : this.streak === 2 ? 1.5 : 1 }
  get comboReward() {
    if (this.streak < 2 || !this.chain || this.patience < BONUS_THRESHOLD || this.bonus) return 0
    return Math.min(200, 50 * this.streak)
  }
  get price() { return this.terms.prices[this.called.size - 1] ?? this.current.ask }
  get proof() { return this.called.size > 0 }
  get authentic() { return this.found.has(this.file.original.id) }
  get canBluff() { return this.authentic && !this.damage && !this.rushed }
  get value() { return this.terms.resale - this.damage }
  get detections() { return this.exposed + Number(this.scaleResult === 'caught') }
  get discoveries() { return this.history.reduce((n, h) => n + h.found.length + h.tests.length, 0) }
  get bluffChance() {
    return clamp(this.terms.odds + (this.rep - 2) * 5 + this.called.size * 6 +
      (this.witness ? 7 : 0) - this.hostility * 13 - this.misses * 5, 12, 90)
  }

  // One last question per visitor, chosen from that item's original
  // negotiations. Its answer can earn a fee, never a price concession.
  get challenge() {
    if (this.round) return null
    const list = this.current.challenges
    return list[(this.challengeIndex ?? 0) % list.length]
  }

  get choices() {
    const options = this.current.options.filter(c => c.id !== 'cut' || (this.proof && !this.rushed))
    if (this.canBluff) options.push({
      id: 'bluff', title: line('진품을 가짜로 몰기', 'Bluff lowball'),
      cost: this.terms.low, income: this.terms.part, rep: 0, reply: this.voice.bluff
    })
    if (this.index === 2) options.push({
      id: 'contract', title: line('비토의 계약에 서명', 'Sign Vito’s contract'),
      cost: 0, income: 0, rep: -1,
      reply: line('모자란 돈은 내가 대지. 대신 오늘부터 자네 손은 내 거야.',
        'I’ll cover the shortfall. Your hands work for me now.')
    })
    return options
  }

  prepare() {
    this.found = new Set()
    this.asked = new Set()
    this.called = new Map()
    this.tests = new Set()
    this.attempts = new Set()
    this.damage = this.misses = this.bonus = 0
    this.lastCall = this.lastTest = this.challengeIndex = null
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

  // The clock only covers hands-on work. Reading a record, selecting a
  // contradiction or discussing an offer pauses it. Even a full notebook
  // is not a price concession and doesn't stop the customer leaving.
  advance(seconds) {
    if (this.phase !== 'inspect' || !(seconds > 0)) return
    this.patience = Math.max(0, this.patience - seconds)
    this.idle += seconds
    this.chain = Math.max(0, this.chain - seconds)
    if (!this.chain) this.streak = 0
    this.incident = Math.max(0, this.incident - seconds)
    if (!this.patience) {
      this.phase = 'expired'
      this.rushed = true
      this.fees = this.bonus = this.incident = this.streak = this.chain = 0
    } else if (!this.eventSeen && (this.found.size >= this.current.clues.length - 2 || this.patience <= 35)) {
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

  record(precise) {
    this.idle = 0
    this.streak = precise ? this.streak + 1 : 0
    this.chain = precise ? CHAIN_TIME : 0
    const fee = precise ? 10 * this.multiplier : 5
    this.lastFind = { precise, fee, multiplier: this.multiplier }
    this.fees += fee
  }

  discover(id, uv, facing = 1, zoom = 1) {
    const clue = this.current.clues.find(c => c.id === id)
    if (this.phase !== 'inspect' || !clue || (clue.uv && !uv) || this.found.has(id) ||
        (clue.micro && zoom < 1.12) || facing < 0.67) return false
    this.found.add(id)
    this.topic = clue
    this.line = clue.reply
    this.record(facing >= PRECISION)
    return true
  }

  penalize(seconds) {
    this.streak = this.chain = 0
    this.advance(seconds)
    this.idle = 0
  }

  canTest(tool, index) {
    const site = this.file.sites[index]
    return this.phase === 'inspect' && !!site && ['magnet', 'acid'].includes(tool) &&
      !this.attempts.has(tool + index) && !this.tests.has(site.kind) &&
      !(this.damage && site.kind === 'original')
  }

  test(tool, index) {
    if (!this.canTest(tool, index)) return false
    this.attempts.add(tool + index)
    const site = this.file.sites[index]
    const hit = site.kind === tool
    const damaged = site.kind === 'original'
    if (hit) {
      this.tests.add(tool)
      this.record(true)
    } else {
      if (damaged) {
        this.damage = this.terms.damage
        this.line = this.voice.damage
      }
      this.penalize(damaged ? DAMAGE_TIME : INERT_TIME)
    }
    return this.lastTest = { site, index, tool, hit, damaged }
  }

  callOut(index, evidence) {
    const claim = this.file.claims[index]
    if (this.phase !== 'inspect' || !claim || this.called.has(index) ||
        (!this.found.has(evidence) && !this.tests.has(evidence))) return false
    const correct = claim.accepts.includes(evidence)
    const before = this.price
    let bonus = 0
    if (correct) {
      this.called.set(index, evidence)
      this.line = claim.reply
      this.idle = 0
      if (this.comboReward) {
        bonus = this.bonus = this.comboReward
        this.fees += bonus
      }
    } else {
      this.line = this.voice.miss
      this.misses++
      this.rep = Math.max(0, this.rep - 1)
      this.penalize(MISS_COST)
    }
    return this.lastCall = { correct, before, after: this.price, bonus }
  }

  offer() {
    if (this.phase !== 'inspect') return
    this.challengeIndex ??= this.witness ? this.current.challenges.length - 1 : (this.question + this.called.size)
    this.phase = this.challenge ? 'bargain' : 'offer'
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
    this.phase = 'offer'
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

  // Preview both sides of a lowball without consuming a random draw. The
  // owner lends exactly the missing amount when the contract is signed.
  quote(choice, caught = false) {
    const { id } = choice
    const noBounty = (id === 'confront' || id === 'refuse') && !this.proof
    const unpaid = id === 'confront' && (this.rep < 3 || this.rushed)
    const income = caught || noBounty || unpaid ? 0 : choice.income
    const cost = caught ? 0 : id === 'cut' || id === 'blind' ? this.price : choice.cost
    const proceeds = income + this.fees - cost - this.damage
    const advance = id === 'contract' ? Math.max(0, DEBT - this.cash - proceeds) : 0
    const net = proceeds + advance
    return { cost, income, advance, fees: this.fees, damage: this.damage, bonus: this.bonus, net, cash: this.cash + net }
  }

  settle(id) {
    const choice = this.choices.find(option => option.id === id)
    if (!choice || this.phase !== 'offer') return false
    const before = this.rep
    const caught = id === 'bluff' && this.random() * 100 >= this.bluffChance
    const quote = this.quote(choice, caught)
    this.cash = quote.cash
    if (caught) {
      this.exposed++
      this.hostility++
    }
    const unsupported = this.index === 1 && id === 'refuse' && !this.proof
    const change = caught ? -2 : unsupported ? 0 : choice.rep
    this.rep = clamp(this.rep + change, 0, 5)
    if (this.index === this.lineup.length - 1) {
      const failed = id === 'confront' && !this.proof
      if (this.cash < DEBT || failed || this.exposed >= 2) this.settlement = 'marked'
      else if (this.hostility || id === 'contract' || id === 'blind' || (id === 'confront' && !quote.income)) this.settlement = 'hook'
      else this.settlement = 'clean'
      if (failed) this.rep = 0
      if (this.settlement === 'clean') this.rep = Math.min(this.rep + 1, 5)
    }
    this.history.push({ ...quote, choice, caught, rushed: this.rushed, rep: this.rep, delta: this.rep - before,
      model: this.current.model, found: [...this.found], tests: [...this.tests], called: [...this.called], argumentsWon: this.argumentsWon })
    this.line = caught ? this.voice.caught : choice.reply
    this.phase = 'receipt'
    return true
  }

  farewell() {
    if (this.phase !== 'receipt') return
    this.departing = true
    const last = this.history.at(-1)
    this.line = this.current.farewell[last.choice.id] || this.voice.exit
  }

  next() {
    if (this.phase !== 'receipt') return
    if (this.settlement) {
      this.cash -= DEBT
      this.phase = 'handoff'
      return
    }
    this.index++
    this.prepare()
  }

  secret(practice = false) {
    if (this.phase !== (practice ? 'opening' : 'handoff')) return false
    this.practice = practice
    this.phase = 'secret'
    return true
  }

  leaveSecret(result) {
    if (this.phase !== 'secret' || this.practice) return false
    this.scaleResult = result
    this.ending = this.settlement
    if (result === 'caught') {
      this.rep = Math.max(0, this.rep - 1)
      this.ending = 'marked'
    }
    this.phase = 'ending'
    return true
  }
}

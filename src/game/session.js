import { cases } from './cases.js'
import { stance, validChoice } from './routes.js'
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

export const WITNESS_FEE = 60
export const RUTHLESS_SURCHARGE = 120
export const GOODWILL_TIME = 8
export const SAVE_VERSION = 1

// Resolve both a live receipt and the pre-scale checkpoint from the same facts.
// The receipt is denominated before repayment, even if the drawer is already open.
function settlementFor(id, cash, proof, income, exposed, hostility) {
  const accusation = id === 'confront' || id === 'expose'
  if (cash < DEBT || (accusation && !proof) || exposed >= 2) return 'marked'
  if (hostility || id === 'contract' || id === 'blind' || (accusation && !income)) return 'hook'
  return 'clean'
}

// What the second and third visitor have heard about the counter. The text
// depends on the deals made so far, the first of two diamonds.
const echoes = {
  1: {
    honest: line('루카가 그러더군. 여기선 값을 제대로 쳐준다고. 그래서 왔어.',
      'Luca said this counter pays a fair price. That’s why I came.'),
    ruthless: line('루카를 문전박대했다며? 나한텐 그러지 마.',
      'I heard you turned Luca away. Don’t try that on me.')
  },
  2: {
    honest: line('마라와 루카가 네 얘기를 하더군. 정직한 전당포가 있다고. 그러니 이번엔 나도 정직하게 가지.',
      'Mara and Luca talk about you. The honest pawnbroker. So tonight I’ll be honest too.'),
    mixed: line('골목마다 소문이 달라. 정직하다는 놈도, 칼날 같다는 놈도 있어. 어느 쪽인지 오늘 밤 보지.',
      'Every alley tells it differently. Honest, they say. Ruthless, they say. Tonight I see which.'),
    ruthless: line('후려치고 내쫓는 전당포라는 소문이 내 귀까지 왔어. 이 가게 문 닫게 만드는 건 어렵지 않지.',
      'Word is you squeeze people and throw them out. Closing this shop would not be hard.')
  }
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
  get limit() { return INSPECTION_TIME + this.goodwill * GOODWILL_TIME }
  get multiplier() { return this.streak > 2 ? 2 : this.streak === 2 ? 1.5 : 1 }
  get comboReward() {
    if (this.streak < 2 || !this.chain || this.patience < BONUS_THRESHOLD || this.bonus) return 0
    return Math.min(200, 50 * this.streak)
  }
  get price() { return this.terms.prices[this.called.size - 1] ?? this.current.ask }
  get proof() { return this.called.size > 0 }
  // UV is earned by locating a hidden mark, never by switching the lamp.
  // A receipt already contains this visitor, so don't count the same mark twice.
  get uvLead() { return this.current.clues.find(c => c.uv && this.found.has(c.id)) }
  // A lead moves the lens, never the case file. The player must find the
  // glint and decide which claim it contradicts. All nine lots offer one.
  get uvTarget() {
    return this.current.clues.find(c => c.uv && !this.found.has(c.id) &&
      this.file.claims.some((q, i) => !this.called.has(i) && q.accepts.includes(c.id)))
  }
  get truthCount() {
    const past = this.history.filter((h, i) => this.lineup[i].clues.some(c => c.uv && h.found.includes(c.id)))
    return past.length + Number(this.history.length === this.index && !!this.uvLead)
  }
  get interrogation() {
    if (this.phase !== 'offer' || !this.uvLead || this.rushed) return null
    if (this.index === 0) return line(
      '“마라가 그걸 지우랬어. 수리비만 빼고 사 줘. 다음 손님한텐 내가 얘기해 놓을게.”',
      '“Mara told me to wipe that off. Deduct the repairs, buy it, and I’ll put in a good word.”')
    if (this.index === 1) return this.stances[0] === 'honest'
      ? this.proof
        ? line('“신고하면 백 달러라지? 날 보내 주면 자정에 창을 두드려 줄게. 주인이 한눈파는 그때가 기회야.”',
          '“A hundred for reporting me, right? Let me go. At midnight I’ll tap the window and draw his eye.”')
        : line('“루카가 사람 보는 눈은 있네. 내 거짓말 하나만 짚으면 자정에 올 손님 얘길 해 주지.”',
          '“Luca picked a good one. Catch me in a lie and I’ll tell you who’s coming at midnight.”')
      : line('“루카한테 한 짓을 듣고도 내가 증언해 줄 것 같아? 자정에 올 놈한테 직접 물어봐.”',
        '“I heard what you did to Luca. Want a witness? Ask the man who comes at midnight.”')
    return this.honesty === 2
      ? this.proof
        ? line('“루카, 마라, 그리고 나. 세 이름이 다 적혀 있지. 내 장부를 가져가도 사본은 못 읽을 거야.”',
          '“Luca, Mara, and me. All three names are there. Take my ledger. You’ll never read the carbon copy.”')
        : line('“루카에 마라까지… 둘이 같은 말을 한다고? 내 장부를 열려면 내 거짓말까지 증명해야 할 거야.”',
          '“Luca and Mara told the same story? You’ll have to catch me in a lie, too, to open my ledger.”')
      : line('“그 흔적 하나로 내 장부를 열겠다고? 자네 편에 설 증인 둘은 데려왔어야지.”',
        '“One little mark and you want my books? You should have brought two witnesses.”')
  }
  get authentic() { return this.found.has(this.file.original.id) }
  get canBluff() { return this.authentic && !this.damage && !this.rushed }
  get value() { return this.terms.resale - this.damage }
  get stances() { return this.history.map((h, i) => stance(i, h.choice.id)) }
  get honesty() { return this.stances.filter(x => x === 'honest').length }
  get ruthless() { return this.stances.filter(x => x === 'ruthless').length }
  // Trust earned from earlier visitors: extra hands-on time, extra fee for a confrontation.
  get goodwillForNext() { return clamp(this.honesty - this.ruthless, -1, 1) }
  get goodwill() { return this.index ? this.goodwillForNext : 0 }
  get allies() { return this.honesty }
  get informant() { return this.history.some(h => h.choice.id === 'tip') }
  get surcharge() { return this.index === 2 && this.ruthless >= 2 ? RUTHLESS_SURCHARGE : 0 }
  get echo() {
    const table = echoes[this.index]
    if (!table || !this.history.length || this.history.some(h => h.choice.id === 'legacy')) return null
    if (this.index === 1) return table[this.stances[0] === 'honest' ? 'honest' : 'ruthless']
    return table[this.honesty === 2 ? 'honest' : this.ruthless === 2 ? 'ruthless' : 'mixed']
  }
  get cluesComplete() { return this.history.length === this.lineup.length &&
    this.history.every((h, i) => h.found.length === this.lineup[i].clues.length) }
  get linkedCase() {
    return this.truthCount === 3 && this.informant && this.history[2]?.choice.id === 'expose' &&
      this.history.every(h => h.called?.length > 0)
  }
  get scaleStakes() {
    if (!this.settlement) return 'practice'
    if (this.settlement !== 'clean') return this.settlement
    return this.truthful ? 'ledger' : 'clean'
  }
  get truthful() {
    return this.honesty === this.lineup.length && !this.exposed && (this.cluesComplete || this.linkedCase)
  }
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
    if (this.index === 1 && this.stances[0] === 'honest' && this.uvLead && this.proof && !this.rushed) {
      options.push({
        id: 'tip', title: line('신고 대신 제보 받기', 'Trade the bounty for a tip'),
        // Turning her in pays cash. Protecting her buys time and testimony.
        cost: 0, income: 0, rep: 1,
        reply: line('비토가 오면 이 쪽지부터 봐. 저울을 꺼내면 내가 유리창을 두드릴게.',
          'Read this note before Vito comes. When the scales come out, I’ll knock on the window.')
      })
    }
    if (this.index === 2 && this.honesty === 2 && this.uvLead && this.proof && !this.rushed && this.rep >= 3) {
      options.push({
        id: 'expose', title: line('두 증인과 함께 장부 요구', 'Demand the ledger with both witnesses'),
        cost: 0, income: 210, rep: 1,
        reply: line('루카에 마라까지 입을 열었다고? 좋아, 오늘 밤 장부는 자네가 덮어.',
          'Luca and Mara both talked? Fine. Tonight you close the ledger.')
      })
    }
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
    this.line = this.echo ? line(this.echo.ko + ' ' + this.current.entrance.ko, this.echo.en + ' ' + this.current.entrance.en) : this.current.entrance
    this.question = null
    this.patience = this.limit
    this.idle = this.fees = this.streak = this.chain = this.round = 0
    const tipped = this.index === 2 && this.informant
    this.rushed = this.departing = false
    this.witness = this.eventSeen = tipped
    this.incident = this.argumentsWon = 0
    this.lastFind = this.answer = null
  }

  start() {
    if (this.phase !== 'opening') return
    if (this.settlement) this.phase = 'handoff'
    else this.prepare()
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
    const accusation = id === 'confront' || id === 'expose'
    const noBounty = (accusation || id === 'refuse') && !this.proof
    const unpaid = accusation && (this.rep < 3 || this.rushed)
    const witnesses = accusation ? WITNESS_FEE * this.allies : 0
    const income = caught || noBounty || unpaid ? 0 : choice.income + witnesses
    const cost = caught ? 0 : id === 'cut' ? this.price : id === 'blind' ? this.price + this.surcharge : choice.cost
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
      const accusation = id === 'confront' || id === 'expose'
      const failed = accusation && !this.proof
      this.settlement = settlementFor(id, this.cash, this.proof, quote.income, this.exposed, this.hostility)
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
    this.ending = result === 'won' ? this.scaleStakes : this.settlement
    if (result === 'caught') {
      this.rep = Math.max(0, this.rep - 1)
      this.ending = 'marked'
    }
    this.phase = 'ending'
    return true
  }

  // Save at every receipt, including the final one. Pre-scale checkpoints
  // always carry the already settled cash balance. A pre-v1 save has
  // no stances, flags or version; every missing value falls back to safe defaults.
  toJSON() {
    const nextIndex = clamp(this.history.length || this.index, 0, this.lineup.length - 1)
    return {
      v: SAVE_VERSION, lots: this.lineup.map(c => c.model), index: nextIndex, rep: this.rep,
      cash: this.settlement ? this.history.at(-1).cash - DEBT : this.cash,
      ...(this.settlement && { drawer: true }),
      exposed: this.exposed, hostility: this.hostility,
      history: this.history.map(h => ({ ...h, choice: { id: h.choice.id } }))
    }
  }

  restore(data) {
    const count = this.lineup.length
    const ok = data && typeof data === 'object' && Array.isArray(data.lots) && data.lots.length === count &&
      data.lots.every((m, i) => m === this.lineup[i].model)
    if (!ok || (data.v !== undefined && data.v !== SAVE_VERSION)) return false
    const number = (x, fallback) => Number.isFinite(x) ? x : fallback
    const legacyNoHistory = data.v === undefined && data.history === undefined
    const target = clamp(Math.floor(number(data.index, Array.isArray(data.history) ? data.history.length : 0)), 0, count - 1)
    const history = legacyNoHistory
      ? Array.from({ length: target }, (_, i) => ({ choice: { id: 'legacy' }, model: this.lineup[i].model, found: [], tests: [], net: 0 }))
      : data.history
    const drawer = data.drawer === true
    if (drawer && (data.v !== SAVE_VERSION || target !== count - 1)) return false
    if (!Array.isArray(history) || history.length !== target + Number(drawer) || history.some((h, i) =>
      !validChoice(i, h?.choice?.id) || h.model !== this.lineup[i].model ||
      !Array.isArray(h.found) || !Array.isArray(h.tests) ||
      (h.called !== undefined && (!Array.isArray(h.called) || h.called.some(pair => {
        if (!Array.isArray(pair) || pair.length !== 2 || !Number.isInteger(pair[0])) return true
        const claim = testimony[h.model].claims[pair[0]]
        return !claim?.accepts.includes(pair[1]) || ![...h.found, ...h.tests].includes(pair[1])
      }))) ||
      h.tests.length !== new Set(h.tests).size || h.tests.some(id => id !== 'magnet' && id !== 'acid') ||
      h.found.length !== new Set(h.found).size ||
      h.found.some(id => !this.lineup[i].clues.some(c => c.id === id)))) return false
    const last = history.at(-1)
    if (drawer && (!Number.isFinite(last.cash) || data.cash !== last.cash - DEBT ||
        !Number.isFinite(last.income) || !Array.isArray(last.called))) return false
    this.index = target
    this.history = history
    this.cash = number(data.cash, START_CASH)
    this.rep = clamp(number(data.rep, START_REP), 0, 5)
    this.exposed = Math.max(0, number(data.exposed, 0))
    this.hostility = Math.max(0, number(data.hostility, 0))
    this.settlement = drawer
      ? settlementFor(last.choice.id, last.cash, last.called.length, last.income, this.exposed, this.hostility)
      : null
    this.ending = this.scaleResult = null
    this.prepare()
    this.phase = 'opening'
    return true
  }
}

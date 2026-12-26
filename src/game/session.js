import { cross, crossroads, WINDOW } from './witness.js'
import { cases } from './cases.js'
import { line } from './story.js'
import { reactions, testimony } from './testimony.js'
import { INK, LIMIT, cap, SEAL_CUT, LAST_CALL, WRONG_PRINT, night, callback } from './ledger.js'
import { terms, quote, tradeOptions, reply, DEBT, outcome } from './deals.js'

export { DEBT }
export const START_CASH = 1200
export const START_REP = 2
export const CHAIN_TIME = 16
export const PRECISION = .945
export const INSPECTION_TIME = 60
export const INCIDENT_TIME = 8
export const INERT_TIME = 4
export const DAMAGE_TIME = 20
export const BONUS_THRESHOLD = 30
export const ZOOM = 1.14
const clamp = (x, low, high) => Math.max(low, Math.min(high, x))
const fromPrint = Symbol('developed')

export function angleFor(clue) {
  return clue.id===INK ? .93 : clue.micro ? .9 : clue.uv ? .86 : .81
}
export function inFocus(clue,facing,zoom) {
  return Number.isFinite(facing) && facing>=angleFor(clue) && (!clue.micro || zoom>=ZOOM)
}
export function initialLanguage(locale) {
  return /^ko/i.test(locale || '') ? 'ko' : 'en'
}

export class Session {
  constructor(lineup=cases, random=Math.random) {
    this.lineup = night(lineup, random)
    this.random = random
    this.index = 0
    this.cash = START_CASH
    this.rep = START_REP
    this.history = []
    this.checkpoints = []
    this.bluffDraws = []
    this.lifeline = null
    this.heat = this.suspicion = this.dirty = this.exposed = 0
    this.bound = false
    this.settlement = this.ending = this.resolution = null
    this.prepare()
    this.phase = 'opening'
  }

  get current() { return this.lineup[this.index] }
  get terms() { return terms[this.current.character] }
  get file() { return testimony[this.current.model] }
  get claims() { return [...this.file.claims,this.current.warrant.claim] }
  get voice() { return reactions[this.current.character] }
  get complete() { return this.found.size === this.current.clues.length }
  get limit() { return INSPECTION_TIME }
  get multiplier() { return this.streak > 2 ? 2 : this.streak === 2 ? 1.5 : 1 }
  get comboReward() {
    if (this.streak < 2 || !this.chain || this.patience < BONUS_THRESHOLD || this.bonus || !this.found.size) return 0
    return Math.min(200, 50 * this.streak)
  }
  get price() {
    const n = this.called.size - Number(this.shown)
    const base = this.terms.prices[n-1] ?? this.current.ask
    return base - Number(this.shown)*SEAL_CUT - this.reinforced*10
  }
  get shown() { return this.called.has(3) }
  get admissions() { return this.history.filter(row=>row.told).length }
  get showdown() { return !!this.settlement && this.admissions>=2 }
  get proof() { return this.called.size > 0 }
  get numbered() { return this.found.has(INK) }
  get authentic() { return this.found.has(this.file.original.id) && !this.damage }
  get canBluff() { return this.authentic && !this.rushed }
  get value() { return this.terms.resale + (this.authentic ? this.terms.premium : 0) }
  get detections() { return this.exposed + this.history.filter(r=>r.falseTip).length }
  get discoveries() { return this.history.reduce((n,h)=>n+h.found.length+h.tests.length,0) }
  get bluffChance() {
    return clamp(this.terms.odds + (this.rep - 2) * 5 + this.called.size * 6 +
      (this.witness ? 7 : 0) - this.suspicion * 9 - this.misses * 5, 12, 90)
  }
  get options() { return tradeOptions(this) }
  get choices() { return this.options.filter(o=>!o.locked) }
  get evidence() { return [...this.found,...this.tests] }
  get canResume() { return !this.rushed && !this.used.size }
  get canArgue() { return !this.rushed && this.misses<2 && this.evidence.some(id=>!this.used.has(id)) }

  // Only completed shifts can branch from the ledger. Record the till at
  // the door, before the first question. No models, mutable clue sets or
  // DOM nodes are retained. The hush-money route edits earlier prints, so
  // each checkpoint owns its receipt flags. Nested facts never change.
  remember(at) {
    const {index,cash,rep,heat,suspicion,dirty,exposed,bound,lifeline,settlement} = this
    this.checkpoints[at] = {index,cash,rep,heat,suspicion,dirty,exposed,bound,lifeline,settlement,
      history:this.history.map(row=>({...row}))}
  }

  rewind(at) {
    if (this.phase!=='ending' || !Number.isInteger(at) || !this.checkpoints[at]) return false
    const saved=this.checkpoints[at]
    Object.assign(this,saved,{history:saved.history.map(row=>({...row})),ending:null,resolution:null,fork:null})
    this.checkpoints.length=at
    if (at===this.lineup.length) this.ring()
    else this.prepare()
    return true
  }

  prepare() {
    this.remember(this.index)
    this.used = new Set()
    this.reinforced = 0
    this.told = false
    this.found = new Set()
    this.asked = new Set()
    this.called = new Map()
    this.tests = new Set()
    this.attempts = new Set()
    this.damage = this.misses = this.bonus = 0
    this.lastCall = this.lastTest = null
    this.phase = 'intro'
    this.topic = this.current
    this.echo = this.index ? callback(this.history.at(-1),this.index) : null
    this.line = this.current.entrance
    this.question = null
    this.patience = this.limit
    this.idle = this.fees = this.streak = this.chain = 0
    this.rushed = this.witness = this.departing = this.eventSeen = false
    this.incident = 0
    this.lastFind = this.rubbing = null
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
      this.rubbing = null
      this.fees = this.bonus = this.incident = this.streak = this.chain = 0
    } else if (!this.eventSeen && (this.found.size >= this.current.clues.length - 2 || this.patience <= 35)) {
      this.eventSeen = true
      this.incident = INCIDENT_TIME
    }
  }

  seizeChance() {
    if (this.phase !== 'inspect' || this.rubbing || !this.incident) return false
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

  // Only a rubbing made under the right light can record a serial. The
  // examination clock keeps ticking while the player works the paper.
  startPrint(uv, facing, zoom) {
    if (this.phase!=='inspect' || this.rubbing || this.numbered || !uv ||
        !inFocus(this.current.clues.at(-1), facing, zoom)) return false
    this.rubbing = { facing, zoom, developed:false }
    return true
  }

  readPrint(digits) {
    if (this.phase!=='inspect' || !this.rubbing?.developed) return false
    if (digits !== this.current.warrant.ink) {
      this.penalize(WRONG_PRINT)
      return false
    }
    const {facing, zoom} = this.rubbing
    this.rubbing = null
    return this.discover(INK,true,facing,zoom,fromPrint)
  }

  discover(id, uv, facing=1, zoom=1, source) {
    const clue = this.current.clues.find(c => c.id === id)
    if (this.phase !== 'inspect' || this.rubbing || !clue || !!clue.uv !== !!uv || this.found.has(id) ||
        id===INK && source!==fromPrint || !inFocus(clue,facing,zoom)) return false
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
    return this.phase === 'inspect' && !this.rubbing && !!site && ['magnet', 'acid'].includes(tool) &&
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

  offer() {
    if (this.phase!=='inspect' || this.rubbing) return false
    this.phase = 'bargain'
    return true
  }

  canPress(index) {
    return !!this.claims[index]?.accepts.some(id=>this.evidence.includes(id) && !this.used.has(id)) && this.canArgue
  }

  callOut(index, evidence) {
    if (this.phase!=='bargain' || !Number.isInteger(index) || !this.canPress(index) ||
        this.used.has(evidence) || !this.evidence.includes(evidence)) return false
    const claim = this.claims[index]
    const correct = claim.accepts.includes(evidence)
    const second = this.called.has(index)
    const before = this.price
    const previous = this.suspicion
    this.used.add(evidence)
    let bonus = 0
    if (correct) {
      if (second) this.reinforced++
      else this.called.set(index,evidence)
      this.line = second ? line('그것까지 봤나. 10달러 더 빼. 이제 그만 덮어.', 'That too? Knock off another ten. Close the book.') : claim.reply
      if (!this.told && index===this.current.warrant.sensitive) {
        this.told = true
        this.suspicion = cap(this.suspicion+1)
      }
      if (this.comboReward) {
        bonus = this.bonus = this.comboReward
        this.fees += bonus
      }
    } else {
      this.line = this.voice.miss
      this.misses++
      this.streak = this.chain = 0
      this.rep = Math.max(0,this.rep-1)
    }
    this.phase = 'reply'
    return this.lastCall = { correct, before, after:this.price, bonus, second, index, evidence, risk:this.suspicion-previous }
  }

  returnToTable() {
    if (!['reply','offer'].includes(this.phase) || this.rushed) return false
    this.phase = 'bargain'
    return true
  }

  proceed() {
    if (this.phase!=='bargain' && this.phase!=='reply') return false
    this.phase = 'offer'
    return true
  }

  takeBack() {
    if (!this.canResume || this.phase!=='bargain') return false
    this.phase = 'inspect'
    return true
  }

  ultimatum() {
    if (this.phase!=='expired') return false
    this.phase = 'offer'
    if (this.index===0) {
      this.settle('refuse')
      this.next()
    }
    return true
  }

  quote(choice,caught,hot) { return quote(this,choice,caught,hot) }

  settle(id) {
    const choice = this.choices.find(o=>o.id===id)
    if (!choice || this.phase!=='offer') return false
    const before = this.rep
    // Replaying an identical lie to the same visitor isn't a fresh roll.
    // Change what the customer knows to change the odds.
    const caught = id==='bluff' && (this.bluffDraws[this.index] ??= this.random()*100) >= this.bluffChance
    const bill = this.quote(choice,caught)
    this.cash = bill.cash
    this.rep = clamp(before+bill.rep,0,5)
    this.suspicion = bill.suspicion
    this.heat = bill.heat
    if (caught) this.exposed++
    if (id==='wash') this.dirty++
    if (id==='contract') this.bound = true
    const { wanted, ink, hot } = this.current.warrant
    const row = { ...bill, choice, caught, hot, wanted, ink:this.numbered ? ink : null,
      sealed:this.numbered && !this.used.has(INK) && id!=='wash' && id!=='report',
      shown:this.shown, told:this.told, question:this.question, rushed:this.rushed,
      rep:this.rep, delta:this.rep-before, missed:this.misses, witness:this.witness,
      model:this.current.model, found:[...this.found], tests:[...this.tests], called:[...this.called] }
    this.history.push(row)
    this.line = reply(this,row)
    if (this.index===this.lineup.length-1) this.settlement = outcome(this)
    this.phase = 'receipt'
    return true
  }

  farewell() {
    if (this.phase!=='receipt') return false
    this.departing = true
    const row = this.history.at(-1)
    const id = row.choice.id
    if (row.falseTip) this.line = line('자정에 형사가 장부를 가지러 온대. 숫자는 똑바로 적었겠지?', 'The detective’s coming at midnight. Better check those figures.')
    else if (id==='report') this.line = line('네 목소리, 교환원도 들었어. 그 여자 동생이 누구 밑에서 일하는지 알아?', 'The operator heard you. Know who her little brother works for?')
    else if (id==='wash') this.line = line('뒷문에 봉투가 있어. 현금은 자네가, 진짜 장부는 우리가 갖지.', 'Envelope at the back door. You get the cash. We keep the real books.')
    else if (id==='refuse' && this.index===2) this.line = this.proof ? this.current.farewell.confront : this.voice.exit
    else {
      const key = id==='buy' ? (this.index===2 ? 'blind' : this.proof ? 'cut' : 'buy') : id
      this.line = this.current.farewell[key] || this.voice.exit
    }
    return true
  }

  ring() {
    this.remember(this.lineup.length)
    this.phase='midnight'
    this.remaining=LAST_CALL
  }

  next() {
    if (this.phase!=='receipt') return false
    if (this.settlement && !this.showdown) {
      this.ring()
    } else if (this.index===0 && this.rushed) {
      this.history[0].branch={id:'ran',timedOut:true,cash:this.cash,heat:this.heat,suspicion:this.suspicion}
      this.index++
      this.prepare()
    } else {
      this.fork=crossroads(this)
      this.remaining=WINDOW
      this.phase='crossroads'
    }
    return true
  }

  choose(id) { return cross(this,id) }

  moveOn() {
    if (this.phase!=='aftermath') return false
    this.fork=null
    if (this.settlement) this.ring()
    else {
      this.index++
      this.prepare()
    }
    return true
  }

  hesitate(seconds) {
    if (this.phase!=='crossroads' || !(seconds>0)) return false
    this.remaining=Math.max(0,this.remaining-seconds)
    return !this.remaining && this.choose(this.fork.options.at(-1).id)
  }

  // The last phone call is a second chance, not a reroll. Only a retained
  // rubbing can buy protection. The window starts *after* picking up.
  answerPhone() {
    if (this.phase!=='midnight') return false
    this.phase = 'phone'
    return true
  }

  phoneTick(seconds) {
    if (this.phase!=='phone' || !(seconds>0)) return false
    this.remaining = Math.max(0,this.remaining-seconds)
    return !this.remaining && this.finish('silence')
  }

  finish(action, index=-1) {
    if (this.phase!=='phone') return false
    const row = this.history[index]
    if (action==='witness') {
      if (!Number.isInteger(index) || !row?.sealed) return false
      if (row.hot) {
        this.heat = this.suspicion = this.dirty = 0
        this.cash += 120
        this.rep = Math.min(5,this.rep+1)
      } else {
        this.heat = LIMIT
        this.rep = 0
      }
    } else if (action==='rescue') {
      if (!this.lifeline) return false
      this.suspicion=this.heat=0
      if (this.lifeline!=='boat') this.bound=false
      if (this.lifeline==='confession') this.cash+=180
      this.dirty=0
    } else if (action==='sell') {
      if (!this.dirty && !this.bound) return false
      this.suspicion = 0
      this.heat = cap(this.heat+1)
      this.bound = true
      this.cash = Math.max(this.cash,DEBT)
    } else if (action!=='silence') return false
    this.resolution = { action, index, timedOut:this.remaining===0, paid:action==='witness' && row.hot }
    this.ending = action==='witness' && !row.hot ? 'arrested' : outcome(this)
    this.cash -= DEBT
    this.phase = 'ending'
    return true
  }
}

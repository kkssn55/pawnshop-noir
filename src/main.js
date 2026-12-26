import { Vault } from './ui/vault.js'
import { Projection } from './scene/projection.js'
import { Counter } from './scene/room.js'
import { prepareModels } from './scene/models.js'
import { Rain } from './scene/rain.js'
import { HUD } from './ui/hud.js'
import { Cinema } from './ui/cinema.js'
import { RouteBook, readSave } from './game/routes.js'
import { BalanceView } from './ui/balance.js'
import { Display, preference } from './ui/display.js'
import { $, money } from './ui/markup.js'
import { Session, initialLanguage, MISS_COST } from './game/session.js'
import { drawCases, incidents } from './game/catalog.js'
import { Inspection } from './game/inspection.js'
import { Balance, GOODS, INVENTORY, PERKS, REVIEW } from './game/balance.js'
import { Bench } from './bench.js'
import { Sound } from './sound.js'

const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
const now = () => performance.now()

class Game {
  constructor() {
    this.book = new RouteBook(preference('routes'))
    const language = preference('lang')
    this.hud = new HUD(['ko','en'].includes(language) ? language : initialLanguage(navigator.language), this.book)
    this.scaleUI = new BalanceView(this.hud)
    this.sound = new Sound(preference('muted') === 'true', () => this.hud.sound(true, true))
    this.cinema = new Cinema(this.hud, this.sound, muted => this.setMuted(muted),
      id => new Projection(this.counter,id))
    this.display = new Display(() => this.resize())
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.checkpoint = preference('save')
    this.lowMotion = preference('low-motion') === 'true'
    this.syncMotion()
    this.motion.addEventListener('change', () => this.syncMotion())
    this.lastClock = this.lastFrame = now()
    this.elapsed = this.slowFrames = this.lastBeat = 0
    this.bind()
    this.restart(true)
    if (new URLSearchParams(location.search).get('demo') === 'scales') this.openSecret(true)
    this.display.sync()
    if (!this.reduced && this.session.phase === 'opening') this.display.guide(this.hud.pick('가로로 돌리면 감정대가 넓어집니다.', 'Play upright, or rotate for a wider counter.'))
    requestAnimationFrame(() => this.frame())
  }

  syncMotion() {
    this.reduced = this.lowMotion || this.motion.matches
    this.hud.game.classList.toggle('still', this.reduced)
    this.hud.lowMotion = this.lowMotion
  }

  layoutCounter() {
    if (this.counter) return
    this.counter = new Counter($('scene'), $('room'), undefined, $('venue'))
    this.counter.venue.point = this.display.point
    $('scene').addEventListener('webglcontextlost', e => {
      e.preventDefault()
      this.contextLost = true
      this.cancelDrag()
      this.hud.connection(true)
    })
    $('scene').addEventListener('webglcontextrestored', () => {
      this.contextLost = false
      this.hud.connection(false)
      this.lastClock = this.lastFrame = now()
    })
    // A translated clue or another row can raise the notebook while the
    // viewport stays put. Measure it on reflow, never inside the render loop.
    const ledger = this.hud.ledger
    this.fitLedger = () => this.counter.fitLedger(
      ledger.hidden || ledger.classList.contains('settled') ? null : ledger.offsetTop)
    this.ledgerObserver = new ResizeObserver(this.fitLedger)
    this.ledgerObserver.observe(ledger)
    this.rain = new Rain($('rain'))
    this.inspection = new Inspection($('play'), this.counter,
      () => this.session.phase === 'inspect' && !this.hud.active && !this.bench.tool, index => this.discover(index), this.display.point)
    this.bench = new Bench(this.counter, this.inspection, this.hud, this.sound)
  }

  resize() {
    this.hud.fullscreen(this.display.active, this.display.rotationButton)
    const size = this.hud.game.clientWidth + '/' + this.hud.game.clientHeight + '/' + this.display.turned
    if (size === this.size) return
    this.size = size
    this.cancelDrag()
    this.inspection?.pointers.clear()
    this.lastExhibit = null
    this.counter?.resize()
    this.fitLedger?.()
    this.rain?.resize()
  }

  bind() {
    // Mouse presses may activate audio on down. Safari grants touch
    // activation at release, and a keyboard or switch may send just a click.
    for (const type of ['pointerdown', 'touchend', 'pointerup', 'keydown', 'click']) {
      document.addEventListener(type, event => {
        if (type === 'pointerdown' && event.pointerType !== 'mouse') return
        this.sound.unlock()
      }, { capture: true, passive: true })
    }
    document.addEventListener('click', event => {
      if (this.cinema.active || this.contextLost) return
      const button = event.target.closest('[data-action]')
      if (!button || button.disabled) return
      if (this.hud.active && !this.hud.modal.contains(button)) return
      if (button.dataset.action === 'discover' && event.detail !== 0) return
      this.action(button.dataset.action, button.dataset)
    })
    document.addEventListener('keydown', e => this.key(e))
    this.hud.game.addEventListener('pointermove', e => {
      if (this.session.phase === 'opening' && !this.hud.active && e.pointerType === 'mouse') {
        this.counter.venue.target = 2*this.display.point(e).x/this.hud.game.clientWidth - 1
      }
    })
    $('scrim').addEventListener('click', e => {
      if (e.target === $('scrim') || (this.hud.active === 'pairing' && e.target === this.hud.modal)) this.dismiss()
    })
    const area = this.hud.balance
    area.addEventListener('touchstart', e => {
      if (e.target.closest('[data-good]')) e.preventDefault()
    }, { passive: false })
    // A keyboard or accessibility device can activate an item without
    // issuing pointer events. Ignore the click following a drag or tap.
    area.addEventListener('click', e => {
      const button = e.target.closest('[data-good]')
      if (button && !button.disabled && !this.hud.active && !this.contextLost && e.detail === 0) this.selectGood(button.dataset.good)
    })
    area.addEventListener('pointerdown', e => this.beginDrag(e))
    area.addEventListener('pointermove', e => this.drag(e))
    area.addEventListener('pointerup', e => this.endDrag(e))
    for (const type of ['pointercancel', 'lostpointercapture']) {
      area.addEventListener(type, e => {
        if (e.pointerId === this.pointer?.id) this.cancelDrag()
      })
    }
    document.addEventListener('visibilitychange', () => {
      this.cancelDrag()
      if (this.cinema.active) this.cinema.visibility?.()
      else this.sound.pause(document.hidden)
      this.lastClock = this.lastFrame = now()
    })
    window.addEventListener('blur', () => this.cancelDrag())
  }

  dismiss() {
    if (['result', 'expired', 'argument'].includes(this.hud.active) ||
        (this.hud.active === 'offer' && this.session.rushed)) return
    this.action('close')
  }

  save(clear = false) {
    const s = this.session
    if (s.practice && !clear) return
    this.checkpoint = clear || !s.history.length ? '' : JSON.stringify(s)
    this.hud.temporary = preference('save', this.checkpoint) === null
  }

  restart(resume = false) {
    this.cancelDrag()
    this.bench?.close(this.session)
    this.counter?.clear()
    this.hud.loading(false)
    const previous = this.session?.lineup.map(c => c.model) || (preference('last-lots') || '').split(',')
    const preset = (new URLSearchParams(location.search).get('lots') || '').split(',')
    const saved = resume && readSave(this.checkpoint)
    const first = !this.book.count && !previous.some(Boolean)
    const wanted = preset.some(Boolean) ? preset : Array.isArray(saved?.lots) ? saved.lots
      : first ? ['watch', 'jewel_box', 'chalice'] : []
    this.session = new Session(drawCases(previous, wanted))
    const invalid = resume && !!this.checkpoint && (!saved || !this.session.restore(saved))
    if (invalid && !preset.some(Boolean)) this.save(true)
    if (this.session.settlement) prepareModels(['boss', 'scale', ...GOODS])
    else this.prepareVisit(this.session.index)
    this.layoutCounter()
    this.counter.venue.lobby()
    this.hud.close()
    this.hud.setLight(false)
    this.hud.tip.hidden = true
    this.balance = null
    this.uv = false
    this.draw()
    if (invalid && !preset.some(Boolean)) {
      this.hud.notify(this.hud.pick('저장 기록을 읽지 못했습니다.', 'Could not read this checkpoint.'),
        this.hud.pick('회차 기록은 그대로 두고 처음부터 시작합니다.', 'Starting over. Your route history is safe.'), 'warning')
    }
  }

  prepareVisit(index) {
    const c = this.session.lineup[index]
    if (c) prepareModels([c.character, c.model])
  }

  async loadScene(pending) {
    const version = this.counter.version
    this.hud.loading(true)
    await pending
    if (this.counter.version !== version) return
    this.hud.loading(false)
    this.lastClock = this.lastFrame = now()
  }

  // The first GPU upload of a customer, ultraviolet backdrop or scale can
  // block an entire frame on an older phone. Start that clock only once the
  // first painted frame has been presented. Repeat lamp changes cannot pause it.
  firstPaint() {
    const token = this.paintToken = {}
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.paintToken !== token) return
      this.paintToken = null
      this.lastClock = now()
    }))
  }

  begin() {
    const { session, hud } = this
    this.lampReady = false
    hud.close()
    hud.tip.hidden = true
    this.waitShown = false
    this.uv = false
    hud.setLight(false)
    this.draw()
    this.counter.venue.leaveLobby()
    this.loadScene(this.counter.showCase(session.index, session.current))
    this.inspection.reset(session.current.pose)
    this.arrival = 0
    this.counter.enter = this.counter.lift = 0
    this.lastClock = this.lastFrame = now()
  }

  draw() {
    this.hud.draw(this.session, this.sound.muted, this.uv)
  }

  finishArrival() {
    if (this.session.phase !== 'arrival') return
    this.session.arrive()
    this.firstPaint()
    this.counter.enter = this.counter.lift = 1
    this.sound.play('wood')
    this.hud.game.dataset.phase = 'inspect'
    this.hud.markers.hidden = false
    this.lastClock = now()
  }

  setMuted(muted) {
    this.sound.setMuted(muted)
    preference('muted', String(muted))
    this.hud.sound(muted)
  }

  setUV(uv) {
    this.bench.close(this.session)
    if (uv && !this.lampReady && this.session.phase === 'inspect') {
      this.lampReady = true
      this.firstPaint()
    }
    if (this.uv !== uv) this.sound.play(uv ? 'uv' : 'light')
    this.uv = uv
    this.hud.setLight(uv)
  }

  discover(index) {
    this.tick()
    const { session: s, hud } = this
    const l = hud.pick
    const clue = s.current.clues[index]
    const marker = hud.markButtons[index]
    if (this.bench.tool || !clue || !marker || marker.hidden || hud.active || s.phase !== 'inspect') return
    if (clue.micro && this.inspection.magnification < 1.12) {
      hud.notify(l('미세한 흔적', 'A tiny trace'), l('확대한 뒤 다시 눌러 보세요.', 'Zoom in, then tap again.'), 'zoom')
      this.sound.play('click')
      return
    }
    if (!s.discover(clue.id, this.uv, marker.facing, this.inspection.magnification)) return
    const { fee, precise, multiplier } = s.lastFind
    const labels = {
      crest: l('위조 적발', 'Forgery'), stolen: l('장물 적발', 'Stolen'),
      blood: l('혈흔 확인', 'Blood trace'), wax: l('밀수 적발', 'Contraband'),
      spill: l('밀수 적발', 'Contraband'), bubbles: l('가짜 보석', 'Fake stone'),
      sign: l('인장 확인', 'Seal traced'), '09': l('밀수 적발', 'Contraband'),
      makeup: l('대역 단서', 'Disguise')
    }
    const label = labels[clue.art || clue.id]
    this.sound.play('clue', s.streak)
    if (label) this.sound.play('impact')
    this.counter.mood = 1
    marker.hidden = true
    hud.speak(s)
    hud.log(s)
    hud.note(s, index, this.counter.marks[index])
    hud.stamp(label || (precise ? l('정밀 감정', 'Precise') : l('단서 발견', 'Found')),
      (multiplier > 1 ? '×' + multiplier.toFixed(1) + '  ' : '') + '+' + money(fee),
      label ? 'red' : 'gold', !!label || multiplier === 2)
  }

  callOut() {
    const { session: s, hud, sound, counter } = this
    const outcome = s.callOut(hud.inquiry.index, hud.inquiry.id)
    if (!outcome) return
    hud.close()
    hud.header(s, sound.muted)
    this.lastClock = this.lastFrame = now()
    if (s.rushed) return this.expire()
    hud.speak(s)
    hud.log(s)
    const { correct, before, after, bonus } = outcome
    const l = hud.pick
    if (correct) {
      counter.react('lie', this.reduced)
      sound.play('impact')
      if (bonus) sound.play('combo')
      const price = money(before) + ' → ' + money(after)
      const reward = bonus ? `×${s.multiplier.toFixed(1)}  +${money(bonus)}` : ''
      hud.stamp(l('반박 성공', 'Lie exposed'), price, 'red', true)
      hud.notify(hud.translate(s.line), reward, bonus ? 'coins' : 'stamp')
    } else {
      sound.play('miss')
      hud.notify(hud.translate(s.line), l(`반박 실패 · −${MISS_COST}초 · 평판 −1`,
        `Bad match · −${MISS_COST}s · −1 star`), 'warning')
    }
  }

  expire() {
    const { session: s, hud } = this
    this.bench.close(s)
    this.sound.play('caught')
    this.inspection.pointers.clear()
    this.counter.lift = s.index === 1 ? 1 : 0
    hud.game.dataset.phase = 'expired'
    hud.markers.hidden = true
    hud.expired(s)
  }

  openSecret(practice = false) {
    if (!this.session.secret(practice)) return
    if (practice) {
      this.counter.venue.leaveLobby()
      prepareModels(['boss','scale',...GOODS])
    }
    this.hud.close()
    this.hud.tip.hidden = true
    this.balance = new Balance(Math.random, !practice && this.session.informant)
    this.loadScene(this.counter.showScale())
    this.counter.reveal = this.reduced ? 1 : 0
    this.sound.play('wood')
    this.draw()
    this.scaleUI.build(this.balance, practice)
  }

  leaveSecret() {
    this.cancelDrag()
    if (this.balance && this.session.practice) return this.restart(true)
    if (!this.balance || !this.session.leaveSecret(this.balance.status)) return
    // Commit once before playback. Skip, a failed video, language changes and
    // a replay of the final reel must not count as another completed shift.
    if (this.book.record(this.session)) {
      this.book.temporary = preference('routes', JSON.stringify(this.book)) === null
    }
    this.save(true)
    this.hud.close()
    this.balance = null
    this.cinema.play(this.session.ending, () => {
      this.sound.play('ending')
      this.draw()
    })
  }

  startBalance() {
    if (this.balance.status !== 'ready' || this.hud.busy) return
    this.balance.start()
    this.firstPaint()
    this.lastClock = now()
    this.scaleUI.build(this.balance)
    this.scaleUI.position(this.counter.dishPoint)
    this.sound.play('bell')
  }

  // One clock for frames and pointer events. Never allow a late drop or
  // discovery just because the next 3D frame has not been rendered yet.
  tick() {
    const clock = now()
    const dt = (clock - this.lastClock) / 1000
    this.lastClock = clock
    if (this.hud.active || document.hidden || this.bench?.applying || this.contextLost || this.hud.busy || this.paintToken) return
    const { session: s, hud, balance: b, sound } = this
    if (s.phase === 'inspect') {
      const before = s.eventSeen
      s.advance(dt)
      hud.inspect(s)
      if (!before && s.eventSeen) sound.play(incidents[s.current.model].sound)
      if (s.rushed) return this.expire()
      if (!this.waitShown && hud.tip.hidden && !this.bench.tool && !this.counter.reaction && !s.incident &&
          (s.idle >= 12 || s.patience <= 28)) {
        this.waitShown = true
        this.counter.react('wait', this.reduced)
        hud.notify(hud.translate(s.voice.wait), '', 'time')
      }
      if (s.patience <= 15) this.beat(1 - s.patience / 15)
    } else if (b) {
      // Dialogue advances the camera without spending any trading time.
      if (b.status === 'brief' || b.status === 'ready') return b.advance(dt)
      const { gaze, status, age, held, overload } = b
      b.advance(dt)
      if (status === 'playing' && b.status === 'playing') {
        if (b.gaze !== gaze) {
          // The knock that Mara promised is also spelled out in the gaze panel.
          if (b.gaze === 'away') sound.play(b.tipSeconds ? 'knock' : 'light')
          else sound.play(b.gaze === 'warning' ? 'warning' : 'wood')
        }
        if (!overload && b.overload) sound.play('warning')
        if (!held && b.held) sound.play('balance')
        if (b.gaze === 'warning' || b.remaining < 12 || b.overload) this.beat(1)
      }
      if (status === 'review') {
        if (age < REVIEW - .276 && (b.age >= REVIEW - .276 || b.status !== 'review')) sound.play('stamp')
        else this.beat(.69 + .31 * b.age / REVIEW)
      }
      this.refreshBalance()
    }
  }

  beat(tension) {
    if (now() - this.lastBeat > 1150 - tension * 676) {
      this.lastBeat = now()
      this.sound.heartbeat(tension)
    }
  }

  refreshBalance() {
    const b = this.balance
    const from = this.hud.balance.dataset.status
    this.scaleUI.read(b)
    this.scaleUI.position(this.counter.dishPoint)
    if (from === b.status) return
    this.pointer = null
    if (b.status === 'review') this.sound.play('bell')
    if (b.status === 'won' || b.status === 'haul') this.sound.play('shower')
    if (b.status === 'caught' || b.status === 'timeout') this.sound.play('caught')
  }

  trade(action, id) {
    const b = this.balance
    if (!b) return
    const steps = {
      rewind: () => b.rewind(), seal: () => b.seal(), sign: () => b.stamp(),
      collect: () => b.collect(), perk: () => b.choose(id), buy: () => b.buy(id),
      'next-lot': () => b.next()
    }
    if (!steps[action]()) return
    if (action === 'buy') this.scaleUI.build(b)
    this.refreshBalance()
    this.sound.play(({ rewind:'rewind', sign:'stamp', buy:'coins', perk:'coins', collect:'combo', 'next-lot':'wood' })[action] || 'click')
    this.lastClock = now()
  }

  selectGood(id) {
    this.tick()
    const b = this.balance
    if (b?.status !== 'playing' || this.hud.active || this.pointer) return false
    if (b.carry) {
      const previous = b.carry
      this.cancelDrag()
      if (previous === id) return false
    }
    const taken = b.pick(id)
    this.refreshBalance()
    if (taken) this.sound.play('click')
    return taken
  }

  beginDrag(e) {
    const button = e.target.closest('[data-good]')
    if (!button || e.button !== 0 || !e.isPrimary || this.pointer) return
    if (!this.selectGood(button.dataset.good)) return
    button.setPointerCapture(e.pointerId)
    this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
  }

  drag(e) {
    const p = this.pointer
    if (!p || e.pointerId !== p.id) return
    p.moved ||= Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5
    if (p.moved) this.scaleUI.drag(this.display.point(e), e)
  }

  endDrag(e) {
    const p = this.pointer
    if (!p || e.pointerId !== p.id) return
    this.pointer = null
    // A stationary tap selects. Tap the pan to place, or tap again to cancel.
    if (p.moved || this.scaleUI.contains(e)) this.drop(this.scaleUI.contains(e))
  }

  cancelDrag() {
    this.pointer = null
    if (!this.balance?.carry) return
    this.balance.cancel()
    this.scaleUI.read(this.balance)
  }

  drop(onDish) {
    this.tick()
    if (this.balance?.status !== 'playing' || this.hud.active) return
    const veil = this.balance.carry === 'velvet'
    if (this.balance.drop(onDish)) this.sound.play(veil ? 'cloth' : 'clank')
    this.refreshBalance()
  }

  action(action, data = {}) {
    const { session: s, hud, sound, inspection } = this
    const t = hud.translate, l = hud.pick
    const modal = hud.active
    this.tick()
    if (hud.active && !modal) return
    if (this.bench?.applying && action !== 'sound') return
    if (hud.active === 'vault' && action !== 'close') return this.vault.action(action,data)
    switch (action) {
      case 'archive':
        if (this.book.count && (s.phase === 'opening' || s.phase === 'ending')) hud.archive(this.book.count - 1)
        return
      case 'page-run':
        if (hud.active === 'archive') hud.archive(hud.runIndex + Number(data.step))
        return
      case 'route-hint':
        hud.routeHint(Number(data.stage), data.key)
        return
      case 'replay':
        if (s.phase === 'ending' && (data.film === 'teaser' || data.film === s.ending)) {
          // Settlement has already run. Only repaint the existing ledger.
          this.cinema.play(data.film, () => this.draw())
        }
        return
      case 'demo':
        if (s.phase === 'opening') this.openSecret(true)
        return
      case 'vault':
        if (s.phase !== 'opening') return
        this.vault ??= new Vault(hud,this.counter,this.display.point)
        this.vault.open()
        return
      case 'start':
        if (s.phase !== 'opening') return
        if (this.display.mobile) this.display.enter({ automatic: true })
        s.start()
        preference('last-lots', s.lineup.map(c => c.model).join(','))
        sound.play('bell')
        if (s.phase === 'handoff') {
          this.counter.venue.leaveLobby()
          return this.openSecret()
        }
        this.begin()
        return
      case 'fullscreen':
        if (this.display.active) this.display.exit()
        else this.display.enter()
        return
      case 'approach':
        s.approach(Number(data.index))
        hud.speak(s)
        this.counter.mood = 1
        sound.play('click')
        return
      case 'present':
        if (hud.busy) return
        s.present()
        this.arrival = 0
        this.draw()
        return
      case 'dismiss-tip':
        hud.tip.hidden = true
        return
      case 'sound':
        this.setMuted(!sound.muted)
        sound.play('light')
        return
      case 'menu':
        this.cancelDrag()
        this.inspection?.pointers.clear()
        this.bench?.close(s)
        sound.play('click')
        hud.menu(!!this.balance)
        return
      case 'motion':
        this.lowMotion = !this.lowMotion
        preference('low-motion', String(this.lowMotion))
        this.syncMotion()
        hud.menu(!!this.balance)
        hud.modal.querySelector('[data-action=motion]').focus()
        return
      case 'captions-menu':
        preference('captions', String(preference('captions') === 'false'))
        hud.menu(!!this.balance)
        hud.modal.querySelector('[data-action=captions-menu]').focus()
        return
      case 'ko':
      case 'en':
        hud.lang = action
        preference('lang', action)
        if (this.counter) this.counter.lastFrame = null
        this.draw()
        if (this.balance) {
          this.scaleUI.build(this.balance, this.session.practice)
          this.scaleUI.position(this.counter.dishPoint)
        }
        hud.menu(!!this.balance)
        return
      case 'close':
        if (hud.active === 'vault') this.vault.close()
        s.takeBack()
        hud.close()
        hud.game.dataset.phase = s.phase
        if (this.counter) this.counter.lastFrame = null
        this.lastClock = this.lastFrame = now()
        return
      case 'confirm-restart': hud.confirmRestart(); return
      case 'restart': this.save(true); this.restart(); return
      case 'farewell':
        s.farewell()
        hud.speak(s)
        hud.log(s)
        sound.play('click')
        return
      case 'next':
        if (s.phase !== 'receipt') return
        s.next()
        this.save()
        if (s.phase === 'handoff') this.cinema.play('teaser', () => this.openSecret())
        else this.begin()
        return
      case 'leave': this.leaveSecret(); return
      case 'retry':
        if (!this.balance?.terminal) return
        this.balance = new Balance(Math.random, !s.practice && s.informant)
        hud.close()
        this.balance.talk()
        this.startBalance()
        return
      case 'talk':
        if (this.balance?.status !== 'brief') return
        this.balance.talk()
        this.scaleUI.build(this.balance)
        sound.play('click')
        return
      case 'start-balance': if (!hud.busy) this.startBalance(); return
      case 'seal': case 'sign': case 'rewind': case 'collect': case 'perk': case 'buy': case 'next-lot':
        this.trade(action, data.id)
        return
      case 'drop': this.drop(true); return
      case 'undo':
        if (this.balance?.status !== 'playing') return
        if (this.balance.undo()) sound.play('clank')
        this.refreshBalance()
        return
      case 'ultimatum':
        s.ultimatum()
        this.save()
        hud.close()
        hud.urgent(false)
        hud.game.dataset.phase = s.phase
        if (s.phase === 'offer') hud.offer(s)
        else this.begin()
        return
      case 'argue':
        s.argue(Number(data.index))
        sound.play(s.answer === s.challenge.best ? 'coins' : 'knock')
        hud.bargain(s)
        return
      case 'proceed':
        s.proceed()
        if (s.phase === 'offer') hud.offer(s)
        else hud.bargain(s)
        return
      case 'interrogate': hud.toggleInterrogation(s); return
      case 'bluff':
        if (s.phase === 'offer') hud.inquiry.bluff(s)
        return
      case 'back-offer':
        if (s.phase === 'offer') hud.offer(s)
        return
      case 'settle': {
        if (!s.settle(data.choice)) return
        this.save()
        if (s.settlement) prepareModels(['boss', 'scale', ...GOODS])
        else this.prepareVisit(s.index + 1)
        hud.close()
        this.setUV(false)
        inspection.reset(s.current.pose)
        this.counter.mood = 1
        const { caught, net } = s.history.at(-1)
        sound.play('stamp')
        if (caught) {
          this.counter.react('caught', this.reduced)
          sound.play('caught')
          hud.stamp(l('허세 적발', 'Bluff exposed'), l('보스 적대도 +1', '+1 hostility'), 'red', true)
        } else {
          const bluff = data.choice === 'bluff'
          const label = bluff ? l('후려치기 성공', 'Bluff paid off') : l('거래 확정', 'Deal sealed')
          if (net > 0) sound.play(bluff ? 'combo' : 'coins')
          hud.stamp(label, (net > 0 ? '+' : '') + money(net), net >= 0 ? 'gold' : 'red', true)
        }
        this.draw()
        return
      }
    }
    if (s.phase === 'arrival') this.finishArrival()
    if (s.phase !== 'inspect') return
    switch (action) {
      case 'magnet':
      case 'acid': this.bench.pick(s, action, this.uv); return
      case 'site': this.bench.select(s, Number(data.index)); return
      case 'apply-tool': this.bench.apply(s); return
      case 'put-away': this.bench.close(s); return
      case 'lamp': this.setUV(false); return
      case 'uv': this.setUV(true); return
    }
    if (this.bench.tool) return
    switch (action) {
      case 'claim': hud.inquiry.open(s, Number(data.index)); break
      case 'use-proof': hud.inquiry.open(s, -1, data.proof); break
      case 'choose-claim': hud.inquiry.select(s, Number(data.index)); break
      case 'proof-step': hud.inquiry.step(s, Number(data.step)); break
      case 'choose-proof': hud.inquiry.select(s, undefined, data.proof); break
      case 'call-out': this.callOut(); break
      case 'ask':
      case 'probe': {
        const topic = action === 'probe' ? hud.lastNote : s.topic
        if (!s.ask(topic)) return
        hud.tip.hidden = true
        hud.speak(s)
        if (action === 'probe') {
          const i = s.current.clues.indexOf(topic)
          hud.note(s, i, this.counter.marks[i])
        } else {
          hud.open('story', hud.title(t(s.current.name), t(topic.question)) +
            `<p>${t(topic.story)}</p><button class="primary" data-action="close">${l('감정 계속', 'Continue inspection')}</button>`)
        }
        this.counter.mood = 1
        sound.play('click')
        break
      }
      case 'intercept':
        if (!s.seizeChance()) return
        sound.play('combo')
        hud.log(s)
        hud.notify(t(incidents[s.current.model].title) + '  +$20', t(incidents[s.current.model].result))
        break
      case 'witness': {
        if (!s.witness) return
        const record = incidents[s.current.model]
        hud.open('story', hud.title(l('사건 기록', 'Incident note'), t(record.title)) +
          `<p>${t(record.result)}</p><button class="primary" data-action="close">${l('감정 계속', 'Continue inspection')}</button>`)
        break
      }
      case 'flip': inspection.flip(); sound.play('click'); break
      case 'zoom':
        if (inspection.magnification > 1.11) inspection.magnification = 1
        else inspection.magnification = this.counter.compact ? 1.29 : 1.4
        break
      case 'reset-view': inspection.reset(s.current.pose); break
      case 'note': {
        const i = Number(data.index)
        hud.note(s, i, this.counter.marks[i])
        break
      }
      case 'hint': {
        if (!s.uvLead && s.uvTarget) {
          const i = s.current.clues.indexOf(s.uvTarget)
          const mark = this.counter.marks[i]
          if (!mark) return
          this.setUV(true)
          inspection.face(mark.normal)
          inspection.magnification = s.uvTarget.micro ? 1.23 : 1
          hud.markButtons[i].classList.add('located')
          hud.tip.hidden = true
          hud.guideLight(true)
          return
        }
        const next = s.current.clues.find(c => !s.found.has(c.id))
        if (next) hud.notify(l('감정사의 직감', 'Appraiser’s instinct'), t(next.hint), 'tip')
        break
      }
      case 'discover': this.discover(Number(data.index)); break
      case 'offer':
        s.offer()
        sound.play('click')
        hud.game.dataset.phase = s.phase
        if (s.phase === 'bargain') hud.bargain(s)
        else hud.offer(s)
        break
    }
  }

  key(e) {
    if (this.contextLost || e.ctrlKey || e.altKey || e.metaKey) return
    if (this.cinema.active) return this.cinema.key(e)
    const key = e.key.toLowerCase()
    if (key === 'escape') {
      e.preventDefault()
      if (this.hud.active) this.dismiss()
      else if (this.bench?.tool) this.action('put-away')
      else if (this.balance?.carry) this.cancelDrag()
      else if (this.display.active) this.display.exit()
      else this.action('menu')
      return
    }
    if (this.hud.active) {
      if (this.hud.active === 'archive' && (key === 'arrowleft' || key === 'arrowright')) {
        e.preventDefault()
        this.action('page-run', { step: key === 'arrowleft' ? -1 : 1 })
        return
      }
      if (this.hud.active === 'vault') {
        const action = {arrowleft:'earlier',arrowright:'later','+':'larger','-':'smaller',r:'recenter'}[key]
        if (action) { e.preventDefault(); this.vault.action(action); return }
      }
      if (key === 'tab') {
        const list = [...this.hud.modal.querySelectorAll('button:not([disabled])')].filter(b => b.offsetWidth)
        const at = list.indexOf(document.activeElement)
        e.preventDefault()
        list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
      }
      return
    }
    if (this.balance) {
      const b = this.balance
      if (e.repeat) return
      if (key === 'r' && b.canRewind) this.action('rewind')
      else if (b.status === 'playing' && key === 'backspace') this.action('undo')
      else if (b.status === 'playing' && /^[1-5]$/.test(key)) this.selectGood(INVENTORY[Number(key)-1])
      else if (b.status === 'gift' && /^[1-3]$/.test(key)) this.action('perk', { id: PERKS[Number(key)-1] })
      else if (key === ' ' || key === 'enter') {
        if (b.status === 'playing' && b.carry) this.drop(true)
        else if (e.target.closest('button')) return
        else {
          const next = { playing:'seal', review:'sign', haul:'collect', shop:'next-lot',
            won:'leave', caught:'retry', timeout:'retry', brief:'talk', ready:'start-balance' }[b.status]
          if (next) this.action(next)
        }
      } else return
      e.preventDefault()
      return
    }
    if (this.session.phase !== 'inspect' || this.bench.applying) return
    if (this.bench.tool && !['1', '2', '3', '4', 'u'].includes(key)) {
      if (/^[abc]$/.test(key)) {
        this.action('site', { index: 'abc'.indexOf(key) })
        this.hud.ledger.querySelector('[data-action=apply-tool]')?.focus({ preventScroll: true })
      } else if (key === 'enter' && !e.repeat && !e.target.closest('button')) this.action('apply-tool')
      else return
      e.preventDefault()
      return
    }
    const step = Math.PI / 8
    switch (key) {
      case 'arrowleft': this.inspection.rotate(-step, 0); break
      case 'arrowright': this.inspection.rotate(step, 0); break
      case 'arrowup': this.inspection.rotate(0, -step); break
      case 'arrowdown': this.inspection.rotate(0, step); break
      case '-': this.inspection.zoomBy(0.87); break
      case '=':
      case '+': this.inspection.zoomBy(1.15); break
      case 'r': this.action('reset-view'); break
      case 'u': if (!e.repeat) this.setUV(!this.uv); break
      case '1': this.action('lamp'); break
      case '2': this.action('uv'); break
      case '3': if (!e.repeat) this.action('magnet'); break
      case '4': if (!e.repeat) this.action('acid'); break
      case 'f': if (!e.repeat) this.action('flip'); break
      default: return
    }
    e.preventDefault()
  }

  frame() {
    requestAnimationFrame(() => this.frame())
    const clock = now()
    const dt = (clock - this.lastFrame) / 1000
    if (this.contextLost) {
      this.lastClock = this.lastFrame = clock
      return
    }
    const { counter, session: s, hud } = this
    if (hud.active === 'pairing' && !document.hidden && !hud.busy) {
      // Inspecting a recorded test must never repeat it or consume patience.
      this.lastClock = clock
      const reduced = counter.economy || this.reduced
      const changed = this.lastExhibit !== hud.inquiry.preview || counter.lastFrame === null && counter.economy
      if (!changed && (reduced || dt < 1 / 30)) return
      this.lastFrame = clock
      if (changed) {
        this.lastExhibit = hud.inquiry.preview
        hud.inquiry.fit()
      }
      if (!reduced) this.elapsed += Math.min(dt, .1)
      this.rain.draw(reduced ? 0 : this.elapsed, counter.venue.weather)
      hud.inquiry.point(counter.review(reduced ? 0 : this.elapsed, this.lastExhibit, hud.inquiry.region))
      return
    }
    this.lastExhibit = null
    if (s.phase === 'opening' && !document.hidden && !hud.active) {
      counter.venue.title(clock, this.reduced)
    }
    if (document.hidden || this.cinema.active ||
        hud.active || hud.busy || s.phase === 'opening' || s.phase === 'ending') {
      this.lastClock = this.lastFrame = clock
      return
    }
    if (dt < 1 / 62) return
    this.lastFrame = clock
    this.slowFrames = dt > 0.09 ? this.slowFrames + 1 : 0
    if (this.slowFrames >= 6) counter.economy = true
    const reduced = this.reduced || counter.economy
    const speed = reduced ? 1 : 1 - Math.exp(-dt * 13)
    this.elapsed += Math.min(0.12, dt)
    this.tick()
    if (this.bench.applying) {
      this.bench.advance(s, dt, this.reduced)
      if (!this.bench.applying && s.rushed) this.expire()
    }
    const before = counter.reveal
    counter.advanceFX(Math.min(.28, dt))
    if (before < .65 && counter.reveal >= .65) this.sound.play('clank')
    if (s.phase === 'intro') {
      this.arrival += dt
      counter.enter = reduced ? 1 : ease(this.arrival / 0.63)
    } else if (s.phase === 'arrival') {
      this.arrival += dt
      counter.enter = 1
      counter.lift = ease(this.arrival / 0.45)
      if (this.arrival >= 0.45 || reduced) this.finishArrival()
    }
    counter.mood *= 1 - Math.min(1, dt * 1.03)
    counter.uv += (Number(this.uv && !this.bench.tool) - counter.uv) * speed
    if (this.balance) {
      const b = this.balance
      const target = b.gaze === 'watching' ? 0 : b.gaze === 'warning' && !reduced
        ? 0.39 + 0.6 * b.lookLeft / b.lookDuration : 1
      counter.turn += (target - counter.turn) * speed
    } else this.inspection.update(dt, reduced)
    counter.reducedMotion = this.reduced
    const points = counter.render(reduced ? 0 : this.elapsed, this.balance, this.inspection.pointers.size > 0)
    if (!counter.bout) this.rain.draw(this.reduced ? 0 : this.elapsed, counter.venue.weather)
    if (s.phase === 'inspect' && points) {
      if (this.bench.tool) hud.inquiry.position(counter.sitePoints)
      else hud.positionMarkers(s, points)
    }
    if (this.balance && points) this.scaleUI.position(counter.dishPoint)
  }
}

// The manifest is useful on a web origin. WebKit rejects a file: manifest
// as a cross-origin request even when index.html sits right beside it.
const manifest = $('app-manifest')
if (manifest && /^https?:$/.test(location.protocol)) manifest.href = manifest.dataset.href

// Paint the local title first. Context creation can stall the main thread
// while an older graphics driver starts. Leave a visible recovery path.
requestAnimationFrame(() => requestAnimationFrame(() => {
  try {
    if (window.WebGL2RenderingContext && $('scene').getContext('webgl2', {
      alpha: true, antialias: true, powerPreference: 'high-performance'
    })) {
      new Game()
      return
    }
    $('unsupported').hidden = false
  } catch (err) {
    $('boot-error').hidden = false
    console.error('Could not open the counter', err)
  }
}))

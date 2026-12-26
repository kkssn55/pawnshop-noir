import { Counter, createRenderer } from './scene/room.js'
import { prepareModels, prepareInterior } from './scene/models.js'
import interiorSlots from './interior-slots.json'
import { Rain } from './scene/rain.js'
import { HUD } from './ui/hud.js'
import { Cinema } from './ui/cinema.js'
import { BalanceView } from './ui/balance.js'
import { Display, preference } from './ui/display.js'
import { $, money } from './ui/markup.js'
import { Session, initialLanguage, MISS_COST } from './game/session.js'
import { drawCases, incidents } from './game/catalog.js'
import { Inspection } from './game/inspection.js'
import { Balance, GOODS } from './game/balance.js'
import { Bench } from './bench.js'
import { Sound } from './sound.js'

const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
const now = () => performance.now()

class Game {
  constructor(renderer) {
    this.renderer = renderer
    this.hud = new HUD(initialLanguage(navigator.language))
    this.scaleUI = new BalanceView(this.hud)
    this.sound = new Sound(preference('muted') === 'true', () => this.showSound())
    this.cinema = new Cinema(this.hud, this.sound, muted => this.setMuted(muted))
    this.display = new Display(() => this.resize())
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.lastClock = this.lastFrame = now()
    this.elapsed = this.slowFrames = this.lastBeat = 0
    this.bind()
    this.restart(true)
    this.display.sync()
    if (this.display.mobile && !preference('play-guide')) {
      this.hud.playGuide(this.display.ios, this.display.installed)
      preference('play-guide', 'seen')
    }
    requestAnimationFrame(time => this.frame(time))
  }

  layoutCounter() {
    if (this.counter) return
    this.counter = new Counter(this.renderer, $('room'))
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
    const { rotationButton, turned, active } = this.display
    this.hud.fullscreen(rotationButton ? turned : active, rotationButton)
    const size = this.hud.game.clientWidth + '/' + this.hud.game.clientHeight + '/' + this.display.turned
    if (size === this.size) return
    this.size = size
    this.cancelDrag()
    this.inspection?.pointers.clear()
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
        // The sound button acts on what it shows. Starting the sound here on
        // the way down would let the click that follows turn it off again.
        const press = !event.key || ['Enter', ' '].includes(event.key)
        if (press && event.target.closest?.('#sound')) return
        this.sound.unlock()
      }, { capture: true, passive: true })
    }
    document.addEventListener('click', event => {
      if (this.cinema.active) return
      const button = event.target.closest('[data-action]')
      if (!button || button.disabled) return
      if (this.hud.active && !this.hud.modal.contains(button)) return
      if (button.dataset.action === 'discover' && event.detail !== 0) return
      this.action(button.dataset.action, button.dataset)
    })
    document.addEventListener('keydown', e => this.key(e))
    $('scrim').addEventListener('click', e => {
      if (e.target === $('scrim')) this.dismiss()
    })
    const area = this.hud.balance
    area.addEventListener('touchstart', e => {
      if (e.target.closest('[data-good]')) e.preventDefault()
    }, { passive: false })
    area.addEventListener('pointerdown', e => this.beginDrag(e))
    area.addEventListener('pointermove', e => this.drag(e))
    area.addEventListener('pointerup', e => this.endDrag(e))
    for (const type of ['pointercancel', 'lostpointercapture']) {
      area.addEventListener(type, e => {
        if (e.pointerId === this.pointer?.id) this.cancelDrag()
      })
    }
    area.addEventListener('click', e => {
      const id = e.target.closest('[data-good]')?.dataset.good
      if (id && !e.detail && !this.hud.active) this.selectGood(id)
    })
    document.addEventListener('visibilitychange', () => {
      this.cancelDrag()
      if (this.cinema.active) this.cinema.visibility?.()
      else this.sound.pause(document.hidden)
      this.lastClock = this.lastFrame = now()
      // The phone may have been turned meanwhile, or the browser may have
      // dropped the picture. Measure again and draw it anew.
      if (document.hidden) return
      this.size = null
      this.display.sync()
    })
    window.addEventListener('blur', () => this.cancelDrag())
    // The browser reports a new size between the frame and the refresh, even if
    // a phone still had the old one at the last event about being turned. The
    // canvases are empty now, so there is no time to wait for the next frame.
    new ResizeObserver(() => {
      this.display.sync()
      this.refill()
    }).observe(this.hud.game)
  }

  dismiss() {
    if (['result', 'expired', 'argument'].includes(this.hud.active) ||
        (this.hud.active === 'offer' && this.session.rushed)) return
    this.action('close')
  }

  // Progress between customers, saved as plain JSON. A damaged or outdated
  // save is ignored and the shift simply starts from the beginning.
  saved() {
    try {
      return JSON.parse(preference('save') || 'null')
    } catch {
      return null
    }
  }

  save() {
    const s = this.session
    const active = s.history.length > 0 && s.history.length < s.lineup.length && !s.settlement
    preference('save', active ? JSON.stringify(s) : '')
  }

  restart(resume = false) {
    // Draw every refresh up to 100 Hz. Faster screens skip evenly, so 120 Hz
    // gets 60 frames. The limit has to stay clear of any refresh interval.
    this.spacing = 0.0092
    this.uneven = this.lastStep = 0
    this.cancelDrag()
    this.bench?.close(this.session)
    this.counter?.clear()
    this.hud.loading(false)
    const previous = this.session?.lineup.map(c => c.model) || (preference('last-lots') || '').split(',')
    const preset = (new URLSearchParams(location.search).get('lots') || '').split(',')
    const saved = resume ? this.saved() : null
    const wanted = preset.some(Boolean) ? preset : saved?.lots || []
    this.session = new Session(drawCases(previous, wanted))
    if (!(saved && this.session.restore(saved))) preference('save', '')
    this.prepareVisit(this.session.index)
    this.hud.close()
    this.hud.setLight(false)
    this.hud.tip.hidden = true
    this.balance = null
    this.uv = false
    this.draw()
  }

  prepareVisit(index) {
    const c = this.session.lineup[index]
    if (c) prepareModels([c.character, c.model])
    if (!this.counter?.interior.ready) prepareInterior(Object.keys(interiorSlots))
  }

  async loadScene(pending) {
    const version = this.counter.version
    this.hud.loading(true)
    await pending
    if (this.counter.version !== version) return
    this.hud.loading(false)
    this.freshCut = 2
    this.lastClock = this.lastFrame = now()
  }

  begin() {
    const { session, hud } = this
    hud.close()
    hud.tip.hidden = true
    this.waitShown = false
    this.uv = false
    hud.setLight(false)
    this.draw()
    this.layoutCounter()
    this.loadScene(this.counter.showCase(session.index, session.current, pct => hud.loadingProgress(pct)).then(() => {
      if (this.session === session && session.phase === 'intro') {
        this.counter.rig.beginIntro(session.index, this.motion.matches)
      }
    }))
    this.inspection.reset(session.current.pose)
    this.arrival = 0
    // Without motion the visitor is there at once. A slow device keeps the
    // first picture of the room, even one drawn behind the menu.
    this.counter.enter = this.motion.matches || this.counter.economy ? 1 : 0
    this.counter.lift = 0
    this.lastClock = this.lastFrame = now()
  }

  draw() {
    this.hud.draw(this.session, !this.sound.on, this.uv)
  }

  finishArrival() {
    if (this.session.phase !== 'arrival') return
    this.session.arrive()
    this.counter.enter = this.counter.lift = 1
    this.counter.rig.snapToAnchor()
    this.sound.play('wood')
    this.hud.game.dataset.phase = 'inspect'
    this.hud.markers.hidden = false
    this.lastClock = now()
  }

  setMuted(muted) {
    this.sound.setMuted(muted)
    preference('muted', String(muted))
    this.showSound()
  }

  showSound() {
    this.hud.sound(!this.sound.on, this.sound.unavailable)
  }

  setUV(uv) {
    this.bench.close(this.session)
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
    hud.header(s, !sound.on)
    this.lastClock = this.lastFrame = now()
    if (s.rushed) return this.expire()
    hud.speak(s)
    hud.log(s)
    const { correct, before, after, bonus } = outcome
    const l = hud.pick
    if (correct) {
      counter.react('lie', this.motion.matches)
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

  openSecret() {
    if (!this.session.secret()) return
    this.hud.close()
    this.hud.tip.hidden = true
    this.balance = new Balance()
    this.loadScene(this.counter.showScale(this.balance))
    this.counter.reveal = this.motion.matches ? 1 : 0
    this.sound.play('wood')
    this.draw()
    this.scaleUI.build(this.balance)
  }

  leaveSecret() {
    this.cancelDrag()
    if (!this.balance || !this.session.leaveSecret(this.balance.status)) return
    preference('save', '')
    this.hud.close()
    this.balance = null
    this.cinema.play(this.session.ending, () => {
      this.sound.play('ending')
      this.draw()
    })
  }

  startBalance() {
    if (this.balance.status !== 'ready') return
    this.balance.start()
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
    if (this.hud.active || document.hidden || this.bench?.applying) return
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
        this.counter.react('wait', this.motion.matches)
        hud.notify(hud.translate(s.voice.wait), '', 'time')
      }
      if (s.patience <= 15) this.beat(1 - s.patience / 15)
    } else if (b?.status === 'playing') {
      const { gaze, round } = b
      b.advance(dt)
      if (round !== b.round) {
        sound.play('combo')
        hud.stamp(hud.pick('거래 성사', 'Deal sealed'), b.round + ' / 3', 'gold', true)
      }
      if (b.gaze !== gaze && b.status === 'playing') sound.play(b.gaze === 'warning' ? 'warning' : b.gaze === 'away' ? 'light' : 'knock')
      if (b.gaze === 'warning' || b.remaining < 12) this.beat(1)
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
    this.scaleUI.read(b)
    if (b.status === 'playing' || this.hud.active) return
    this.pointer = null
    const won = b.status === 'won'
    this.sound.play(won ? 'jackpot' : 'caught')
    this.scaleUI.finish(b)
    this.hud.stamp(won ? this.hud.pick('완전 범죄', 'Clean getaway') :
      b.status === 'caught' ? this.hud.pick('들켰다', 'Busted') : this.hud.pick('마감', 'Closed'), '', won ? 'gold' : 'red', true)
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
    if (this.balance.drop(onDish)) this.sound.play('clank')
    this.refreshBalance()
  }

  action(action, data = {}) {
    const { session: s, hud, sound, inspection } = this
    const t = hud.translate, l = hud.pick
    const modal = hud.active
    this.tick()
    if (hud.active && !modal) return
    if (this.bench?.applying && action !== 'sound') return
    if (action === 'dismiss-guide' || action === 'start' || action === 'fullscreen' || action === 'menu') {
      hud.dismissGuide()
    }
    switch (action) {
      case 'dismiss-guide': return
      case 'start':
        if (s.phase !== 'opening') return
        if (this.display.mobile) this.display.enter({ automatic: true })
        s.start()
        preference('last-lots', s.lineup.map(c => c.model).join(','))
        sound.play('bell')
        this.begin()
        return
      case 'fullscreen':
        this.display.toggle()
        return
      case 'approach':
        s.approach(Number(data.index))
        hud.speak(s)
        this.counter.mood = 1
        this.counter.rig.focusCounter(this.motion.matches)
        this.lastFrame = now()
        sound.play('click')
        return
      case 'present':
        if (hud.busy) return
        s.present()
        this.arrival = 0
        this.freshCut = 1
        this.counter.rig.beginAppraisal(this.counter.itemHome, this.motion.matches)
        this.counter.renderer.domElement.dataset.camera = this.counter.rig.stage
        this.lastFrame = now()
        this.draw()
        return
      case 'dismiss-tip':
        hud.tip.hidden = true
        return
      case 'sound':
        // After a phone call the sound can be on and still not be heard. The
        // first press brings it back then, only the next one mutes.
        this.setMuted(sound.on && (sound.running || !sound.ctx))
        sound.play('light')
        return
      case 'menu':
        this.cancelDrag()
        this.inspection?.pointers.clear()
        this.bench?.close(s)
        sound.play('click')
        hud.menu(!!this.balance)
        return
      case 'ko':
      case 'en':
        hud.lang = action
        if (this.counter) this.counter.lastFrame = null
        this.draw()
        if (this.balance) {
          this.scaleUI.build(this.balance)
          this.scaleUI.position(this.counter.dishPoint)
        }
        hud.menu(!!this.balance)
        return
      case 'close':
        s.takeBack()
        hud.close()
        hud.game.dataset.phase = s.phase
        if (this.counter) this.counter.lastFrame = null
        this.lastClock = this.lastFrame = now()
        return
      case 'confirm-restart': hud.confirmRestart(); return
      case 'restart': preference('save', ''); this.restart(); return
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
        this.balance = new Balance()
        hud.close()
        this.balance.talk()
        this.startBalance()
        return
      case 'talk':
        this.balance.talk()
        this.scaleUI.build(this.balance)
        sound.play('click')
        return
      case 'start-balance': if (!hud.busy) this.startBalance(); return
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
          this.counter.react('caught', this.motion.matches)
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
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (this.cinema.active) return this.cinema.key(e)
    const key = e.key.toLowerCase()
    if (key === 'escape') {
      e.preventDefault()
      if (!$('orientation').hidden) this.hud.dismissGuide()
      else if (this.hud.active) this.dismiss()
      else if (this.bench?.tool) this.action('put-away')
      else if (this.balance?.carry) this.cancelDrag()
      else if (this.display.active) this.display.exit()
      else this.action('menu')
      return
    }
    if (this.hud.active) {
      if (key === 'tab') {
        const list = [...this.hud.modal.querySelectorAll('button:not([disabled])')]
        const at = list.indexOf(document.activeElement)
        e.preventDefault()
        list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
      } else if (!e.repeat && this.hud.active === 'bargain' && (/^[1-3]$/.test(key) || /^[abc]$/.test(key))) {
        const idx = /^[1-3]$/.test(key) ? Number(key) - 1 : 'abc'.indexOf(key)
        e.preventDefault()
        this.action('argue', { index: idx })
      } else if (!e.repeat && this.hud.active === 'offer' && /^[1-5]$/.test(key)) {
        const btn = this.hud.modal.querySelectorAll('.offer-btn:not([disabled])')[Number(key) - 1]
        if (btn) {
          e.preventDefault()
          this.action(btn.dataset.action, btn.dataset)
        }
      } else if (!e.repeat && (key === 'enter' || key === ' ') && !e.target.closest?.('button')) {
        const cta = this.hud.modal.querySelector('.primary:not([disabled])')
        if (cta) {
          e.preventDefault()
          this.action(cta.dataset.action, cta.dataset)
        }
      }
      return
    }
    if (this.hud.busy) return
    const { phase } = this.session
    const freeFocus = !e.target.closest?.('button')
    if (!e.repeat) {
      if (phase === 'opening' && (key === 'enter' || key === ' ') && freeFocus) {
        e.preventDefault()
        this.action('start')
        return
      }
      if (phase === 'intro') {
        if (this.session.question === null && (key === '1' || key === '2')) {
          e.preventDefault()
          this.action('approach', { index: Number(key) - 1 })
          return
        }
        if (this.session.question !== null && (key === 'enter' || key === ' ') && freeFocus) {
          e.preventDefault()
          this.action('present')
          return
        }
      }
      if (phase === 'receipt' && (key === 'enter' || key === ' ') && freeFocus) {
        e.preventDefault()
        this.action(this.session.departing ? 'next' : 'farewell')
        return
      }
      if (phase === 'ending' && (key === 'enter' || key === ' ') && freeFocus) {
        e.preventDefault()
        this.action('restart')
        return
      }
      if (phase === 'secret' && this.balance && this.balance.status !== 'playing' && (key === 'enter' || key === ' ') && freeFocus) {
        e.preventDefault()
        this.action(this.balance.status === 'brief' ? 'talk' : 'start-balance')
        return
      }
    }
    if (this.balance?.status === 'playing') {
      if (key === 'backspace') this.action('undo')
      else if (/^[1-3]$/.test(key) && !e.repeat) this.selectGood(GOODS[Number(key) - 1])
      else if ((key === ' ' || key === 'enter') && this.balance.carry) this.drop(true)
      else return
      e.preventDefault()
      return
    }
    if (phase !== 'inspect' || this.bench.applying) return
    if (this.bench.tool && !['1', '2', '3', '4', 'u'].includes(key)) {
      if (/^[abc]$/.test(key)) {
        this.action('site', { index: 'abc'.indexOf(key) })
        this.hud.ledger.querySelector('[data-action=apply-tool]')?.focus({ preventScroll: true })
      } else if (key === 'enter' && !e.repeat && freeFocus) this.action('apply-tool')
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
      case 'h': if (!e.repeat) this.action('hint'); break
      case 'n': if (!e.repeat) this.action('offer'); break
      case 'i': if (!e.repeat && this.session.incident) this.action('intercept'); break
      default: return
    }
    e.preventDefault()
  }

  paint() {
    const { counter, motion, elapsed, session: s, hud } = this
    // To paint everything again takes a while, on a fast device as well.
    if (counter.torn) this.slowFrames = 0
    const points = counter.render(motion.matches || counter.economy ? 0 : elapsed,
      this.balance, this.inspection.pointers.size > 0)
    // The rain comes second, because render() finds out when it was lost.
    this.rain.draw(motion.matches ? 0 : elapsed)
    if (!points) return
    if (s.phase === 'inspect') {
      if (this.bench.tool) hud.inquiry.position(counter.sitePoints)
      else hud.positionMarkers(s, points)
    }
    if (this.balance) this.scaleUI.position(counter.dishPoint)
  }

  // Nothing moves behind a window, or in a refresh that a fast screen skips.
  // But a new size empties the canvases, and so does a loss of memory. Paint
  // the counter once then, unless something else covers all of it.
  refill() {
    if (!this.counter?.stale || document.hidden || this.cinema.active || this.hud.busy) return
    this.paint()
  }

  // Pace by the time that the browser passes, not by the moment of this call,
  // which drifts by milliseconds. Chrome and Firefox pass the time of the
  // refresh. Safari passes the start of its update in whole milliseconds. That
  // is even enough for the 60 frames a second that it offers.
  frame(time) {
    requestAnimationFrame(next => this.frame(next))
    const dt = (time - this.lastFrame) / 1000
    const { counter, session: s, hud } = this
    if (document.hidden || this.cinema.active ||
        hud.active || hud.busy || s.phase === 'opening' || s.phase === 'ending') {
      this.lastFrame = time
      this.lastClock = now()
      return this.refill()
    }
    if (dt < this.spacing) return this.refill()
    this.lastFrame = time
    // A 90 Hz phone that cannot keep up jumps between 11 and 22 ms. If that
    // goes on for seconds, every second refresh looks steadier. This does not
    // concern 60, 75 and 120 Hz.
    const jump = Math.min(dt, this.lastStep) < 0.0128 && Math.max(dt, this.lastStep) > 0.018
    this.uneven = Math.max(0, this.uneven + (jump ? 2 : -1))
    this.lastStep = dt
    if (this.uneven > 300) this.spacing = 0.0128
    this.slowFrames = dt > 0.09 ? this.slowFrames + 1 : 0
    if (this.slowFrames >= 6) counter.economy = true
    const reduced = this.motion.matches || counter.economy
    const speed = reduced ? 1 : 1 - Math.exp(-dt * 13)
    this.elapsed += Math.min(0.12, dt)
    this.tick()
    if (this.bench.applying) {
      this.bench.advance(s, dt, this.motion.matches)
      if (!this.bench.applying && s.rushed) this.expire()
    }
    const before = counter.reveal
    counter.advanceFX(Math.min(.28, dt))
    if (before < .65 && counter.reveal >= .65) this.sound.play('clank')
    const maxStep = counter.economy ? 0.42 : 0.12
    const stepDt = this.freshCut > 0 ? (this.freshCut--, 0.016) : Math.min(maxStep, Math.max(0, dt))
    if (s.phase === 'intro') {
      this.arrival += stepDt
      counter.enter = reduced ? 1 : ease(this.arrival / 0.63)
      counter.rig.update(stepDt, counter.itemHome, this.motion.matches)
    } else if (s.phase === 'arrival') {
      this.arrival += stepDt
      counter.enter = 1
      counter.lift = this.motion.matches ? 1 : ease(this.arrival / 0.72)
      counter.rig.update(stepDt, counter.itemHome, this.motion.matches)
      if (this.arrival >= 1.45 || this.motion.matches) this.finishArrival()
    }
    counter.mood *= 1 - Math.min(1, dt * 1.03)
    counter.uv += (Number(this.uv && !this.bench.tool) - counter.uv) * speed
    if (this.balance) {
      const b = this.balance
      const target = b.gaze === 'watching' ? 0 : b.gaze === 'warning' && !reduced
        ? 0.39 + 0.6 * b.lookLeft / b.lookDuration : 1
      counter.turn += (target - counter.turn) * speed
    } else this.inspection.update(dt, reduced)
    this.paint()
  }
}

// Create the renderer with the page, not with the first visitor. A phone can
// take the 3D context away behind the title, and gives it back only if somebody
// already listens for that. Three.js does so from the start.
let renderer
try {
  renderer = createRenderer($('scene'))
} catch {
  $('unsupported').hidden = false
}
if (renderer) new Game(renderer)

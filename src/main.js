import { expose, holdFirstFrame } from './live/priority.js'
import { waitForGPU } from './scene/preflight.js'
import { Vault } from './ui/vault.js'
import { Counter } from './live/counter.js'
import { HUD } from './ui/hud.js'
import { Arrival } from './ui/arrival.js'
import { Graphics } from './ui/graphics.js'
import { Cinema } from './ui/cinema.js'
import { Rubbing } from './ui/rubbing.js'
import { bulletin, chart, deal, fileNight, nightCall, phoneClock, fork, forkClock } from './ui/book.js'
import { FinalAct } from './ui/finale.js'
import { Display, preference } from './ui/display.js'
import { $, money } from './ui/markup.js'
import { Session, initialLanguage, angleFor, ZOOM } from './game/session.js'
import { drawCases, incidents } from './game/catalog.js'
import { Inspection } from './game/inspection.js'
import { INK, HINT_COST } from './game/ledger.js'
import { Bench } from './bench.js'
import { Sound } from './sound.js'
import { Dialogue } from './voice/player.js'
import { tapes } from './ui/tapes.js'
import { fieldTest } from './ui/frame-check.js'

const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
const now = () => performance.now()

class Game {
  constructor(display) {
    this.display = display
    const options = new URLSearchParams(location.search)
    this.measuring = options.get('fps') === '1'
    this.hud = new HUD(initialLanguage(navigator.language))
    this.sound = new Sound(preference('muted') === 'true', () => {
      if (this.voice?.cut.active) this.voice.unvoiced()
      else this.voice?.stop()
      this.hud.sound(true, true)
    })
    this.voice = this.hud.voice = new Dialogue(this.hud, this.sound)
    this.voice.cut.onClose = () => {
      this.lastClock = this.lastFrame = now()
      this.schedule()
    }
    this.cinema = new Cinema(this.hud, this.sound, muted => this.setMuted(muted))
    this.incoming = new Arrival(this.hud)
    this.rubbing = new Rubbing(this.hud,this.display,this.sound)
    this.finale = new FinalAct(this.hud, this.sound)
    this.graphics = new Graphics(this.hud, this.display.mobile)
    this.graphics.onLost=()=>{
      this.voice.hold('graphics',true)
      this.cinema.visibility?.()
      this.sound.pause(true)
    }
    this.graphics.recover=canvas=>this.counter.recover(canvas)
    this.graphics.onRestore = () => {
      this.voice.hold('graphics',false)
      this.cinema.visibility?.()
      this.lastClock = this.lastFrame = now()
      this.counter.resize()
      this.sound.pause(this.display.blocked || document.hidden || this.cinema.active || this.voice.holds.has('cut'))
    }
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.lastClock = this.lastFrame = now()
    this.elapsed = this.slowFrames = this.lastBeat = 0
    this.bind()
    this.restart()
    this.resize()
    if (this.measuring) fieldTest(this)
    if(options.get('trace')==='live') globalThis.pawnshop=this
  }

  layoutCounter() {
    if (this.counter) return
    this.counter = new Counter($('scene'), $('venue'), this.sound)
    this.voice.cut.director = this.cinema.director = this.counter.director
    this.counter.director.onMotion = () => this.schedule()
    this.counter.director.onReframe = (hold,opacity=0) => {
      const game=this.hud.game
      game.classList.toggle('reframing',hold)
      if(hold)game.style.setProperty('--questions',String(opacity))
      else game.style.removeProperty('--questions')
    }
    this.graphics.watch($('scene'))
    this.graphics.watch($('venue'))
    // A translated clue or another row can raise the notebook while the
    // viewport stays put. Measure it on reflow, never inside the render loop.
    const ledger = this.hud.ledger
    this.fitLedger = () => this.counter.fitLedger(
      ledger.hidden || ledger.classList.contains('settled') ? null : ledger.offsetTop)
    this.ledgerObserver = new ResizeObserver(this.fitLedger)
    this.ledgerObserver.observe(ledger)
    this.inspection = new Inspection($('play'), this.counter,
      () => !this.display.blocked && this.session.phase === 'inspect' && !this.voice.cut.active && !this.hud.active && !this.bench.tool, index => this.discover(index), this.display.point)
    this.counter.occupied = () => this.inspection.occupied
    this.bench = new Bench(this.counter, this.inspection, this.hud, this.sound)
  }

  viewport(changed) {
    if (changed) {
      this.inspection?.pointers.clear()
      this.rubbing.selected = null
      if (this.vault) this.vault.pointer = null
      this.visibility('portrait',this.display.blocked)
    }
    if (this.display.blocked) return
    this.hud.fullscreen(this.display.mode)
    // Dynamic Safari toolbars emit a chain of one-pixel resizes. The DOM
    // follows dvh continuously, but allocate GL targets just once at rest.
    clearTimeout(this.pendingSize)
    if (this.display.mobile && !changed && this.hud.game.clientWidth === this.counter.canvasWidth &&
        Math.abs(this.hud.game.clientHeight - this.counter.canvasHeight) < 40) {
      this.pendingSize = setTimeout(() => {
        if (!this.display.blocked) this.resize()
      },100)
    } else this.resize()
    if (changed) this.vault?.draw()
  }

  visibility(reason, paused) {
    this.voice.hold(reason,paused)
    const move=this.counter?.director.move
    if(move)move.last=now()*.001
    if (this.cinema.active) this.cinema.visibility?.()
    else this.sound.pause(document.hidden || this.display.blocked || this.voice.holds.has('cut'))
    this.lastClock = this.lastFrame = now()
    this.schedule()
  }

  resize() {
    this.hud.fullscreen(this.display.mode)
    const size = this.hud.game.clientWidth + '/' + this.hud.game.clientHeight + '/' + devicePixelRatio
    if (size === this.size) return
    this.size = size
    this.inspection?.pointers.clear()
    this.inspection?.centerLamp()
    if(!this.graphics.paused)this.counter?.resize()
    this.fitLedger?.()
  }

  bind() {
    // Mouse presses may activate audio on down. Safari grants touch
    // activation at release, and a keyboard or switch may send just a click.
    for (const type of ['pointerdown', 'touchend', 'pointerup', 'keydown', 'click']) {
      document.addEventListener(type, event => {
        if (this.display.blocked) return
        if (type === 'pointerdown' && event.pointerType !== 'mouse') return
        this.sound.unlock()
      }, { capture: true, passive: true })
    }
    document.addEventListener('click', event => {
      if (this.display.blocked) return
      if (this.cinema.active || this.voice.cut.active || event.composedPath().includes($('cutscene'))) return
      const button = event.target.closest('[data-action]')
      if (!button || button.disabled) return
      if (this.hud.active && !this.hud.modal.contains(button)) return
      if (button.dataset.action === 'discover' && event.detail !== 0) return
      this.action(button.dataset.action, button.dataset)
    })
    document.addEventListener('keydown', e => this.key(e))
    $('scrim').addEventListener('click', e => {
      if (e.target === $('scrim') && this.hud.active!=='pairing') this.dismiss()
    })
    window.addEventListener('pagehide', () => this.voice.stop())
    document.addEventListener('visibilitychange', () => this.visibility('hidden',document.hidden))
  }

  dismiss() {
    const {active} = this.hud
    if (['expired','last-call','crossroads'].includes(active)) return
    if (active==='pairing') return this.action(this.session.canResume?'inspect-again':'proceed')
    if (active==='offer') return this.action('resume-table')
    if (active==='lowball') return this.action('back-offer')
    this.action('close')
  }

  restart() {
    this.hud.clearPrompt()
    this.voice.stop()
    this.voice.prologueSeen=false
    this.hud.game.classList.remove('departing','linking','reframing','passing')
    this.voice.hold('settings', false)
    this.bench?.close(this.session)
    this.counter?.clear()
    this.firstExposure=false
    this.incoming.clear()
    const previous = this.session?.lineup.map(c => c.model) || (preference('last-lots') || '').split(',')
    const preset = this.measuring ?
      [new URLSearchParams(location.search).get('lot')==='camera'?'camera':'watch','jewel_box','chalice'] :
      (new URLSearchParams(location.search).get('lots') || '').split(',')
    this.session = new Session(drawCases(previous, preset))
    this.layoutCounter()
    this.hud.close()
    this.hud.setLight(false)
    this.hud.tip.hidden = true
    this.uv = false
    this.draw()
    this.openShop()
  }

  async openShop() {
    const c=this.counter, night=this.session
    this.incoming.begin(0)
    try {
      await c.prepare(0,night.lineup[0],this.incoming.progress)
      if(this.session!==night||!c.ready) return
      if(this.display.blocked) await this.display.visible()
      if(this.session!==night||!c.ready) return
      const start=now()
      c.director.title()
      await waitForGPU(c.venue.renderer.getContext(),()=>this.session===night)
      c.director.protect=now()-start>135
      c.venue.timing.titleDraw=now()-start
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      if(this.session===night) {
        c.titleAt=now()
        this.incoming.clear()
      }
    } catch(error) {
      if(this.session===night) this.problem(error)
    }
  }

  problem(error) {
    this.incoming.clear()
    this.graphics.problem(false)
    console.warn('Unable to open the shop',error)
  }

  prepareVisit(index) {
    return this.counter.reserve(this.session.lineup[index],index)
  }

  begin(event) {
    const { session:s, hud, counter:c } = this
    hud.close()
    hud.tip.hidden = true
    this.waitShown = this.uv = false
    hud.setLight(false)
    this.inspection.reset(s.current.pose)
    this.arrival = c.lift = 0
    c.handling=false
    const title=event==='start'&&!this.motion.matches
    if(title)hud.game.classList.add('departing')
    this.draw()
    if(title)setTimeout(()=>hud.game.classList.remove('departing'),650)
    const greet=()=>{
      this.incoming.clear()
      hud.game.classList.remove('linking')
      this.voice.scene(s,event)
      if(!this.voice.cut.active) {
        c.director.entered=true
        c.director.connect(c.director.rest('intro'),this.motion.matches?0:.51)
      }
      this.lastClock=this.lastFrame=now()
      this.schedule()
    }
    if(event==='start' && c.ready && c.index===0) {
      if(this.voice.prologueSeen&&!c.director.entered&&!this.motion.matches) {
        // A title-screen preview may have been stopped in the street.
        // Continue through the doorway before the first customer speaks.
        hud.game.classList.add('linking')
        c.director.leave('intro')
        if(c.director.move) {
          c.director.move.callback=greet
          return
        }
      }
      return greet()
    }
    hud.loading(true)
    hud.game.classList.add('linking')
    const next=s.current
    const prepared=this.prepareVisit(s.index)
    c.director.waitFor(prepared,async()=>{
      if(this.session!==s||s.current!==next) return
      try {
        await c.prepare(s.index,next)
        if(this.session!==s||!c.ready||s.current!==next) return
        if(this.motion.matches) greet()
        else c.director.arrive(greet)
      } catch(error) {
        if(this.session===s)this.problem(error)
      }
    })
    this.schedule()
  }

  macro(on) {
    this.inspection.setMacro(on)
    this.hud.macro(on)
  }

  draw() {
    if (this.session.phase!=='inspect' && this.inspection?.macro) this.macro(false)
    this.hud.draw(this.session, this.sound.muted, this.uv)
    if (this.incoming.mode) this.incoming.translate()
    this.schedule()
  }

  revealTools() {
    if (!this.hud.game.classList.contains('passing')) return
    this.hud.game.classList.remove('passing')
    this.draw()
  }

  finishArrival() {
    if (this.session.phase !== 'arrival') return
    this.revealTools()
    this.hud.game.classList.remove('linking')
    this.session.arrive()
    this.counter.handling=false
    this.counter.phase='inspect'
    this.inspection.stillFor=null
    this.counter.lastGesture=now()
    this.prepareVisit(this.session.index+1)
    this.counter.enter = this.counter.lift = 1
    this.sound.play('wood')
    this.hud.game.dataset.phase = 'inspect'
    this.hud.markers.hidden = false
    this.lastClock = now()
  }

  setMuted(muted) {
    if (muted) this.voice.stop()
    this.sound.setMuted(muted)
    preference('muted', String(muted))
    this.hud.sound(muted)
  }

  setUV(uv) {
    this.bench.close(this.session)
    if (this.uv !== uv) {
      this.sound.play(uv ? 'uv' : 'light')
      this.counter.lastGesture = now()
      // The UV beam and the printed mark share the same focal plane.
      this.inspection.centerLamp()
    }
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
    const zoom = this.counter.effectiveZoom
    if (marker.facing<angleFor(clue)) {
      hud.notify(l('비스듬한 흔적','Oblique trace'),l('빛이 가장 선명할 때까지 천천히 기울이세요.', 'Turn the mark square to the light.'),'rotate')
      return
    }
    if (clue.micro && zoom < ZOOM) {
      hud.notify(l('미세한 흔적', 'A tiny trace'), l('확대한 뒤 다시 눌러 보세요.', 'Zoom in, then tap again.'), 'zoom')
      this.sound.play('click')
      return
    }
    if (clue.id===INK) {
      if (s.startPrint(this.uv,marker.facing,zoom)) {
        this.inspection.pointers.clear()
        this.rubbing.open(s)
        this.sound.play('cloth')
      }
      return
    }
    if (s.discover(clue.id,this.uv,marker.facing,zoom)) this.record(index)
  }

  record(index) {
    const { session:s, hud } = this
    const l = hud.pick, clue=s.current.clues[index]
    const marker=hud.markButtons[index]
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
    this.counter.lastFrame = null
    marker.hidden = true
    hud.speak(s)
    hud.log(s)
    this.voice.scene(s, 'discover', clue)
    const title = hud.translate(clue.title)
    if (clue.id===s.file.original.id && s.authentic)
      hud.notify(l('진품 확인','Original part')+' +'+money(s.terms.premium),
        l('매각가 상승 · 수배품 매입 시 경찰 +3','Higher resale · Buying a wanted original adds 3 police'),'coins')
    hud.stamp(label || (precise ? l('정밀 감정', 'Precise') : l('단서 기록', 'Recorded')),
      title+' · '+(multiplier > 1 ? '×' + multiplier.toFixed(1) + '  ' : '') + '+' + money(fee),
      label ? 'red' : 'gold', !!label || multiplier === 2)
  }

  callOut() {
    const { session: s, hud, sound, counter } = this
    const outcome = s.callOut(hud.inquiry.index, hud.inquiry.id)
    if (!outcome) return
    hud.close()
    counter.lastFrame=null
    this.draw()
    this.lastClock = this.lastFrame = now()
    this.voice.scene(s)
    this.counter.director.settle(s.phase,this.motion.matches)
    const { correct, before, after, bonus } = outcome
    const l = hud.pick
    if (correct) {
      counter.react('lie', this.motion.matches)
      sound.play('impact')
      if (bonus) sound.play('combo')
      const price = money(before) + ' → ' + money(after)
      const reward = bonus ? `×${s.multiplier.toFixed(1)}  +${money(bonus)}` : ''
      hud.stamp(l('반박 성공', 'Lie exposed'), price, 'red', true)
      if (bonus) hud.notify(l('정밀 감정 연속 성공','Precision streak'),reward,'coins')
    } else {
      sound.play('miss')
      counter.react('caught',this.motion.matches)
      hud.stamp(l('반박 실패','Bad match'),l('평판 −1','Reputation −1'),'red',true)
    }
  }

  expire() {
    const { session: s, hud } = this
    this.macro(false)
    this.bench.close(s)
    this.sound.play('caught')
    this.inspection.pointers.clear()
    this.counter.lift = s.index === 1 ? 1 : 0
    hud.game.dataset.phase = 'expired'
    hud.markers.hidden = true
    hud.expired(s)
    this.voice.scene(s)
  }

  afterChoice() {
    const {session:s,hud}=this
    hud.game.dataset.phase=s.phase
    fork(hud,s)
    this.voice.scene(s)
    const id=s.history.at(-1).branch.id
    this.finale.react(id)
    if (id === 'trap' && this.voice.cut.active) return // telephone switch on Vito's double take
    this.sound.play(({shut:'knock',shelter:'wood',wire:'phone',boat:'horn',tape:'uv',betray:'coins',walk:'bell',
      trap:'phone',bribe:'coins',quiet:'clank'})[id])
  }

  midnight() {
    this.hud.close()
    this.draw()
    nightCall(this.hud,this.session)
    this.voice.scene(this.session)
    if (!this.voice.cut.active) {
      this.counter.director.choice('midnight',this.motion.matches)
      this.sound.play('phone')
    }
    this.finale.ring()
  }

  showFilm() {
    this.finale.closeLine()
    this.hud.close()
    this.hud.tip.hidden = true
    this.hud.urgent(false)
    const {session:s} = this
    fileNight(s)
    this.cinema.play(s.ending,()=>{
      if (s.ending==='clean') this.sound.play('ending')
      this.results()
    })
  }

  results() {
    this.draw()
    this.voice.scene(this.session)
  }

  // Time-critical decisions share a real clock with input. A late
  // click cannot beat the timer while the last 3D frame is being drawn.
  tick(automatic=false) {
    const clock = now()
    // On a late display start after the two inspection buffers are ready,
    // or immediately on the first action. Never forgive a later delay.
    const dt = this.firstExposure ? 0 : (clock - this.lastClock) / 1000
    if (this.firstExposure) {
      if (holdFirstFrame(this.counter,automatic)) {
        this.lastClock=clock
        return
      }
      this.firstExposure=false
      this.counter.lastGesture=clock
      this.inspection.stillFor=null
    }
    this.lastClock = clock
    if (this.display.blocked || this.graphics.paused || this.hud.busy || this.counter?.director.move || document.hidden || this.bench?.applying || this.cinema.active || this.voice.cut.active) return
    const { session:s, hud, sound } = this
    // With motion off, the longest four admissions still take 16.06 s.
    // Keep choices clickable while reading, but start their countdown
    // after the same performance that a viewer of the cut would hear.
    if ((s.phase==='crossroads' || s.phase==='phone') && this.voice.current) return
    if (s.phase==='crossroads') {
      if (s.hesitate(dt)) return this.afterChoice()
      forkClock(hud,s)
      if (s.remaining<=7) this.beat(1-s.remaining/7)
      return
    }
    if (s.phase==='phone') {
      if (s.phoneTick(dt)) return this.showFilm()
      phoneClock(hud,s)
      this.beat(1-s.remaining/18)
      return
    }
    if (hud.active && hud.active!=='rubbing') return
    if (s.phase === 'inspect') {
      const before = s.eventSeen
      s.advance(dt)
      hud.inspect(s)
      if (!before && s.eventSeen) sound.play(incidents[s.current.model].sound)
      if (s.rushed) return this.expire()
      if (s.rubbing) {
        this.rubbing.clock(s)
        return
      }
      // Let a close inspection finish before the impatient gesture.
      // At low patience the warning takes priority even during a drag.
      if (!this.waitShown && hud.tip.hidden && !this.bench.tool && !this.counter.reaction && !s.incident &&
          ((s.idle >= 12 && this.inspection.canInterrupt) || s.patience <= 28)) {
        this.waitShown = true
        this.counter.react('wait', this.motion.matches)
        hud.notify(hud.translate(s.voice.wait), '', 'time')
      }
      if (s.patience <= 15) this.beat(1 - s.patience / 15)
    }
  }

  beat(tension) {
    if (now() - this.lastBeat > 1150 - tension * 676) {
      this.lastBeat = now()
      this.sound.heartbeat(tension)
    }
  }

  action(action, data = {}) {
    if (this.display.blocked) return
    if (action !== 'fullscreen') this.display.hideHelp()
    const { session: s, hud, sound, inspection } = this
    const t = hud.translate, l = hud.pick
    const modal = hud.active
    this.tick()
    if (this.graphics.paused || this.cinema.active || this.voice.cut.active || hud.active!==modal) return
    if (hud.busy && !['menu','ko','en','fullscreen','sound','close','dub-toggle','cut-toggle'].includes(action)) return
    if (this.bench?.applying && action !== 'sound') return
    if (hud.active === 'vault' && action !== 'close') return this.vault.action(action,data)
    const v = this.voice
    switch (action) {
      case 'cut-toggle':
        if (modal !== 'menu') return
        v.cut.toggle()
        hud.voiceControl()
        return
      case 'dub-toggle':
        if (modal !== 'menu' || !v.available) return
        v.toggle()
        hud.voiceControl()
        return
      case 'listen':
        if (v.current) v.stop()
        else if (s.phase === 'ending') this.results()
        else v.scene(s)
        return
      case 'replay':
        if (s.phase === 'ending' && data.film === s.ending) {
          // Settlement has already run. Only repaint the existing ledger.
          this.cinema.play(data.film, () => this.results())
        }
        return
      case 'tape':
        tapes(hud, s, Number(data.index ?? 0), Number(data.choice ?? -1))
        return
      case 'chart':
        if (s.phase==='ending') chart(hud,s)
        return
      case 'rewind':
        if (modal!=='chart' || !s.rewind(Number(data.index))) return
        this.lastClock=this.lastFrame=now()
        if (s.phase==='midnight') this.midnight()
        else {
          this.prepareVisit(s.index)
          sound.play('bell')
          this.begin()
        }
        return
      case 'vault':
        if (s.phase !== 'opening') return
        this.vault ??= new Vault(hud,this.counter,this.display.point)
        this.vault.open()
        return
      case 'start':
        if (s.phase !== 'opening' || hud.busy || !this.counter.ready) return
        if (this.display.mobile) this.display.enter({ automatic: true })
        s.start()
        if (!this.measuring) preference('last-lots', s.lineup.map(c => c.model).join(','))
        sound.play('bell')
        this.begin('start')
        return
      case 'fullscreen':
        if (this.display.native) this.display.exit()
        else if (!this.display.help.hidden) this.display.hideHelp()
        else this.display.enter()
        return
      case 'approach':
        if (s.phase!=='intro' || s.question!==null) return
        s.approach(Number(data.index))
        if (v.cut.available) {
          v.scene(s)
          if (v.cut.active) hud.retirePrompt(()=>hud.speak(s))
          else hud.speak(s)
        } else {
          // Inline captions bind to the new text before playback starts.
          hud.speak(s)
          v.scene(s)
        }
        this.counter.mood = 1
        sound.play('click')
        return
      case 'present':
        if (hud.busy || s.phase!=='intro' || s.question===null) return
        this.counter.director.handoff(this.motion.matches)
        this.counter.handling=true
        s.present()
        this.arrival = 0
        if(this.motion.matches) this.draw()
        else {
          hud.retirePrompt(()=>this.revealTools())
          hud.game.classList.add('passing','linking')
        }
        v.scene(s)
        return
      case 'dismiss-tip':
        if (v.current?.target === '#tip p') v.stop()
        hud.tip.hidden = true
        return
      case 'sound':
        this.setMuted(!sound.muted)
        sound.play('light')
        return
      case 'menu':
        this.inspection?.pointers.clear()
        this.inspection?.centerLamp()
        this.bench?.close(s)
        sound.play('click')
        v.hold('settings', true)
        hud.menu()
        return
      case 'ko':
      case 'en':
        hud.lang = action
        if (hud.busy) this.incoming.translate()
        if (this.counter) this.counter.lastFrame = null
        this.draw()
        hud.menu()
        return
      case 'close':
        if (hud.active === 'vault') this.vault.close()
        if (['pairing','offer','last-call','expired'].includes(modal)) return
        if (s.rubbing) s.rubbing=null
        hud.close()
        v.hold('settings', false)
        hud.game.dataset.phase = s.phase
        if (this.counter) this.counter.lastFrame = null
        this.lastClock = this.lastFrame = now()
        return
      case 'confirm-restart': hud.confirmRestart(); return
      case 'restart': this.restart(); return
      case 'farewell':
        s.farewell()
        hud.speak(s)
        v.scene(s)
        hud.log(s)
        sound.play('click')
        return
      case 'next':
        if (s.phase !== 'receipt') return
        s.next()
        if (s.phase==='midnight') {
          this.midnight()
        } else if (s.phase==='crossroads') {
          hud.game.dataset.phase=s.phase
          fork(hud,s)
          v.scene(s)
          if(!v.cut.active)this.counter.director.choice('crossroads',this.motion.matches)
          this.finale.ring(s.index===2?'duel':s.current.character)
          sound.play(['knock','horn','clank'][s.index])
          this.lastClock=now()
        } else this.begin()
        return
      case 'fork':
        if (s.choose(data.id)) this.afterChoice()
        return
      case 'move-on':
        if (s.moveOn()) {
          this.finale.closeLine()
          if (s.phase==='midnight') this.midnight()
          else this.begin()
        }
        return
      case 'answer-phone':
        if (!s.answerPhone()) return
        sound.play('click')
        hud.game.dataset.phase=s.phase
        nightCall(hud,s)
        v.scene(s)
        this.lastClock=now()
        return
      case 'rescue':
        if (s.finish('rescue')) {
          sound.play(s.lifeline==='boat'?'horn':'clank')
          this.showFilm()
        }
        return
      case 'witness-deal':
      case 'sell-book':
      case 'silence':
        if (s.finish(action==='witness-deal'?'witness':action==='sell-book'?'sell':'silence',Number(data.index ?? -1))) this.showFilm()
        return
      case 'read-ink':
        if (modal!=='rubbing' || !s.rubbing?.developed) return
        if (s.readPrint(data.code)) {
          hud.close()
          this.record(s.current.clues.length-1)
          this.lastClock=now()
        } else if (s.rushed) this.expire()
        else this.rubbing.miss()
        return
      case 'ultimatum':
        s.ultimatum()
        hud.close()
        hud.urgent(false)
        hud.game.dataset.phase = s.phase
        if (s.phase === 'offer') deal(hud,s)
        else this.begin()
        return
      case 'choose-claim': hud.inquiry.select(s,Number(data.index)); return
      case 'proof-step': hud.inquiry.step(s,Number(data.step)); return
      case 'choose-proof': hud.inquiry.select(s,undefined,data.proof); return
      case 'call-out':
        if (modal==='pairing') this.callOut()
        return
      case 'inspect-again':
        if (s.takeBack()) {
          hud.close()
          this.counter.lastFrame=null
          this.draw()
          this.lastClock=this.lastFrame=now()
        }
        return
      case 'resume-table':
        if (s.returnToTable()) {
          hud.game.dataset.phase=s.phase
          hud.inquiry.open(s)
        }
        return
      case 'proceed':
        if (!s.proceed()) return
        hud.game.dataset.phase=s.phase
        deal(hud,s)
        return
      case 'bluff':
        if (s.phase === 'offer') hud.inquiry.bluff(s)
        return
      case 'back-offer':
        if (s.phase === 'offer') deal(hud,s)
        return
      case 'settle': {
        if (!s.settle(data.choice)) return
        if (!s.settlement) this.prepareVisit(s.index + 1)
        hud.close()
        this.setUV(false)
        inspection.reset(s.current.pose)
        this.counter.mood = 1
        const { caught, net } = s.history.at(-1)
        sound.play('stamp')
        if (caught) {
          this.counter.react('caught', this.motion.matches)
          sound.play('caught')
          hud.stamp(l('허세 적발', 'Bluff exposed'), l('조직 +2', 'Mob +2'), 'red', true)
        } else {
          const bluff = data.choice === 'bluff'
          const label = bluff ? l('후려치기 성공', 'Bluff paid off') : l('거래 확정', 'Deal sealed')
          if (net > 0) sound.play(bluff ? 'combo' : 'coins')
          hud.stamp(label, (net > 0 ? '+' : '') + money(net), net >= 0 ? 'gold' : 'red', true)
        }
        this.draw()
        v.scene(s)
        this.counter.director.settle(s.phase,this.motion.matches)
        return
      }
    }
    if (s.phase === 'arrival') this.finishArrival()
    if (s.phase !== 'inspect') return
    switch (action) {
      case 'magnet':
      case 'acid':
        this.macro(false)
        this.bench.pick(s, action, this.uv)
        return
      case 'site': this.bench.select(s, Number(data.index)); return
      case 'apply-tool': this.bench.apply(s); return
      case 'put-away': this.bench.close(s); return
      case 'lamp': this.setUV(false); return
      case 'uv': this.setUV(true); return
    }
    if (this.bench.tool) return
    switch (action) {
      case 'test-report': hud.inquiry.report(s,data.tool); break
      case 'bulletin': bulletin(hud,s); break
      case 'ask':
      case 'probe': {
        const topic = action === 'probe' ? hud.lastNote : s.current
        if (!s.ask(topic)) return
        hud.tip.hidden = true
        hud.speak(s)
        if (action === 'probe') {
          const i = s.current.clues.indexOf(topic)
          hud.note(s, i, this.counter.marks[i])
          v.scene(s, 'probe', topic)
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
        v.scene(s, 'intercept')
        break
      case 'witness': {
        if (!s.witness) return
        const record = incidents[s.current.model]
        hud.open('story', hud.title(l('사건 기록', 'Incident note'), t(record.title)) +
          `<p>${t(record.result)}</p><button class="primary" data-action="close">${l('감정 계속', 'Continue inspection')}</button>`)
        v.scene(s, 'witness')
        break
      }
      case 'flip': inspection.flip(); sound.play('click'); break
      case 'macro':
        this.macro(!inspection.macro)
        sound.play('click')
        break
      case 'zoom':
        if (inspection.magnification > 1.11) inspection.magnification = 1
        else inspection.magnification = this.counter.compact ? 1.29 : 1.4
        break
      case 'reset-view': this.macro(false); inspection.reset(s.current.pose); break
      case 'note': {
        const i = Number(data.index)
        hud.note(s, i, this.counter.marks[i])
        v.scene(s, 'note', s.current.clues[i])
        break
      }
      case 'hint': {
        const next = s.current.clues.find(c => !s.found.has(c.id))
        if (next) {
          s.penalize(HINT_COST)
          if (s.rushed) return this.expire()
          hud.notify(l('감정사의 직감','Appraiser’s instinct')+' · −'+HINT_COST+'s', t(next.hint), 'tip')
        }
        break
      }
      case 'discover': this.discover(Number(data.index)); break
      case 'offer':
        if (!s.offer()) return
        this.macro(false)
        hud.urgent(false)
        sound.play('click')
        hud.game.dataset.phase = s.phase
        hud.inquiry.open(s)
        break
    }
  }

  key(e) {
    if (this.measuring) return
    if (this.display.blocked) return
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (this.cinema.active) return this.cinema.key(e)
    if (this.voice.cut.active) return this.voice.cut.key(e)
    const key = e.key.toLowerCase()
    if (key === 'escape') {
      e.preventDefault()
      if (this.hud.active) this.dismiss()
      else if (this.bench?.tool) this.action('put-away')
      else if (this.inspection?.macro) this.macro(false)
      else if (this.display.native) this.display.exit()
      else this.action('menu')
      return
    }
    if (this.hud.active) {
      if (this.hud.active==='rubbing' && key===' ' && !e.target.closest('button')) {
        e.preventDefault()
        if (!e.repeat) this.rubbing.sweep(this.session)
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
    if (this.inspection.macro && e.shiftKey && key.startsWith('arrow')) {
      const dx=Number(key==='arrowright') - Number(key==='arrowleft')
      const dy=Number(key==='arrowdown') - Number(key==='arrowup')
      this.inspection.pan(dx*this.counter.canvasWidth*.045,dy*this.counter.canvasHeight*.065)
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
      case 'z': if (!e.repeat) this.action('macro'); break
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

  // Only the counter and timed choices need the game clock. The gallery
  // owns its own loop. A film, title or results card schedules no draws.
  schedule() {
    if (this.checkComplete) return
    if (this.frameId != null || this.display.blocked || document.hidden || this.cinema.active || this.voice.cut.active ||
        this.session.phase === 'opening' || this.session.phase === 'ending') return
    this.frameId = requestAnimationFrame(() => this.frame())
  }

  frame() {
    this.frameId = null
    this.schedule()
    if (this.frameId == null) return
    const clock = now()
    const dt = (clock - this.lastFrame) / 1000
    const { counter, session: s, hud } = this
    if (this.graphics.paused) {
      this.lastClock = this.lastFrame = clock
      return
    }
    counter.phase=s.phase
    if (counter.director.go()) {
      this.lastClock=this.lastFrame=clock
      return
    }
    if (!counter.ready) return
    if (hud.active==='last-call' || hud.active==='rubbing' || hud.active==='crossroads') {
      if (dt < 1/30) return
      this.lastFrame=clock
      this.tick(true)
      return
    }
    if (hud.active === 'pairing' && !document.hidden && !hud.busy) {
      // Inspecting a recorded test must never repeat it or consume patience.
      this.lastClock = clock
      const view = hud.inquiry.preview
      if(counter.exhibit!==view) {
        this.lastFrame=clock
        hud.inquiry.fit()
        hud.inquiry.point(counter.review(this.elapsed,view,hud.inquiry.region))
      }
      return
    }
    if (document.hidden || hud.active || hud.busy) {
      this.lastClock = this.lastFrame = clock
      return
    }
    // An unconditional 68 Hz cutoff drops a 90 Hz panel to 45 Hz, and
    // discards early callbacks on 60 Hz devices just as a drag begins.
    if (dt < 1/68 && !this.inspection.manipulating && !counter.inMotion) return
    this.lastFrame = clock
    const reduced = this.motion.matches
    const speed = reduced ? 1 : 1 - Math.exp(-dt * 13)
    this.elapsed += Math.min(0.12, dt)
    this.tick(true)
    if (this.bench.applying) {
      this.bench.advance(s, dt, this.motion.matches)
      if (!this.bench.applying && s.rushed) this.expire()
    }
    const presenting = s.phase === 'arrival'
    if (presenting) {
      this.arrival += reduced ? dt : Math.min(dt,.085)
      counter.lift = Math.min(1,this.arrival/counter.director.handTime)
      hud.advancePrompt(this.arrival)
      if (counter.lift>=.744) hud.game.classList.remove('linking')
      if (counter.lift>=1) this.finishArrival()
    }
    counter.mood *= 1 - Math.min(1, dt * 1.03)
    const uv = Number(this.uv && !this.bench.tool)
    // Keep the switch and its visible light transition out of the
    // idle time used to prepare the next scan.
    if (counter.uv !== uv) counter.lastGesture = clock
    counter.uv += (uv - counter.uv) * speed
    if (Math.abs(uv - counter.uv)<.002) counter.uv = uv
    this.inspection.update(dt, reduced)
    counter.advanceFX(dt, s.phase === 'inspect' && this.inspection.occupied)
    counter.reducedMotion = this.motion.matches
    this.inspection.illuminate(s.phase==='inspect' && this.uv && !this.bench.tool)
    const points = counter.render(reduced ? 0 : this.elapsed, null, this.inspection.manipulating)
    // Shader compilation on the first visible inspection frame belongs
    // to the entrance, never to the player's sixty seconds.
    if (presenting && s.phase === 'inspect') {
      this.firstExposure = true
      expose(counter,waitForGPU)
      this.inspection.stillFor = null
      this.counter.lastGesture = now()
    }
    if (s.phase === 'inspect' && points) {
      if (this.bench.tool) hud.inquiry.position(counter.sitePoints)
      else hud.positionMarkers(s,points,counter.effectiveZoom,this.uv,counter.canvasWidth,counter.canvasHeight)
    }
  }
}

// The manifest is useful on a web origin. WebKit rejects a file: manifest
// as a cross-origin request even when index.html sits right beside it.
const manifest = $('app-manifest')
if (manifest && /^https?:$/.test(location.protocol)) manifest.href = manifest.dataset.href

// The orientation guide is available even before WebGL or audio exists.
// A device held upright at launch should not decode a shop full of models.
const display = new Display()
let game, launchPainted = false
display.change = changed => {
  if (game) return game.viewport(changed)
  if (display.blocked || !launchPainted) return
  // On touch WebKit the last frame of an unmultisampled canvas can be
  // deferred until the next draw. A stationary lot must appear immediately.
  const webkit = navigator.vendor?.startsWith('Apple') || /iPhone|iPad|iPod/.test(navigator.userAgent)
  if (window.WebGL2RenderingContext && $('scene').getContext('webgl2', {
    // The near layer can stay stationary through background-only camera work.
    alpha:true, preserveDrawingBuffer:webkit,
    antialias:webkit || !display.mobile || devicePixelRatio < 1.5, powerPreference:'high-performance'
  })) game = new Game(display)
  else $('unsupported').hidden = false
}
display.sync()

// Give the static title a presentation opportunity before either context
// can block the UI thread. Re-read orientation after the first paint.
// A resize or pageshow before this point can still show the rotate guide.
requestAnimationFrame(()=>requestAnimationFrame(()=>{
  launchPainted = true
  display.sync()
}))

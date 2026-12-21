import { Counter } from './scene/room.js'
import { Rain } from './scene/rain.js'
import { HUD } from './ui/hud.js'
import { Session } from './game/session.js'
import { Inspection } from './game/inspection.js'
import { Balance, WEIGHTS } from './game/balance.js'
import { Sound } from './sound.js'

const $ = id => document.getElementById(id)
const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
function preference(key, value) {
  try {
    if (value !== undefined) localStorage.setItem('pawnshop.' + key, value)
    return localStorage.getItem('pawnshop.' + key)
  } catch {
    // Sandboxed jam iframes and file URLs can disallow storage.
    return null
  }
}

class Game {
  constructor() {
    this.hud = new HUD(preference('language') === 'en' ? 'en' : 'ko')
    this.sound = new Sound(preference('muted') === 'true')
    this.counter = new Counter($('scene'), $('room'))
    this.rain = new Rain($('rain'))
    this.inspection = new Inspection($('play'), this.counter,
      () => this.session.phase === 'inspect' && !this.hud.active, index => this.discover(index))
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.lastFrame = performance.now()
    this.elapsed = 0
    this.slowFrames = 0
    this.bind()
    this.restart()
    requestAnimationFrame(() => this.frame())
  }

  bind() {
    for (const type of ['pointerdown', 'keydown']) {
      document.addEventListener(type, () => this.sound.unlock(), { capture: true })
    }
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-action]')
      if (!button || button.disabled) return
      // Pointer markers are resolved on pointerup, after differentiating a drag.
      if (button.dataset.action === 'discover' && event.detail !== 0) return
      this.action(button.dataset.action, button.dataset)
    })
    document.addEventListener('keydown', e => this.key(e))
    this.hud.modal.addEventListener('cancel', e => {
      e.preventDefault()
      this.action(this.hud.active === 'result' ? 'leave' : 'close')
    })
    this.hud.modal.addEventListener('click', e => {
      if (e.target !== this.hud.modal || this.hud.active === 'result') return
      const r = e.target.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.action('close')
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.updateBalance()
      this.sound.pause(document.hidden)
      this.lastFrame = this.lastBalance = performance.now()
    })
    window.addEventListener('resize', () => {
      this.counter.resize()
      this.rain.resize()
    })
  }

  restart() {
    this.session = new Session()
    this.begin()
  }

  begin() {
    const { session, hud, counter } = this
    this.balance = null
    this.uv = false
    hud.close()
    hud.tip.hidden = true
    hud.setLight(false)
    counter.showCase(session.index)
    this.inspection.reset(session.current.pose)
    this.arrival = 0
    counter.enter = counter.lift = 0
    this.draw()
    this.lastFrame = performance.now()
  }

  draw() {
    this.hud.draw(this.session, this.sound.muted, this.uv)
  }

  finishArrival() {
    if (this.session.phase !== 'arrival') return
    this.session.arrive()
    this.counter.enter = this.counter.lift = 1
    this.sound.play('wood')
    this.hud.game.dataset.phase = 'inspect'
    this.hud.markers.hidden = false
  }

  setUV(uv) {
    if (this.uv !== uv) this.sound.play('light')
    this.uv = uv
    this.hud.setLight(uv)
  }

  discover(index) {
    const { session, hud } = this
    const clue = session.current.clues[index]
    if (!clue || hud.markButtons[index]?.hidden || hud.active) return
    if (!session.discover(clue.id, this.uv)) return
    this.sound.play('clue')
    this.counter.mood = 1
    hud.markButtons[index].hidden = true
    hud.speak(session)
    hud.log(session)
    hud.notify(hud.translate(clue.title), hud.translate(clue.description), 'tick')
  }

  openSecret() {
    this.session.secret()
    this.hud.close()
    this.hud.tip.hidden = true
    this.balance = new Balance()
    this.counter.showScale()
    this.draw()
    this.hud.buildBalance(this.balance)
  }

  leaveSecret() {
    this.session.leaveSecret()
    this.hud.close()
    this.balance = null
    this.counter.showCase(this.session.index)
    this.inspection.reset(this.session.current.pose)
    this.draw()
  }

  updateBalance() {
    const state = this.balance
    if (state?.status !== 'playing' || this.hud.active) return
    const now = performance.now()
    const round = state.round
    state.advance((now - this.lastBalance) / 1000)
    this.lastBalance = now
    this.hud.readBalance(state)
    if (state.status === 'won' || state.status === 'lost') {
      this.sound.play(state.status === 'won' ? 'ending' : 'wood')
      this.hud.balanceResult(state)
    } else if (round !== state.round) {
      this.sound.play('bell')
    }
  }

  adjust(action) {
    this.updateBalance()
    if (!this.balance?.adjust(action)) return
    this.hud.readBalance(this.balance)
    this.sound.play('weight')
  }

  action(action, data = {}) {
    const { session: s, hud, sound, inspection } = this
    const t = hud.translate
    const l = hud.pick
    if (s.phase === 'arrival' && !['sound', 'menu'].includes(action)) this.finishArrival()
    switch (action) {
      case 'sound':
        sound.setMuted(!sound.muted)
        preference('muted', String(sound.muted))
        hud.sound(sound.muted)
        sound.play('light')
        return
      case 'menu':
        this.updateBalance()
        if (hud.active === 'result') return
        sound.play('click')
        hud.menu(!!this.balance)
        return
      case 'ko':
      case 'en':
        hud.lang = action
        preference('language', action)
        this.counter.lastFrame = null
        this.draw()
        if (this.balance) hud.buildBalance(this.balance)
        hud.menu(!!this.balance)
        return
      case 'close':
        if (s.phase === 'offer') {
          s.takeBack()
          hud.game.dataset.phase = 'inspect'
        }
        hud.close()
        this.lastBalance = this.lastFrame = performance.now()
        return
      case 'confirm-restart': hud.confirmRestart(); return
      case 'restart': this.restart(); return
      case 'next':
        if (s.phase !== 'receipt') return
        s.next()
        if (s.phase === 'ending') {
          sound.play('ending')
          this.draw()
        } else this.begin()
        return
      case 'secret':
        if (s.phase === 'ending') this.openSecret()
        return
      case 'leave': this.leaveSecret(); return
      case 'retry':
        this.balance = new Balance()
        hud.close()
        this.startBalance()
        return
      case 'start-balance': this.startBalance(); return
      case 'weight': this.adjust(Number(data.weight)); return
      case 'undo':
      case 'clear': this.adjust(action); return
      case 'settle':
        if (!s.settle(data.choice)) return
        hud.close()
        this.setUV(false)
        inspection.reset(s.current.pose)
        this.counter.mood = 1
        sound.play(s.history.at(-1).choice.cost ? 'coins' : 'wood')
        this.draw()
        return
    }
    if (s.phase !== 'inspect') return
    switch (action) {
      case 'ask':
        hud.tip.hidden = true
        s.ask()
        hud.speak(s)
        this.counter.mood = 1
        sound.play('click')
        break
      case 'lamp': this.setUV(false); break
      case 'uv': this.setUV(true); break
      case 'flip': inspection.flip(); sound.play('click'); break
      case 'zoom':
        if (inspection.magnification > 1.1) inspection.magnification = 1
        else inspection.zoomBy(1.48)
        break
      case 'reset-view': inspection.reset(s.current.pose); break
      case 'note': {
        const c = s.current.clues[Number(data.index)]
        hud.note(c, s.found.has(c.id))
        break
      }
      case 'focus':
        hud.close()
        inspection.face(this.counter.marks.find(mark => mark.id === hud.lastNote.id)?.normal || hud.lastNote.n)
        this.setUV(!!hud.lastNote.uv)
        break
      case 'discover': this.discover(Number(data.index)); break
      case 'offer':
        if (!s.complete) {
          const next = s.current.clues.find(c => !s.found.has(c.id))
          hud.notify(l('단서를 모두 찾아야 합니다', 'Find all the evidence'), t(next.hint), 'tip')
          return
        }
        s.offer()
        sound.play('click')
        hud.game.dataset.phase = 'offer'
        hud.offer(s)
        break
    }
  }

  startBalance() {
    this.balance.start()
    this.lastBalance = performance.now()
    this.hud.buildBalance(this.balance)
    this.sound.play('bell')
  }

  key(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || this.hud.active) return
    const key = e.key.toLowerCase()
    if (key === 'escape') {
      e.preventDefault()
      this.action('menu')
      return
    }
    if (this.balance?.status === 'playing') {
      if (key === 'backspace') this.adjust('undo')
      else if (/^[1-4]$/.test(key)) this.adjust(WEIGHTS[Number(key) - 1])
      else return
      e.preventDefault()
      return
    }
    if (this.session.phase !== 'inspect') return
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
      case 'f': if (!e.repeat) this.action('flip'); break
      default: return
    }
    e.preventDefault()
  }

  frame() {
    requestAnimationFrame(() => this.frame())
    const now = performance.now()
    const dt = (now - this.lastFrame) / 1000
    if (document.hidden || this.hud.active) {
      this.lastFrame = now
      return
    }
    // The ending has a blurred backdrop and no active input on the counter.
    const ending = this.session.phase === 'ending'
    if (dt < (ending ? 1 / 10 : 1 / 62)) return
    this.lastFrame = now
    const { counter, session, hud } = this
    this.slowFrames = !ending && dt > 0.09 ? this.slowFrames + 1 : 0
    if (this.slowFrames >= 6) counter.economy = true
    const reduced = this.motion.matches || counter.economy
    const speed = reduced ? 1 : 1 - Math.exp(-dt * 13)
    this.elapsed += Math.min(0.12, dt)
    if (session.phase === 'arrival') {
      this.arrival += dt
      counter.enter = ease(this.arrival / 0.61)
      counter.lift = ease((this.arrival - 0.41) / 0.45)
      if (this.arrival >= 0.86 || reduced) this.finishArrival()
    }
    counter.mood *= 1 - Math.min(1, dt * 1.03)
    counter.uv += (Number(this.uv) - counter.uv) * speed
    if (this.balance) this.updateBalance()
    else this.inspection.update(dt, reduced)
    const time = reduced ? 0 : this.elapsed
    this.rain.draw(this.motion.matches ? 0 : this.elapsed)
    const points = counter.render(time, this.balance, this.inspection.pointers.size > 0)
    if (session.phase === 'inspect' && points) hud.positionMarkers(session, points)
  }
}

if (window.WebGL2RenderingContext && $('scene').getContext('webgl2', {
  alpha: true, antialias: true, powerPreference: 'high-performance'
})) {
  new Game()
} else {
  $('unsupported').hidden = false
}

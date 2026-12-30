import { $ } from '../ui/markup.js'
import { icon } from '../ui/icons.js'
import { preference } from '../ui/display.js'
import { actors } from '../voice/lines.js'
import { activeAt } from './timeline.js'
// Dialogue and camera sample the same scene clock. All geometry is staged
// on the live counter before this overlay can become active.
export class Cutscene {
  constructor(dialogue) {
    this.dialogue = dialogue
    this.hud = dialogue.hud
    this.root = $('cutscene')
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.enabled = preference('cinematic') !== 'false'
    this.motion.addEventListener?.('change', () => {
      if (this.active && this.motion.matches) dialogue.stop()
    })
  }

  get available() { return this.enabled && !this.motion.matches }
  get active() { return !this.root.hidden }

  toggle() {
    this.enabled = !this.enabled
    preference('cinematic', String(this.enabled))
  }

  open() {
    const { root, hud, dialogue } = this
    const l = hud.pick
    this.closed = new Promise(resolve => { this.finish = resolve })
    this.previous = document.activeElement
    $('board').inert = $('scrim').inert = true
    root.setAttribute('aria-label', l('시네마틱 장면','Cinematic scene'))
    root.innerHTML = `
      <div class="verse" role="status" aria-live="polite" aria-atomic="true"><b></b><span></span></div>
      <button data-action="pause-cut"></button>
      <button class="advance-cut"></button>
      <button data-action="skip-cut">${l('건너뛰기','Skip')}${icon('skip')}</button>`
    this.line = root.querySelector('.verse')
    const [pause, advance, skip] = root.querySelectorAll('button')
    this.advance = advance
    this.pause = pause
    pause.onclick = () => {
      const held = !dialogue.holds.has('cut')
      dialogue.hold('cut', held)
      dialogue.sound.pause(held || document.hidden)
      this.control(held)
    }
    advance.onclick = () => {
      if (dialogue.holds.has('cut')) pause.click()
      if (this.nextBeat) {
        if (this.effect && this.effect.at <= this.nextBeat.start) this.effect = null
        dialogue.seekBeat(this.nextBeat.start)
      } else dialogue.next()
    }
    skip.onclick = () => dialogue.stop()
    this.control(false)
    root.hidden = false
    hud.game.classList.add('recording')
    skip.focus({ preventScroll:true })
  }

  control(held) {
    const label = held ? this.hud.pick('계속 재생','Resume') : this.hud.pick('일시 정지','Pause')
    this.pause.innerHTML = icon(held ? 'play' : 'pause')
    this.pause.setAttribute('aria-label', label)
    this.pause.title = label + ' (P)'
    this.root.toggleAttribute('data-held', held)
  }

  begin(cue, print) {
    if (!this.active) this.open()
    this.nextBeat = null
    this.root.dataset.take = cue.id
    this.root.dataset.actor = cue.speaker
    this.speaker = this.hud.translate(actors[cue.speaker])
    this.print = print
    // Each effect lives in a recorded pause. The edit clock also cancels
    // it on a skip or restart, with no orphan timers.
    this.effect = cue.id === 'pn0690' ? {at: print.captions[2].start - .76, name:'phone'} :
      cue.id === 'pn0627' ? {at: print.captions[2].end + .12, name:'click'} : null
    this.director?.begin(cue,print,this.hud.game.dataset.phase)
    this.at(0, false)
  }

  at(time, running, captionTime=time) {
    this.hud.advancePrompt(time)
    const { captions, cuts } = this.print
    const cut = activeAt(cuts, time) || cuts.at(-1)
    const part = activeAt(captions, captionTime)
    const next = captions.find(b => b.i > 0 && b.start > captionTime + .001)
    if (next !== this.nextBeat) {
      this.nextBeat = next
      const button = this.advance
      button.hidden = !next && !this.dialogue.queue.length
      button.dataset.action = next ? 'next-beat' : 'next-line'
      button.innerHTML = (next ? this.hud.pick('다음 구절','Next phrase') : this.hud.pick('다음 대사','Next line')) + icon('play')
      if (button.hidden && document.activeElement === button) button.nextElementSibling.focus()
    }
    if (this.cut !== cut) {
      this.cut = cut
      this.root.dataset.shot = cut?.name || 'counter'
    }
    this.director?.at(time,this.root.dataset.shot,running)
    if (this.part !== part) {
      this.part = part
      this.line.firstElementChild.textContent = part ? this.speaker : ''
      this.line.lastElementChild.textContent = part ? this.hud.translate(part) : ''
      if (part) this.line.dataset.beat = part.i
      else delete this.line.dataset.beat
    }
    if (this.effect && running && time >= this.effect.at) {
      this.dialogue.sound.play(this.effect.name)
      this.effect = null
    }
  }

  // No independent picture clock to pause under a voice hold.
  freeze() {}

  close() {
    if (!this.active) return
    this.hud.advancePrompt(Infinity)
    this.director?.leave(this.hud.game.dataset.phase)
    this.hud.game.classList.remove('recording')
    if (this.dialogue.holds.delete('cut')) this.dialogue.sound.pause(document.hidden)
    const {root} = this
    root.hidden = true
    root.replaceChildren()
    for (const k of ['take','actor','shot','held']) delete root.dataset[k]
    this.part = this.nextBeat = this.cut = this.print = this.effect = null
    this.line = this.advance = this.pause = null
    $('board').inert = !!this.hud.active
    $('scrim').inert = false
    if (this.previous?.isConnected) this.previous.focus({preventScroll:true})
    this.previous = null
    this.finish()
    this.finish = this.closed = null
    this.onClose?.()
  }

  key(e) {
    if (e.key === 'Tab') {
      const buttons = [...this.root.querySelectorAll('button:not([hidden])')]
      const i = buttons.indexOf(document.activeElement)
      buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus()
    } else if (e.key === 'Escape') this.dialogue.stop()
    else if (e.key === 'ArrowRight' && !e.repeat && !this.advance.hidden) this.advance.click()
    else if (e.key.toLowerCase() === 'p' && !e.repeat) this.pause.click()
    else return
    e.preventDefault()
  }
}

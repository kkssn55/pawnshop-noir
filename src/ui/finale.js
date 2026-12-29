import { $ } from './markup.js'

// Interludes remain on the same 3D counter while the choice clock runs.
export class FinalAct {
  constructor(hud, sound) {
    this.hud = hud
    this.sound = sound
  }

  react(id) {
    $('wire').dataset.decision = ['bribe','betray','shut','walk','quiet'].includes(id) ? 'red' : 'gold'
  }

  ring(id = 'phone') {
    this.closeLine()
    const root = $('wire')
    root.dataset.scene = id
    root.hidden = false
    if (id === 'phone') this.bell = setInterval(() => {
      if (this.hud.game.dataset.phase === 'midnight' && !document.hidden && !this.hud.voice?.cut.active) this.sound.play('phone')
    }, 4650)
  }

  closeLine() {
    clearInterval(this.bell)
    const root = $('wire')
    root.hidden = true
    delete root.dataset.scene
    delete root.dataset.decision
  }
}

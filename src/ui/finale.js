import { nightStill } from '../direction/cutscene.js'
import { $ } from './markup.js'

// Players choose how long to read each interlude. A still from that
// Tripo scene can hold indefinitely without a video loop or GL redraws.
export class FinalAct {
  constructor(hud, sound) {
    this.hud = hud
    this.sound = sound
  }

  prepare(ids) {
    this.plates = ids.map(id => {
      const image = new Image()
      image.decoding = 'async'
      image.fetchPriority = 'low'
      image.src = nightStill(id)
      return image
    })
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

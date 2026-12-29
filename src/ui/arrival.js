import { $ } from './markup.js'
import luca from '../arrivals/luca.webp'
import lucaTall from '../arrivals/luca-tall.webp'
import mara from '../arrivals/mara.webp'
import maraTall from '../arrivals/mara-tall.webp'
import vito from '../arrivals/vito.webp'
import vitoTall from '../arrivals/vito-tall.webp'
import shop from '../arrivals/shop.webp'
import shopTall from '../arrivals/shop-tall.webp'

// These small first frames come from tools/arrivals.mjs. They travel
// inside the game script so an interrupted GLB cannot leave an empty desk.
const plates = [[luca,lucaTall],[mara,maraTall],[vito,vitoTall],[shop,shopTall]]

export class Arrival {
  constructor(hud) {
    this.hud = hud
    this.image = $('arrival')
    this.badge = $('preparing')
    this.skip = $('quick')
    this.label = $('preparing-text')
    this.mode = null
  }

  begin(index) {
    this.clear()
    this.bypassed = false
    this.index = index
    this.mode = 'arrival'
    this.fit()
    this.hud.loading(true)
    this.progress(0, 2)
    this.badge.hidden = false
    this.slow = setTimeout(() => {
      this.skip.hidden = false
      this.translate()
    }, 1800)
  }

  progress = (done, count) => {
    this.done = done
    this.count = count
    this.translate()
  }

  rendering(pass) {
    if (!this.pass) {
      // The introduction can be longer than the network deadline. Give
      // the GPU its own escape control only if this phase actually lags.
      clearTimeout(this.slow)
      this.skip.hidden = true
      this.slow = setTimeout(() => {
        if (!this.bypassed) this.skip.hidden = false
      },1200)
    }
    this.pass = pass
    this.badge.dataset.pass = pass
    this.translate()
  }

  bypass() {
    this.bypassed = true
    this.skip.hidden = true
  }

  translate() {
    const l = this.hud.pick
    const steps = {
      turn:l('회전 준비','Preparing rotation'),
      lamp:l('조명 조절','Focusing the lamp'),
      uv:l('UV 단서 준비','Preparing UV ink')
    }
    this.label.textContent = steps[this.pass] || (this.done === this.count
      ? l('장면 준비 중', 'Setting the scene')
      : l('감정대 준비 중', 'Preparing the counter') + ' · ' + this.done + '/' + this.count)
    this.skip.textContent = l('기다리지 않고 진행', 'Continue now')
  }

  fit() {
    if (!this.mode) return
    const id = this.mode === 'cached' ? 3 : this.index
    const {clientWidth:w, clientHeight:h} = this.hud.game
    const tall = w <= h*1.1
    const key = plates[id][Number(tall)]
    // The portrait camera seats a guest at 28% of the screen. Crop
    // around that seat on very narrow displays to keep both ears in view.
    this.image.style.objectPosition = tall && id<3 ? '28% top' : ''
    if (this.key !== key) this.image.src = this.key = key
    this.image.hidden = false
  }

  painted(mode) {
    this.clear()
    if (mode === 'cached' || mode === 'portrait') {
      this.mode = mode
      this.fit()
    }
  }

  staged() {
    // Downloads are complete. Keep the guest plate until the first
    // WebGL frame, without offering a shortcut for a finished transfer.
    this.pass = null
    delete this.badge.dataset.pass
    clearTimeout(this.slow)
    this.skip.hidden = this.badge.hidden = true
  }

  clear() {
    this.staged()
    this.mode = null
    this.image.hidden = true
    this.hud.loading(false)
  }
}

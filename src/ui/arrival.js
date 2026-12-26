import { $ } from './markup.js'
import luca from '../arrivals/luca.webp'
import lucaTall from '../arrivals/luca-tall.webp'
import mara from '../arrivals/mara.webp'
import maraTall from '../arrivals/mara-tall.webp'
import vito from '../arrivals/vito.webp'
import vitoTall from '../arrivals/vito-tall.webp'
import boss from '../arrivals/boss.webp'
import bossTall from '../arrivals/boss-tall.webp'
import owner from '../arrivals/owner.webp'
import ownerTall from '../arrivals/owner-tall.webp'
import shop from '../arrivals/shop.webp'
import shopTall from '../arrivals/shop-tall.webp'

// These small first frames come from tools/arrivals.mjs. They travel
// inside the game script so an interrupted GLB cannot leave an empty desk.
const plates = [[luca,lucaTall],[mara,maraTall],[vito,vitoTall],[boss,bossTall],
  [owner,ownerTall],[shop,shopTall]]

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
    this.index = index
    this.mode = 'arrival'
    this.fit()
    this.hud.loading(true)
    this.progress(0, index===3 ? 5 : 2)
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

  translate() {
    const l = this.hud.pick
    this.label.textContent = this.done === this.count
      ? l('장면 준비 중', 'Setting the scene')
      : l('감정대 준비 중', 'Preparing the counter') + ' · ' + this.done + '/' + this.count
    this.skip.textContent = l('기다리지 않고 진행', 'Continue now')
  }

  fit() {
    if (!this.mode) return
    const id = this.mode === 'cached' ? 5 : this.mode === 'portrait' && this.index===3 ? 4 : this.index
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

  clear() {
    clearTimeout(this.slow)
    this.mode = null
    this.skip.hidden = this.image.hidden = this.badge.hidden = true
    this.hud.loading(false)
  }
}

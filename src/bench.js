import { DAMAGE_TIME, INERT_TIME } from './game/session.js'
import { money } from './ui/markup.js'

// A physical test borrows the normal inspection view. Keep the player's
// orbit, zoom and light intact when they put the instrument down.
export class Bench {
  constructor(counter, inspection, hud, sound) {
    Object.assign(this, { counter, inspection, hud, sound })
    this.tool = this.applying = null
  }

  pick(s, tool, uv) {
    if (this.tool === tool) return this.close(s)
    const { inspection, hud } = this
    if (!this.tool) {
      this.orbit = { uv, pose: [...inspection.target], zoom: inspection.magnification }
      inspection.reset([0, 0, 0])
      inspection.update(0, true)
    }
    this.tool = hud.game.dataset.tool = tool
    hud.tip.hidden = true
    hud.setLight(false, tool)
    hud.dialogue.inert = true
    this.select(s, -1)
  }

  select(s, index) {
    if (!this.tool || (index !== -1 && !s.canTest(this.tool, index))) return
    this.index = index
    this.counter.assayMode(this.tool, index)
    this.hud.inquiry.tools(s, this.tool, index)
    if (this.counter.sitePoints) this.hud.inquiry.position(this.counter.sitePoints)
    this.sound.play('click')
  }

  apply(s) {
    if (!this.tool || this.applying) return
    const result = s.test(this.tool, this.index)
    if (!result) return
    this.applying = result
    this.elapsed = 0
    this.counter.assayMode(this.tool, this.index, result)
    this.sound.play(result.hit ? result.tool : 'click')
    this.hud.inspect(s)
    this.hud.game.dataset.testing = ''
    this.hud.markers.hidden = this.hud.ledger.inert = true
  }

  advance(s, dt, reduced) {
    if (!this.applying) return
    const { counter, sound, hud } = this
    const { assay } = counter
    this.elapsed += dt
    // Show the actual contact even if a slow GPU misses the first frames.
    assay.progress = reduced ? .38 : Math.min(assay.progress + .24, this.elapsed / 1.42)
    if (reduced ? this.elapsed < .58 : assay.progress < 1) return
    const result = this.applying
    this.close(s)
    if (s.rushed) return
    const l = hud.pick
    const { hit, damaged, tool } = result
    hud.inquiry.result(s, result)
    if (hit) {
      const { multiplier, fee } = s.lastFind
      sound.play('clue', s.streak)
      hud.stamp(tool === 'magnet' ? l('철심 확인', 'Iron core') : l('도금 확인', 'Plating'),
        (multiplier > 1 ? '×' + multiplier.toFixed(1) + '  ' : '') + '+' + money(fee))
    } else {
      sound.play('miss')
      if (damaged) counter.react('caught', reduced)
      hud.stamp(damaged ? l('진품 손상', 'Damaged') : l('반응 없음', 'No reaction'),
        damaged ? `−${money(s.damage)} · −${DAMAGE_TIME}s` : `−${INERT_TIME}s`, 'red', damaged)
    }
  }

  close(s) {
    if (!this.tool) return
    const { inspection, hud, counter } = this
    this.tool = this.applying = null
    this.elapsed = 0
    delete hud.game.dataset.tool
    delete hud.game.dataset.testing
    hud.ledger.classList.remove('assay')
    hud.ledger.inert = hud.dialogue.inert = false
    counter.assayMode(null)
    inspection.reset(this.orbit.pose)
    inspection.magnification = this.orbit.zoom
    inspection.update(0, true)
    hud.setLight(this.orbit.uv)
    hud.markers.hidden = s.rushed
    hud.prepareMarkers(s)
    hud.log(s)
  }
}

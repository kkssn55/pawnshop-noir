// The optional fitting and scan-review tools can inspect the historical
// scale rig. Do not send the playable demo or its setup to the web build.
import { Counter as GameCounter } from '../src/scene/room.js'
import { group, halo } from '../src/scene/craft.js'
import { consignment } from '../src/scene/props.js'
import { makeScale, externalScale } from '../src/scene/scale.js'
import { ScaleBout } from '../src/scene/scale-bout.js'
import { panDetail } from '../src/scene/models.js'
import { GOODS } from '../src/game/balance.js'
import { makeGood, pile } from '../src/scene/goods.js'

export class Counter extends GameCounter {
  showScale() {
    // Vito stays on set for the final reverse angle. Retain this single
    // actor, not his lot, desk, reaction geometry or inspection textures.
    const vito = this.tripo && this.performer?.name === 'vito' ? this.performer : null
    vito?.removeFromParent()
    this.clear()
    this.enforcer = vito
    this.venue?.visit(3)
    this.renderer.domElement.dataset.item = 'scale'
    return this.install(['boss', 'scale', ...GOODS], (boss, scale, ...goods) => {
      this.addCustomer(3, boss)
      if (boss) {
        this.bossHead = boss.getObjectByName('Head') || boss
        this.turnArc = boss.userData.calibrated ? -1.84 : -1.48
        this.restAngle = this.bossHead.rotation.y
        this.restPitch = this.bossHead.rotation.x
      }
      const library = group(this.focus)
      library.visible = false
      this.goods = {}
      for (const [i, id] of GOODS.entries()) {
        this.goods[id] = goods[i] || makeGood(id)
        library.add(this.goods[id])
      }
      this.scale = scale ? externalScale(scale, !!goods[0]) : makeScale()
      if (scale && goods[0]) this.cargo = consignment(this.scale.cargo, goods[0])
      if (scale?.userData.calibrated) this.pivot.rotation.x = 0.153
      halo(this.focus, 0, scale ? -1.472 : -1.29, -0.9, 2.61, 0.48, 0x040304, 0.97)
      this.updatePile = pile(this.scale.dish)
      this.panDetail = panDetail([scale, ...goods])
      this.pivot.add(this.scale.root)
      // Stage the actual scans if the calibrated scale and its moving
      // sockets are present. Unfamiliar artist rigs use the general pan
      // fitter below and keep their own proportions and orientation.
      if (this.tripo && scale?.userData.calibrated && boss && goods.every(g=>g?.userData.calibrated)) {
        this.bout = new ScaleBout(this)
      }
      this.renderer.domElement.dataset.balance = this.bout ? 'salon' : 'counter'
    }, this.venue?.set.prepareSalon())
  }
}

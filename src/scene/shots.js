import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { externalScale } from './scale.js'
import { dressOwner } from './wardrobe.js'
import dialogue from '../subtitles.json'
import { payment, latchKey } from './props.js'
import { cashBundle, signReceipt } from './settlement.js'
import { vertexFill } from './fill.js'
import { dressContract } from './still-life.js'
import { chaseBalance } from './goldsmith.js'
import { offerLens } from './contract.js'
import { motionDetail } from './motion.js'
import { preparedModel } from './models.js'

const mix = T.MathUtils.lerp
const ramp = (t,a,b) => T.MathUtils.smoothstep(t,a,b)
const line = (a,b,f) => a.map((x,i) => mix(x,b[i],f))
const aspect = 16/9
const vertical = new T.Vector3(0,1,0)

// Derive a small nod from each line in media time. A seek, a replay and
// a skipped line all leave the neck at exactly the requested pose.
function inflection(t, cues) {
  const line = cues.find(c => t >= c.in && t < c.out)
  if (!line) return 0
  const age = t - line.in
  const stress = ramp(age,0,.143)*ramp(line.out-t,0,.218)
  return stress*(.015+.019*Math.sin(age*6.07+.39)+.007*Math.sin(age*12.18))
}

// Animate the shot on its own skeleton while sharing the uploaded buffers.
function double(source) {
  const model = clone(source)
  model.traverse(n => {
    if (n.isMesh) n.castShadow = n.receiveShadow = true
    if (n.isSkinnedMesh) {
      n.skeleton.pose()
      if (source.userData.retake) {
        for (const sleeve of ['SleeveL','SleeveR']) {
          const target=n.skeleton.getBoneByName(sleeve)
          if (target) target.quaternion.copy(source.getObjectByName(sleeve).quaternion)
        }
      }
    }
  })
  model.rotation.set(0,0,0)
  const root = new T.Group()
  root.add(model)
  return root
}

function look(root, yaw, pitch, lean, gaze = 0) {
  const head = root.getObjectByName('Head')
  const body = root.getObjectByName('Jacket')
  const eyes = root.getObjectByName('Gaze')
  if (head) head.rotation.set(pitch,yaw,-yaw*.12)
  if (body) body.rotation.x = lean
  if (eyes) eyes.position.x = gaze*.009
}

function lower(root, x, y, z, scale, yaw=0) {
  root.position.set(x,y,z)
  root.scale.setScalar(scale)
  root.rotation.y = yaw
}

// A missing background ornament can go unnoticed. A blank close-up cannot.
// For damage to a featured scan, play the intact original for that reel.
const requiredFor = {
  clean:['ledger','ashtray_cigar','hand_closeup','key_board'],
  hook:['ledger','coat_rack'],
  marked:['neon_sign','floor'],
  luca:['door','telephone'], mara:['neon_sign','ledger'],
  phone:['telephone','ledger'],
  silenced:['ledger','desk_lamp'], duel:['ledger','telephone'],
  arrested:['telephone','ledger']
}

// Only the appropriate two or three actors are borrowed. No GLB requests
// are made at the final blackout or on a change of projection.
export async function cast(counter, id) {
  const set = counter.venue?.set
  if (!set?.available || !requiredFor[id]?.every(key => set.library[key])) return null
  if (id==='luca' || id==='mara') {
    return counter.performer?.name===id ? {caller:counter.performer} : null
  }
  if (id==='marked' || id==='hook') await set.prepareSalon()
  if (['clean','arrested','phone'].includes(id)) return {}
  // The final visitor remains at the desk. Never borrow the room's cached
  // portrait as a cast member. Missing actors leave the fallback intact.
  const vito = counter.enforcer || (counter.performer?.name==='vito' ? counter.performer : null)
  if (id==='silenced' || id==='duel') return vito ? {vito} : null
  const boss = counter.performer?.name==='boss' ? counter.performer : id==='marked' && await preparedModel('boss')
  if (boss) dressOwner(boss,set.library.coat_rack)
  const scale = id==='hook' && await preparedModel('scale')
  if (id === 'hook') return vito && scale?.name === 'scale' ? { vito, scale } : null
  return vito && boss ? { vito, boss } : null
}

// A shot is a function of media time, not a simulation of elapsed frames.
// Seeking, resuming iOS, a brief stall or changing from film back to 3D
// therefore lands at the same point in the action, down to the beam recoil.
export class Reels {
  constructor(set, id, cast, economy = false) {
    this.set = set
    this.id = id
    this.materials = []
    set.reset()
    set.nodes.slip.value = set.receipts[Number(id === 'clean')]
    for (const [name, model] of Object.entries(cast)) {
      const copy = this[name] = double(model)
      set.props.add(copy)
    }
    if (id==='clean') {
      const { cash_bundle, receipt_paw } = set.library
      this.cash=cash_bundle ? cashBundle(cash_bundle) : payment(set.library.hand_closeup)
      if (receipt_paw) this.releaseSlip=signReceipt(set,receipt_paw,set.grip)
      this.key=latchKey(set.library.key_board)
      if (this.cash) set.props.add(this.cash)
      if (this.key) set.props.add(this.key)
    }
    if (id==='hook') {
      this.undress=dressContract(set)
      const cuffs = this.vito.getObjectByName('SeatedPaws')
      if (cuffs) {
        cuffs.visible=true
        set.props.add(cuffs)
        this.paws=cuffs.children
      }
    }
    if (this.scale) {
      const model = this.scale.children[0]
      model.traverse(n => {
        if (!n.isMesh) return
        n.material = n.material.clone()
        n.material.color.set(0xd4b890)
        n.material.metalness = .85
        n.material.roughness = .74
        this.materials.push(n.material)
      })
      this.balance = externalScale(model,true)
      this.gilt=chaseBalance(model,false,set.library.balance_scale)
    }
    if (economy) {
      this.reduceDetail()
      this.unlight = vertexFill(this.set.scene)
    }
  }

  reduceDetail() {
    this.restore ??= motionDetail(this.set.scene)
  }

  fullDetail() {
    this.restore?.()
    this.restore = null
  }

  close() {
    this.set.camera.zoom = 1
    this.set.camera.updateProjectionMatrix()
    this.fullDetail()
    this.unlight?.()
    this.set.props.traverse(n => n.skeleton?.dispose())
    this.undress?.()
    this.gilt?.close()
    this.releaseSlip?.()
    for (const prop of [this.cash,this.key]) {
      // The scanned bundle is a borrowed group, unlike the instanced fallback.
      prop?.geometry?.dispose()
      prop?.material?.dispose()
      prop?.dispose?.()
    }
    this.materials.forEach(m => m.dispose())
    this.set.reset()
    this.set.lighting()
  }

  draw(time, reduce = false, orbit) {
    this.set.lighting()
    const t = Math.min(15,Math.max(0,time))
    const freeze = {
      luca: 7.6, mara: 5.8, duel:4.63, phone: 2.4, arrested: t<3.1 ? 1.8 : 5.6, silenced:t<3 ? 1.8 : 4.6,
      clean: t < 4.8 ? 1.24 : t < 9.66 ? 6.9 : 13.03,
      hook: t < 4.74 ? 2.4 : t < 8.05 ? 6.7 : 11.8,
      marked: t < 5.14 ? 2.01 : 10.12
    }
    const options = this[this.id](reduce ? freeze[this.id] : t)
    options.time = reduce ? 0 : t
    options.fade = orbit?.inspect ? 0 : 1-ramp(t,0,.37)+ramp(t,14.55,15)
    if (orbit && (Math.abs(orbit.x)+Math.abs(orbit.y) > .002)) {
      // Arc around the current subject at the director's focus distance.
      // The fixed shot is rebuilt above each frame, so the player can
      // release at a cut without moving the next shot off its mark.
      const c = this.set.camera
      const distance = options.focus
      c.translateZ(-distance)
      c.rotateY(orbit.x * .177)
      c.rotateX(orbit.y * .102)
      c.translateZ(distance)
    }
    // Inspect a crop without altering the saved focal lengths.
    const camera=this.set.camera
    if (camera.zoom !== (orbit?.zoom || 1)) {
      camera.zoom=orbit?.zoom || 1
      camera.updateProjectionMatrix()
    }
    this.set.expose(options)
  }

  // A witness turns towards the knock. The close reverse angle on Mara
  // follows her gaze towards the stairs. Keep each painted face rigid.
  luca(t) { return this.witness(t,false) }
  mara(t) { return this.witness(t,true) }
  witness(t,mara) {
    const s=this.set,n=s.nodes
    n.uv_lamp.visible=n.loupe_tools.visible=n.cat_bed.visible=false
    n.armchair.visible=n.coat_rack.visible=n.cash_register.visible=false
    lower(n.desk_lamp,mara?-1.02:1.06,.002,-.41,.867,mara?.86:-.78)
    lower(n.ledger,.28,.008,.32,.94,.161)
    lower(n.telephone,-1.45,.008,-.32,.78,.84)
    n.neon_sign.position.x=mara ? 1.21 : -1.134
    const pull=ramp(t,0,7.83)
    const watch=ramp(t,1.02,1.79)-ramp(t,2.66,3.39)
    const beat=this.beat || 0
    const lean=ramp(t,6.35,7.71)-ramp(t,9.52,12.8)+(.76*beat)
    const glance=(this.betrayed ? -.46:.27)*beat
    const shift=.017*Math.sin(t*1.34)
    lower(this.caller,-.243,-.031+shift*.29,-1.34+.071*lean,mara?.346:.327,mara?.24:-.159)
    look(this.caller,(mara?-.163:.22)+shift+(mara?-.56:.62)*watch+glance,
      (mara?-.021:-.112)+.041*lean+.03*Math.sin(t*3.13),.013+.078*lean)
    s.key.position.set(mara?-.89:.59,.993,-.183)
    s.key.intensity=mara ? 2.61 : 2.21
    s.pool.position.set(mara?.568:-.88,1.053,.037)
    s.pool.color.set(0xbfdfff)
    s.red.position.set(-1.12,.91,-2.54)
    s.red.intensity=3.59
    s.rim.intensity=5.78
    s.rim.color.set(0xa4eeff)
    s.pool.intensity=mara ? 1.76 : 1.53
    s.top.intensity=5.15
    const orbit=mara?.66:-.64
    const eye=[orbit-.16*pull,.811+.125*pull,2.56-.48*pull]
    const target=[.176,(mara?.579:.69)-.021*pull,-1.316]
    const focus=s.aim(eye,target,30.26-2.19*pull,aspect,mara?.027:-.031)
    return {focus:focus-.258,iris:.018,dust:.61,lift:1.22,warmth:mara?-.19:.006}
  }

  // Vito leans across the line of sight between the ledger and the
  // receiver. The camera returns to that receiver after the decision.
  duel(t) {
    const s=this.set,n=s.nodes
    n.armchair.visible=n.uv_lamp.visible=n.loupe_tools.visible=n.cat_bed.visible=false
    n.coat_rack.visible=n.cash_register.visible=n.ashtray_cigar.visible=false
    lower(n.ledger,.071,.002,.014,.95,-.31)
    lower(n.desk_lamp,-1.289,0,-.48,.966,.69)
    lower(n.telephone,.586,.006,-.29,.666,-.42)
    n.neon_sign.position.x=-1.31
    const lean=ramp(t,1.7,4.99)-.51*ramp(t,6.21,8.17)
    const glance=ramp(t,.3,1.53)-ramp(t,1.92,2.91)
    const beat=this.beat||0
    lower(this.vito,-.292,.118,-1.366+.13*lean,.311,.078)
    look(this.vito,-.156+.48*glance+(this.betrayed?-.19:.42)*beat,
      .058+.109*glance+.062*lean-.11*beat+.012*Math.sin(t*4.17),.07*lean,.42*glance)
    s.key.position.set(-.791,.97,-.37)
    s.key.intensity=1.54
    s.pool.position.set(.56,.963,-.28)
    s.pool.color.set(0xadcefa)
    s.pool.intensity=1.42
    s.red.position.set(-1.33,1.18,-2.76)
    s.red.intensity=5.07+beat*1.74
    s.rim.color.set(0xa2e9ff)
    s.rim.intensity=5.427
    s.top.intensity=2.46
    const press=ramp(t,.33,8.41)
    const focus=s.aim([.846-.86*press,.703+.12*press,2.522-.49*press],
      [.125,.607+.071*press,-1.165],30.68-2.79*press,aspect,-.033)
    return {focus:focus-.076,iris:.016,dust:.48,lift:1.18,warmth:-.061}
  }

  // All the new shots are physical camera moves in the same set. The
  // telephone and the ledger stay in place through the decision and raid.
  phone(t, raid=false) {
    const s=this.set,n=s.nodes
    n.uv_lamp.visible=n.loupe_tools.visible=n.cat_bed.visible=false
    n.armchair.visible=n.ashtray_cigar.visible=n.cash_register.visible=false
    lower(n.desk_lamp,-1.18,0,-.32,.93,.77)
    lower(n.ledger,.64,.002,.28,1.16,-.32)
    const tremor=raid ? 0 : Math.sin(t*54)*.004*(1-ramp(t,0,3))
    lower(n.telephone,-.26+tremor,.009,.26,.94,.26)
    s.key.position.set(-1.14,.72,-.29)
    s.key.color.set(0xffbc68)
    s.key.intensity=1.55
    s.pool.intensity=1.62
    s.rim.intensity=4.35
    const red = .5+.5*Math.sin(5.67*t)
    if (raid) {
      s.red.position.set(-1.1,.63,-2.49)
      s.red.color.set(0xff0831)
      s.red.intensity=1+red*8
      s.rim.color.set(0x1f6fff)
      s.rim.intensity=3+15*(1-red)
      s.hinge.rotation.y=1.13*ramp(t,.7,2.86)
      s.top.intensity=.36
    }
    const sweep=ramp(t,-1.5,8)
    const cut = raid && t<3.1
    const focus=cut ? s.aim([.36,.77,1.72],[1.28,.31,-3.29],28.6,aspect,-.036)
      : s.aim([.36-.46*sweep,.73+.47*sweep,1.97-.41*sweep],[-.08+(raid?.41:.14)*sweep,.28,.13],34.6,aspect,raid ? -.13:-.028)
    return {focus:focus-.08,iris:.017,dust:.43,lift:1.12,warmth:raid ? -.39:.073}
  }

  arrested(t) { return this.phone(t,true) }

  silenced(t) {
    const s=this.set,n=s.nodes
    n.armchair.visible=n.uv_lamp.visible=n.loupe_tools.visible=n.cat_bed.visible=false
    n.coat_rack.visible=n.cash_register.visible=n.telephone.visible=false
    lower(n.ledger,.08,.001,.41,.91,-.183)
    lower(n.desk_lamp,-.977,.003,-.293,.915,.62)
    const lean=ramp(t,2.73,5.67)
    lower(this.vito,.071,.191,-1.308+.157*lean,.328,-.108-.025*lean)
    look(this.vito,-.054,.045+.072*lean+inflection(t,dialogue.silenced),.059*lean)
    s.key.position.set(-.824,.734,-.22)
    s.key.intensity=1.25
    s.red.position.set(-1.56,1.24,-2.47)
    s.red.intensity=5.6
    s.top.intensity=1.81
    s.rim.intensity=5.43
    s.rim.color.set(0xa2e8ff)
    s.pool.intensity=.95
    const near=t>3.05, sweep=ramp(t,0,6.22)
    const focus=s.aim(near ? [-.12,.816,1.41-.44*sweep] : [-.586+.42*sweep,.91,3.46-.51*sweep],
      [.052,near ? .796:.649,-1.28+.17*lean],near ? 21.4:25.8,aspect,-.027)
    return {focus:focus-.133,iris:.016,dust:.4,lift:1.02,warmth:-.153}
  }

  // A single retreat from the receipt to the door. Keep the paper,
  // telephone and ashtray in shot until the morning light takes over.
  clean(t) {
    const s = this.set
    const n = s.nodes
    n.coat_rack.visible=n.loupe_tools.visible=n.uv_lamp.visible=false
    n.armchair.visible=n.neon_sign.visible=n.cash_register.visible=false
    lower(n.ledger,-.383,-.003,.54,1.084,-.087)
    if (this.cash) lower(this.cash,-.872,.006,.961,.986,.408)
    if (this.key) {
      lower(this.key,-.359,.14,.789,1.921,1.34)
      this.key.rotation.x=.064
      this.key.rotation.z=.079
    }
    lower(n.ashtray_cigar,.229,-.003,.759,.401,.101)
    lower(n.telephone,-1.046,-.006,-.282,.57,.35)
    lower(n.desk_lamp,-1.496,-.002,.386,.728,.494)
    lower(n.key_board,-2.756,.576,-2.251,1.07,.214)
    n.crossing.visible=true
    const pull = ramp(t,1.641,4.75)
    // The cashier takes back the signed half. The duplicate stays on
    // the ledger, using the paper area of this very same scan.
    n.hand_closeup.visible=t<4.81
    lower(n.hand_closeup,-.096+2.87*pull,.237+.661*pull,.342-.202*pull,1.113,-.128-.39*pull)
    n.hand_closeup.rotation.x=.017-.362*pull+.037*Math.sin(t*3.116)
    n.duplicate.visible=!!n.duplicate.children[0]?.name.startsWith('tripo_node_856431a2')
    lower(n.duplicate,-.072,.159,.226,.956,-.139)
    n.duplicate.rotation.x=-.013
    n.lettering.value=-1
    n.opposite.position.set(2.119,-.914,-10.32)
    n.opposite.scale.x=5.766
    n.across.position.y=-1.01
    n.nextDoor.position.set(4.92,-1.03,-10.62)
    lower(n.post,2.656,-1.02,-7.276,1.354,.733)
    n.box.visible=false
    const retreat=ramp(t,-.156,10.194)
    const final=ramp(t,8.14,15.71)
    const sun=ramp(t,10.426,14.946)
    s.key.position.set(-1.324,.641,.41)
    s.key.intensity=1.47
    s.pool.position.set(-.352,1.306,.416)
    s.pool.intensity=1.747+sun*.51
    s.red.intensity=.147
    s.wash.intensity=1.366
    s.hinge.rotation.y=1.17*ramp(t,9.691,12.806)
    s.scene.background.setRGB(.068+sun*.75,.178+sun*.538,.21+sun*.298)
    s.dawn.position.set(.866,.949,-4.761)
    s.dawn.intensity=8.86*sun
    const eye=line([-.624,.671,2.216],[.21,.734,3.637],retreat)
    const target=line([-.433,.134,.688],[-.241,.396,-1.207],retreat)
    const range=s.aim(line(eye,[-.122,.806,3.272],final),line(target,[.023,.38,-1.221],final),33.42+2.1*retreat,aspect)
    const focus=range-.179-1.253*retreat+1.559*ramp(t,7.48,11.673)
    return {focus,iris:.019-.016*retreat,dust:.34,warmth:.012+sun*.231,dawn:sun*.236,lift:1.124,
      neon:null, sun:new T.Vector3(1.553,1.216,-4.23),
      ember:[n.ashtray_cigar.localToWorld(new T.Vector3(.114,.244,-.076)),1.02]}
  }

  // Vito holds the stare until the contract changes hands.
  hook(t) {
    const s = this.set, n=s.nodes
    n.coat_rack.visible=n.loupe_tools.visible=n.uv_lamp.visible=n.armchair.visible=false
    n.neon_sign.position.set(-1.31,1.,-3.03)
    n.neon_sign.visible = false
    n.lettering.value = 2
    n.window_rain.rotation.y=.481
    n.window_rain.position.set(-.606,-.867,-3.316)
    n.window_rain.scale.set(3.77,3.99,2.64)
    lower(n.shelf_goods_a,1.03,-.67,-2.98,1,-.594)
    n.shelf_goods_a.scale.set(1.43,2.94,1.1)
    lower(n.shelf_goods_b,1.91,-.34,-2.32,1,-.69)
    n.shelf_goods_b.scale.set(1.16,2.36,1.23)
    lower(n.shelf_goods_c,2.612,-.891,-1.83,2.119,-.664)
    lower(n.telephone,-1.321,-.006,-.223,.572,-.29)
    n.key_board.visible = false
    n.desk_lamp.visible = false
    // The sleeve reaches the binding before the ledger slides across the desk.
    const sign = ramp(t,7.79,9.25)
    const reach = ramp(t,6.12,7.61)-ramp(t,9.4,10.77)
    lower(n.ledger,.31-.067*sign,-.002,-.17+.256*sign,this.undress?1:.58,-.286-.094*sign)
    lower(n.ashtray_cigar,1.064,-.006,.731,.46,-.75)
    lower(this.vito,.405,.209,-1.206,.301,-.179)
    lower(this.scale,-.453,.377,-.398,.257,.09)
    this.balance.update({angle:-.038*Math.cos(t*3.21)})
    s.foot.value.set(-.453,-.398,.284)
    const nod = ramp(t,3.29,4.36)-ramp(t,4.591,6.417)
    const press = ramp(t,8.34,10.94)
    // Glance down to the ledger before reaching across. Keep the eyes,
    // the hat and every whisker locked to the skull during the turn.
    const check=ramp(t,5.98,6.28)-ramp(t,7.72,7.9)
    const pitch=.047+.028*nod-.02*press+.107*check+inflection(t,dialogue.hook)
    look(this.vito,-.146+.037*nod-.014*press+.054*check,pitch,
      .015*press+.007*Math.sin(t*1.93),.16-.35*nod)
    if (this.paws) {
      const [right,left] = this.paws
      // Curl the paw onto the cover before the book starts to move.
      // The wrist follows the book's translation and yaw about its pivot.
      const gesture=ramp(t,3.71,4.49)-ramp(t,4.71,5.86)
      const caution=ramp(t,3.83,4.55)-ramp(t,4.61,5.33)
      const lift=.085*Math.sin(Math.PI*reach)
      const push=sign*reach, yaw=-.094*push
      right.rotation.set(-.082*gesture,0,1.175-.227*gesture,'YXZ')
      lower(right,.926-.015*reach,.04152+.06395*reach+lift+.051*gesture,
        -1.293+.157*reach,1.67,-.19-.366*reach-.341*gesture)
      right.scale.z=1.933+.971*reach+.311*gesture
      right.position.x-=.31
      right.position.z+=.17
      right.position.applyAxisAngle(vertical,yaw)
      right.position.x+=.31-.067*push
      right.position.z+=-.17+.256*push
      right.rotateOnWorldAxis(vertical,yaw)
      left.rotation.set(-.164*caution,0,-1.175+.699*caution,'YXZ')
      lower(left,-.168,.04196+.071*caution,-1.173+.061*press,1.696,.035-.172*caution)
      left.scale.x*=-1
      left.scale.z=2.079
      n.wrists.value.set(.846-(.457+.066*sign)*reach,-.675+(.38+.254*sign)*reach,-.154,-.491+.054*press)
    }
    s.key.position.set(-.345,.836,-.4)
    s.key.intensity = 1.31
    s.red.position.set(-1.36,1.19,-2.61)
    s.red.intensity=3.36
    s.rim.color.set(0xafd3ff)
    s.rim.intensity=4.83
    s.pool.intensity=1.047
    s.top.intensity=3.4
    s.wash.intensity=.64
    return offerLens(s,t)
  }

  // A reverse angle through the scanned shopfront. The two enforcers are
  // the very actors that have just been at the counter.
  marked(t) {
    const s = this.set, n=s.nodes
    s.lighting(false,true)
    n.lettering.value=3
    n.armchair.visible=n.coat_rack.visible=n.loupe_tools.visible=n.uv_lamp.visible=false
    lower(n.desk_lamp,-.378,-.222,-3.144,.692,-3.22)
    lower(n.telephone,-1.933,-.23,-2.993,.479,-2.75)
    lower(n.ledger,-1.299,-.228,-3.14,.647,2.95)
    n.ashtray_cigar.visible=false
    const command=ramp(t,1.05,3.05)-ramp(t,4.46,6.24)
    const walk=ramp(t,5.15,9.27)
    lower(this.vito,-2.114+.061*command-.132*walk,.106,-1.864,.315,1.91+1.07*walk)
    lower(this.boss,-.768+1.626*walk,-.047,-1.927-.401*walk,.269,-1.972-1.206*walk)
    look(this.vito,.21*command,.08+command*.068+inflection(t,dialogue.marked.slice(0,2)),.097*command)
    look(this.boss,-.73*ramp(t,3.45,5.81),.036+.21*command,.064)
    s.key.position.set(-.371,.194,-3.136)
    s.key.color.set(0xffda9a)
    s.key.intensity=.761
    s.pool.position.set(-1.026,1.69,-4.413)
    s.pool.color.set(0x86dce3)
    s.pool.intensity=2.21
    s.wash.intensity=.16
    s.top.intensity=.54
    n.streetNeon.position.set(-4.59,.162,-4.29)
    n.streetNeon.visible=false
    s.dawn.color.set(0x59c1d6)
    s.dawn.position.set(4.043,.97,-5.4)
    s.dawn.intensity=19.26
    s.rim.position.set(-.914,.989,-.984)
    s.rim.intensity=11.46
    s.rim.color.set(0x72e9df)
    n.crate.position.set(2.956,-1.24,-3.8)
    n.letterbox.position.set(-3.43,-1.24,-4.49)
    s.red.position.set(-3.12,1.23,-4.892)
    s.red.intensity=4.39
    s.scene.environmentIntensity=.154
    s.scene.fog.color.set(0x0c2022)
    s.scene.fog.density=.057
    const f = ramp(t,-1.62,17.72)
    n.brickAlley.position.x=7.953
    n.brickLeft.position.set(-5.51,-1.24,-8.37)
    const eye=line([-1.017,.531,-5.336],[7.82,1.49,-12.737],f)
    eye[0] -= 1.24*Math.sin(f*Math.PI)
    const target=line([-1.193,.316,-2.552],[-.602,.561,-3.526],f)
    const focus=s.aim(eye,target,37.+3.*f,aspect,-.011)
    return {focus,iris:.004,wet:.5,lift:1.24,warmth:-.526,
      bank:[n.desk_lamp.localToWorld(new T.Vector3(-.067,.761,.085)),.645*(1.-ramp(t,6.41,9.72))],
      neon:[n.marquee.localToWorld(new T.Vector3(0,.5,0)),.52],
      practical:[n.fixture.localToWorld(new T.Vector3(0,.093,0)),.71]}
  }
}

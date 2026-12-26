import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { externalScale } from './scale.js'
import { dressOwner, expression } from './wardrobe.js'
import dialogue from '../subtitles.json'
import { ruby, token, payment, latchKey } from './props.js'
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

// Play the performance in media time. Leave a breath at the end of each
// line and let the jaw close completely between words or after a seek.
function speak(face, t, cues, glance, glare) {
  if (!face) return
  const line = cues.find(c => t >= c.in && t < c.out)
  const syllable = line ? t-line.in : 0
  const speech = line ? ramp(syllable,0,.143)*ramp(line.out-t,0,.218) : 0
  const stress = .35+.65*Math.pow(Math.sin(syllable*6.07+.39),2)
  const beat = Math.sin(syllable*13.02+.61*Math.cos(syllable*8.51))
  face.set(speech*stress*(.2+.8*beat*beat),Math.min(1,glance+glare))
}

// New bones, shared geometry and textures. The scale can be moving while
// the next playable scene still owns the original skeleton at its rest pose.
function double(source) {
  const model = clone(source)
  model.traverse(n => {
    if (n.isMesh) n.castShadow = n.receiveShadow = true
    if (n.isSkinnedMesh) n.skeleton.pose()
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
// Both debt-free endings use the dawn set. The true ledger gets its own
// stamped receipt, ultraviolet inscription, camera move and sound master.
function debtFree(id) { return id === 'clean' || id === 'ledger' }

const requiredFor = {
  clean:['ledger','ashtray_cigar','hand_closeup','key_board'],
  hook:['ledger','coat_rack'],
  marked:['neon_sign','floor'],
  teaser:['neon_sign']
}

// Only the appropriate two or three actors are borrowed. No GLB requests
// are made at the final blackout or on a change of projection.
export async function cast(counter, id) {
  const set = counter.venue?.set
  if (!set?.available || !requiredFor[debtFree(id) ? 'clean' : id]?.every(key => set.library[key])) return null
  if (id === 'teaser') {
    // The ledger can replay the handoff after the scale has been unpacked.
    // Borrow only the matching Tripo models, never the fallback or a stack
    // of goods left on the pan by the player's last deal.
    if (counter.scale) {
      const boss = counter.performer, jewel = counter.goods?.fake_gem, scale = counter.scale.root
      return boss?.name === 'boss' && jewel?.name === 'fake_gem' && scale?.name === 'scale'
        ? { scale, jewel, boss } : null
    }
    const [scale, jewel, boss] = await Promise.all(['scale','fake_gem','boss'].map(preparedModel))
    dressOwner(boss)
    return scale && jewel && boss ? { scale, jewel, boss } : null
  }
  const vito = counter.enforcer, boss = counter.performer
  const scale = counter.scale?.root
  if (debtFree(id)) return {}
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
    this.trueLedger = id === 'ledger'
    this.delivery = expression(cast.vito)
    this.materials = []
    this.gems = []
    this.tokens = []
    set.reset()
    set.nodes.slip.value = set.receipts[this.trueLedger ? 2 : Number(id === 'clean')]
    set.nodes.frontSlip.value = set.receipts[Number(debtFree(id))]
    for (const [name, model] of Object.entries(cast)) {
      if (name === 'jewel') continue
      const copy = this[name] = double(model)
      set.props.add(copy)
    }
    if (debtFree(id)) {
      this.cash=payment(set.library.hand_closeup)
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
      // The playable version may already have a consignment on the plates.
      for (const socket of ['CargoAnchor','WeightAnchor']) model.getObjectByName(socket)?.clear()
      model.traverse(n => {
        if (!n.isMesh) return
        n.material = n.material.clone()
        n.material.color.set(0xd4b890)
        n.material.metalness = .85
        n.material.roughness = .74
        this.materials.push(n.material)
      })
      this.balance = externalScale(model,true)
      if(id==='hook') this.gilt=chaseBalance(model)
      if (cast.jewel) {
        const stone = ruby(cast.jewel)
        this.stoneScale = stone.scale.clone()
        stone.traverse(n => { if (n.isMesh) this.materials.push(n.material) })
        this.gems = [stone,stone.clone(),stone.clone()]
        this.balance.cargo.add(...this.gems)
        const seal = token(set.library.loupe_tools)
        if (seal) {
          this.tokens=[seal,seal.clone(),seal.clone(),seal.clone()]
          this.materials.push(seal.material)
          this.balance.cargo.add(...this.tokens)
        }
      }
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
    this.delivery?.set(0,0)
    this.set.camera.zoom = 1
    this.set.camera.updateProjectionMatrix()
    this.fullDetail()
    this.unlight?.()
    this.set.props.traverse(n => n.skeleton?.dispose())
    this.undress?.()
    this.gilt?.close()
    this.tokens[0]?.geometry.dispose()
    for (const prop of [this.cash,this.key]) {
      prop?.geometry.dispose()
      prop?.material.dispose()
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
      teaser: t < 4.8 ? 3.2 : t < 9.4 ? 8.47 : 13.26,
      clean: t < 4.8 ? 1.24 : t < 9.66 ? this.trueLedger ? 8.25 : 6.9 : 13.03,
      hook: t < 4.74 ? 2.4 : t < 8.05 ? 6.7 : 11.8,
      marked: t < 5.14 ? 2.01 : 10.12
    }
    const cameraPath = this.trueLedger ? 'clean' : this.id
    const options = this[cameraPath](reduce ? freeze[cameraPath] : t)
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

  // The beam drops, recoils and takes three stones. Their downward arcs
  // are in pan space so none slide away when the balance settles.
  teaser(t) {
    const s = this.set
    const { ledger, loupe_tools, telephone, ashtray_cigar, uv_lamp } = s.nodes
    ledger.visible = loupe_tools.visible = telephone.visible = ashtray_cigar.visible = uv_lamp.visible = false
    s.nodes.neon_sign.visible=false
    s.nodes.armchair.visible=false
    s.nodes.lettering.value=1
    // Lay the scanned runner across the counter with fringe on both sides.
    const cloth = s.nodes.rug
    cloth.scale.set(1.68,1.66,.297)
    cloth.position.set(.851,.014,-.101)
    cloth.rotation.set(-Math.PI/2,0,Math.PI/2+.027)
    s.nodes.window_rain.position.set(-1.031,-1.769,-3.267)
    s.nodes.window_rain.rotation.y=.087
    s.nodes.desk_lamp.visible=false
    lower(s.nodes.ceiling_lamp,-.787,1.044,-1.556,.769,.17)
    s.pool.position.set(-.463,1.32,.008)
    s.pool.intensity = 2.723
    s.key.position.set(.326,.587,-.473)
    s.key.intensity = 2.077
    s.top.intensity = 7.3
    s.rim.intensity = .793
    s.red.intensity = 1.78
    s.wash.intensity = .16
    s.scene.environmentIntensity = .38
    lower(this.boss,1.272+.884*ramp(t,1.47,5.338),-.023,-2.461,.291,-.54)
    look(this.boss,-.36+.23*ramp(t,10.,13.),.24-.26*ramp(t,10.,13.),.026)
    const settle = Math.max(0,t-1.63)
    const landing = Math.max(0,1-t/1.63)**1.38 * .94 +
      Math.abs(Math.sin(settle*14)) * Math.exp(-settle*7)*.075
    lower(this.scale,0,.566+landing,-.093,.379,.12*(1-ramp(t,0,1.72)))
    let angle = .015+.104*Math.sin(settle*7.5)*Math.exp(-settle*1.21)
    this.tokens.forEach((seal,i)=>{
      const since=t-1.82-i*1.558
      const f=Math.min(1,Math.max(0,since/.38))
      const at=Math.max(0,since-.38)
      const a=i*2.094+1.814
      const r=i<3 ? .338 : 0
      const height=(1.-f*f)*2.2+Math.abs(Math.sin(at*16))*.080*Math.exp(-at*4)
      seal.visible=since>0
      const spin=.71*Math.sin(at*20)*Math.exp(-at*6)
      if (i===3) {
        // The last token lands against the front two stones.
        seal.position.set(.027,height+.123,.229)
        seal.rotation.set(.477+(1-f)*3.96,-.151,-.071+spin)
      } else {
        seal.position.set(Math.cos(a)*r,height+(i===0 ? .064 : .105),Math.sin(a)*r)
        seal.rotation.set((1-f)*3.64-.257*Math.sin(a),a,.267*Math.cos(a)+spin)
      }
      if (at) angle+=.012*(1-Math.cos(at*13)*Math.exp(-at*3.1))
    })
    this.gems.forEach((gem,i) => {
      const since = t-3.046-i*1.482
      const fall = Math.min(1,Math.max(0,since/.55))
      const ago = Math.max(0,since-.55)
      const a = i*2.094 + .514
      const y = (1-fall*fall)*2.92 + .29*Math.abs(Math.sin(ago*12))*Math.exp(-ago*5)
      gem.visible = since > 0
      gem.scale.copy(this.stoneScale).multiplyScalar(.571)
      gem.position.set(Math.cos(a)*.308,y+.004,Math.sin(a)*.308)
      gem.rotation.set((1-fall)*3.89,2.65*fall+i*1.68,Math.sin(ago*11)*Math.exp(-ago*4)*.48)
      if (ago) angle += .033*(1-Math.cos(ago*10)*Math.exp(-ago*2.66))
    })
    this.balance.update({angle})
    s.foot.value.set(0,-.093,.334*Math.max(0,1-landing*6))
    let focus
    if (t<4.8) {
      const f = ramp(t,0,5.81)
      focus = s.aim(line([-.584,.56,2.26],[.181,.376,1.54],f),[0,.503+.24*landing,-.115],32.,aspect)
    } else {
      const f = ramp(t,3.8,16.1)
      focus = s.aim(line([-.317,.524,1.083],[-.113,.486,.88],f),
        line([-.274,.282,-.09],[-.317,.326,-.101],f),29.-1.86*f,aspect,-.014)
    }
    return { focus:focus-.018, iris:.031, dust:.67, warmth:.163, lift:.931,
      dawn:.028, sun:new T.Vector3(-.52,.751,-1.201),
      practical:[s.nodes.ceiling_lamp.localToWorld(new T.Vector3(0,.117,0)),1.74] }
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
    // End on the book and the recovered key for the fourth ending.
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
    if (this.trueLedger) {
      // Three deliberate cuts. Follow the gloved hand, read the retained
      // carbon copy from above, then let the recovered key catch the dawn.
      const lamp = ramp(t,5.08,5.52)*(1-ramp(t,8.61,9.46))
      n.scan.value = -.38+2.11*ramp(t,4.98,9.36)
      s.pool.color.lerp(new T.Color(0x8245ff),lamp)
      s.pool.intensity+=1.4*lamp
      s.key.intensity*=1-.77*lamp
      const move = t<4.8 ? ramp(t,0,4.8) : t<9.66 ? ramp(t,4.8,9.66) : ramp(t,9.66,14.95)
      let range
      if (t<4.8) {
        range=s.aim(line([-.28,1.046,1.856],[-.834,.63,2.11],move),
          line([-.36,.255,.65],[-.27,.19,.52],move),30.7,aspect)
      } else if (t<9.66) {
        range=s.aim(line([-.78,1.53,.89],[-.37,1.16,.762],move),
          line([-.47,.19,.58],[-.31,.175,.55],move),34,aspect,-.051)
      } else {
        range=s.aim(line([.435,.423,2.59],[-.682,.536,2.059],move),
          line([-.277,.322,.17],[-.39,.207,.71],move),31.3,aspect)
      }
      return {focus:range,iris:.022,dust:.29,warmth:.005+sun*.238,dawn:sun*.267,lift:1.167,
        neon:null,sun:new T.Vector3(1.553,1.216,-4.23),
        ember:[n.ashtray_cigar.localToWorld(new T.Vector3(.114,.244,-.076)),1.02]}
    }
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
    const blink = Math.max(...[3.76,7.87,11.73].map(at=>1-ramp(Math.abs(t-at),.014,.138)))
    speak(this.delivery,t,dialogue.hook,blink,.16*press)
    look(this.vito,-.108+.086*nod-.012*press,.049-.043*nod-.017*press,.015*press+.007*Math.sin(t*1.93),.19-.68*nod)
    if (this.paws) {
      const [right,left] = this.paws
      // Curl the paw onto the cover before the book starts to move.
      // The wrist follows the book's translation and yaw about its pivot.
      const gesture=ramp(t,3.71,4.49)-ramp(t,4.71,5.86)
      const caution=ramp(t,3.83,4.55)-ramp(t,4.61,5.33)
      const lift=.085*Math.sin(Math.PI*reach)
      const push=sign*reach, yaw=-.094*push
      right.rotation.set(-.082*gesture,0,1.175-.227*gesture,'YXZ')
      lower(right,.926-.015*reach,.03275+.06253*reach+lift+.051*gesture,
        -1.293+.157*reach,1.67,-.19-.366*reach-.341*gesture)
      right.scale.z=1.933+.971*reach+.311*gesture
      right.position.x-=.31
      right.position.z+=.17
      right.position.applyAxisAngle(vertical,yaw)
      right.position.x+=.31-.067*push
      right.position.z+=-.17+.256*push
      right.rotateOnWorldAxis(vertical,yaw)
      left.rotation.set(-.164*caution,0,-1.175+.699*caution,'YXZ')
      lower(left,-.168,.03261+.071*caution,-1.173+.061*press,1.696,.035-.172*caution)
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
    speak(this.delivery,t,dialogue.marked.slice(0,2),0,.33*command)
    const walk=ramp(t,5.15,9.27)
    lower(this.vito,-2.114+.061*command-.132*walk,.106,-1.864,.315,1.91+1.07*walk)
    lower(this.boss,-.768+1.626*walk,-.047,-1.927-.401*walk,.269,-1.972-1.206*walk)
    this.boss.scale.x *= .906
    this.boss.scale.z *= .793
    look(this.vito,.21*command,.08+command*.068,.097*command)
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

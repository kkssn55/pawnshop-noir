import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { externalScale } from './scale.js'
import { dressOwner, expression } from './wardrobe.js'
import dialogue from '../subtitles.json'
import { ruby, token } from './props.js'
import { vertexFill } from './fill.js'
import { motionDetail } from './motion.js'
import { preparedModel } from './models.js'

const mix = T.MathUtils.lerp
const ramp = (t,a,b) => T.MathUtils.smoothstep(t,a,b)
const line = (a,b,f) => a.map((x,i) => mix(x,b[i],f))
const aspect = 16/9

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
  if (!set?.available || !requiredFor[id]?.every(key => set.library[key])) return null
  if (id === 'teaser') {
    const [scale, jewel, boss] = await Promise.all(['scale','fake_gem','boss'].map(preparedModel))
    dressOwner(boss)
    return scale && jewel && boss ? { scale, jewel, boss } : null
  }
  const vito = counter.enforcer, boss = counter.performer
  const scale = counter.scale?.root
  if (id === 'clean') return {}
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
    this.delivery = expression(cast.vito)
    this.materials = []
    this.gems = []
    this.tokens = []
    set.reset()
    set.nodes.slip.value = set.receipts[Number(id === 'clean')]
    for (const [name, model] of Object.entries(cast)) {
      if (name === 'jewel') continue
      const copy = this[name] = double(model)
      set.props.add(copy)
    }
    if (id==='hook') {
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
    this.fullDetail()
    this.unlight?.()
    this.set.props.traverse(n => n.skeleton?.dispose())
    this.tokens[0]?.geometry.dispose()
    this.materials.forEach(m => m.dispose())
    this.set.reset()
    this.set.lighting()
  }

  draw(time, reduce = false, orbit) {
    this.set.lighting()
    const t = Math.min(15,Math.max(0,time))
    const freeze = {
      teaser: t < 4.8 ? 3.2 : t < 9.4 ? 8.47 : 13.26,
      clean: t < 4.8 ? 1.24 : t < 9.66 ? 6.9 : 13.03,
      hook: t < 4.74 ? 2.4 : t < 8.05 ? 6.7 : 11.8,
      marked: t < 5.14 ? 2.01 : 10.12
    }
    const options = this[this.id](reduce ? freeze[this.id] : t)
    options.time = reduce ? 0 : t
    options.fade = 1-ramp(t,0,.37)+ramp(t,14.55,15)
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
    // The standalone artist viewer can inspect a crop without altering
    // the saved focal lengths of the in-game cameras.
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
    s.nodes.window_rain.position.set(-.42,-2.226,-3.66)
    s.nodes.desk_lamp.visible=false
    lower(s.nodes.ceiling_lamp,-.678,1.049,-1.36,.72,.17)
    s.pool.position.set(-.42,1.51,.31)
    s.pool.intensity = 1.86
    s.key.position.set(.6,.72,-.46)
    s.key.intensity = 1.63
    s.top.intensity = 8.1
    s.rim.intensity = .92
    s.red.intensity = 2.05
    s.wash.intensity = .16
    s.scene.environmentIntensity = .38
    lower(this.boss,.959+.71*ramp(t,2.4,7.15),-.025,-1.43,.31,-.45)
    look(this.boss,-.36+.23*ramp(t,10.,13.),.24-.26*ramp(t,10.,13.),.026)
    const settle = Math.max(0,t-1.63)
    const landing = Math.max(0,1-t/1.63)**1.38 * .94 +
      Math.abs(Math.sin(settle*14)) * Math.exp(-settle*7)*.075
    lower(this.scale,0,.553+landing,-.093,.379,.12*(1-ramp(t,0,1.72)))
    let angle = .015+.104*Math.sin(settle*7.5)*Math.exp(-settle*1.21)
    this.tokens.forEach((seal,i)=>{
      const since=t-1.82-i*1.558
      const f=Math.min(1,Math.max(0,since/.38))
      const at=Math.max(0,since-.38)
      const a=i*2.094+1.168
      const r=i<3 ? .343 : 0
      const height=(1.-f*f)*2.2+Math.abs(Math.sin(at*16))*.080*Math.exp(-at*4)
      seal.visible=since>0
      const spin=.71*Math.sin(at*20)*Math.exp(-at*6)
      if (i===3) {
        // The last token lands against the front two stones.
        seal.position.set(.065,height+.143,.239)
        seal.rotation.set(.747+(1-f)*3.96,.129,-.11+spin)
      } else {
        seal.position.set(Math.cos(a)*r,height+.042,Math.sin(a)*r)
        seal.rotation.set((1-f)*3.64-.17*Math.sin(a),a,.20*Math.cos(a)+spin)
      }
      if (at) angle+=.012*(1-Math.cos(at*13)*Math.exp(-at*3.1))
    })
    this.gems.forEach((gem,i) => {
      const since = t-3.046-i*1.482
      const fall = Math.min(1,Math.max(0,since/.55))
      const ago = Math.max(0,since-.55)
      const a = i*2.094 + .12
      const y = (1-fall*fall)*2.92 + .29*Math.abs(Math.sin(ago*12))*Math.exp(-ago*5)
      gem.visible = since > 0
      gem.scale.copy(this.stoneScale).multiplyScalar(.684)
      gem.position.set(Math.cos(a)*.309,y+.004,Math.sin(a)*.309)
      gem.rotation.set((1-fall)*3.89,2.65*fall+i*1.68,Math.sin(ago*11)*Math.exp(-ago*4)*.48)
      if (ago) angle += .033*(1-Math.cos(ago*10)*Math.exp(-ago*2.66))
    })
    this.balance.update({angle})
    s.foot.value.set(0,-.093,.334*Math.max(0,1-landing*6))
    let focus
    if (t<4.8) {
      const f = ramp(t,0,5.81)
      focus = s.aim(line([-.584,.56,2.26],[.092,.363,1.71],f),[0,.503+.24*landing,-.115],32.,aspect)
    } else {
      const f = ramp(t,3.8,16.1)
      focus = s.aim(line([-.434,.436,1.047],[-.209,.393,.93],f),
        line([-.314,.298,-.09],[-.297,.235,-.129],f),29.5-1.92*f,aspect,-.014)
    }
    return { focus:focus-.018, iris:.034, dust:.84, warmth:.26, lift:.94,
      practical:[s.nodes.ceiling_lamp.localToWorld(new T.Vector3(0,.117,0)),1.74] }
  }

  // A single retreat from the receipt to the door. Keep the paper,
  // telephone and ashtray in shot until the morning light takes over.
  clean(t) {
    const s = this.set
    const n = s.nodes
    n.coat_rack.visible=n.loupe_tools.visible=n.uv_lamp.visible=false
    n.armchair.visible=n.neon_sign.visible=n.cash_register.visible=false
    lower(n.ledger,-.529,-.002,.598,1.12,-.081)
    lower(n.ashtray_cigar,.259,-.007,.807,.478,.08)
    lower(n.telephone,-1.026,-.007,-.227,.592,.32)
    lower(n.desk_lamp,-1.37,-.004,.552,.857,.59)
    lower(n.key_board,-2.756,.576,-2.251,1.07,.214)
    n.crossing.visible=true
    const pull = ramp(t,1.641,4.75)
    // The cashier takes back the signed half. The duplicate stays on
    // the ledger, using the paper area of this very same scan.
    n.hand_closeup.visible=t<4.81
    lower(n.hand_closeup,-.131+3.41*pull,.221+.573*pull,.414-.17*pull,1.148,-.069-.33*pull)
    n.hand_closeup.rotation.x=.051-.411*pull
    n.duplicate.visible=!!n.duplicate.children[0]?.name.startsWith('tripo_node_856431a2')
    lower(n.duplicate,-.203,.159,.415,.946,-.066)
    n.duplicate.rotation.x=-.013
    n.lettering.value=-1
    n.opposite.position.x=1.016
    n.nextDoor.position.x=4.92
    n.post.position.set(1.022,-1.18,-6.91)
    n.box.visible=false
    const retreat=ramp(t,-.59,10.38)
    const final=ramp(t,8.14,15.71)
    const sun=ramp(t,10.426,14.946)
    s.key.position.set(-1.324,.641,.41)
    s.key.intensity=1.74
    s.pool.position.set(-.352,1.306,.416)
    s.pool.intensity=2.047+sun*.76
    s.red.intensity=.147
    s.wash.intensity=2.61
    s.hinge.rotation.y=1.48*ramp(t,9.691,12.806)
    s.scene.background.setRGB(.068+sun*.75,.178+sun*.538,.21+sun*.298)
    s.dawn.position.set(.866,.949,-4.761)
    s.dawn.intensity=6.16*sun
    const eye=line([-.475,.592,1.724],[.297,.781,3.146],retreat)
    const target=line([-.348,.134,.682],[.037,.528,-1.583],retreat)
    const range=s.aim(line(eye,[.478,.766,2.879],final),line(target,[.332,.601,-1.961],final),33.42+2.1*retreat,aspect)
    const focus=range-.179-1.078*retreat+2.829*ramp(t,6.11,11.891)
    return {focus,iris:.022-.016*retreat,dust:.34,warmth:.017+sun*.332,dawn:sun*.212,lift:1.11,
      neon:null, sun:new T.Vector3(1.247,.934,-4.42)}
  }

  // Vito holds the stare until the contract changes hands.
  hook(t) {
    const s = this.set, n=s.nodes
    n.coat_rack.visible=n.loupe_tools.visible=n.uv_lamp.visible=n.armchair.visible=false
    n.neon_sign.position.set(-1.31,1.,-3.03)
    n.neon_sign.visible = false
    n.lettering.value = 1
    lower(n.shelf_goods_a,1.526,-1.166,-2.596,3.51,-.071)
    lower(n.shelf_goods_c,3.757,-1.168,-2.37,3.36,-.192)
    lower(n.telephone,-1.092,-.004,-.467,.571,.207)
    n.key_board.visible = false
    n.desk_lamp.visible = false
    lower(n.ledger,.487,-.003,.204,.89,-.123)
    lower(n.ashtray_cigar,.991,-.006,.643,.46,-.75)
    lower(this.vito,.466,.118,-1.225,.299,-.266)
    lower(this.scale,-.417,.363,-.372,.249,.075)
    this.balance.update({angle:-.038*Math.cos(t*3.21)})
    s.foot.value.set(-.417,-.372,.224)
    const nod = ramp(t,3.14,4.15)-ramp(t,6.77,8.48)
    const press = ramp(t,8.34,12.16)
    const blink = Math.max(...[3.76,7.87,11.73].map(at=>1-ramp(Math.abs(t-at),.014,.138)))
    speak(this.delivery,t,dialogue.hook,blink,.32*press)
    look(this.vito,.113-.312*nod+.063*press,.045+.242*nod-.128*press,.177*press+.017*Math.sin(t*1.6),.21-.68*nod)
    const sign = ramp(t,4.37,6.1)
    if (this.paws) {
      const [right,left] = this.paws
      lower(right,.926,.108,-1.109+.162*sign,2.58,-.017-.137*sign)
      right.rotation.z=1.19
      right.rotation.x=-.062*Math.sin(sign*Math.PI)
      lower(left,-.091,.103,-1.062+.072*press,2.51,.059)
      left.rotation.z=-1.16
      left.scale.x*=-1
    }
    s.key.position.set(-.52,.74,-.2)
    s.key.intensity = 1.28
    s.red.position.set(-1.36,1.19,-2.61)
    s.red.intensity=2.29
    s.rim.color.set(0xafd3ff)
    s.rim.intensity=5.14
    s.pool.intensity=1.28
    s.top.intensity=4.28
    s.wash.intensity=1.24
    let focus
    // Keep the contract, scales and hands on the same axis as the
    // original dolly-in. The last clause brings the brim down over us.
    const f=ramp(t,.37,7.91)
    const threat=ramp(t,10.48,14.76)
    focus=s.aim([-.32+.37*f,.598+.073*f,2.74-.86*f-.58*threat],
      [.021+.134*f+.169*threat,.515+.074*f+.102*threat,-.93],31.-3.9*f-1.7*threat,aspect,-.014)
    return {focus,iris:.008+.006*f,dust:.24,warmth:-.249,lift:.96}
  }

  // A reverse angle through the scanned shopfront. The two enforcers are
  // the very actors that have just been at the counter.
  marked(t) {
    const s = this.set, n=s.nodes
    s.lighting(false,true)
    n.armchair.visible=n.coat_rack.visible=n.loupe_tools.visible=n.uv_lamp.visible=false
    lower(n.desk_lamp,-.143,-.211,-3.078,.716,-3.22)
    lower(n.telephone,-1.863,-.23,-2.954,.473,-2.75)
    lower(n.ledger,-1.299,-.228,-3.14,.647,2.95)
    n.ashtray_cigar.visible=false
    const command=ramp(t,1.05,3.05)-ramp(t,4.46,6.24)
    speak(this.delivery,t,dialogue.marked.slice(0,2),0,.33*command)
    const walk=ramp(t,5.15,9.27)
    lower(this.vito,-1.94+.076*command-.273*walk,.134,-1.636,.308,1.67+.97*walk)
    lower(this.boss,-.774+1.52*walk,.066,-2.073-.41*walk,.23,-1.811-1.27*walk)
    look(this.vito,.42*command,.12+command*.046,.098*command)
    look(this.boss,-.73*ramp(t,3.45,5.81),.036+.21*command,.064)
    s.key.position.set(-.028,.097,-2.91)
    s.key.intensity=1.72
    s.pool.position.set(-1.013,1.71,-4.623)
    s.pool.color.set(0xb1f4ff)
    s.pool.intensity=1.54
    s.wash.intensity=.47
    s.top.intensity=1.26
    n.streetNeon.position.set(-4.59,.162,-4.29)
    n.streetNeon.visible=false
    s.dawn.color.set(0x59c1d6)
    s.dawn.position.set(4.043,.97,-5.4)
    s.dawn.intensity=10.57
    s.rim.position.set(-1.141,1.27,-.664)
    s.rim.intensity=6.38
    n.crate.position.set(2.956,-1.24,-3.8)
    n.letterbox.position.set(-3.43,-1.24,-4.49)
    s.red.position.set(-3.12,1.23,-4.892)
    s.red.intensity=2.37
    s.scene.environmentIntensity=.28
    const f = ramp(t,-1.62,17.72)
    const eye=line([-1.783,.603,-5.158],[5.424,1.467,-13.975],f)
    const target=line([-.897,.339,-2.167],[-.461,.524,-3.28],f)
    const focus=s.aim(eye,target,37.+3.*f,aspect,-.011)
    return {focus,iris:.011,wet:.61,lift:1.27,warmth:-.62,
      neon:[n.marquee.localToWorld(new T.Vector3(0,.5,0)),.69],
      practical:[n.fixture.localToWorld(new T.Vector3(0,.093,0)),.71]}
  }
}

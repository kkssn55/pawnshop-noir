import * as T from 'three'
import { fitBuffer } from '../device.js'
import { Pawnshop } from '../scene/set.js'
import { readModel } from '../scene/models.js'
import { disposeObject } from '../scene/craft.js'
import { counterLightMap } from '../scene/exposure.js'
import { payment, latchKey } from '../scene/props.js'
import { cashBundle } from '../scene/settlement.js'
import { fitCollector } from '../scene/wardrobe.js'
import { actor, drops } from '../scene/acting.js'
import { burnish, contact, moveKey, onWalnut, placeCash } from './ward.js'
import { detailHardware } from './hardware.js'
import { letterpress, titleDeed } from './finish.js'
import { atmosphere } from './air.js'
import { DISTANT, RoomPass } from './composite.js'
import { selectFormat } from './texture.js'
import encoder from './blocks.bin'
import { installPackets, fixedPackets } from './packets.js'
import { rememberScan, mapBytes } from './residency.js'
import { primeTextures } from './preload.js'
import { studioLight } from './lighting.js'
import { Visibility } from './visibility.js'
import { dialFit, filmShift } from './rail.js'
import { followFace } from './reaction.js'
import dressing from '../dressing.json' with { type:'json' }

// The gallery never borrows a distant scan. No actor, inspection lot,
// moving door or hero insert is on this list.
const furniture = new Set(('shelf_goods_a shelf_goods_b shelf_goods_c ceiling_lamp back_shelf cat_bed fan armchair coat_rack rug rain_props street_exterior cash_register neon_sign uv_lamp floor').split(' '))
const longShot = new Set(['window_rain','ashtray_cigar'])
const hd = typeof PAWNSHOP_HD === 'object' && PAWNSHOP_HD
const street = new Set(['streetGlass','streetNeon','box','opposite','marquee','brickLeft','letterbox','crate','pavement','sill','sideBay','otherShop','upstairs','fixture','across','post','nextDoor'])
const color = new T.Color()


function lookAtVisitor(model,index) {
  const head=model.getObjectByName('Head')
  if (head && index===2) head.rotation.set(-.078,.093,0)
  return head
}
export function dimensions(model) {
  const report = {name:model.name,triangles:0,textures:[],mapBytes:0,format:''}
  model.traverse(m=>{
    if (!m.isMesh) return
    const geo=m.geometry
    report.triangles+=(geo.index?.count??geo.attributes.position.count)/3
    report.format=m.material.map?.format
    for(const tex of new Set([m.material.map,m.material.normalMap,m.material.metalnessMap])) {
      if(!tex)continue
      report.mapBytes+=mapBytes(tex)
    }
    if (!report.textures.length)
      report.textures=[m.material.map,m.material.normalMap,m.material.metalnessMap].map(t=>t?.image?.width||0)
  })
  return report
}

export class Stage {
  constructor(canvas) {
    const r=this.renderer=new T.WebGLRenderer({
      canvas, antialias:true, alpha:false, powerPreference:'high-performance'
    })
    canvas.dataset.format=String(selectFormat(r,encoder))
    r.autoClear=false
    r.toneMapping=T.ACESFilmicToneMapping
    r.toneMappingExposure=1.24
    r.info.autoReset=false
    this.canvas=canvas
    this.set=new Pawnshop(r,counterLightMap(),null,{light:true,live:true})
    this.set.fixedView=true
    this.composite=new RoomPass(r)
    this.camera=this.set.camera
    this.air=atmosphere(this.set.scene)
    this.stageLog={}
    this.timing={}
    this.cast=new T.Group()
    this.set.scene.add(this.cast)
    // The three reactions share one set of droplets. Keep their GPU
    // buffers across visitors, but reset their visibility at each entrance.
    this.beads=drops(this.cast)
    this.flat=true
    this.meter={frames:0,triangles:0,draws:0}
    this.key=new T.DirectionalLight(0xffd6a5,1.8)
    this.key.position.set(3.5,2.51,4)
    this.fill=new T.DirectionalLight(0x87d9f5,1.26)
    this.fill.position.set(-4,1.35,-.492)
    this.set.scene.add(this.key,this.fill)
    this.exterior=new T.PointLight(0x9de8ff,3.7,6,1.74)
    this.exterior.position.set(1.02,1.27,-4.88)
    this.set.scene.add(this.exterior)
    this.set.scene.traverse(n=>{if (n.isLight) n.layers.enable(DISTANT)})
    this.resize()
  }

  async load(notify,title) {
    const set=this.set
    const mark=this.timing
    mark.begin=performance.now()
    const facade=['wall_panel','window_rain','door','street_exterior','rain_props','floor','ceiling_lamp']
    const priority=[...facade,'counter','desk_lamp','telephone','ledger','hand_closeup','safe']
    const ids=Object.keys(dressing).map(k=>k.slice(3))
    const names=[...new Set([...priority,...ids])]
    if (hd?.nodes?.cash_bundle) names.push('cash_bundle')
    const queue=title?facade.slice():names.slice()
    let count=0
    const read=async()=>{
      while (queue.length) {
        const name=queue.shift()
        const slot=name==='cash_bundle'?name:'hd_'+name
        const options=furniture.has(name)||longShot.has(name) ? {directory:'distance'} : {}
        const object=await readModel(slot,null,options) ||
          (options.directory && await readModel(slot))
        if (object) {
          set.library[name]=object
          this.stageLog[name]=dimensions(object)
          if (!options.directory) {
            object.traverse(o=>{if(o.isMesh)sharpen(o,this.renderer)})
            rememberScan(object,slot)
            await primeTextures(this.renderer,object)
          }
        }
        notify?.(++count,names.length,slot)
      }
    }
    await Promise.all([read(),read()])
    if (title) {
      // Only the complete outside set and the actor are in the title's
      // frustum. Build once, then fill the off-camera interior holders
      // while the same rendered frame remains visible. No still assets.
      if (facade.some(k=>!set.library[k]))throw Error('Incomplete facade')
      set.build()
      set.available=true
      this.layout(true)
      const entrance=title()
      queue.push(...names.slice(facade.length))
      await Promise.all([read(),read(),entrance])
      this.visibility.restore()
      for(const add of set.waiting)add()
      set.waiting.length=0
    }
    mark.decoded=performance.now()
    if (!set.open() || names.some(k=>!set.library[k])) throw Error('Unavailable shop scan: '+names.filter(k=>!set.library[k]).join(', '))
    mark.built=performance.now()
    this.layout()
    mark.placed=performance.now()
    this.canvas.dataset.set='tripo'
    this.canvas.dataset.dressing=Object.keys(set.library).sort().join(' ')
  }

  layout(entrance=false) {
    const set=this.set, n=set.nodes
    set.lighting()
    set.street.visible=true
    n.crossing.visible=true
    n.lettering.value=1
    n.armchair.position.set(-1.063,-1.21,-2.05)
    n.armchair.rotation.y=.145
    n.cash_register.position.set(-2.821,0,.091)
    n.cash_register.scale.setScalar(.848)
    n.safe.position.set(2.56,-.407,-2.025)
    n.safe.rotation.y=-.443
    n.safe.scale.setScalar(1.383)
    n.key_board.position.set(3.569,.677,-1.864)
    // Leave the full 86-degree sweep of the entrance free of hooks.
    n.coat_rack.position.set(3.792,-1.21,-.927)
    n.telephone.position.set(-1.508,.005,.39)
    n.ashtray_cigar.position.set(-1.01,.012,1.142)
    n.loupe_tools.position.set(.046,.011,1.213)
    n.ledger.position.set(.711,.011,.928)
    n.hand_closeup.visible=n.duplicate.visible=false
    n.sill.visible=n.brickReturn.visible=n.brickEast.visible=n.brickUpper.visible=
      n.brickCorner.visible=n.sideBay.visible=false
    n.neon_sign.visible=n.streetNeon.visible=false
    n.marquee.visible=n.post.visible=n.box.visible=false
    n.uv_lamp.position.set(1.953,.007,.815)
    n.cat_bed.position.set(2.816,.008,.621)
    n.desk_lamp.position.set(1.477,.007,.231)
    n.brickAlley.position.x=4.66
    n.nextDoor.position.set(-2.96,-1.22,-9.261)
    n.brickLeft.position.set(-4.834,-1.23,-9.062)
    n.crate.position.set(-.139,-1.22,-4.381)
    n.letterbox.position.x=-3.37
    n.opposite.position.set(.741,-1.29,-8.946)
    n.opposite.rotation.y=-.096
    n.post.position.set(-2.27,-1.22,-8.1)
    n.box.position.set(3.07,-1.24,-8.39)
    n.brickLeft.position.z=-8.8
    n.brickAlley.position.z=-9.574
    n.streetGlass.position.z=-4.231
    n.streetNeon.position.set(-1.121,.5,-4.412)
    n.neon_sign.position.set(-.444,.555,-2.955)
    if(!entrance)this.placeProps()
    this.layers()
  }

  placeProps() {
    const set=this.set,n=set.nodes
    // Complete the reverse wall so the arc over the teller's right shoulder
    // sees real shelves rather than the edge of the original photography set.
    for (let i=-1;i<=1;i++) {
      const back=n.east0.clone()
      back.position.set(i*3.01,-1.23,4.91)
      back.rotation.y=Math.PI
      back.name='back'+i
      n[back.name]=back
      set.interiors.add(back)
    }
    const cabinet=n.shelf_goods_c.clone()
    cabinet.rotation.y=Math.PI-.07
    cabinet.position.set(.15,-1.18,3.945)
    n.behind=cabinet
    set.interiors.add(cabinet)
    detailHardware(n)
    const calibrated=onWalnut(n.counter)
    const cash=this.cash=set.library.cash_bundle?cashBundle(set.library.cash_bundle):payment(set.library.hand_closeup)
    if (cash) {
      if (cash.isInstancedMesh) letterpress(cash)
      placeCash(cash,calibrated)
      set.props.add(cash)
    }
    const key=this.latch=latchKey(set.library.key_board)
    if (key) {
      key.scale.setScalar(1.13)
      burnish(key)
      if(calibrated)set.nodes.imprint=contact(key.geometry)
      moveKey(key,set.nodes.imprint,0)
      set.nodes.latch.value=key.position
      set.props.add(key)
    }
  }

  layers() {
    const set=this.set,n=set.nodes
    // Light receiving set geometry remains static between visits.
    for (const [id,node] of Object.entries(n)) {
      if (!node.isObject3D || id==='crossing') continue
      const far=street.has(id)||(/^(brick|west|east|back|side|behind)/.test(id)
        && !['brickPier','brickLintel','brickCorner'].includes(id)) ||
        furniture.has(id) || longShot.has(id) || ['jamb','lintel'].includes(id)
      node.traverse(o=>{
        if (!o.isMesh) return
        o.layers.set(far ? DISTANT : 0)
        o.castShadow=o.receiveShadow=false
        if (!far) sharpen(o,this.renderer)
        else studioLight(o.material)
        if (/^(brick|west|east|side|back|lintel|jamb|counter|door|safe|ledger|telephone|loupe_tools|key_board|desk_lamp)/.test(id))
          fixedPackets(o,this.renderer)
      })
    }
    set.props.traverse(o=>{if(o.isMesh)studioLight(o.material)})
    set.scene.updateMatrixWorld(true)
    this.visibility=new Visibility(set,this.cast,this.latch)
  }

  async prepareDeed() {
    if (this.deed) return
    const file=await readModel('hd_contract_set')
    if (!file) throw Error('Incomplete contract set')
    file.scale.setScalar(.57)
    file.rotation.y=.139
    titleDeed(file)
    file.traverse(o=>{if(o.isMesh)sharpen(o,this.renderer)})
    rememberScan(file,'hd_contract_set')
    this.deed=file
    this.stageLog.contract_set=dimensions(file)
    return file
  }

  async prepareHat(visitor,budget) {
    // A retake already wears its own hat. Only the original tabby
    // collector uses the matching felt from the Tripo coat stand.
    if (visitor.userData.retake || visitor.userData.portrait!=='hd_vito')return
    const stock=await readModel('hd_coat_rack',undefined,{directory:'models',budget})
    if (!stock)throw Error('Missing full-resolution felt')
    try {
      rememberScan(stock,'hd_coat_rack')
      const hat=fitCollector(visitor,stock)
      if (!hat)throw Error('Cannot fit the original felt')
      this.stageLog.fedora=dimensions(hat)
      this.stageLog.fedora.source=hat.userData.sourceTriangles
    } finally {disposeObject(stock)}
  }

  tailor(model) {
    model.traverse(o=>{ if(o.isMesh)sharpen(o,this.renderer) })
    installPackets(model,this.renderer,true)
  }

  place(index,model) {
    if (this.subject===model) return
    this.cast.clear()
    this.subject=model
    this.visit=index
    this.cast.add(model,...this.beads)
    for(const drop of this.beads)drop.visible=false
    if (this.deed) {
      if(index===2)this.set.props.add(this.deed)
      else this.deed.removeFromParent()
    }
    this.cast.scale.setScalar([.17164,.1592,.27][index])
    this.head=lookAtVisitor(model,index)
    this.act=actor(index,this.cast,model,undefined,this.beads)
    this.follow=followFace(model,this.head,this.beads)
    this.body=model.getObjectByName('Jacket')
    this.stride=model.children[0]?.children[0]?.stride
    this.actorLog=dimensions(model)
    this.canvas.dataset.actor=model.name
    this.canvas.dataset.triangles=this.actorLog.triangles
    this.canvas.dataset.textures=this.actorLog.textures.join('/')
    this.invalidate()
  }

  clear() {
    this.cast.remove(...this.beads)
    if(this.cast.children.length)disposeObjectChildren(this.cast)
    this.head=this.body=this.subject=this.act=this.follow=this.stride=null
    this.invalidate()
  }
  resize() {
    const {clientWidth:w,clientHeight:h}=this.canvas.parentElement
    if (!w||!h) return
    this.ratio=devicePixelRatio||1
    fitBuffer(this.renderer,w,h,this.ratio)
    this.aspect=w/h
    this.dial=dialFit(w,h)
    this.composite.resize()
    this.invalidate()
  }
  invalidate() {
    this.lastKey=this.lastPose=null
    this.composite.key=null
  }

  // All colour, grading, lighting and acting are continuous functions of
  // distance and performance time, independent of the name of the shot.
  pose(state,t) {
    const {set,cast}=this
    const [x,y,z,yaw,headYaw,pitch]=state.guest
    cast.position.set(x,y,z)
    cast.rotation.y=yaw
    const act=state.reaction
    const k=act?act.time/act.duration:0
    this.act?.(act?.kind,k,act?.reduced)
    if (this.head) {
      this.head.rotation.y+=headYaw-[.233,.197,.093][this.visit]
      this.head.rotation.x+=pitch+[.354,.217,.078][this.visit]+(state.nod||0)
      if (this.visit===2) this.head.rotation.x+=.107
    }
    if(this.stride) {
      this.stride.value=state.stride||0
      // The coat counters the stride. Angle the head back toward the
      // doorway so the gaze follows the visitor's path, not each step.
      const sway=(state.stride||0)*.057
      if(this.body)this.body.rotation.y=sway
      if(this.head)this.head.rotation.y-=sway*.77
    }
    if(act)this.follow?.()
    const v=state.view, c=this.camera
    const dial=state.phone||0
    const widen=Math.max(1,1.59/this.aspect)*(1+dial*this.dial.widen)
    const fov=2*Math.atan(Math.tan(v[6]*Math.PI/360)*widen)*180/Math.PI
    c.filmOffset=filmShift(c,fov,this.aspect,(state.shift||0)+dial*this.dial.extra)
    const focus=set.aim(v.slice(0,3),v.slice(3,6),fov,this.aspect)
    set.hinge.rotation.y=state.door*1.496
    const outside=state.outside, dusk=state.dusk||0
    // The inspection light is a narrow beam on the object. It never
    // changes the illumination of the far wall or the visitor's face.
    const pulse=state.pulse||0
    set.nodes.rainTime.value=t+.12
    if (this.deed && this.visit===2) {
      const u=state.sign||0
      this.deed.position.set(.024+u*.068,.012,-.498+u*.611)
      this.deed.rotation.y=.187-u*.272
      set.nodes.foot.value.set(this.deed.position.x,this.deed.position.z,.312)
    } else set.nodes.foot.value.z=0
    if(this.latch)moveKey(this.latch,set.nodes.imprint,state.collect||0)
    set.scene.fog.density=.046+.035*outside
    set.scene.background.setHex(0x0a1a1e)
    set.scene.fog.color.setHex(0x12323b).lerp(color.setHex(0x08151e),outside)
    set.bulb.value=1
    this.renderer.toneMappingExposure=1.04+.049*outside+.22*dusk
    set.key.color.setHex(0xffbc7a)
    set.key.intensity=2.27
    set.pool.intensity=1.66
    set.top.intensity=10.72
    set.red.intensity=1.92+outside*1.07
    set.rim.intensity=4.41+2.84*dusk
    set.dawn.intensity=dusk*18+Math.abs(pulse)*9
    set.dawn.color.setHex(pulse===0?0xffc692:pulse>0?0x398dff:0xff3220)
    this.key.intensity=1.87+.38*outside
    this.fill.intensity=1.17+.63*outside
    this.key.color.setHex(0xffd29b)
    this.exterior.intensity=4.38*outside
    this.air(t,this.ratio,outside)
    return focus
  }

  draw(state,t,key) {
    if (key && this.lastKey===key) return
    const framing=[...state.view,state.shift||0,state.phone||0,state.door||0,state.outside||0,state.dusk||0,state.pulse||0].join('/')
    const pose=[framing,...state.guest,state.nod||0,state.stride||0,state.reaction?.kind,
      state.reaction?.time,state.sign||0,state.collect||0].join('/')
    // Opening the caption sheet also samples the title at t=0. A second
    // five-million-face submission there can delay the very first syllable.
    if(pose===this.lastPose) {
      this.lastKey=key
      return
    }
    this.lastPose=pose
    const now=performance.now()
    this.weather=(this.weather||0)+Math.max(0,Math.min(.12,(now-(this.lastPaint||now))/1000))
    this.lastPaint=now
    const focus=this.pose(state,key==='title'?0:this.weather)
    const r=this.renderer
    r.info.reset()
    this.visibility.update(this.camera,state)
    this.composite.draw(this.set.scene,this.camera,focus,framing)
    this.canvas.hidden=false
    this.lastKey=key
    this.meter.frames++
    this.meter.triangles=r.info.render.triangles
    this.meter.draws=r.info.render.calls
  }
}

function disposeObjectChildren(parent) {
  for(const object of [...parent.children])disposeObject(object)
}

export function sharpen(mesh,renderer) {
  const m=mesh.material
  if (!m) return
  studioLight(m)
  const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  for (const texture of new Set([m.map,m.metalnessMap,m.roughnessMap,m.normalMap])) {
    if (!texture || !anisotropy || texture.anisotropy===anisotropy) continue
    texture.anisotropy=anisotropy
    texture.needsUpdate=true
  }
}

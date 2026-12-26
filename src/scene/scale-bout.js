import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { externalScale } from './scale.js'
import { chaseBalance, assayKit } from './goldsmith.js'
import { cashier } from './cashier.js'
import { dealRoom, cigar } from './deal-set.js'
import { compact } from './motion.js'
import { Loot } from './loot.js'
import { REVIEW } from '../game/balance.js'

const step=T.MathUtils.smoothstep

// Only this angle needs an extra camera. It borrows the renderer, exposure
// and decoded Tripo files. Keep the counter, gallery and end reels unmodified.
export class ScaleBout {
  constructor(counter) {
    this.counter=counter
    const set=counter.venue.set
    this.lens=set.lens
    this.scene=new T.Scene()
    this.scene.environment=counter.env
    this.camera=new T.PerspectiveCamera(36.2,16/9,.016,18)
    this.table=new T.Vector4(1,.021,.5,.847)
    this.resources=[]
    this.room=dealRoom(this.scene,set.library,set.nodes.pawn.value,this.resources)
    const boss=this.boss=clone(counter.performer)
    boss.rotation.set(0,0,0)
    boss.traverse(n=>{
      if(n.isMesh)n.geometry=compact(n) || n.geometry
      if(n.skeleton)this.resources.push(n.skeleton)
    })
    this.head=boss.getObjectByName('Head')
    this.coat=boss.getObjectByName('Jacket')
    this.watch=boss.getObjectByName('Watch')
    this.book=boss.getObjectByName('Book')
    this.cigar=cigar(boss,set.library.ashtray_cigar,this.resources)
    const balance=this.balance=clone(counter.scale.root)
    for(const socket of ['WeightAnchor','CargoAnchor']) balance.getObjectByName(socket).clear()
    const casting=balance.children[0].children[0]
    casting.material=casting.material.clone()
    this.resources.push(casting.material,casting.skeleton)
    this.rig=externalScale(balance,true)
    this.pans=['Pan_L','Pan_R'].map(n=>balance.getObjectByName(n))
    this.jewellery=chaseBalance(balance,true,set.library.balance_scale)
    casting.geometry=compact(casting) || casting.geometry
    const anchor=balance.children[0]
    balance.position.set(0,0,0)
    balance.rotation.set(0,0,0)
    balance.scale.setScalar(1)
    anchor.position.set(0,0,0)
    this.scene.add(boss,balance)

    const {bar,stamp}=assayKit(counter.scale.root,set.library.contract_set)
    this.resources.push(bar.geometry,bar.material,stamp.geometry,stamp.material)
    this.inspect=cashier(this.scene,set.library.hand_closeup,stamp,this.room,this.resources)
    this.loot=new Loot(this.rig,counter.goods,bar,set.library,this.resources,this.room,this.jewellery.trays)
    this.spot=new T.Vector3()
    this.tip=new T.Vector3()
    this.normal=new T.Vector3(.164,0,0)
  }

  frame(state,quiet) {
    const aspect=this.counter.w/10
    const cam=this.camera
    const tall=aspect<=1.1
    const narrow=1-step(aspect,.52,1.1)
    const intro=state.status==='brief'||state.status==='ready'
    const review=state.status==='review'
    // Bring the dealer into focus for his line, then pull focus to the
    // pan. A fast tap skips the move immediately and never blocks a grab.
    const address=this.address=state.status==='brief' ? 1 :
      state.status==='ready' && !quiet ? 1-step(state.age,.026,.821) : 0
    const search=this.search=review && !quiet ? step(state.age,.062,.739)-step(state.age,1.506,2.206) : 0
    const paid=state.closing && !review
    const shop=state.status==='shop'
    const award=paid&&!shop
    const panIn=quiet?1:step(state.age,0,.61)
    const home=state.round>0 && state.status==='playing' && state.runningAtRewind===undefined
    const score=award?(quiet||state.status==='gift'?1:step(state.age,0,.972)):shop?1-panIn:0
    const recoil=review && !quiet ? Math.exp(-Math.abs(state.age-REVIEW+.268)*17) : 0
    const arrival=intro?1:state.round || quiet || state.closing || state.terminal || state.runningAtRewind!==undefined ? 0 : 1-step(state.age,0,.565)
    const account=shop?panIn:home?1-panIn:0
    const push=review ? (quiet?1:step(state.age,0,2.7)) : award?1-score:0
    const d=1.73-.091*search+.137*arrival-.311*score-(.071-.061*narrow)*push+.103*account
    const alpha=.357+.078*score-.143*arrival+.013*push-.036*address
    const h=.369+.079*address-.086*narrow+(.127-.1*narrow)*arrival-(.091-.058*narrow)*score+
      .069*account+(.018-.064*narrow)*push-.018*recoil-(tall?.166*(1-narrow)*arrival:0)
    // Leave the full right pan visible alongside the conversation.
    const side=tall?0:Math.min(.222,Math.max(.0,.557-.277*aspect))
    const x=.049*(1-narrow)*search+(.295-.044*narrow)*score+(tall?0:.347)*account+side*arrival-.008*push-(.081-.027*narrow)*address
    cam.aspect=aspect
    cam.position.set(x+.133*score,h+Math.sin(alpha)*d,Math.cos(alpha)*d)
    cam.lookAt(x,h,0)
    // Fit both pan rims, including the nearer portion of a swaying pan.
    // The reward moves the camera onto the right pan instead of cropping it.
    const width=.982+.049*arrival-.034*push
    const zoom=Math.min(1,aspect*width)*(1+(.344+.204*narrow)*score)*
      (1-(tall?.273*(1-narrow):.061*(1-step(aspect,1.2,1.8)))*arrival)
    cam.fov=T.MathUtils.radToDeg(2*Math.atan(.3267/zoom))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.focus=d+.529*address
    this.table.set(.795+.178*recoil-.287*address,.019-.002*push-.0035*narrow,.5-(tall?.196:.107)*score,.829)
    this.push=push
    this.score=score
  }

  draw(state, time, quiet=false) {
    const {counter,room,rig,boss,head,coat}=this
    this.frame(state,quiet)
    const turn=counter.turn
    boss.position.set(-.389+.039*this.push,.234+.009*Math.cos(time*1.37)-.028*this.push,-1.039+.092*this.push)
    const address=this.address,search=this.search
    // The base slides along the felt until the metal knock at 65%.
    // Move the whole scale, including both mounts and the dial, as one.
    const slide=quiet || !address ? 0 : -.249*(1-step(counter.reveal,.012,.65))
    room.slide.value=this.balance.position.z=slide
    boss.position.x+=.067*search
    boss.position.z+=.059*search
    boss.position.x-=.076*address
    boss.position.y+=.021*address
    boss.position.z+=.163*address
    boss.scale.setScalar((.153+.063*address)*counter.performer.scale.x)
    // A replacement from Tripo can be an unrigged single mesh. Turn its
    // shoulders with its gaze until a dedicated Head node is available.
    boss.rotation.y=.303+turn*(head ? .149 : 1.34)
    const nod=quiet?0:address*Math.sin(Math.PI*step(counter.reveal,0,1))
    // Tip the entire face towards the player before the turn, keeping
    // the spectacle rims and pupils on the original painted surface.
    const tell=state.gaze==='warning' && state.status==='playing'
    const warning=tell&&!quiet ? -.135*turn : 0
    const accent=quiet ? 0 : .023*address*Math.sin(time*6.3)
    if(head) head.rotation.set(.117+.181*search+.036*Math.sin(time*1.966)+.171*nod-.072*address+accent,
      -.248+.476*search+turn*1.194+.062*address+warning,-.071+.089*turn-.046*nod)
    if(coat) coat.rotation.x=.091+.128*this.push
    // Put away the book and the watch before the inspector's close-up.
    // The scale and props remain anchored to the independent counter.
    if(this.watch && this.book) {
      const lower=1-step(address,.22,1)
      this.watch.rotation.x=-.34+1.84*lower
      this.book.rotation.x=-.287+1.735*lower
      this.watch.rotation.z=.095*address
    }
    const paid=state.status==='won'||state.status==='haul'
    const age=state.age
    const bounce=paid&&!quiet ? -.316*Math.sin(age*8)*Math.exp(-age*2.786) : 0
    const lean=state.status==='shop'?-.132*(quiet?1:step(age,0,.67)):0
    rig.update({angle:state.angle*.758+bounce+lean})
    const fall=paid?age-.421:state.running-(state.landed.at(-1)??-3)
    const jolt=fall>=0&&fall<1.5&&(!state.closing||paid)&&!quiet?
      Math.sin(18.9*fall)*Math.exp(-3.74*fall):0
    this.pans[0].rotation.x=-.023*jolt
    this.pans[1].rotation.x=.067*jolt
    this.pans[1].rotation.z+=.047*jolt
    this.loot.move(state,quiet)
    this.inspect?.(state,time,quiet,search,this.loot,this.watch ? address : 0,this.watch ? coat : null)
    this.jewellery.glow.set(!state.difference && !state.closing ? 1 : 0,state.difference<0?.43:0)
    const paidOut=state.closing && state.status!=='review'
    this.jewellery.tray.set(state.round+1,state.goods.length,
      !paidOut?0:paid && !quiet ? step(state.age,.04,.77) : 1, Number(!!state.cover&&!paidOut))
    room.level.value=this.jewellery.glow.x
    room.ledger.value=address
    room.clock.value=time
    room.spilled.value=!paidOut?0:(paid&&!quiet?step(age,.376,.547):1)
    room.panL.value.copy(rig.cargo.getWorldPosition(this.spot))
    room.panR.value.copy(rig.dish.getWorldPosition(this.spot))
    const pan=this.spot
    this.tip.copy(pan).add(this.normal).project(this.camera)
    pan.project(this.camera)
    counter.dishPoint={x:(pan.x+1)*.5,y:(1-pan.y)*.5,width:Math.abs(this.tip.x-pan.x)}
    this.lens.draw(this.scene,this.camera,{
      focus:this.focus,iris:.022,table:this.table,time,lift:1.073,dust:.296,
      ember:this.cigar?.((.719-.203*address+.16*Math.sin(time*2.3))*(1-.65*turn)*(1-this.score))
    })
    return []
  }

  present(state,time,quiet,dragging) {
    const c=this.counter
    // On a software GPU, a full WebGL readback during a drag can swallow
    // the return warning. Track the held item and weight in the DOM while
    // the pointer is down. Never defer a turn, warning, drop or timeout.
    if (c.economy && dragging && state.gaze==='away' && state.carry && c.turn>.96 &&
        state.status==='playing' && Math.abs(state.speed)<.04 && c.lastFrame) return null
    const canvas=c.renderer.domElement
    const moving=Math.abs(state.speed)>.04 || state.status==='review' ||
      (state.status==='haul'||state.status==='won')&&state.age<1.47
    const pixels=c.economy ? (moving ? 324000 : 608000) : c.touch ? 1070000 : 2050000
    const ratio=Math.min(c.fullRatio,Math.sqrt(pixels/(canvas.clientWidth*canvas.clientHeight)))
    if(c.economy||quiet){
      const coin=state.status==='haul'||state.status==='won'
      const action=state.status==='review' ? Math.min(3.36,state.age) : coin ? Math.min(2,state.age) :
        state.status==='brief' ? c.reveal : state.status==='ready' ? Math.min(.822,state.age) :
        state.status==='playing'||state.status==='shop' ? Math.min(.68,state.age) : 0
      const falling=Math.min(.96,state.running-Math.max(state.landed.at(-1)??-1,state.hiddenAt??-1))
      const pose=[state.status,state.round,state.goods.join(),state.cover,state.carry,Math.round(state.angle*1000),
        Math.round(c.turn*8),ratio,Math.ceil(action*16),Math.ceil(falling*12)].join('/')
      if(c.lastFrame===pose)return null
      c.lastFrame=pose
    }
    if(c.renderer.getPixelRatio()!==ratio)c.setResolution(ratio)
    c.venue.canvas.hidden=c.background.hidden=true
    return this.draw(state,time,quiet)
  }

  close(){
    this.jewellery.close()
    for(const r of this.resources)r.dispose()
  }
}

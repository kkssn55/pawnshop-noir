import * as T from 'three'
import { group, disposeObject, clamp, halo } from '../scene/craft.js'
import { touchDevice, fitBuffer } from '../device.js'
import { readModel, requestSlot } from '../scene/models.js'
import { counterLightMap } from '../scene/exposure.js'
import { makeMark } from '../scene/clues.js'
import { contacts, instruments } from '../scene/assay.js'
import { testimony } from '../game/testimony.js'
import { postpone, reactionStep } from './priority.js'
import { readyForLens, nextPaint } from './preload.js'
import { rememberScan,restoreScans,stagingBytes,handOverTools } from './residency.js'
import { finishLot } from './finish.js'
import { Stage, dimensions, sharpen } from './stage.js'
import { Director } from './director.js'
import { mix, smooth, between, lens, seat, blend } from './rail.js'
const violet=new T.Color(0x9583fa)
function light(scene,color,power,x,y,z) {
  const n=new T.DirectionalLight(color,power)
  n.position.set(x,y,z)
  scene.add(n)
  return n
}

// The second drawing surface is the camera's near working distance. Its
// optical axis, focal length and viewport are inherited from the shop. The
// mat and all marks share the very same GLB, pivot and perspective matrix
// throughout the handoff, the drag, the UV pass and the interrogation.
export class Counter {
  constructor(canvas,room,sound) {
    this.touch=touchDevice()
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
    const r=this.renderer
    r.setClearColor(0,0)
    r.autoClear=false
    r.toneMapping=T.ACESFilmicToneMapping
    r.toneMappingExposure=1.115
    this.env=counterLightMap()
    this.venue=new Stage(room)
    this.camera=new T.PerspectiveCamera(31.25,1,.1,80)
    this.evidence=new T.Scene()
    this.evidence.environment=this.env
    this.evidence.add(new T.HemisphereLight(0xffecda,0x91604c,.64))
    this.itemKey=light(this.evidence,0xffdbaf,2.45,3,5,5)
    light(this.evidence,0x96e5fc,1.16,-3.97,1.21,-.489)
    light(this.evidence,0xff974d,1.86,3.1,1.43,-5)
    this.focus=group(this.evidence)
    this.pivot=group(this.focus)
    this.shadow=halo(this.evidence,0,0,-3,4.04,.48,0x090408,.801)
    this.director=new Director(this,sound)
    this.marks=[]
    this.version=0
    this.enter=1
    this.lift=this.mood=this.uv=0
    this.zoom=1
    this.macro=0
    this.ledgerFloor=-Infinity
    this.resize()
  }

  resize() {
    if(this.projecting) return
    const canvas=this.renderer.domElement
    const {clientWidth:w,clientHeight:h}=canvas.parentElement
    if(!w||!h) return
    this.venue.resize()
    this.fullRatio=devicePixelRatio||1
    this.canvasWidth=w
    this.canvasHeight=h
    this.w=w*10/h
    this.compact=this.w<=11
    this.camera.aspect=w/h
    this.lens(this.venue.camera.fov)
    this.baseSize=this.compact?Math.min(this.w*.265,1.17):Math.min(1.824,this.w*.111)
    this.itemHome=new T.Vector3(this.compact?0:.018*this.w,this.compact?-.17:-.763,0)
    fitBuffer(this.renderer,w,h,this.fullRatio)
    this.lastFrame=null
    if (this.ready) this.paint(this.director.state,this.director.time)
  }

  get effectiveZoom() {
    return this.zoom*this.camera.zoom
  }

  lens(fov,optics=1,panX=0,panY=0) {
    const c=this.camera
    c.zoom=optics
    c.fov=fov
    // One framing unit is 10% of view height on the focal plane.
    c.position.z=5/Math.tan(fov*Math.PI/360)
    if (panX || panY) {
      const w=this.canvasWidth, h=this.canvasHeight
      c.setViewOffset(w,h,-panX*w,-panY*h,w,h)
    } else if (c.view?.enabled) c.clearViewOffset()
    else c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }

  fitLedger(top) {
    this.ledgerFloor=this.compact && top ? 5-10*(top-14)/this.canvasHeight : -Infinity
    this.lastFrame=null
  }

  drop() {
    this.ready=false
    if(this.tools) {
      this.tools.root.visible=false
      this.tools.root.removeFromParent()
    }
    if(this.pivot) disposeObject(this.pivot)
    this.pivot=group(this.focus)
    this.venue.clear()
    this.exhibit=this.subject=this.kit=this.sites=this.sitePoints=null
    this.assay=this.reaction=null
    this.uv=this.mood=this.lift=0
    this.zoom=1
    this.macro=0
    this.lastFrame=null
    this.marks=[]
  }
  clear() {
    this.exposing=null
    this.version++
    this.drop()
    this.cancelVisit()
    this.director.reset()
  }

  cancelVisit() {
    const pending=this.next
    this.next=null
    if (pending) pending.ready.then(job=>job?.release())
  }

  // Only the next customer's *actual* case is staged. Network, Draco,
  // material conversion, surface probes and driver work all finish before
  // the camera is allowed to leave the previous visitor's side of the desk.
  reserve(item,index,notify,lead) {
    if(!item)return
    if(this.next?.item===item) {
      // The player can skip straight to the next guest. End any courtesy
      // yield immediately, still observing the full residency fence.
      this.next.urgent=true
      return this.next.ready
    }
    this.cancelVisit()
    const job=this.next={item,index,lead}
    const valid=()=>this.next===job
    job.ready=this.unpackVisit(job,valid,notify)
      .then(()=>valid()?job:null)
      .catch(reason=>{job.error=reason;return null})
      .finally(()=>{if(!valid()||job.error)job.release?.()})
    return job.ready
  }

  async unpackVisit(job,valid,notify) {
    const {item:current,index}=job
    const mark=job.timing={begin:performance.now()}
    const pauseForInput=async()=>{
      while(postpone(this,job,performance.now()))await nextPaint()
    }
    const background=job.index>this.index?pauseForInput:null
    const pivot=job.pivot=new T.Group()
    job.release=()=>{
      if(!job.pivot)return
      disposeObject(pivot)
      job.pivot=null
      if(job.visitor)disposeObject(job.visitor)
    }
    const [visitor,item]=await Promise.all([current.character,current.model].map(async slot=>{
      if(slot===current.character&&job.lead)return job.lead
      const data=await requestSlot(slot)
      if(!data||!valid())return null
      await pauseForInput()
      if(!valid())return null
      return readModel(slot,data,{live:true,budget:background})
    }))
    mark.decoded=performance.now()
    job.visitor=visitor
    job.subject=item
    if(item)pivot.add(item)
    if(!valid())return
    if(!item||!visitor)throw Error('Incomplete visit '+current.model)
    await this.library
    if(background)await pauseForInput()
    mark.studio=performance.now()
    if(!valid())return
    // Cast in the original local coordinates, before moving to the desk.
    pivot.remove(item)
    if(index===2){
      await this.venue.prepareHat(visitor,background)
      if(!valid())return
      const deed=await this.venue.prepareDeed()
      if(deed)await readyForLens(this.venue.renderer,this.venue.set.scene,this.venue.camera,valid,deed,background)
    }
    if(!job.lead) {
      this.venue.tailor(visitor)
      rememberScan(visitor,current.character)
    }
    rememberScan(item,current.model)
    finishLot(item)
    item.traverse(n=>{if(n.isMesh)sharpen(n,this.renderer)})
    job.marks=[]
    try {
      for(const clue of current.clues) {
        if(background)await pauseForInput()
        if(!valid())return
        job.marks.push(makeMark(pivot,item,clue,true))
        await nextPaint()
      }
      job.siteSpecs=testimony[current.model].sites
      if(valid())job.sites=contacts(item,job.siteSpecs)
    } finally {
      pivot.add(item)
    }
    if(!valid())return
    pivot.rotation.set(...current.pose)
    job.clearance=Math.max(1.11,-(item.userData.bounds?.[1]??0),...job.marks.map(m=>m.ink.position.length()))
    mark.rig=performance.now()
    notify?.(1,1,'upload')
    await pauseForInput()
    if(!valid())return
    if(!job.lead)await readyForLens(this.venue.renderer,this.venue.set.scene,this.venue.camera,valid,visitor,background)
    if(!valid())return
    // Preflight the near-field contact shadow as well. Its first frame
    // shares the GLB handoff, not the next texture upload.
    const mat=this.shadow.clone()
    mat.visible=true
    pivot.add(mat)
    try {await readyForLens(this.renderer,this.evidence,this.camera,valid,pivot,background)}
    finally {mat.removeFromParent()}
    job.warmedAt=mark.resident=performance.now()
  }

  async prepare(index,current,notify) {
    const version=++this.version
    let lead
    if(!this.library) {
      const valid=()=>!!this.library
      if(!index) lead=readModel(current.character,undefined,{live:true})
      const curtain=lead&& (async()=>{
        const visitor=await lead
        if(!visitor||!valid()||version!==this.version)return
        const v=this.venue
        v.tailor(visitor)
        rememberScan(visitor,current.character)
        await readyForLens(v.renderer,v.set.scene,v.camera,valid,visitor)
        if(!valid()||version!==this.version)return
        v.place(index,visitor)
        v.draw(this.director.state,0,'title')
        await nextPaint()
        await nextPaint()
        v.timing.portrait=performance.now()
        v.canvas.dataset.portrait='ready'
        v.cast.remove(visitor)
        v.subject=null
        v.invalidate()
      })
      this.library=this.venue.load(notify,curtain).then(async()=>{
        notify?.(1,1,'shaders')
        const v=this.venue
        v.cast.add(...v.beads)
        for(const drop of v.beads)drop.visible=true
        // While the room's programs link, preflight both probes at the near
        // counter. Touch devices get the same passes in series to avoid two
        // simultaneous working sets. Wait for both before moving the kit.
        const kit=v.set.library.loupe_tools
        const tools=kit?.children[0]?.name.startsWith('tripo_node_6bd6e316')?
          instruments(new T.Group(),kit):null
        try {
          const work=[readyForLens(v.renderer,v.set.scene,v.camera,valid)]
          if(tools && this.touch)await work[0]
          if(tools && valid())work.push(readyForLens(this.renderer,this.evidence,this.camera,valid,tools.root))
          const result=await Promise.allSettled(work)
          const failed=result.find(x=>x.status==='rejected')
          if(failed)throw failed.reason
          if(tools&&valid()){
            tools.root.visible=false
            this.tools=tools
            handOverTools(kit,v.renderer,this.renderer)
          }
        } finally {
          if(tools&&tools!==this.tools)disposeObject(tools.root)
          for(const drop of v.beads)drop.visible=false
        }
      })
      this.library.catch(()=>{this.library=null})
    }
    const job=await this.reserve(current,index,notify,lead)
    if(version!==this.version)return
    if(!job)throw this.next?.error||Error('Failed to prepare '+current.model)
    if(this.next!==job)return
    this.next=null
    this.drop()
    this.current=current
    this.index=index
    this.itemScale=({dagger:.854,mask:.91,chalice:.95,camera:.966})[current.model]||1
    this.venue.place(index,job.visitor)
    this.pivot.removeFromParent()
    this.pivot=job.pivot
    this.focus.add(this.pivot)
    const item=this.subject=job.subject
    this.marks=job.marks
    this.clearance=job.clearance
    this.sites=job.sites
    this.siteSpecs=job.siteSpecs
    this.timings??=[]
    this.timings[index]=job.timing
    this.warmedAt=job.warmedAt
    this.itemLog=dimensions(item)
    Object.assign(this.renderer.domElement.dataset,{item:current.model,actor:current.character,
      backdrop:'live',models:current.character+' '+current.model,
      triangles:this.itemLog.triangles,textures:this.itemLog.textures.join('/')})
    this.staging=stagingBytes(this.renderer,this.venue.renderer)
    this.ready=true
  }

  async recover(canvas) {
    const r=canvas===this.venue.canvas?this.venue.renderer:this.renderer
    await restoreScans(r,readModel,disposeObject)
    this.venue.invalidate()
    this.lastFrame=null
  }

  react(kind,reduced=false) {
    this.reaction={kind,reduced,time:0,duration:kind==='wait'?2:1.65}
    this.lastFrame=null
  }
  advanceFX(dt,occupied) {
    if(!this.reaction) return
    this.reaction.time+=reactionStep(this.reaction,dt,occupied)
    if(this.reaction.time>=this.reaction.duration) this.reaction=null
  }
  assayMode(tool,index=-1,result=null) {
    this.lastFrame=null
    this.assay=tool?{tool,index,result,progress:0}:null
    if(!tool) {
      if(this.kit) this.kit.root.visible=false
      return
    }
    if(!this.sites) {
      this.subject.removeFromParent()
      this.sites=contacts(this.subject,this.siteSpecs)
      this.pivot.add(this.subject)
    }
    if(!this.kit) {
      this.kit=this.tools??instruments(this.pivot,this.venue.set.library.loupe_tools)
      if(this.kit.root.parent!==this.pivot)this.pivot.add(this.kit.root)
    }
    this.kit.root.visible=index>=0
  }

  review(t,view,region) {
    const {clue,test,pose}=view
    const mark=this.marks.find(m=>m.id===clue?.id)
    const original=this.pivot.rotation.clone()
    if(mark) {
      const [x,y,z]=mark.normal
      this.pivot.rotation.set(Math.asin(clamp(y,-1,1)),Math.atan2(-x,z),0)
    } else if(test) this.pivot.rotation.set(0,0,0)
    else this.pivot.rotation.set(...pose)
    if(this.kit) this.kit.root.visible=!!test
    try {
      const points=this.render(t,null,false,{...view,...region,mark,exhibit:view})
      return points?.[this.marks.indexOf(mark)]
    } finally {
      this.pivot.rotation.copy(original)
      if(this.kit) this.kit.root.visible=false
    }
  }

  render(t,balance,dragging,review=null) {
    if (!this.ready||this.projecting) return
    const d=this.director
    if (d.running || d.move) return
    const light=review?Number(!!review.clue?.uv):this.uv
    const act=review||!this.reaction?.time?null:this.reaction
    const age=act?act.time/act.duration:0
    let pose=this.handling?d.hand(this.lift):d.rest(this.phase)
    if(review) pose=d.rest('inspect')
    const push=act?.kind==='lie'&&!act.reduced?.27*between(age,0,.13)*between(age,1,.54):0
    if(push) pose.view=blend(pose.view,lens.guest,push)
    pose.uv=light
    pose.reaction=act
    d.state=pose
    // With an unmoving lens the browser can keep its native 3D surface.
    // A player turn submits only the item, its marks and its own shadow.
    const key=act||this.handling?null:pose.view
    return this.paint(pose,t,key,review)
  }

  paint(state,t,key,review) {
    if(this.inMotion || (this.assay?.result && this.assay.progress<1) || this.reaction)this.lastGesture=performance.now()
    this.exhibit=review?.exhibit
    if(this.projecting||!this.subject) return
    this.venue.draw(state,t,key)
    // Idle gestures move the visitor only. Keep the inspection surface.
    if(!key && state.reaction?.kind==='wait' && !this.handling)key=state.view
    const r=this.renderer
    const light=state.uv||0
    const lift=state.lift
    const hero=state.hero||0
    const turn=state.turn||0
    const test=review?review.test:this.assay
    const v=this.pivot.rotation
    const macro=lift===1&&!review&&!test?this.macro:0
    const px=macro*(this.panX||0), py=macro*(this.panY||0)
    const signature=[v.x,v.y,v.z,light,this.zoom,macro,px,py,lift,turn,hero,this.venue.camera.fov,test?.progress].join('/')
    if(this.lastFrame===signature && key && !review && (this.lastBeam===this.beam||
        !this.marks.some(mark=>mark.relit(this.beam))) && this.lastView===key) return
    this.lastFrame=review?null:signature
    this.lastView=key
    this.lastBeam=this.beam
    if(lift<=-.995&&!review) {
      if(this.focus.visible)r.clear()
      this.focus.visible=false
      return
    }
    this.focus.visible=true
    // A longer lens inside the existing native framebuffer. Project both
    // UV ink and picking through that lens, without another draw or blit.
    const optics=this.current.model==='camera'?2.38:this.current.model==='dagger'?1.62:1.91
    this.lens(this.venue.camera.fov,mix(1,optics,macro),px,py)
    const u=between(lift,0,1)
    const a=between(lift,-1,0)
    const view=this.venue.camera
    // Begin under the lower edge of the lens and follow a physical point
    // above the walnut. Once in hand the specimen is within the near field.
    const desk=new T.Vector3(-.596,.172,-.119)
    const depth=desk.clone().applyMatrix4(view.matrixWorldInverse).z
    desk.project(view)
    const factor=Math.max(.26,Math.min(1.44,-this.camera.position.z*.139/Math.min(-.4,depth)))
    const x=mix(Math.max(-this.w,Math.min(this.w,desk.x*this.w/2)),this.itemHome.x,u)
    const y=mix(mix(-8,Math.min(1.27,desk.y*5),a),this.itemHome.y+(this.zoom-1)*.901,u)
    this.focus.position.set(x*(1-hero),y+hero*.715,0)
    this.focus.rotation.set(-.208*(1-u),turn,-.052*(1-u))
    this.focus.scale.setScalar(mix(factor,this.baseSize*this.zoom,u)*this.itemScale*(1+hero*.652))
    if (lift===1) this.focus.position.y=Math.max(y,this.ledgerFloor+this.clearance*this.focus.scale.y)
    if(macro) this.focus.position.multiplyScalar(1-macro)
    if(review) {
      let size=review.size*this.itemScale
      let offset=0
      if(test) {
        const top=this.sites[test.index].position.y+(test.tool==='magnet'?.88:1.37)
        const bottom=this.subject.userData.bounds?.[1]??-1.11
        size=Math.min(size,review.roomHeight/(top-bottom+.17))
        offset=Math.min(0,review.roomHeight/2-(top+.08)*size)
      }
      this.focus.position.set(review.x,review.y+offset,0)
      this.focus.rotation.set(0,0,0)
      this.focus.scale.setScalar(size)
    }
    if (test?.index>=0) this.kit.place(this.sites[test.index].position,test.tool,test.result,test.progress)
    this.shadow.visible=!review && lift>-.5
    this.shadow.position.set(this.focus.position.x,this.focus.position.y-this.focus.scale.y*1.13,-2)
    this.shadow.scale.setScalar(this.focus.scale.x*.67)
    this.itemKey.color.set(0xffdfb6).lerp(violet,light)
    this.itemKey.intensity=2.4-.71*light
    this.evidence.environmentIntensity=1.285-.915*light
    this.evidence.updateMatrixWorld(true)
    const marks=this.marks.map(mark=>{
      const point=mark.update(this.camera,light,t,review?null:this.beam)
      if((review&&mark!==review.mark)||test) mark.ink.visible=false
      return point
    })
    if(test) this.sitePoints=this.kit.points(this.sites,this.camera)
    r.clear()
    r.render(this.evidence,this.camera)
    return marks
  }
}

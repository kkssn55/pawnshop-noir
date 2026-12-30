import { lens, opening, rail, seat, mix, blend, between, destination, endings } from './rail.js'

// One camera and one actor track. Captions, a skip, a new conversation or
// an interrupted handoff can only *steer* this track from its current pose.
const still = (name,lift,turn=0) => ({
  view:lens[name],guest:seat,door:0,outside:0,dusk:0,lift,turn
})
const fields=['door','outside','dusk','lift','turn','pulse','nod','stride','uv','sign','collect','hero','shift','phone']
export function cross(from,to,t) {
  const state={view:blend(from.view,to.view,t),guest:blend(from.guest,to.guest,t)}
  for (const key of fields) state[key]=mix(from[key]||0,to[key]||0,t)
  return state
}
const move = (a,b,duration,delay=0) => duration>0?t=>cross(a,b,between(t,delay,duration+delay)):()=>b
const clock=()=>performance.now()*.001

function cueTrack(start,print,lot,first) {
  const {duration,cuts}=print
  // The customer puts the item down while telling the story. On being
  // questioned they tip the other side into the light, then meet our gaze.
  const reply=first && start.lift>-.4
  const stops=[[0,...start.view,start.lift,start.turn||0]]
  let up=start.lift
  if (!cuts.length) return ()=>start
  let last=-1
  for (const [i,cue] of cuts.entries()) {
    // Reach the subject during the line. The lead-in and the tail blend
    // across the recorded breath. Avoid cuts for phrases under a second.
    const name=destination(cue.name,lot)
    const at=Math.min(duration,cue.start+(cue.end-cue.start)*(i===cuts.length-1?.82:.60))
    if (at-stops.at(-1)[0]<.67) continue
    if (name==='present') up=reply?.865:.602
    else if (up>-.98) up=(name==='guest'||name==='eyes')?.065:-1
    const target=reply && name==='guest'?blend(lens.guest,lens.eyes,.47):[...lens[name]]
    if (first && !reply && name==='guest') target[2]-=.091
    if (reply && name==='present') {
      target[0]-=.19
      target[1]+=.076
      target[3]+=.145
      target[6]-=1.08
    }
    if (name==='present') last=at
    const turn=name==='present'?(reply?-.364:.259):up>=0?-.069:0
    stops.push([at,...target,up,turn])
  }
  if(stops.length<2) return ()=>start
  // Drift through the final line and start returning to the player's
  // side of the counter, keeping the same lens axis and prop.
  const end=stops.at(-1)
  if (duration-end[0]>.24) {
    const finish=first?lens.wide:end.slice(1,8)
    const v=first?blend(end.slice(1,8),finish,.14):finish
    if(!first) v[2]+=.044
    stops.push([duration,...v,end[8],end[9]+(last>=0?.093:0)])
  }
  const path=rail(stops)
  return t=>{
    const point=path(t)
    const seatPose=blend(start.guest,seat,between(t,0,1.25))
    const light=between(t,0,.52)*between(t,duration,duration-.57)
    const emphasis=.018*light*(1+.53*Math.sin(t*5.13))
    seatPose[4]+=light*.035*Math.sin(t*2.38)
    const raised=between(point[7],.16,.754)*light
    seatPose[5]+=.105*raised
    seatPose[4]+=(reply?-.056:.033)*raised
    return {...start,view:point.slice(0,7),guest:seatPose,lift:point[7],turn:point[8],
      phone:(start.phone||0)*(1-between(t,0,Math.min(1.07,duration))),
      shift:(start.shift||0)*(1-between(t,0,Math.min(1.07,duration))),
      hero:(start.hero||0)*(1-between(t,0,.52))+(reply?.33:0)*raised,
      nod:emphasis,uv:(start.uv||0)*(1-between(t,0,.6))}
  }
}

export class Director {
  constructor(counter,sound) {
    this.counter=counter
    this.sound=sound
    this.reset()
  }
  reset() {
    this.releaseFrame()
    this.state=opening(0)
    this.entered=false
    this.running=false
    this.entryTime=0
    this.snap=null
    this.sampleTime=0
    this.drawn=null
    this.move=null
    this.sequence=null
    this.chapter='title'
    this.time=0
    this.onReframe?.(false)
    this.name='title'
  }
  set(state,name,seconds,key) {
    this.name=name
    this.state=state
    this.outside=state.outside
    this.sound?.perspective?.(state.outside)
    this.counter.paint(state,seconds,key)
  }
  title() {
    this.reset()
    this.set(this.state,'title',0,'title')
  }
  begin(cue,print,phase) {
    this.releaseFrame()
    this.move=null
    this.onReframe?.(false)
    this.chapter=phase
    this.running=true
    this.line=cue.id
    this.cue=print
    this.time=0
    this.welcome=cue.id==='pn0626' && !this.entered
    const outside=!this.entered&&this.state.outside>0
    this.bridge=null
    if (this.welcome) {
      this.track=opening
    } else {
      // Advancing *two* phrases on one input frame can end the narration
      // before the first camera move has been shown. Finish walking through
      // the physical door before joining the customer's next line.
      if(outside)this.bridge={from:this.entryTime,duration:Math.min(1.53,print.duration*.63)}
      const pose=outside?opening(20.49):this.state
      this.track=cueTrack(pose,print,this.counter.current?.model,phase==='intro')
    }
    this.drawn=null
    this.sampleTime=0
    this.playedDoor=this.playedLatch=false
    this.snap=null
  }
  at(seconds,name,playing) {
    if (!this.running || !this.track) return
    if (this.time===seconds && this.drawn===this.line) return
    let state=this.track(seconds)
    let time=seconds
    if (this.welcome) {
      if(playing && !this.playedDoor && seconds>=3.86) {
        this.playedDoor=true
        if(seconds<4.85) this.sound?.play('click')
      }
      if(playing && !this.playedLatch && seconds>=9.62) {
        this.playedLatch=true
        if(seconds<10.34) this.sound?.play('bell')
      }
    }
    if (this.snap) {
      const u=between(seconds,this.snap.at,this.snap.at+.52)
      // Travel along the door rail, even when advancing several phrases
      // at once. A straight blend would cut through the shop wall.
      if(this.welcome){
        time=mix(this.snap.from,seconds,u)
        state=opening(time)
      }else state=cross(this.snap.start,state,u)
      if(u===1) this.snap=null
    }
    if (this.welcome) {
      this.entryTime=time
      if(time>=8.53)this.entered=true
    }else if(this.bridge) {
      const {from,duration}=this.bridge
      const u=between(seconds,0,duration)
      this.entryTime=mix(from,20.49,u)
      state=cross(opening(this.entryTime),state,between(seconds,duration*.73,duration))
      if(this.entryTime>=8.53)this.entered=true
      if(u===1)this.bridge=null
    }
    this.drawn=this.line
    this.time=seconds
    this.sampleTime=time
    this.set(state,name,this.sampleTime)
  }
  // On a slow renderer two callbacks can submit consecutive poses before
  // the driver has finished the first. Keep at most one protected opening
  // draw in flight. This is a non-blocking poll. Input, captions, audio and
  // the standard media clock on a responsive display never wait on it.
  submitted() {
    if (!this.protect || !this.welcome || this.ticket) return
    const gl=this.counter.venue?.renderer.getContext()
    const sync=gl?.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(sync) this.ticket={gl,sync,until:performance.now()+850}
  }
  available(now) {
    if (!this.ticket) return true
    const {gl,sync,until}=this.ticket
    if (now<until && !gl.isContextLost() && gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED) return false
    this.releaseFrame()
    return true
  }
  releaseFrame() {
    if(!this.ticket) return
    const {gl,sync}=this.ticket
    this.ticket=null
    if(!gl.isContextLost())gl.deleteSync(sync)
  }
  seek(seconds) {
    this.releaseFrame()
    this.snap={at:seconds,start:this.state,from:this.sampleTime??this.time}
  }

  connect(to,seconds,callback,track) {
    this.running=false
    this.track=null
    this.move={last:clock(),time:0,duration:seconds,path:track||move(this.state,to,seconds),callback}
    this.onMotion?.()
  }
  go(t=clock()) {
    const m=this.move
    if(!m) return false
    const dt=Math.max(0,Math.min(t-m.last,.085))
    m.last=t
    const age=m.time=Math.min(m.duration,m.time+dt)
    const pose=m.path(age)
    this.set(pose,'link',age)
    if (m.reframe) {
      // The question must have intermediate states on a slow GPU too.
      // A CSS timer alone can expire between adjacent presented frames.
      this.onReframe?.(age<m.duration,between(age,.47*m.duration,m.duration))
    }
    if(age>=m.duration && this.move===m) {
      this.move=null
      m.callback?.()
    }
    return true
  }
  rest(phase) {
    if(phase==='midnight'||phase==='phone') return {...still('telephone',-1),phone:1,shift:.24}
    if(phase==='crossroads'||phase==='aftermath') return {...still('guest',-1),shift:.216}
    if(phase==='inspect'||phase==='arrival') return {...still('inspect',1),uv:this.counter.uv}
    if(phase==='ending') return this.state
    return still('wide',phase==='intro'||phase==='receipt'?0:-1)
  }
  // Choice sheets suspend the ordinary counter loop. If no spoken camera
  // track owns the scene, frame its subject here rather than leaving the
  // last held lot behind the call. A fast answer may redirect the dolly.
  choice(phase,reduced) {
    if (!this.counter.ready || this.running) return
    const aim=this.rest(phase)
    if (reduced) {
      this.move=null
      this.set(aim,aim.view===lens.telephone?'telephone':'guest',0,aim.view)
    } else if (!this.move && this.state.lift===aim.lift && (this.state.shift||0)===(aim.shift||0) &&
        aim.view.every((value,i)=>value===this.state.view[i])) return
    else this.connect(aim,.78)
  }
  settle(phase,reduced) {
    if (reduced || this.running || this.move || !this.counter.ready) return
    const aim=this.rest(phase), from=this.state
    if (Math.abs((aim.shift||0)-(from.shift||0))<.001 && Math.abs(aim.lift-from.lift)<.001 && aim.view.every((v,i)=>Math.abs(v-from.view[i])<.001)) return
    // A routine transaction often has no spoken take. Its receipt must
    // still ease back from the evidence tray without a jump in lens or UV.
    this.connect(aim,.78)
  }
  leave(phase) {
    this.releaseFrame()
    if(!this.counter.ready) return
    const aim=this.rest(phase)
    this.running=false
    if(phase==='ending'||phase==='opening') {
      this.track=this.move=null
      return
    }
    if(!this.entered && this.state.outside>0) {
      // Skipping dialogue still passes through the open entrance. The
      // ordinary unskipped route always follows the full 20.49 s rail.
      const start=this.entryTime, from=this.state
      this.connect(aim,1.34,()=>{this.entered=true},t=>{
        this.entryTime=mix(start,20.49,between(t,0,1.27))
        const pos=opening(this.entryTime)
        return cross(cross(from,pos,between(t,0,.13)),aim,between(t,.92,1.34))
      })
    } else {
      this.entered=true
      this.connect(aim,.747)
    }
    if(phase==='intro') {
      this.move.reframe=true
      this.onReframe?.(true)
    }
  }
  waitFor(prepared,next) {
    const start=this.state
    // If the player skips every line before the transfer is ready, stay
    // on the current side of the counter. A slight drift, not a freeze,
    // keeps the exchange alive without revealing an incomplete model.
    this.connect(start,Infinity,null,t=>{
      const view=start.view.slice()
      const wind=(1-Math.cos(t*.91))*.5
      view[0]-=.076*wind
      view[2]-=.127*wind
      return {...start,view,nod:(start.nod||0)+.018*wind}
    })
    const hold=this.move
    prepared.then(()=>{
      if(this.move===hold)this.passage(next)
    })
  }
  passage(next) {
    // No customer is in view while reading the banknote. Only then may
    // the next visitor step through the very same door.
    const from=this.state
    const to=still('cash',-1)
    const route=rail([[0,...from.view],[.68,-.469,.94,1.82,-.65,.229,.331,30.7],[1.42,...to.view]])
    this.connect(to,1.42,next,t=>({
      ...cross(from,to,between(t,0,1.42)),view:route(t)
    }))
  }
  arrive(next) {
    const start=this.state
    const incoming=rail([[0,...start.view],[.57,-.249,.993,1.849,.245,.183,-.575,30.75],[1.19,...lens.door],[2.39,...lens.wide],[3.45,...lens.guest]])
    const steps=rail([[0,1.069,.376,-3.28,-.33,-.13,-.073],
      [1.09,.467,.376,-2.31,-.677,.16,-.134],[2.26,-.946,.376,-1.49,-.153,.22,-.124],[3.45,...seat]])
    this.connect(still('guest',-1),3.45,next,t=>({
      view:incoming(t),guest:steps(t),lift:-1,
      outside:0,door:between(t,.05,.62)*(1-between(t,.84,2.406)),stride:Math.sin(6.35*t)*(1-between(t,1.86,2.69)),dusk:0
    }))
  }
  handoff(reduced) {
    const from=this.state
    const ready=still('inspect',1)
    const pose=rail([[0,...from.view,from.lift,from.turn||0],
      [.51,-.416,.831,1.634, -.416,.213,-.71,29.21,.298,-.232],
      [1.19,-.263,.863,1.683, -.311,.214,-.585,28.7,.802,.568],
      [1.82,-.155,.948,2.03, -.197,.213,-.616,29.36,.958,.193],
      [2.62,...ready.view,1,0]])
    this.onReframe?.(false)
    this.handTime=reduced?.18:2.62
    this.hand=u=>{
      const p=pose(u*2.62)
      // Land the lens on the mat before the object settles into the
      // player's hands. The rail has zero velocity at either end. The
      // last 0.52 s stay in motion at native resolution on the near
      // surface while the two drawing queues catch up. No timer, image
      // or second mesh is needed when control passes to the player.
      const view=reduced?p.slice(0,7):u<.8?pose(u*2.62/.8).slice(0,7):ready.view
      const hero=reduced?0:between(u,.13,.566)*between(u,1,.663)
      return {...cross(from,ready,between(u,0,.38)),view,lift:p[7],turn:p[8],hero}
    }
    this.move=null
  }
  film(id) {
    this.move=null
    this.running=false
    const start=this.state
    const stops=endings[id].map(([t,shot],i)=>[t,...(i===0?start.view:lens[shot])])
    const path=rail(stops)
    const state=still('telephone',-1)
    this.sequence=t=>{
      const frame=cross(start,state,between(t,0,.91))
      frame.view=path(t)
      if(id==='clean') {
        frame.collect=between(t,8.23,10.52)
        frame.dusk=between(t,8.97,14.78)
      }
      if(id==='marked')frame.collect=between(t,10.34,12.03)
      if(id==='hook')frame.sign=between(t,9.42,12.69)
      if(id==='arrested') frame.pulse=Math.sin(t*6.42)*between(t,.3,1.4)
      if(id==='silenced') {
        frame.pulse=Math.exp(-Math.pow((t-6.5)/.087,2))*2.8
        frame.guest[4]+=.132*between(t,3.8,5.84)
      }
      if(id==='hook'||id==='marked') frame.guest[5]+=.094*between(t,3.2,5.12)
      return frame
    }
    this.ending=id
  }
  roll(time) {
    if (this.sequence) this.set(this.sequence(time),this.ending,time)
  }
}

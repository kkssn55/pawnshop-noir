import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { fixedPackets, partition, installPackets } from '../src/live/packets.js'
import { portal } from '../src/live/visibility.js'
import { studioLight } from '../src/live/lighting.js'
import { Director } from '../src/live/director.js'
import { HUD } from '../src/ui/hud.js'
import { seat, opening, lens, endings, filmShift, dialFit } from '../src/live/rail.js'
import { passObjects, drawOnce, stageAttribute } from '../src/live/preload.js'
import { postpone, reactionStep, expose, holdFirstFrame } from '../src/live/priority.js'
import { actor,drops } from '../src/scene/acting.js'
import { DISTANT, RoomPass } from '../src/live/composite.js'
import { breaths,cueTime,trackTime } from '../src/direction/cadence.js'
import { timeline } from '../src/direction/timeline.js'
import score from '../src/direction/score.json' with {type:'json'}

const make=()=>new Director({ready:true,current:{model:'camera'},paint(){}})
const cue=id=>({id,text:{ko:'',en:''}})
const point=(v,i=0)=>new T.Vector3().fromArray(v,i)
const forward=v=>point(v,3).sub(point(v))
const gap=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])))
const same=(a,b)=>{
  assert.ok(gap(a.view,b.view)<1e-6)
  assert.ok(gap(a.guest,b.guest)<1e-6)
  for(const k of ['outside','door','lift','turn','dusk','collect','sign','shift','phone'])
    assert.ok(Math.abs((a[k]||0)-(b[k]||0))<1e-6,k)
}
const start=(d,id,phase='intro')=>{
  const c=cue(id),print=timeline(c)
  d.begin(c,print,phase)
  d.at(0,'first',false)
  return print.duration
}

test('the opening carries a single visitor through the physical door before following him in',()=>{
  const time=score.pn0626.duration
  const title=opening(0)
  assert.deepEqual(title.view,lens.title)
  let last=title, guest, eye
  for(let i=1;i<=Math.ceil(time*120);i++) {
    const p=opening(i/120)
    const v=p.view
    assert.ok(point(v).distanceTo(point(last.view))<.026)
    assert.ok(forward(v).angleTo(forward(last.view))<.028)
    assert.ok(Math.abs(v[6]-last.view[6])<.051)
    assert.ok(point(p.guest).distanceTo(point(last.guest))<.015)
    assert.ok(p.outside<=last.outside)
    for(const [name,x] of [['lens',v],['visitor',p.guest]]) {
      if(Math.abs(x[2]+3.37)<.18) {
        assert.ok(x[0]>.57&&x[0]<1.57&&p.door>.985,name)
        if(name==='lens')eye=i
        else guest=i
      }
    }
    last=p
  }
  assert.ok(guest<eye)
  same(last,{view:lens.guest,guest:seat,lift:-1})
})

test('a seek or an impatient second skip cannot jump from the street into a wall',()=>{
  const d=make()
  d.title()
  start(d,'pn0626')
  d.at(2.9,'street',true)
  const here=d.state
  d.seek(17.1)
  d.at(17.1,'cash',false)
  same(here,d.state)
  assert.equal(d.entered,false)
  start(d,'pn0096')
  same(here,d.state)
  let through=false,previous=here
  for(let i=1;i<=260;i++){
    d.at(i/120,'guest',true)
    const p=d.state
    if(Math.abs(p.view[2]+3.37)<.28) through=p.door>.97
    assert.ok(point(p.view).distanceTo(point(previous.view))<.48)
    previous=p
  }
  assert.ok(d.entered&&through)
})

test('all English takes preserve their first pose and keep finite focal lengths across every phrase',()=>{
  const ids=Object.keys(score)
  assert.equal(ids.length,94)
  for(const id of ids) {
    const d=make()
    if(id==='pn0626')d.title()
    else {
      d.entered=true
      d.state=d.rest('intro')
    }
    const entry=d.state
    const end=start(d,id)
    same(d.state,entry)
    for(let i=1;i<=Math.ceil(end*30);i++) {
      const last=d.state
      d.at(Math.min(i/30,end),id,true)
      const {view,guest}=d.state
      assert.ok([...view,...guest].every(Number.isFinite),id)
      assert.ok(view[6]>=25 && view[6]<42 && forward(view).length()>.1,id)
      assert.ok(gap(view,last.view)<.95,id)
    }
  }
})

test('the previous card stays intact until the answer or inspection controls can replace it',()=>{
  const hud=Object.create(HUD.prototype)
  const style=new Map()
  hud.dialogue={}
  hud.game={classList:{add(){},remove(){}},style:{
    setProperty:(k,v)=>style.set(k,Number(v)),removeProperty:k=>style.delete(k)}}
  let updates=0
  const advance=()=>++updates
  hud.retirePrompt(advance)
  assert.equal(hud.dialogue.inert,true)
  assert.equal(style.get('--outgoing'),1)
  for(const seconds of [.085,.17,.255,.34]) {
    const before=style.get('--outgoing')
    hud.advancePrompt(seconds)
    const after=style.get('--outgoing')
    assert.ok(before>after && before-after<=.35 && after>0)
    assert.equal(updates,0)
  }
  hud.advancePrompt(.36)
  assert.equal(hud.dialogue.inert,false)
  assert.equal(style.size,0)
  hud.advancePrompt(1)
  assert.equal(updates,1)
  hud.retirePrompt(advance)
  hud.advancePrompt(Infinity)
  assert.equal(updates,2)
  hud.retirePrompt(advance)
  hud.clearPrompt()
  hud.advancePrompt(Infinity)
  assert.equal(updates,2)
})

test('the lens lands before the item, keeping the near layer in continuous motion',()=>{
  for(const rate of [24,30,60,90,120]) {
    const d=make()
    d.entered=true
    d.state=d.rest('intro')
    d.handoff(false)
    const last=d.rest('inspect')
    let prev=d.hand(0), still=0
    same(prev,d.state)
    for(let i=1;i<=Math.ceil(rate*d.handTime);i++){
      const u=Math.min(1,i/rate/d.handTime)
      const p=d.hand(u)
      assert.ok(forward(prev.view).angleTo(forward(p.view))*180/Math.PI<17/rate)
      assert.ok(Math.abs(prev.view[6]-p.view[6])<4/rate)
      if(u>=.8){
        assert.deepEqual(p.view,last.view)
        assert.deepEqual(p.guest,last.guest)
        assert.ok(p.lift>prev.lift || p.turn!==prev.turn || p.hero!==prev.hero)
        if(!gap(p.view,prev.view))still++
      }
      prev=p
    }
    assert.ok(still>=Math.floor(rate*.5),'moving for at least half a second at '+rate+' Hz')
    same(prev,last)
    d.handoff(true)
    assert.ok(d.handTime<=.2)
    same(d.hand(0),d.state)
    same(d.hand(1),last)
  }
})

test('ticket, handoff, zoom and all five ending tracks start from the exact previous camera',()=>{
  const d=make()
  d.entered=true
  d.state=d.rest('intro')
  d.handoff(false)
  same(d.hand(0),d.state)
  same(d.hand(1),d.rest('inspect'))
  assert.equal(d.hand(.6).hero,1)
  for(const [id,stops] of Object.entries(endings)) {
    d.state=d.rest('phone')
    d.film(id)
    same(d.sequence(0),d.state)
    let previous=d.state
    for(let i=1;i<=Math.ceil(stops.at(-1)[0]*60);i++){
      const next=d.sequence(i/60)
      assert.ok(gap(next.view,previous.view)<.22,id)
      assert.ok(forward(next.view).length()>.12,id)
      previous=next
    }
  }
})

test('a silent choice sheet can own the actual phone even with motion disabled',()=>{
  const d=make(), painted=[]
  d.counter.paint=pose=>painted.push(pose)
  d.state=d.rest('receipt')
  d.choice('crossroads',true)
  assert.equal(d.move,null)
  same(painted.at(-1),d.rest('crossroads'))
  d.choice('midnight',true)
  assert.equal(d.move,null)
  assert.equal(d.name,'telephone')
  same(painted.at(-1),d.rest('phone'))
  assert.equal(d.state.lift,-1)
  assert.equal(d.state.view,lens.telephone)
  d.film('arrested')
  same(d.sequence(0),d.state)
})

test('a disabled dialogue track blends into the midnight insert from the current camera',()=>{
  const d=make()
  d.state=d.rest('receipt')
  d.choice('crossroads',false)
  d.go(d.move.last+.05)
  const start=d.state
  d.choice('midnight',false)
  same(d.move.path(0),start)
  const drift=d.move
  d.running=true
  d.choice('crossroads',true)
  assert.equal(d.move,drift)
  d.running=false
  while(d.move)d.go(d.move.last+.07)
  same(d.state,d.rest('phone'))
})

test('a pending visitor cannot replace the visible actor before the desk covers the swap',async()=>{
  let go
  const d=make(), waiting=new Promise(r=>go=r)
  d.state=d.rest('crossroads')
  let ready=false
  d.waitFor(waiting,()=>{ready=true})
  const hold=d.move
  for(let i=1;i<=120;i++)d.go(hold.last+1/30)
  assert.equal(d.move,hold)
  assert.equal(ready,false)
  const desk=d.state
  go()
  await waiting
  same(d.move.path(0),desk)
  while(d.move)d.go(d.move.last+.05)
  assert.equal(ready,true)
  same(d.state,{view:lens.cash,guest:seat,lift:-1})
  d.arrive(()=>{})
  const arrival=d.move
  const first=arrival.path(0)
  assert.ok(gap(d.state.view,first.view)<1e-8)
  assert.equal(first.door,0)
  // The new guest has no choice sheet yet. Leave the optical centre alone.
  same(arrival.path(3.45),{view:lens.guest,guest:seat,lift:-1})
})

test('the frame check reuses a single target in its native room control',()=>{
  const canvas={width:1621,height:927,dataset:{}}
  const pass=new RoomPass({domElement:canvas,extensions:{has(){return true}}})
  const target=pass.target
  for(const full of [false,true,false]){
    pass.reference=full
    pass.key='previous sample'
    pass.resize()
    assert.equal(pass.target,target)
    assert.equal(pass.key,null)
    assert.deepEqual(canvas.dataset,{background:full?'1621x927':'811x464',foreground:'1621x927'})
    assert.equal(pass.uniforms.pixel.value.x,1/target.width)
    assert.equal(pass.uniforms.pixel.value.y,1/target.height)
  }
})

test('only the room uses half resolution, and priming does not reparent a mesh',()=>{
  const canvas={width:2533,height:1171,dataset:{}}
  const pass=new RoomPass({domElement:canvas,extensions:{has(){return true}}})
  pass.resize()
  assert.deepEqual(canvas.dataset,{background:'1267x586',foreground:'2533x1171'})
  const room=new T.Scene(),front=new T.Mesh(),far=new T.Mesh(),hidden=new T.Mesh()
  far.layers.set(DISTANT)
  hidden.visible=false
  room.add(front,far,hidden)
  const camera=new T.PerspectiveCamera()
  assert.deepEqual(passObjects(room,camera).children,[front])
  camera.layers.set(DISTANT)
  assert.deepEqual(passObjects(room,camera).children,[far])
  assert.equal(front.parent,room)
  assert.equal(far.parent,room)
})

test('all 94 guarded takes split only at recorded silences, even through a late paint',()=>{
  for(const id of Object.keys(score)) {
    const print=timeline(cue(id))
    const spans=breaths(print)
    if(id==='pn0626')assert.equal(spans.length,7)
    let t=0
    for (const p of spans){
      assert.equal(p.from,t)
      const beats=print.captions.filter(c=>c.start>=p.from&&c.end<=p.to)
      assert.ok(beats.length)
      assert.ok(p.end===beats.at(-1).end)
      if(!p.tail)assert.ok(p.to-p.end>=.18)
      assert.ok(cueTime(t,p.to,p)<p.end)
      assert.equal(cueTime(p.to,p.to,p),p.to)
      while(t<p.to) {
        const next=trackTime(t,t+7,id==='pn0626')
        assert.ok(next>t&&next-t<=.381)
        assert.equal(trackTime(next,t,true),next)
        t=Math.min(next,p.to)
      }
    }
    assert.equal(t,print.duration)
  }
})

test('the direction sort retains each ordered source triangle, including duplicates',()=>{
  const mesh=new T.TorusGeometry(1,.2,53,75)
  const index=mesh.index.array, points=mesh.attributes.position.array
  const groups=ids=>{
    const all=[]
    for(let i=0;i<ids.length;i+=3)all.push(ids[i]+'/'+ids[i+1]+'/'+ids[i+2])
    return all.sort()
  }
  const {sequence,boxes}=partition(points,index)
  assert.equal(boxes.at(-1),index.length)
  assert.deepEqual(groups(sequence),groups(index))
  mesh.dispose()
})

test('a wall keeps its exact index stream, and every block inside the moving lens',()=>{
  const geometry=new T.PlaneGeometry(12,5,384,128)
  const original=geometry.index.array.slice()
  const wall=new T.Mesh(geometry,new T.MeshStandardMaterial())
  const camera=new T.PerspectiveCamera(33,1.8,.05,18)
  fixedPackets(wall,{extensions:{has:()=>false}})
  assert.ok(!wall.isBatchedMesh)
  fixedPackets(wall,{extensions:{has:()=>true}})
  assert.ok(wall.isBatchedMesh)
  const p=new T.Vector3()
  const attr=geometry.getAttribute('position')
  for (const x of [-6,-1.5,.2,4.3,13]) {
    camera.position.set(x,.46,1.4)
    camera.updateMatrixWorld()
    wall.onBeforeRender(null,null,camera)
    const drawn=new Uint8Array(original.length)
    for(let k=0;k<wall._multiDrawCount;k++) {
      const first=wall._multiDrawStarts[k]/original.BYTES_PER_ELEMENT
      const count=wall._multiDrawCounts[k]
      drawn.fill(1,first,first+count)
    }
    assert.ok(drawn.includes(0))
    for(let i=0;i<original.length;i++){
      if(drawn[i])continue
      p.fromBufferAttribute(attr,original[i]).project(camera)
      assert.ok(Math.abs(p.x)>1 || Math.abs(p.y)>1 || Math.abs(p.z)>1)
    }
  }
  assert.deepEqual(original,geometry.index.array)
  // Instrument the volume test, not the list, to detect a duplicated pass.
  const intersects=T.Frustum.prototype.intersectsBox
  let tests=0
  try {
    T.Frustum.prototype.intersectsBox=function(...args) {
      tests++
      return intersects.apply(this,args)
    }
    wall.onBeforeRender(null,null,camera)
    assert.equal(tests,0)
    wall.position.x=11
    wall.updateMatrixWorld()
    wall.onBeforeRender(null,null,camera)
    const checks=tests
    assert.ok(checks>0 && wall._multiDrawCount>0)
    const spans=wall._multiDrawStarts.slice(0,wall._multiDrawCount)
    wall.onBeforeRender(null,null,camera)
    assert.equal(checks,tests)
    assert.deepEqual(spans,wall._multiDrawStarts.slice(0,wall._multiDrawCount))
    camera.zoom=2
    camera.updateProjectionMatrix()
    wall.onBeforeRender(null,null,camera)
    assert.equal(tests,checks*2)
  } finally {
    T.Frustum.prototype.intersectsBox=intersects
  }
})

test('only identical metalness and roughness textures share a lookup',()=>{
  for(const same of [true,false]) {
    const mat=new T.MeshStandardMaterial()
    mat.roughnessMap=new T.Texture()
    mat.metalnessMap=same?mat.roughnessMap:new T.Texture()
    studioLight(mat)
    const shader={fragmentShader:T.ShaderLib.standard.fragmentShader}
    mat.onBeforeCompile(shader)
    assert.equal(shader.fragmentShader.includes('#include <metalnessmap_fragment>'),!same)
    assert.equal(shader.fragmentShader.includes('vec4 texelMetalness = texelRoughness'),same)
    assert.ok(shader.fragmentShader.includes('dot(geometryNormal, directLight.direction)'))
  }
})

test('a door frame can hide furniture but never a ray through any corner of the casing',()=>{
  const extent=new T.Vector3(.003,.003,.003)
  const bounds=new T.Box3()
  const pt=new T.Vector3()
  let skipped=0
  for(let t=3.81;t<=7.41;t+=.01) {
    const eye=new T.Vector3(...opening(t).view.slice(0,3))
    const hit=portal(eye)
    if(eye.z>=-4.26) {
      assert.equal(hit,null)
      continue
    }
    assert.ok(hit(new T.Box3(new T.Vector3(-6,-2,-5),new T.Vector3(-5,-1,-3.75))))
    for(const x of [.465,1.08,2.013])for(const y of [-1.25,.74,1.81])for(const z of [-3.76,-3.4,-3.2]) {
      for(const depth of [-2.4,-.1,.8,3.2]) {
        const ray=pt.set(x,y,z).sub(eye)
        pt.multiplyScalar((depth-eye.z)/ray.z).add(eye)
        assert.ok(hit(bounds.setFromCenterAndSize(pt,extent)),[t,x,y,z,depth])
      }
    }
    if(!hit(bounds.setFromCenterAndSize(pt.set(-3,.4,-1.5),extent)))skipped++
  }
  assert.ok(skipped>100)
})

test('questions fade by distance on the lens return even if frames take a second',()=>{
  const d=make(), alpha=[]
  d.title()
  const end=start(d,'pn0626')
  d.at(end,'guest',true)
  d.onReframe=(hold,value=0)=>alpha.push(hold?value:1)
  d.leave('intro')
  let t=d.move.last
  while(d.move) d.go(++t)
  assert.equal(alpha[0],0)
  assert.equal(alpha.at(-1),1)
  assert.deepEqual(alpha,alpha.slice().sort((a,b)=>a-b))
  assert.ok(alpha.filter(n=>n>0 && n<1).length>=3)
})

test('guarded dialogue cannot leak another phrase while a driver owns the main thread',async()=>{
  const {phraseWave,continuation}=await import('../src/voice/phrase.js')
  const a=Float32Array.of(.34,.56,.79,.5,1,-1,-2,1,.5,-.01)
  const buffer={numberOfChannels:2,sampleRate:44100,length:a.length,
    getChannelData:channel=>channel?a.map(v=>-v):a}
  const fragment=phraseWave(buffer,3/44100,7/44100)
  const wave=new DataView(await fragment.arrayBuffer())
  assert.equal(fragment.type,'audio/wav')
  assert.equal(wave.byteLength,44+7*4)
  assert.equal(wave.getUint32(40,true),7*4)
  assert.equal(wave.getUint32(24,true),44100)
  assert.equal(wave.getUint16(22,true),2)
  assert.deepEqual(Array.from({length:14},(_,i)=>wave.getInt16(44+2*i,true)),
    [0,0,0,0,0,0,16384,-16384,32767,-32768,-32768,32767,-32768,32767])
  const parts=breaths(timeline(cue('pn0626')))
  assert.deepEqual(continuation(parts,0,parts[0].to),{i:1,from:parts[0].to})
  assert.deepEqual(continuation(parts,1,parts[3].end+.01),{i:4,from:parts[4].from})
  assert.equal(continuation(parts,4,parts.at(-1).to),null)
})

test('the private warm-up draws one original triangle even for empty or contiguous multiranges',()=>{
  const geometry=new T.PlaneGeometry(1,1,100,100)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const mesh=new T.Mesh(geometry)
  scene.add(mesh)
  const starts=new Int32Array([0,2400]), counts=new Int32Array([1200,3000])
  const original=()=>assert.fail('do not fill the visible ranges during priming')
  Object.assign(mesh,{isBatchedMesh:true,onBeforeRender:original,_multiDrawStarts:starts,_multiDrawCounts:counts})
  for(const length of [0,2]) {
    mesh._multiDrawCount=length
    const renderer={render(){
      mesh.onBeforeRender()
      assert.equal(mesh._multiDrawCount,1)
      assert.equal(mesh._multiDrawStarts[0],0)
      assert.equal(mesh._multiDrawCounts[0],3)
      assert.equal(geometry.drawRange.count,3)
      if(!length)throw Error('interrupted')
    }}
    if(length) drawOnce(renderer,scene,camera)
    else assert.throws(()=>drawOnce(renderer,scene,camera),/interrupted/)
    assert.equal(mesh._multiDrawStarts,starts)
    assert.equal(mesh._multiDrawCounts,counts)
    assert.equal(mesh._multiDrawCount,length)
    assert.equal(geometry.drawRange.count,Infinity)
    assert.equal(mesh.onBeforeRender,original)
    assert.equal(mesh.frustumCulled,true)
  }
  geometry.dispose()
})

test('only speculative work waits, including a turn during the last second',()=>{
  const job={index:1,timing:{begin:5000}}
  const c={phase:'inspect',index:0,next:job,inMotion:false}
  const waits=t=>postpone(c,job,job.timing.begin+t)
  assert.equal(waits(749),true)
  assert.equal(waits(750),false)
  c.lastGesture=5775
  assert.equal(waits(1094),true)
  assert.equal(waits(1095),false)
  c.inMotion=true
  assert.equal(waits(29999),true)
  assert.equal(waits(30000),true)
  c.inMotion=false
  c.occupied=()=>true
  assert.equal(waits(59000),true)
  c.occupied=()=>false
  assert.equal(waits(59000),false)
  c.inMotion=true
  job.urgent=true
  assert.equal(waits(30),false)
  job.urgent=false
  c.phase='receipt'
  assert.equal(waits(1500),false)
  c.phase='inspect'
  c.next=null
  assert.equal(waits(1900),false)
  c.next=job
  c.index=job.index
  assert.equal(waits(10),false)
})

test('the private upload pass cannot lose an attribute, index or material on failure',()=>{
  const mesh=new T.Mesh(new T.TorusGeometry(),new T.MeshStandardMaterial())
  const {attributes,index}=mesh.geometry
  for (const key of Object.keys(attributes)) {
    const submit=()=>{
      assert.deepEqual(Object.keys(mesh.geometry.attributes),[key])
      assert.equal(mesh.geometry.getAttribute(key),attributes[key])
      assert.equal(mesh.geometry.index,index)
      assert.equal(mesh.material.visible,false)
      assert.equal(mesh.frustumCulled,false)
    }
    stageAttribute(mesh,key,submit)
    assert.equal(mesh.geometry.attributes,attributes)
    assert.equal(mesh.material.visible,true)
    assert.throws(()=>stageAttribute(mesh,key,()=>{submit();throw Error('draw interrupted')}),/interrupted/)
    assert.equal(mesh.geometry.attributes,attributes)
    assert.equal(mesh.geometry.index,index)
    assert.equal(mesh.material.visible,true)
    assert.equal(mesh.frustumCulled,true)
  }
  mesh.geometry.dispose()
  mesh.material.dispose()
})

test('live visitors share resident reaction meshes without sharing poses',()=>{
  const parent=new T.Group()
  const beads=drops(parent)
  const ids=beads.map(b=>b.getObjectByName('Sweat').geometry.uuid)
  for(const i of [0,1,2,0]){
    const performer=new T.Group()
    const react=actor(i,parent,performer,undefined,beads)
    assert.equal(parent.children.length,3)
    react('lie',.38,false)
    assert.equal(beads.filter(b=>b.visible).length,3-i)
    react(null,0,false)
    assert.ok(beads.every(b=>!b.visible))
    assert.deepEqual(beads.map(b=>b.getObjectByName('Sweat').geometry.uuid),ids)
  }
})

test('a stalled opening follows the same rail with a bounded turn at each presentation',()=>{
  const end=timeline(cue('pn0626'))
  const crossing=[]
  let samples=0,t=0
  const within=(a,b)=>{
    assert.ok(forward(a.view).angleTo(forward(b.view))<=7*Math.PI/180+1e-7,'view heading')
    assert.ok(point(a.view).distanceTo(point(b.view))<=.47,'lens travel')
    assert.ok(point(a.guest).distanceTo(point(b.guest))<=.34,'guest stride')
    assert.ok(Math.abs(a.door-b.door)<=.29,'door movement')
    assert.ok(Math.abs(a.outside-b.outside)<=.15,'window exposure')
  }
  for(const phrase of breaths(end))while(t<phrase.to){
    const next=trackTime(t,phrase.to,true)
    within(opening(t),opening(next))
    // Keep a separate allowance for the near-counter sweep. In the
    // recorded slow case the compositor combined up to three submissions.
    if(t>=11.38 && t<16.25) crossing.push(opening(t))
    assert.ok(++samples<=96,'unbounded camera catch-up')
    t=next
  }
  assert.equal(t,end.duration)
  assert.ok(samples-crossing.length<=68)
  assert.ok(crossing.length>=4)
  for (let i=3;i<crossing.length;i++) {
    const yaw=forward(crossing[i-3].view).angleTo(forward(crossing[i].view))
    assert.ok(yaw<=7*Math.PI/180,'phone to ledger skipped the bills')
  }
  // Smooth playback still follows the recorded syllable at its exact time.
  for(let s=0;s<end.duration;s+=1/60) {
    for(const rate of [60,30,24,12])assert.equal(trackTime(s,s+1/rate,true),s+1/rate)
    const late=trackTime(s,s+3,true)
    within(opening(s),opening(late))
  }
})

test('a warning holds the pose during play and releases promptly even on a delayed frame',()=>{
  const act={kind:'wait',time:0}
  assert.equal(reactionStep(act,2,true),0)
  act.time=reactionStep(act,2,false)
  assert.equal(act.time,.28)
  assert.equal(reactionStep(act,2,true),0)
  assert.equal(reactionStep(act,2,false),2)
  assert.equal(reactionStep({kind:'lie',time:0},3,true),.28)
})

test('only the slow opening limits queued frames and a lost fence cannot stall the camera',()=>{
  const d=make()
  let signal=false,lost=false,disposed=[],next=0
  const gl={
    TIMEOUT_EXPIRED:1,
    isContextLost:()=>lost,
    fenceSync:()=>++next,
    clientWaitSync(_handle,flags,nanos) {
      assert.equal(flags,0)
      assert.equal(nanos,0)
      return signal?0:1
    },
    deleteSync(id){ disposed.push(id) }
  }
  d.counter.venue={renderer:{getContext:()=>gl}}
  d.welcome=true
  d.submitted()
  assert.equal(next,0)
  d.protect=true
  d.submitted()
  d.submitted()
  assert.equal(next,1)
  assert.equal(d.available(performance.now()),false)
  signal=true
  assert.equal(d.available(performance.now()),true)
  signal=false
  d.submitted()
  assert.equal(d.available(performance.now()+900),true)
  d.submitted()
  d.seek(2)
  d.submitted()
  d.reset()
  assert.deepEqual(disposed,[1,2,3,4])
  d.welcome=false
  d.submitted()
  assert.equal(next,4)
  d.welcome=true
  d.submitted()
  lost=true
  assert.equal(d.available(performance.now()),true)
  assert.equal(d.ticket,null)
  assert.deepEqual(disposed,[1,2,3,4])
})

test('a slow handoff protects the minute until both GL surfaces have reached it',async()=>{
  const venue={renderer:{getContext:()=>0}}, renderer={getContext:()=>1}
  const job={index:1,timing:{begin:100}}
  const counter={venue,renderer,director:{protect:true},next:job,phase:'inspect',index:0}
  const fences=[]
  function signal(gl,alive,limit) {
    assert.equal(limit,12000)
    return new Promise(done=>fences[gl]={alive,done})
  }
  const task=expose(counter,signal)
  assert.equal(postpone(counter,job,2000),true)
  assert.ok(fences.every(a=>a.alive()))
  assert.equal(holdFirstFrame(counter,true),true)
  fences[1].done()
  await Promise.resolve()
  assert.equal(holdFirstFrame(counter,true),true)
  fences[0].done()
  await task
  assert.equal(holdFirstFrame(counter,true),false)
  counter.lastGesture=2100
  assert.equal(postpone(counter,job,3649),true)
  assert.equal(postpone(counter,job,3650),false)
  counter.director.protect=false
  assert.equal(expose(counter,()=>assert.fail('a fast canvas must stay on its own clock')),undefined)
})

test('real input always starts the clock, and a late signal cannot restart a new visit',async()=>{
  const renderer={getContext:()=>({})}
  const counter={venue:{renderer},renderer,director:{protect:true}}
  const first=[],second=[]
  function pending(bank) {
    return (_gl,alive)=>new Promise(done=>bank.push({alive,done}))
  }
  const a=expose(counter,pending(first))
  assert.equal(holdFirstFrame(counter,false),false)
  const b=expose(counter,pending(second))
  first.forEach(f=>{ assert.equal(f.alive(),false); f.done() })
  await a
  assert.equal(holdFirstFrame(counter,true),true)
  counter.occupied=()=>true
  assert.equal(holdFirstFrame(counter,true),false)
  second.forEach(f=>{ assert.equal(f.alive(),false); f.done() })
  await b
  await expose(counter,()=>{throw Error('context was lost')})
  assert.equal(counter.exposing,null)
})

test('half colour is cached, door and cast depth always use native sample positions',()=>{
  const moves=[],screen={name:'screen'}
  const set=new T.Scene(),bg=set.background=new T.Color(0x231910)
  const camera=new T.PerspectiveCamera()
  camera.layers.enable(3)
  const mask=camera.layers.mask
  let surface=screen,fail=false
  const gl={
    domElement:{width:1351,height:697,dataset:{}},extensions:{has:()=>false},
    getRenderTarget:()=>surface,setRenderTarget:f=>{surface=f},clear(){},
    render(stage,lens) {
      if(stage!==set) {
        assert.equal(surface,screen)
        moves.push('resolve')
        return
      }
      if(surface!==screen) {
        assert.equal(lens.layers.mask,1<<DISTANT)
        assert.equal(stage.background,bg)
        assert.equal(stage.overrideMaterial,null)
        moves.push('colour')
        return
      }
      assert.equal(stage.background,null)
      if(stage.overrideMaterial) {
        assert.equal(stage.overrideMaterial,pass.occluders)
        assert.equal(lens.layers.mask,1<<DISTANT)
        moves.push('depth')
        if(fail)throw Error('lost')
        return
      }
      assert.equal(lens.layers.mask,1)
      moves.push('cast')
    }
  }
  const pass=new RoomPass(gl)
  pass.resize()
  assert.deepEqual([pass.target.width,pass.target.height],[676,349])
  assert.ok(!pass.pass.material.depthWrite&&!pass.pass.material.depthTest)
  assert.ok(!pass.occluders.colorWrite&&pass.occluders.depthWrite)
  pass.draw(set,camera,3,'still')
  pass.draw(set,camera,2,'still')
  assert.deepEqual(moves,['colour','resolve','depth','cast','resolve','depth','cast'])
  assert.equal(pass.uniforms.lens.value.z,2)
  fail=true
  assert.throws(()=>pass.draw(set,camera,2,'travel'),/lost/)
  assert.equal(camera.layers.mask,mask)
  assert.equal(surface,screen)
  assert.equal(set.overrideMaterial,null)
  assert.equal(set.background,bg)
})

test('broad actor bounds select exactly the individual packets at the portal, desk and on a stride',()=>{
  const profile={x:-.014,z:.058,neck:.764,chin:.785,shoulder:.548}
  const body=new T.Matrix4(),face=new T.Matrix4(),stride={value:0}
  const camera=new T.PerspectiveCamera(31,1.84,.05,20)
  const count=36*9+13
  const data=new Float32Array(count*12)
  for (let i=0;i<count;i++) {
    // Cover solid volumes in door space and straddle all skin transitions.
    const row=Math.floor(i/36)
    const x=(i%12-6)*.022+(row===0?-1.8:row===1?1.8:0)
    const y=[.82,.48,.25,.31,.48,.564,.62,.76,.89,.412][row]+(i%7-3)*.006
    const z=.072*Math.cos(i*1.33)
    data.set([x,y,z,.012,.008,.02,0,0,i%2?-1:1,.22,.031,(i+1)*3],12*i)
  }
  function actorPackets(from,n) {
    const geometry=new T.BufferGeometry().setIndex(new T.BufferAttribute(new Uint32Array(n*3),1))
    const model=new T.Mesh(geometry,new T.MeshBasicMaterial())
    model.visibility=data.slice(from*12,(from+n)*12)
    model.visibility[11]=3
    model.rig={face,body,profile}
    model.stride=stride
    model.scale.setScalar(2.3)
    model.position.set(-1.04,-1.225,-1.53)
    model.updateMatrixWorld()
    installPackets({children:[{children:[model]}]},{extensions:{has:()=>true}},true)
    return model
  }
  const all=actorPackets(0,count)
  const individual=Array.from({length:count},(_,i)=>actorPackets(i,1))
  let hit=0,missing=0
  for(const z of [-6.3,-2.89,1.54,3.37])for(const x of [-1.24,.08,1.48])
  for (const step of [-1,-.318,0,.417,.998]){
    camera.position.set(x,.787,z)
    camera.lookAt(-1,.36,-1.3)
    camera.updateMatrixWorld()
    body.makeRotationY(step*.139)
    face.makeRotationX(step*.11)
    stride.value=step
    all.onBeforeRender(null,null,camera)
    const selected=new Uint8Array(count)
    for(let k=0;k<all._multiDrawCount;k++) {
      const first=all._multiDrawStarts[k]/12
      selected.fill(1,first,first+all._multiDrawCounts[k]/3)
    }
    individual.forEach((model,i)=>{
      model.onBeforeRender(null,null,camera)
      assert.equal(selected[i],model._multiDrawCount)
      if (selected[i])hit++
      else missing++
    })
  }
  assert.ok(hit&&missing)
})

test('the late-call side panel moves neither the lens origin nor the filmed phone',()=>{
  const d=make(),camera=new T.PerspectiveCamera(31,1,.025,32)
  d.entered=true
  for(const phase of ['crossroads','aftermath','midnight','phone']) {
    const pose=d.rest(phase)
    const v=pose.view
    const [x,y,z]=v
    camera.position.set(x,y,z)
    camera.lookAt(...v.slice(3,6))
    camera.updateMatrixWorld()
    for(const aspect of [1.12,4/3,16/9,844/390,852/310]) {
      camera.aspect=aspect
      camera.fov=2*Math.atan(Math.tan(v[6]*Math.PI/360)*Math.max(1,1.59/aspect))*180/Math.PI
      const seen=amt=>{
        camera.filmOffset=filmShift(camera,camera.fov,aspect,amt)
        camera.updateProjectionMatrix()
        return [point(v,3),point(v,3).add(new T.Vector3(.04,.14,.1))].map(p=>p.project(camera))
      }
      const a=seen(),b=seen(pose.shift)
      assert.ok(.18<(1+b[0].x)/2 && (1+b[0].x)/2<.3,phase)
      for(const [j,p]of a.entries()){
        assert.ok(Math.abs(p.x-b[j].x-2*pose.shift)<1e-9)
        assert.equal(p.y,b[j].y)
        assert.equal(p.z,b[j].z)
      }
      assert.deepEqual(seen(),a)
    }
  }
  d.state=d.rest('phone')
  const start=d.state
  d.film('hook')
  same(d.sequence(0),start)
  assert.equal(d.sequence(1).shift,0)
  let prev=start
  for(let i=1;i<60;i++) {
    const p=d.sequence(i/60)
    assert.ok(Math.abs(p.shift-prev.shift)<.009)
    prev=p
  }
})

test('the dial clears the report column across short, wide and narrow viewports',()=>{
  const d=make()
  const pose=d.rest('phone')
  const view=pose.view
  const c=new T.PerspectiveCamera(30,1,.03,30)
  c.position.fromArray(view)
  c.lookAt(point(view,3))
  c.updateMatrixWorld()
  const centre=point(view,3)
  const right=point(view,3).addScaledVector(new T.Vector3().setFromMatrixColumn(c.matrixWorld,0),.145)
  const left=centre.clone().multiplyScalar(2).sub(right)
  assert.equal(pose.phone,1)
  assert.equal(d.rest('midnight').phone,1)
  // Most obstructed edge of either column. The marks span 29 cm at
  // the target distance; the calibrated rotary casting is slightly smaller.
  for(const [w,h,limit]of [[1280,720,.57],[1024,768,.437],[820,672,.388],
      [844,390,.35],[652,394,.35],[667,312,.35],[568,320,.26],[490,370,.147]]) {
    const {extra,widen}=dialFit(w,h)
    c.aspect=w/h
    c.fov=Math.atan(Math.tan(view[6]*Math.PI/360)*Math.max(1,1.59/c.aspect)*(1+widen))*360/Math.PI
    c.filmOffset=filmShift(c,c.fov,c.aspect,pose.shift+extra)
    c.updateProjectionMatrix()
    for(const pt of [left,right]) {
      const x=(1+pt.clone().project(c).x)/2
      assert.ok(x>0 && x<limit,w+'×'+h+' '+x)
    }
    if(w>=650) assert.equal(widen,0)
  }
})

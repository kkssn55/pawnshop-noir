// Staging for tools/direct-camera.mjs. Everything in frame is from the
// same Tripo set and lots as the game. The shot clock is local to each take.
import * as T from 'three'
import { seatCord } from './telephone.js'
import { placeForTake } from './retake-pose.js'
import { measureSubjects } from './retake-mask.js'
import { unhook } from './key-insert.js'
import { Pawnshop } from '../src/scene/set.js'
import { loadModel, readModel } from '../src/scene/models.js'
import { reflectionMap } from '../src/scene/craft.js'
import { Reels } from '../src/scene/shots.js'
import { dressVito } from '../src/scene/wardrobe.js'
import { pools } from '../src/game/catalog.js'

const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.autoClear=false
// The local review page supplies bytes without a server. The regular
// photographer loads its models through the game's normal worker.
const stock = globalThis.PawnshopRetakes
renderer.setSize(stock?.width ?? innerWidth,stock?.height ?? innerHeight)
;(stock?.screen ?? document.body).appendChild(renderer.domElement)
const read = stock ? async slot => stock.read(slot,readModel) : loadModel
const set=new Pawnshop(renderer,reflectionMap(),read)
const ready=stock ? set.ready : set.prepareSalon()
if (stock) stock.stage = {renderer,set,ready}
const lot=new Map(pools.flat().map(c=>[c.model,c]))
const roles={luca:'luca',mara:'mara',vito:'vito',alibi:'luca',passage:'mara',threat:'vito',confession:'vito'}
const ramp=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp
const actors=new Map()
const readings=window.takeReadings={}
const between=(a,b,x)=>a.map((v,i)=>mix(v,b[i],x))
const aim=(eye,point,fov,roll=0)=>set.aim(eye,point,fov,16/9,roll)
const at=(obj,x,y,z,size,angle=0)=>{
  obj.position.set(x,y,z)
  obj.scale.setScalar(size)
  obj.rotation.y=angle
}
const hide=(...ids)=>ids.forEach(k=>set.nodes[k].visible=false)
const flash=(t,start,peak,end)=>ramp(t,start,peak)-ramp(t,peak,end)
let reel,previous
function clearShot(){
  for (const entry of footprints.values()) entry.enabled.value = 0
  reel?.close()
  reel=previous=undefined
}

// The last take leaves a moving cash shadow on the counter. Reset both
// the scene and the shadow uniforms before making the six empty plates.
// Keep the director's phone and safe adjustments in both lighting passes.
window.counterPlate=async ({visit,uv,placement,width,height})=>{
  if(!await ready)throw Error('Missing Tripo set')
  clearShot()
  renderer.setSize(width,height,false)
  set.counter(width/height,uv,visit,()=>placeForTake(set,{},placement))
  return stock ? renderer.domElement : renderer.domElement.toDataURL('image/png')
}

async function load(shot,retakes){
  clearShot()
  const role=roles[shot]
  const cast={}
  if(role) {
    if(!actors.has(role)){
      const model=await read(role)
      if(!model)throw Error('Missing character '+role)
      if(role==='vito')dressVito(model,set.library.coat_rack)
      actors.set(role,model)
    }
    cast[role==='vito'?'vito':'caller']=actors.get(role)
  }
  if(lot.has(shot)){
    const prop=await loadModel(shot)
    if(!prop)throw Error('Missing prop '+shot)
    cast.lot=prop
  }
  if (retakes && ['cash','ticket','dawn'].includes(shot)) {
    set.library.cash_bundle ??= await read('cash_bundle')
    if (!set.library.cash_bundle) throw Error('Missing cash_bundle.glb')
    if (shot==='ticket') {
      set.library.receipt_paw ??= await read('hd_receipt_paw')
      if (!set.library.receipt_paw) throw Error('Missing hd_receipt_paw.glb')
      set.grip = retakes.grip
    }
  }
  reel=new Reels(set,['dawn','ticket','key','cash'].includes(shot)?'clean':shot,cast)
  if (shot==='key') unhook(reel.key)
  if (shot==='telephone' || shot==='receiver') seatCord(set.nodes.telephone)
  previous=shot
}

function face(shot,t,p){
  const who=roles[shot], vito=who==='vito', mara=who==='mara'
  const closer=shot!==who, confess=shot==='confession'
  const n=set.nodes, s=set
  if(vito)reel.duel(t)
  else reel.witness(t,mara)
  const performer=reel.vito||reel.caller
  const head=performer.getObjectByName('Head'), body=performer.getObjectByName('Jacket')
  const glance=flash(p,.12,.26,.46)
  const shift=flash(p,.46,.61,.97)
  const panic=confess?ramp(p,.43,.68):0
  const side=mara?-1:1
  const push=.44*p+.56*ramp(p,.03,.96)
  const beat=Math.sin(t*3.64)*.014+Math.sin(t*7.45)*.009
  const lean=closer?(vito?.08:.052)*shift:(vito?.036:.023)*push
  performer.position.set(-.22,(vito?.11:-.028)+.005*Math.sin(t*2.5),-1.32+.084*push)
  performer.rotation.y=vito?.04:mara?-.055:.065
  if(body)body.rotation.x=lean
  if(head){
    head.rotation.y=side*((mara?.06:-.045)+(vito?.22:.46)*glance+.065*Math.sin(2.3*t)
      +(closer?.12:-.07)*shift)+.48*panic
    head.rotation.x=(vito?.061:mara?-.008:-.097)+.066*glance+beat+.047*shift+.105*panic
    // Lift his eyes out of the brim when the camera settles.
    if(who==='luca')head.rotation.x-=.057*ramp(p,.61,.92)
    head.rotation.z=side*(.034*Math.cos(1.82*t)-.051*shift+.08*panic)
  }
  const level=vito?.641:mara?.825:.775
  // A side key follows the shade. A pair of passing headlights moves
  // behind the actor and leaves his eyes in a thin strip of amber light.
  const pass=flash(p,.13,.31,.61)
  s.key.position.set(side*(vito?-1.026:.61),(vito?1.126:1.03)-.18*push,-.416)
  s.key.intensity=(vito?1.67:mara?2.4:2.18)*(.84+.25*shift-.27*panic)
  s.pool.position.set(-side*(vito?.75:.82),vito?.73:.863,vito?-.088:-.294)
  s.pool.color.set(vito?0x8fb7fb:0x99d0f6)
  s.pool.intensity=(vito?1.17:mara?1.76:1.58)+pass*.28
  s.rim.position.set(-1.12+1.84*p,1.25,-2.39)
  s.rim.color.set(0x70cedc)
  s.rim.intensity=4.68+4.17*pass
  s.red.color.set(0xff351d)
  s.red.position.set(mara?-1.45:.76,.83,-2.18)
  s.red.intensity=2.4+2.25*push+panic*2.55
  s.top.intensity=2.31+pass*1.7
  s.scene.environmentIntensity=vito?.18:.26
  n.neon_sign.position.x=vito?-1.64:mara?(closer?1.255:1.097):(closer?-2.07:-1.756)
  if(closer && !confess)hide('desk_lamp','telephone')
  const start=closer ? [side*.51,level+.081,1.29] : [-side*.875,level-.164,2.54]
  const finish=closer ? [-side*.226,level+.045,.98] : [side*.239,level+.119,1.61]
  const eye=between(start,finish,push)
  const target=[-.15+(mara?-.1:.02)-.094*push, level-.08+(closer?.048:0)+(closer?.006:.069)*push,-1.09+.092*push]
  if(!vito){
    target[0]+=side*(closer?.1:.045)
    target[1]+=closer?.036:.018
    target[2]+=.12
  }
  const fov=vito ? (closer?21.6-3.61*push:29.9-4.49*push) : (closer?28.8-1.12*push:31.4-2.05*push)
  if(confess){
    const swing=ramp(p,.58,.93)
    const move=between([-.54,.796,1.412],[.171,.562,1.231],swing)
    const sight=between([-.209,.817,-1.069],[.534,.247,-.199],swing)
    aim(move,sight,23.8+4.7*swing,.021-.078*swing)
    const a=moveDistance(move,[-.22,.78,-1.075])
    const b=moveDistance(move,[.534,.247,-.199])
    return {focus:mix(a,b,ramp(p,.635,.81)),iris:.021,dust:.5,lift:1.15,warmth:-.065}
  }
  const focus=aim(eye,target,fov,side*(closer?.027:-.026))
  return {focus:focus-(vito?.029:.016),iris:vito?.022:.028,dust:.48,lift:1.15,warmth:mara?-.21:-.093}
}
const moveDistance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))

function telephone(t,p,micro){
  const s=set,n=s.nodes
  reel.phone(t)
  const pan=.64*ramp(p,0,1)+.36*p
  const ring=flash(p,.075,.18,.34)+flash(p,.57,.71,.94)
  const sweep=flash(p,.11,.38,.76)
  const tremor=micro?0:Math.sin(t*48)*ring
  n.telephone.position.x=-.18+.004*tremor
  n.telephone.rotation.z=.006*tremor
  n.telephone.position.y=.003
  s.key.intensity=1.73+.45*ring
  s.pool.intensity=1.15
  s.rim.color.set(0x86ccff)
  s.rim.intensity=3.85+6.42*sweep
  s.red.position.set(-.98+1.5*pan,.692,-.53)
  s.red.intensity=.35+1.01*pan
  const eye=micro?between([-.625,.321,1.153],[.041,.647,1.042],pan)
    :between([.73,.68,2.28],[-.312,.49,1.594],pan)
  const look=micro?between([-.164,.246,.284],[-.176,.178,.48],pan):[-.126,.267,.26]
  const focus=aim(eye,look,micro?31.6:35.3,micro?.057:-.029)
  return {focus:focus-(micro?.077:.116),iris:micro?.023:.022,dust:.4,lift:1.21,warmth:-.094}
}

function shutter(t,p) {
  const s=set
  reel.phone(t,true)
  hide('telephone')
  s.hinge.rotation.y=.034+.09*flash(p,.25,.63,.9)
  const sweep=flash(p,.08,.271,.492)+.58*flash(p,.35,.69,.95)
  s.rim.color.set(0x439bc2)
  s.rim.intensity=5.16+sweep*9.19
  s.red.color.set(0xf42f1c)
  s.red.intensity=1.56+flash(p,.41,.51,.871)*6.82
  s.key.intensity=.72
  s.top.intensity=1.043
  const focus=aim(between([-.49,.64,1.26],[.362,.827,-.52],p),[1.04,.425,-3.2],28.51,-.044)
  return {focus,iris:.018,dust:.42,lift:1.17,warmth:-.27}
}

function collateral(t,p,money){
  const s=set
  reel.clean(5.22+t*.45)
  hide('hand_closeup','duplicate')
  if (!money && reel.key) {
    // Rest the key on the sloping leather cover at three contact points.
    reel.key.position.y=.1449
    reel.key.rotation.set(-.41521,1.318106,.507226)
    ground(reel.key,'ledger')
  }
  const target=money?[-.825,.065,.96]:[-.349,.15,.791]
  const eye=money?between([-.36,.285,1.612],[-.93,.672,1.462],p):
    between([-.83,.695,1.339],[-.139,.515,1.221],p)
  s.red.intensity=.37+1.18*p
  s.key.intensity=1.85
  s.key.position.set(-.93+1.027*p,.901,.752)
  s.pool.position.set(.44,.47,.08)
  s.pool.color.set(0x7399c9)
  const focal=aim(eye,target,money?33:26,.049-.028*p)
  return {focus:focal-.051,iris:.018,lift:1.079,dust:.22,warmth:-.195}
}

function vault(t,p){
  const s=set,n=s.nodes
  reel.phone(t)
  hide('telephone','ledger','desk_lamp')
  at(n.safe,-.04,.019,-.448,1.274,-.251)
  const beam=flash(p,.14,.526,.78)
  s.key.position.set(.46,1.14,.877)
  s.key.color.set(0xffce8f)
  s.key.intensity=1.465+.75*beam
  s.pool.position.set(-1.458+1.38*p,.541,.48)
  s.pool.color.set(0x98b7df)
  s.pool.intensity=.98
  s.red.position.set(-1.43,.916,-.202)
  s.red.intensity=1.67+1.71*p
  s.rim.intensity=7.86
  const focal=aim(between([.452,.46,2.36],[-.578,.662,1.376],p),[-.046,.676,.096],34-4.5*p,.044)
  return {focus:focal-.083,iris:.019,lift:1.084,dust:.49,warmth:-.19}
}

function street(t,p) {
  // Empty shop seen through the wet glass, before any witness arrives.
  const dummy=new T.Group()
  reel.boss=reel.vito=dummy
  const mode=reel.marked(13.9-4*p)
  set.nodes.lettering.value=3
  set.scene.environmentIntensity=.215
  set.red.intensity=3.76+.64*Math.sin(t*3.47)
  set.dawn.intensity=14+6*flash(p,.02,.49,.71)
  return {...mode,wet:.62,lift:1.42}
}

function book(t,p){
  const n=set.nodes
  reel.phone(t)
  at(n.ledger,-.112,.008,.479,1.065,-.35)
  at(n.telephone,-1.05,.006,.01,.623,.415)
  n.ashtray_cigar.visible=true
  at(n.ashtray_cigar,.584,.004,.658,.372,.146)
  n.lettering.value=-1
  set.key.position.set(-.812,.775,.71)
  set.key.intensity=1.57+.28*flash(p,.01,.4,.83)
  set.pool.intensity=.84
  set.rim.intensity=4.71
  const eye=between([.953,.451,1.352],[-.215,.86,1.407],p)
  const focus=aim(eye,between([.231,.114,.477],[-.102,.104,.457],p),30,.062-.041*p)
  return {focus,iris:.024,dust:.64,lift:1.165,warmth:.031}
}

// Photograph the underside once, from the actual Tripo mesh. The three
// channels give tight contact, soft bounce and a wide moving penumbra.
// Sample that footprint on the walnut itself, even through openings in
// the mask. This second camera exists only in the offline photography tool.
const footprints = new Map()
function ground(obj, receiver='counter', anchor, adjustment) {
  const signature = adjustment ? JSON.stringify(adjustment) : ''
  let entry=footprints.get(receiver)
  const book=receiver==='ledger'
  if (entry?.printed===obj && entry.signature===signature) {
    entry.enabled.value = entry.density
    return
  }
  if (!entry) {
    const contact=new T.WebGLRenderTarget(512,512,{
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    })
    entry={contact,enabled:{value:0},origin:{value:new T.Vector2()}}
    footprints.set(receiver,entry)
    set.nodes[receiver].traverse(mesh=>{
      if(!mesh.isMesh) return
      const m=mesh.material
      const finish=m.onBeforeCompile
      m.customProgramCacheKey=()=>receiver+'-film'
      m.onBeforeCompile=(shader,renderer)=>{
        finish.call(m,shader,renderer)
        shader.uniforms.print={value:contact.texture}
        shader.uniforms.printOrigin=entry.origin
        shader.uniforms.density=entry.enabled
        shader.uniforms.lamp={value:set.key.position}
        shader.vertexShader='varying vec3 tablePoint;\n'+shader.vertexShader.replace(
          '#include <project_vertex>', '#include <project_vertex>\ntablePoint=(modelMatrix*vec4(transformed,1.)).xyz;')
        shader.fragmentShader='uniform sampler2D print; uniform vec2 printOrigin; uniform float density; uniform vec3 lamp; varying vec3 tablePoint;\n'+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec2 uvTable = vec2(.5)+(tablePoint.xz-printOrigin)/1.2;
            vec2 travel = (lamp.xz-tablePoint.xz)*${book ? '.27' : '1.'};
            float occlusion = .59*textureLod(print,uvTable,1.51).r
              + .41*textureLod(print,uvTable+.027*travel,3.63).g
              + .62*textureLod(print,uvTable+.128*travel,5.09).b;
            outgoingLight *= max(.11,1.-occlusion*density);
            #include <opaque_fragment>`)
      }
      m.needsUpdate=true
    })
  }
  const source=new T.Scene()
  const view=new T.OrthographicCamera(-.6,.6,.6,-.6,.01,2)
  // The money lies left of the old phone's 1.2-unit shadow map.
  // Centre the map on the new bundle so its bottom edge meets the wood.
  const origin=entry.origin.value
  if(anchor)origin.set(obj.position.x,obj.position.z)
  else origin.set(0,.575)
  view.position.set(origin.x,-1,origin.y)
  view.up.set(0,0,1)
  view.lookAt(origin.x,0,origin.y)
  source.background=new T.Color(0)
  source.overrideMaterial=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`varying float h;
      void main() {
        vec3 point=(modelMatrix*vec4(position,1.)).xyz;
        h=max(0.,point.y-${book?'(.143+.108*(point.x+.359))':'0.'});
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying float h;
      void main() { gl_FragColor=vec4(exp(-h*vec3(57.,18.,5.)),1.); }`
  })
  source.add(obj.clone())
  const before=renderer.getRenderTarget()
  renderer.setRenderTarget(entry.contact)
  renderer.clear()
  renderer.render(source,view)
  renderer.setRenderTarget(before)
  source.overrideMaterial.dispose()
  entry.density = book ? .91 : obj === set.nodes.telephone ? .77 : 1
  entry.enabled.value = entry.density
  entry.signature=signature
  entry.printed=obj
}

function exhibit(name,t,p) {
  const s=set,n=s.nodes,obj=reel.lot
  reel.phone(t)
  hide('loupe_tools')
  at(n.ledger,.643,.006,.451,.73,-.41)
  at(n.telephone,-.842,.004,-.011,.669,.21)
  at(n.desk_lamp,-.69,.004,-.328,.766,.88)
  const horizontal=['watch','dagger','mask','ring'].includes(name)
  const angles={watch:[-1.42,.047,.39],dagger:[-1.532,.028,1.108],mask:[-1.26,.083,.067],ring:[-.37,.178,-.31]}
  obj.rotation.set(...(angles[name]||[0,-.276,.001]))
  obj.scale.setScalar(name==='dagger'?.221:.165)
  obj.position.set(0,0,.575)
  obj.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(obj,true)
  obj.position.y=-box.min.y+.002
  ground(obj)
  const cy=obj.position.y+box.getCenter(new T.Vector3()).y
  const size=box.getSize(new T.Vector3())
  const h=Math.max(size.x*.87,size.y,size.z*.89)
  const eye=between([.32,cy+(horizontal?.601:.33),1.32],[-.114,cy+(horizontal?.493:.097),1.218],p)
  const target=[0,cy-.006,.575]
  s.scene.environmentIntensity=.56
  s.key.color.set(0xffcc8a)
  s.key.position.set(-.61+.801*p,.706,.711)
  s.key.intensity=1.96
  s.pool.position.set(.82,.494,.626)
  s.pool.color.set(0xafd8ff)
  s.pool.intensity=1.11
  s.rim.position.set(.291,.637,-.123)
  s.rim.intensity=2.1+.95*flash(p,.14,.44,.95)
  s.red.intensity=.97
  s.top.intensity=2.26
  const framing=name==='dagger'?.675:['jewel_box','chalice'].includes(name)?.897:.81
  const fov=T.MathUtils.radToDeg(2*Math.atan(h*framing/.83))
  const focus=aim(eye,target,fov,.01-.044*p)
  return {focus:focus-.034,iris:.016,lift:1.09,dust:.39,warmth:-.08}
}

window.expose=async ({name,t,duration,retakes})=>{
  if(!await ready)throw Error('Missing Tripo set')
  if(previous!==name)await load(name,retakes)
  set.lighting()
  const p=t/duration
  const optics=roles[name]?face(name,t,p):
    name==='street'?street(t,p):
    name==='shutter'?shutter(t,p):
    name==='safe'?vault(t,p):
    name==='key'||name==='cash'?collateral(t,p,name==='cash'):
    name==='ticket'?reel.clean(.155+p*5.243):
    name==='debt'?book(t,p):
    name==='dawn'?reel.clean(8.805+p*6.179):
    name==='telephone'||name==='receiver'?telephone(t,p,name==='receiver'):exhibit(name,t,p)
  const poses = retakes?.placement
  const undo = placeForTake(set,reel,poses)
  try {
    if (name==='telephone' || name==='receiver') {
      ground(set.nodes.telephone,'counter',!!retakes,poses?.hd_telephone)
    }
    if (set.library.cash_bundle && ['cash','ticket','dawn'].includes(name)) {
      ground(reel.cash,'counter',true,poses?.cash_bundle)
    }
    if (retakes) {
      const records=Object.values(retakes).filter(row=>row.shots?.includes(name))
      if (records.length && p<.5 && !readings[name] && !stock?.preview) {
        readings[name]={time:t,subjects:measureSubjects(set,records)}
      }
      const active = new Set()
      set.scene.traverseVisible(n=>{ if (n.isMesh) active.add(n.name) })
      for (const row of records) {
        // The signed slip leaves the frame partway through this take.
        if (row.slot==='hd_receipt_paw' && !set.nodes.hand_closeup.visible) continue
        if (!active.has(row.node)) throw Error('Retake missing on set '+row.slot+' in '+name)
      }
    }
    set.expose({...optics,time:t+.61,diffusion:.472})
    return stock ? renderer.domElement : renderer.domElement.toDataURL('image/jpeg',.96)
  } finally {
    undo?.()
  }
}

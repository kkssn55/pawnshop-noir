// Local-only cut review. Embed the shipped GLBs beside the two sets of
// stills, then use exactly the game's scene, loader, poses and cinematography.
// Replacing a file here changes this page in memory, never the checkout.
import * as T from 'three'
import { shotMeter } from './shot-meter.js'
import { Pawnshop } from '../src/scene/set.js'
import { Reels } from '../src/scene/shots.js'
import { dressOwner, dressVito } from '../src/scene/wardrobe.js'
import { readModel } from '../src/scene/models.js'
import { reflectionMap, disposeObject } from '../src/scene/craft.js'

const $ = name=>document.querySelector(name)
const bar=$('#studio')
bar.innerHTML=`
  <button id="live" aria-pressed="false"></button>
  <button id="import"></button>
  <button id="reset-view"></button>
  <button id="grip" aria-pressed="false" hidden></button>
  <button id="fitting" hidden></button>
  <button id="undo"></button>
  <button id="save"></button>
  <div id="timeline" hidden>
    <button id="animate"></button>
    <input id="shuttle" type="range" min=".16" max="14.8" step=".01">
    <small></small>
  </div>
  <input hidden id="files" accept=".glb" multiple type="file">
  <output role="status"></output>
  <div id="sizes" hidden></div>`
const pick=$('#files')
const canvas=document.createElement('canvas')
const sources = new Map(Array.from(document.querySelectorAll('[data-model]'),s=>[s.dataset.model,s]))
const custom = new Map()
let preview=true, grip=false
let renderer,environment,set,actors,reels,shot,live=false,working=false,warning=''
let software = false
let queued=false, pointer, orbit={x:0,y:0}, zoom=1
let playing=false, started, stillAt, animating, editing=false, settle, fence
const l=(ko,en)=>shot.ko ? ko : en
const output=bar.querySelector('output')
const control=id=>bar.querySelector('#'+id)
const shuttle=control('shuttle')
const meter=shotMeter(l,measure)

// A review-only camera shows the face, both cuffs and the ledger in one
// shot. The film pushes in on the eyes at this point. Keep the director's
// lens for film comparisons and timing measurements.
class StudioReels extends Reels {
  hook(time) {
    const view=super.hook(time)
    if (grip && !working) {
      view.focus=this.set.aim([.715,1.042,2.227],[.144,.415,-.289],33.6,16/9)
      view.iris=.007
    }
    return view
  }
}

function timeline(){
  control('timeline').hidden=!live
  const button=control('animate')
  const label=playing ? l('일시 정지','Pause') : l('3D 재생','Play 3D')
  if(button.textContent!==label) {
    button.textContent=label
    button.setAttribute('aria-pressed',String(playing))
  }
  shuttle.disabled=working
  shuttle.setAttribute('aria-label',l('3D 장면 탐색','Scrub 3D shot'))
  const t=stillAt ?? shot.time
  const time=t.toFixed(2).padStart(5,'0')
  control('timeline').querySelector('small').textContent=time+' / 15'
  shuttle.value=t
  $('#stamp').textContent='00:'+time+' / 00:15'
  const cue=shot.cues.find(c=>c.in<=t && c.out>t)
  const text=cue ? l(cue.ko,cue.en) : '◆'
  if($('#dialogue').textContent!==text)$('#dialogue').textContent=text
}
function ui() {
  timeline()
  meter.update(shot.current,live,working)
  control('live').setAttribute('aria-pressed',String(live))
  control('live').textContent=live ? l('캡처로 전환','Show still') : l('실시간 3D 열기','Open live 3D')
  control('import').textContent=l('GLB 교체','Try GLB')
  control('reset-view').textContent=l('시점 초기화','Reset camera')
  control('grip').hidden=!live || shot.current!=='hook'
  control('grip').setAttribute('aria-pressed',String(grip))
  control('grip').textContent=grip ? l('영화 구도','Film camera') : l('앞발과 장부','Paws and ledger')
  control('undo').textContent=l('원본 복구','Restore models')
  control('save').textContent=l('프레임 저장','Save frame')
  for (const button of bar.querySelectorAll('button')) button.disabled=working
  control('save').disabled=control('reset-view').disabled=working || !live
  control('undo').disabled=working || !custom.size
  control('fitting').hidden=control('sizes').hidden=!custom.size
  control('fitting').textContent=preview ? l('배포 모델 보기','Show shipped models') : l('교체 모델 보기','Show replacements')
  control('fitting').setAttribute('aria-pressed',String(!preview))
  const size = n=>(n/1048576).toFixed(2)
  const count = n=>Number(n).toLocaleString('en-US')
  control('sizes').textContent=[l('배포본 → 교체본','Shipped → replacement'), ...Array.from(custom,([key,item])=>{
    const spec=sources.get(key).dataset
    return key+'.glb　'+size(spec.bytes)+' → '+size(item.raw.byteLength)+' MiB　'+
      count(spec.triangles)+' → '+count(item.triangles)+l(' 삼각형',' triangles')
  })].join('\n')
  $('#render figcaption').textContent=live ? l('실시간 3D','Live 3D') : l('게임 3D','In-game 3D')
  const changed=[...custom.keys()].map(slot=>slot+'.glb').join(', ')
  output.textContent=warning || (working ? l('Tripo 모델을 불러오는 중…','Loading Tripo models…') :
    (changed ? (preview && live ? l('교체됨 · ','Replaced · ') : l('배포본 표시 중 · ','Showing shipped models · '))+changed+'   /   ' : '') +
    (!live ? l('같은 파일명의 GLB를 끌어 놓으세요. 이 기기에서만 열립니다.',
      'Drop matching GLB files here. They stay on this device.') :
      shot.mode==='wipe' ? l('선을 움직여 원본과 비교하세요. 나란히 보기에서 시점을 조정할 수 있습니다.',
        'Move the divider to compare. Switch to side by side to orbit.') :
        l('드래그로 회전하고 휠로 확대하세요. 재생과 시간 탐색은 3D 단독 화면에서 작동합니다.',
          'Drag to orbit. Scroll to zoom. Playback and scrubbing use the 3D-only view.')))
  if (live) $('footer span').textContent=l('이 창을 닫으면 교체한 모델이 사라집니다.','Model swaps last until you close this page.')
}

function unpack(name) {
  const text=atob(sources.get(name).textContent)
  const u=new Uint8Array(text.length)
  for(let i=0;i<u.length;i++) u[i]=text.charCodeAt(i)
  return u.buffer
}

function clearStage() {
  stop()
  reels?.close()
  reels=null
  for (const root of Object.values(actors || {})) if(root) disposeObject(root)
  actors=null
  if (!set) return
  for (const root of Object.values(set.library)) disposeObject(root)
  for(const texture of set.receipts || []) texture.dispose()
  set.nodes.pawn?.value.dispose()
  set.nodes.gilding?.value.dispose()
  set.scene.traverse(n=>n.material?.dispose())
  set.mask?.traverse(n=>n.material?.dispose())
  set.top.shadow.dispose()
  set.lens.frame.dispose()
  set.lens.pass.material.dispose()
  set.lens.pass.dispose()
  set=null
}

function draw() {
  queued=false
  if (!live || working || !set?.available) return
  const {current:id, time}=shot
  const moving=pointer || editing || playing
  const gl=renderer.getContext()
  if(fence) {
    if(moving && gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED) return render()
    gl.deleteSync(fence)
    fence=null
    // When the CPU emulates the GPU, let the compositor and input events
    // run between two expensive poses. Keep the media clock independent.
    if (playing && software) return render()
  }
  if (id!==reels?.id) {
    reels?.close()
    const {boss,vito,scale,jewel}=actors
    const cast = {clean:{},hook:{vito,scale},marked:{vito,boss},teaser:{boss,scale,jewel}}
    reels=new StudioReels(set,id,cast[id])
  }
  if(moving) reels.reduceDetail()
  else reels.fullDetail()
  const w=moving ? (software ? 512 : 640) : 1280
  renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=!moving || !software
  if (canvas.width!==w) renderer.setSize(w,w*9/16,false)
  reels.draw(stillAt ?? time,false,{...orbit,zoom})
  if (moving) fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  canvas.dataset.lens=grip?'grip':'film'
  canvas.dataset.rendered=id+'-'+shot.index
  canvas.dataset.models=custom.size && preview ? 'custom' : 'shipped'
  canvas.dataset.seconds=(stillAt ?? time).toFixed(2)
  canvas.dataset.camera=[orbit.x,orbit.y,zoom].map(v=>v.toFixed(3)).join(',')
}

function render() {
  if (!queued && live && !working) {
    queued=true
    requestAnimationFrame(draw)
  }
}
function resetCamera() {
  grip=false
  pointer=null
  orbit={x:0,y:0}
  zoom=1
  render()
}
function setLive(on) {
  if(!on)stop(true)
  live=on
  if (live) $('#render').insertBefore(canvas,$('#render figcaption'))
  else canvas.remove()
  ui()
  render()
}

async function mount(files=[],reset=false,toggle=false) {
  if (working) return
  stop()
  warning=''
  working=true
  ui()
  const candidates=new Map()
  try {
    // Verify every input before dropping the previous staging. A rejected
    // file leaves both the working cast and the stills in place.
    for (const file of files) {
      const slot=file.name.replace(/\.glb$/i,'')
      if (!sources.has(slot) || !/\.glb$/i.test(file.name)) {
        throw Error(l('장면에 없는 파일명 · ','No slot for ')+file.name)
      }
      const raw=await file.arrayBuffer()
      const model=await readModel(slot,raw)
      if (!model) throw Error(l('독립형 GLB를 확인하세요 · ','Check this self-contained GLB · ')+file.name)
      let triangles=0
      model.traverse(n=>{
        if(!n.isMesh)return
        const g=n.geometry
        triangles+=Math.min(g.index?.count ?? g.attributes.position.count,g.drawRange.count)/3
      })
      disposeObject(model)
      candidates.set(slot,{raw,triangles:Math.floor(triangles)})
    }
    if (!renderer) {
      const context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
      if(!context) throw Error(l('실시간 모드에는 WebGL 2가 필요합니다.','Live mode needs WebGL 2.'))
      const debug=context.getExtension('WEBGL_debug_renderer_info')
      const driver=context.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER)
      software=/SwiftShader|llvmpipe|software|lavapipe/i.test(driver)
      renderer=new T.WebGLRenderer({canvas,context})
      renderer.autoClear=false
      environment=reflectionMap()
    }
    if (reset || candidates.size || toggle) {
      clearStage()
      if(reset)custom.clear()
      if(!toggle)meter.invalidate()
      preview=toggle ? !preview : true
      for (const [key,item] of candidates) custom.set(key,item)
    }
    if (!set) {
      const read=name=>readModel(name,preview && custom.has(name) ? custom.get(name).raw : unpack(name))
      set=new Pawnshop(renderer,environment,read)
      if (!await set.prepareSalon()) throw Error(l('세트를 불러오지 못했습니다.','The set could not be loaded.'))
      actors={vito:await read('vito'),boss:await read('boss'),scale:await read('scale'),jewel:await read('fake_gem')}
      if (Object.values(actors).some(a=>!a)) throw Error(l('모델을 확인하세요.','Check character and prop files.'))
      dressVito(actors.vito,set.library.coat_rack)
      dressOwner(actors.boss)
    }
    setLive(true)
  } catch (err) {
    warning=err.message
    if (!set?.available || !actors || Object.values(actors).some(a=>!a)) {
      clearStage()
      setLive(false)
    }
  } finally {
    working=false
    ui()
    render()
  }
}

// The static reference is valid at the twelve saved instants only. Leave
// it out of scrubs and playback, then restore the matching time on return.
function stop(reset=false){
  cancelAnimationFrame(animating)
  clearTimeout(settle)
  playing=editing=false
  if(reset){
    stillAt=null
    grip=false
  }
  if(shot)timeline()
}
function solo(){
  if(shot.mode!=='solo')$('.modes [data-value=solo]').click()
}
async function measure(sample) {
  if (!live || working || !set?.available) return
  const previous=shot.mode
  const at=stillAt
  stop()
  solo()
  if (shot.current!==reels?.id) draw()
  working=true
  const locks=document.querySelectorAll('header,nav,.modes,#stage,#strip')
  for(const node of locks)node.inert=true
  ui()
  try {
    // One owner for the renderer until the final sample is complete.
    if(fence)renderer.getContext().deleteSync(fence)
    fence=null
    const models=preview ? Array.from(custom,([slot,{raw,triangles}])=>({slot,bytes:raw.byteLength,triangles})) : []
    await sample(renderer,reels,models)
  } finally {
    for(const node of locks)node.inert=false
    if(previous!=='solo')$('.modes [data-value='+previous+']').click()
    stillAt=at
    working=false
    ui()
    render()
  }
}
function advance(now){
  if(!playing)return
  stillAt=Math.min(14.8,Math.max(.16,(now-started)/1000))
  if(stillAt>=14.8)stop()
  else animating=requestAnimationFrame(advance)
  timeline()
  render()
}
control('animate').onclick=()=>{
  if(playing) {
    stop()
    render()
    return
  }
  solo()
  const t=stillAt ?? .16
  started=performance.now()-1000*(t>=14.78 ? .16 : t)
  playing=true
  advance(performance.now())
}
shuttle.oninput=()=>{
  const value=shuttle.valueAsNumber
  solo()
  stop()
  stillAt=value
  editing=true
  settle=setTimeout(()=>{editing=false;render()},215)
  timeline()
  render()
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && playing){stop();render()}
})
control('live').onclick=()=>live ? setLive(false) : mount()
control('import').onclick=()=>pick.click()
control('undo').onclick=()=>mount([],true)
control('fitting').onclick=()=>mount([],false,true)
control('reset-view').onclick=()=>{
  resetCamera()
  ui()
}
control('grip').onclick=()=>{
  const next=!grip
  solo()
  stop()
  resetCamera()
  if (next) stillAt=9.25
  grip=next
  ui()
}
control('save').onclick=()=>{
  stop()
  draw()
  const a=document.createElement('a')
  a.download='pawnshop-'+shot.current+(grip?'-paws':'')+'-'+(stillAt ?? shot.time).toFixed(2)+'.jpg'
  a.href=canvas.toDataURL('image/jpeg',.97)
  a.click()
}
pick.onchange=()=>{
  if (pick.files.length) mount([...pick.files])
  pick.value=''
}
document.addEventListener('dragover',event=>{event.preventDefault();document.body.dataset.drag=''})
document.addEventListener('dragleave',()=>delete document.body.dataset.drag)
document.addEventListener('drop',event=>{
  event.preventDefault()
  delete document.body.dataset.drag
  if (event.dataTransfer.files.length) mount([...event.dataTransfer.files])
})
canvas.onpointerdown=e=>{
  if(working || pointer || e.button!==0)return
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY}
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(e.pointerId!==pointer?.id)return
  const speed=3.1/canvas.clientHeight
  orbit.x=T.MathUtils.clamp(orbit.x+speed*(e.clientX-pointer.x),-2.1,2.1)
  orbit.y=T.MathUtils.clamp(orbit.y+speed*(e.clientY-pointer.y),-1.7,1.7)
  pointer.x=e.clientX
  pointer.y=e.clientY
  render()
}
canvas.onlostpointercapture=()=>{pointer=null;render()}
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.8,2.4)
  render()
},{passive:false})
window.studio=next=>{
  const changed=shot?.current!==next.current || shot?.index!==next.index
  shot=next
  if(changed || next.mode!=='solo')stop(true)
  if(changed)resetCamera()
  if(live)render()
  ui()
}

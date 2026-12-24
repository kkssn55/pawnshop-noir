// Local dress rehearsal. Use the game's real visitors, beams, rig, camera,
// UV material and front contacts, with time and cash rules left outside.
import * as T from 'three'
import { Counter } from '../src/scene/room.js'
import { readModel } from '../src/scene/models.js'
import { disposeObject } from '../src/scene/craft.js'
import { pools } from '../src/game/catalog.js'
import { Balance, GOODS } from '../src/game/balance.js'
import { exhibits } from '../src/game/exhibits.js'
import { pin } from './anchors.js'

const $ = selector => document.querySelector(selector)
const sources = new Map([...document.querySelectorAll('[data-model]')].map(n=>[n.dataset.model,n]))
const items = pools.flat()
const lots = [...items.map(i=>i.model),'scale']
const known = slot => sources.has(slot) && !slot.startsWith('hd_')
const text = (slot) => exhibits.find(x=>x.slot===slot).name[Number(!ko)]
const l = (k,e) => ko ? k : e
const lang = () => l('ko','en')
const which = slot => items.find(i=>i.model===slot || i.character===slot)?.model ||
  (['scale','boss',...GOODS].includes(slot)?'scale':null)
const [hint,locale] = location.hash.slice(1).split('-')
let ko = locale ? locale==='ko' : navigator.language.startsWith('ko')
let selected = which(hint) || 'watch'
let item, balance, counter, focus, busy=true, editing=false, showing=true
let started=false, pointer, reframe
const imports = new Map()
const changes = new Map()
const list = () => changes.get(selected) || []
const changed = () => imports.size>0 || changes.size>0
const plate = $('#plate'), canvas = $('#scene')
const original = slot => {
  const bytes = atob(sources.get(slot).textContent)
  const data = new Uint8Array(bytes.length)
  for (let i=0;i<data.length;i++) data[i]=bytes.charCodeAt(i)
  return data.buffer
}
const bytesFor = slot => {
  let bytes = imports.get(slot) || original(slot)
  for (const step of changes.get(slot) || []) bytes = pin(bytes,step)
  return bytes
}
const load = async slot => {
  const buffer = showing ? bytesFor(slot) : original(slot)
  const model = await readModel(slot,buffer)
  if (!model) throw Error(l('읽을 수 없는 GLB','Cannot open GLB')+' · '+slot)
  return model
}
const report = (message='',bad=false) => {
  $('#status').textContent=message
  $('#status').classList.toggle('error',bad)
}
const size = n => (n/1048576).toFixed(2)+' MiB'
const sockets = () => [
  ...item.clues.map((clue,index)=>({ name:'clue_'+clue.id, label:clue.title[lang()], uv:!!clue.uv, index })),
  ...counter.siteSpecs.map((s,index)=>({ name:'site_'+s.kind, label:s.name[lang()], site:s.kind, index }))
]

function labels(){
  document.documentElement.lang=lang()
  document.title=l('감정대 검수','Fitting counter')+' · Pawnshop Noir'
  $('#lang').textContent=l('EN','한국어')
  $('#subtitle').textContent=l('감정대 검수','FITTING COUNTER')
  $('#slot').ariaLabel=l('전당품과 손님','Lot and visitor')
  $('#slot').replaceChildren(...lots.map((slot,i)=>{
    const actor=items[i]?.character||'boss'
    const option = new Option(text(actor)+'  /  '+text(slot),slot)
    option.selected=slot===selected
    return option
  }))
  const set = (id,k,e) => { $('#'+id).textContent=l(k,e) }
  set('drop','GLB 불러오기','Load GLBs')
  set('compare',...(showing?['배포본 보기','Show shipped']:['편집본 보기','Show edits']))
  set('reset','전체 복구','Reset all')
  set('loading','가게에 물건을 놓는 중…','Setting the counter…')
  set('lamp','스탠드','Lamp')
  set('flip','뒤집기','Flip')
  set('rest','시점 초기화','Rest pose')
  set('act',...(balance?['시선 전환','Turn head']:['반박 반응','Call-out pose']))
  set('photo','화면 저장','Save frame')
  $('#zoomIn').ariaLabel=l('확대','Zoom in')
  $('#zoomOut').ariaLabel=l('축소','Zoom out')
  set('place','표면에 찍기','Set on surface')
  set('cancel','취소','Cancel')
  set('undo','한 번 되돌리기','Undo move')
  set('download',selected+'.glb 사본 저장','Save '+selected+'.glb copy')
  $('#act').ariaPressed=String(!!(counter.turn||counter.reaction))
  $('#light').hidden=!!balance
  $('#buttons').hidden=!!balance
  $('footer span').textContent=l('이 창에서만 편집합니다. 창을 닫기 전에 물건별로 GLB 사본을 저장하세요.',
    'Local only. Save each edited lot before closing this window.')
  set('operate',...(balance?['담을 물건을 누르세요. 시선을 돌려 안경과 루페가 맞닿는지 확인하세요.',
    'Select the merchandise. Turn the head to check clearance between the loupe and glasses.']:
    ['드래그 회전 · 휠 확대 · 17종의 인물과 거래품 GLB를 같은 이름으로 여기에 놓으세요.',
    'Drag to rotate. Scroll to zoom. Drop any of the 17 matching cast or lot GLBs here.']))
  set('key',...(balance?['오른쪽 접시','Right pan']:['단서와 검사 지점','Clues and test sites']))
  const options=balance?['',...GOODS,'all']:sockets()
  $('#choices').replaceChildren(...options.map(s=>{
    const button=document.createElement('button')
    if (balance) {
      button.textContent=!s?l('비우기','Empty'):s==='all'?l('전부 놓기','All three'):text(s)
      button.dataset.pile=s
      button.ariaPressed=String((s==='all'?3:s?1:0)===balance.goods.length && (!s||s==='all'||balance.goods.includes(s)))
      button.onclick=()=>{
        balance.goods=s==='all'?[...GOODS]:s?[s]:[]
        balance.angle=T.MathUtils.clamp(.055*balance.difference,-.19,.19)
        draw(); labels()
      }
    } else {
      const flag=document.createElement('b')
      flag.textContent=s.site ? ['A','B','C'][s.index]+' · '+l('물리 검사','Test') : s.uv?'UV':l('스탠드','Lamp')
      button.append(flag,s.label)
      button.dataset.socket=s.name
      if(s.uv)button.dataset.uv=''
      button.ariaPressed=String(focus?.name===s.name)
      button.classList.toggle('saved',showing && list().some(step=>step.name===s.name))
      button.onclick=()=>{aim(s);revealPlate()}
    }
    return button
  }))
  $('#anchor').textContent=balance?'WeightAnchor':focus?.name||''
  $('#help').textContent=balance?
    l('왼쪽은 거래용 원석입니다. 새 천칭의 접시와 무게중심은 세 소품을 차례로 얹어 확인하세요.',
      'The red stone is the consignment. Check clearance on a replacement scale with each of the three goods.'):
    editing ? l('새 위치를 한 번 찍으세요. 표면을 직접 맞혀야 저장됩니다.','Tap a new point on the mesh. Empty space will not save a move.'):
    focus?.site ? l('실제 검사처럼 정면에 고정됩니다. 원 안에 바늘 끝이 닿는지 확인하세요.',
      'Tests project onto the front face. Check where the tool meets the surface.'):
    l('단서를 고르면 그 면으로 돌리고 조명을 맞춥니다. 위치를 바꾸려면 표면에 찍기를 누르세요.',
      'Select a clue to face it and match the light. Use Set on surface to change its placement.')
  $('#details').textContent=(balance?['boss','scale',...GOODS]:[item.character,item.model]).map(key=>{
    const raw=sources.get(key).dataset.bytes
    return key+'.glb　'+size(+raw)+(imports.has(key)?' → '+size(imports.get(key).byteLength):'')
  }).join('\n')
  $('#plate').classList.toggle('placing',editing)
  for(const button of document.querySelectorAll('button,select')) button.disabled=busy
  if(!busy){
    $('#compare').disabled=$('#reset').disabled=!changed()
    $('#place').disabled=!focus||editing||!showing
    $('#undo').disabled=!showing||!list().length
    $('#download').disabled=!showing||(!list().length && !imports.has(selected))
    $('#flip').disabled=$('#lamp').disabled=$('#uv').disabled=!!focus?.site
  }
  $('#cancel').hidden=!editing
  $('#lamp').ariaPressed=String(!counter.uv)
  $('#uv').ariaPressed=String(!!counter.uv)
  plate.ariaBusy=String(busy)
  $('#loading').hidden=!busy
}


function draw(fast=false) {
  if(!started)return
  counter.invalidate()
  counter.render(0,balance,fast)
  const cursor=$('#pin')
  cursor.hidden=true
  if (!focus || editing) return
  const n = focus.index
  let pos
  if (focus.site) pos=counter.sitePoints[n]
  else pos=counter.marks[n].update(counter.camera,counter.uv,0)
  if (!pos || pos.x<0 || pos.x>1 || pos.y<0 || pos.y>1) return
  cursor.classList.toggle('uv',!!focus.uv)
  cursor.style.left=pos.x*100+'%'
  cursor.style.top=pos.y*100+'%'
  cursor.hidden=false
}

function aim(next){
  editing=false
  pointer=null
  focus=next
  counter.reaction=null
  counter.assayMode(null)
  if (focus?.site) {
    counter.pivot.rotation.set(0,0,0)
    counter.uv=0
    // The third site may damage an authentic part. Mark it with the
    // same front-face ray as the other two, without touching the timer.
    counter.assayMode(focus.site==='acid'?'acid':'magnet',focus.index)
    if(focus.site==='original')counter.kit.root.visible=false
  } else if (focus) {
    const [x,y,z] = counter.marks[focus.index].normal
    counter.pivot.rotation.set(Math.asin(T.MathUtils.clamp(y,-1,1)),Math.atan2(-x,z),0)
    counter.uv=Number(focus.uv)
  }
  draw()
  labels()
}

function rest(){
  counter.zoom=1
  counter.uv=counter.turn=0
  if(item)counter.pivot.rotation.set(...item.pose)
  if(balance) {balance.angle=.18;balance.goods=[]}
  aim(null)
}

async function present(target=null,good) {
  started=false
  const previous=item
  item=items.find(i=>i.model===selected)
  balance=item?null:new Balance(()=>.2)
  if(item)await counter.showCase(pools.findIndex(pool=>pool.includes(item)),item)
  else {
    if(GOODS.includes(good))balance.goods=[good]
    await counter.showScale()
  }
  counter.resize()
  started=true
  if(!target||item!==previous)focus=null
  const next=target&&item?sockets().find(s=>s.name===target):null
  aim(next)
  plate.dataset.slot=selected
  plate.dataset.mode=showing?'edits':'shipped'
  plate.dataset.count=String(list().length)
  plate.dataset.models=canvas.dataset.models
}

async function task(work){
  if(busy)return
  editing=false
  pointer=null
  report()
  busy=true
  labels()
  try { await work() }
  catch(error){ report(error.message,true) }
  finally {
    busy=false
    labels()
  }
}

function download(name, blob) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

async function replace(files){
  if (!files.length) return
  const incoming=new Map()
  for(const file of files){
    const slot=file.name.replace(/\.glb$/i,'')
    if(!known(slot) || !/\.glb$/i.test(file.name) || incoming.has(slot)) {
      throw Error(l('인물 또는 거래품 슬롯 17종의 이름을 확인하세요.','Check the 17 cast and item filenames.')+' '+file.name)
    }
    const buffer=await file.arrayBuffer()
    const test=await readModel(slot,buffer)
    if (!test) throw Error(l('독립형 GLB가 필요합니다.','Use a self-contained GLB.')+' '+file.name)
    disposeObject(test)
    incoming.set(slot,buffer)
  }
  const next = [...incoming.keys()].find(s=>lots.includes(s)||GOODS.includes(s)) || incoming.keys().next().value
  for (const [slot,bytes] of incoming) {
    imports.set(slot,bytes)
    changes.delete(slot)
  }
  selected=which(next)
  showing=true
  await present(null,next)
  report(l('교체한 파일  ','Replaced  ')+[...incoming.keys()].map(id=>id+'.glb').join(', '))
}

function zoom(delta){
  if(busy||balance)return
  counter.zoom=T.MathUtils.clamp(counter.zoom+delta,.68,2.2)
  draw()
}

function coords(e){
  const r=canvas.getBoundingClientRect()
  return new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
}

function mark(point){
  const ray = new T.Raycaster()
  ray.setFromCamera(point,counter.camera)
  const hit=ray.intersectObject(counter.subject,true).find(c=>c.object.isMesh)
  if(!hit){
    report(l('물건 위를 눌러 주세요.','Select a point on the object.'), true)
    return
  }
  // Convert world-space placement to the GLB scene, undoing every
  // fitting, inspection and authored transform. The local +Z of the
  // new empty must face away from this particular side of the object.
  const root=counter.subject.children[0]
  const normal=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
  if(normal.dot(ray.ray.direction)>0)normal.negate()
  // The front assay ray needs the exact x/y, especially along a curved
  // rim. A decal, on the other hand, sits just above the chosen face.
  const world=hit.point.clone()
  if(!focus.site)world.addScaledVector(normal,.019*counter.focus.scale.x)
  const translation=root.worldToLocal(world).toArray()
  normal.transformDirection(root.matrixWorld.clone().invert())
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal).toArray()
  const name=focus.name
  const step={name,translation,rotation}
  task(async()=>{
    const before=list()
    changes.set(selected,[...before,step])
    try{
      // Re-open the same GLB we offer for download. A preview drawn
      // solely as a CSS cursor would miss transform or naming errors.
      await present(name)
      const node=counter.subject.getObjectByName(name)
      if (!node || !node.userData.pawnshopAnchor ||
          (focus.site && counter.sites[focus.index].socket!==name)) {
        throw Error(l('검사 위치가 표면 밖입니다. 물건 안쪽을 다시 찍어 주세요.','Pick a point inside the rim, on the surface.')+' '+name)
      }
      report(l('표면에 고정했습니다.','Attached to the scan.')+'  '+name+'  ·  '+
        translation.map(n=>n.toFixed(4)).join('  '))
    } catch(error) {
      if(before.length)changes.set(selected,before)
      else changes.delete(selected)
      await present(name)
      throw error
    }
  })
}


function revealPlate(){
  if(innerWidth<930)plate.scrollIntoView({block:'nearest'})
}

function connections(){
  $('#lang').onclick=()=>{ko=!ko;report();labels()}
  $('#slot').onchange=e=>{
    const next=e.target.value
    task(async()=>{selected=next;await present()})
  }
  $('#drop').onclick=()=>$('#input').click()
  $('#input').onchange=e=>{
    const files=[...e.target.files]
    e.target.value=''
    task(()=>replace(files))
  }
  window.addEventListener('dragover',e=>{
    e.preventDefault()
    document.body.classList.add('drag')
  })
  window.addEventListener('dragleave',e=>{
    if(!e.relatedTarget)document.body.classList.remove('drag')
  })
  window.addEventListener('drop',e=>{
    e.preventDefault()
    document.body.classList.remove('drag')
    task(()=>replace([...e.dataTransfer.files]))
  })
  $('#reset').onclick=()=>{
    if (changes.size && !window.confirm(l('저장하지 않은 위치 편집을 모두 지울까요?','Discard all unsaved placements?'))) return
    task(async()=>{imports.clear();changes.clear();showing=true;await present()})
  }
  $('#compare').onclick=()=>task(async()=>{showing=!showing;await present(focus?.name)})
  $('#act').onclick=()=>{
    if(balance)counter.turn=counter.turn?0:1
    else if(counter.reaction)counter.advanceFX(3)
    else {counter.react('lie');counter.advanceFX(.41)}
    draw()
    $('#act').ariaPressed=String(!!(counter.turn||counter.reaction))
  }
  $('#lamp').onclick=()=>{counter.uv=0;draw();labels()}
  $('#uv').onclick=()=>{counter.uv=1;draw();labels()}
  $('#flip').onclick=()=>{counter.pivot.rotation.y+=Math.PI;draw()}
  $('#zoomIn').onclick=()=>zoom(.19)
  $('#zoomOut').onclick=()=>zoom(-.19)
  $('#rest').onclick=()=>{report();rest()}
  $('#place').onclick=()=>{
    report()
    editing=true
    counter.reaction=null
    if(focus.site)counter.assayMode(null)
    // Keep the current camera for choosing a location on the back.
    draw()
    labels()
    revealPlate()
  }
  $('#cancel').onclick=()=>{report();aim(focus)}
  $('#undo').onclick=()=>task(async()=>{
    const history=list()
    const last=history.pop()
    if(!history.length)changes.delete(selected)
    await present(last.name)
    report(l('위치를 되돌렸습니다.','Placement undone.')+'  '+last.name)
  })
  $('#download').onclick=()=>{
    const bytes=bytesFor(selected)
    download(selected+'.glb',new Blob([bytes],{type:'model/gltf-binary'}))
    report(l('GLB 사본을 만들었습니다.','GLB copy ready.')+'  '+selected+'.glb · '+size(bytes.byteLength))
  }
  $('#photo').onclick=()=>{
    draw()
    const frame=document.createElement('canvas')
    frame.width=canvas.width
    frame.height=canvas.height
    const ctx=frame.getContext('2d')
    for(const layer of [$('#venue'),$('#room'),canvas]) {
      if(!layer.hidden)ctx.drawImage(layer,0,0,frame.width,frame.height)
    }
    const name=selected+(focus?'-'+focus.name:'')+'.jpg'
    frame.toBlob(blob=>{if(blob)download(name,blob)},'image/jpeg',.96)
  }
  window.addEventListener('resize',()=>{
    clearTimeout(reframe)
    reframe=setTimeout(()=>{
      if(!started||busy)return
      counter.resize()
      draw()
    },100)
  })
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape' && editing)$('#cancel').click()
  })
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(-Math.sign(e.deltaY)*.119)
  },{passive:false})
  canvas.onpointerdown=e=>{
    if(e.button!==0||busy||balance||pointer)return
    if(editing) {mark(coords(e));return}
    if(focus?.site)return
    pointer={id:e.pointerId,at:coords(e)}
    canvas.setPointerCapture(e.pointerId)
  }
  let scheduled=false
  canvas.onpointermove=e=>{
    if(!pointer||e.pointerId!==pointer.id)return
    const point=coords(e)
    counter.pivot.rotation.y+=4*(point.x-pointer.at.x)
    counter.pivot.rotation.x-=2.3*(point.y-pointer.at.y)
    pointer.at=point
    if(!scheduled){
      scheduled=true
      requestAnimationFrame(()=>{scheduled=false;if(pointer)draw(true)})
    }
  }
  canvas.onlostpointercapture=e=>{
    if(e.pointerId!==pointer?.id)return
    pointer=null
    draw()
  }
}

async function init(){
  try {
    $('#loading').textContent=l('감정대를 준비합니다…','Opening the counter…')
    counter=new Counter(canvas,$('#room'),load,$('#venue'))
    item=items.find(i=>i.model===selected)
    if(!item)balance=new Balance()
    counter.siteSpecs=[]
    labels()
    // Assemble the real desk before enabling placement. No poster is
    // substituted for the actor, lamps, counter or inspection surface.
    if (!await counter.venue.ready)throw Error(l('세트를 열 수 없습니다.','Missing Tripo scenery.'))
    await present(null,hint)
    connections()
    busy=false
    labels()
  } catch(error) {
    $('#loading').textContent=l('WebGL 2와 모델 파일을 확인하세요.','Check WebGL 2 and the model files.')
    report(error.message,true)
    plate.ariaBusy='false'
  }
}

init()

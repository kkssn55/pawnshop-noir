import { frameControls } from './framing.js'
import { Muxer,ArrayBufferTarget } from 'mp4-muxer'
import { zipSync,unzipSync,strToU8,strFromU8 } from 'flate'
import {models,importFiles,workerRun,markNegative,sha256} from './inputs.js'
import footage from '../../src/direction/footage.json' with {type:'json'}
const $=s=>document.querySelector(s)
const ko=navigator.language?.startsWith('ko'), l=(k,e)=>ko?k:e
const frame=()=>new Promise(r=>requestAnimationFrame(r))
const pause=()=>new Promise(r=>setTimeout(r,0))
const ctx={ reports:{}, ready:false, files:{}, cut:'vito', position:0.32 }
const placement={}
const showControls=frameControls(l,placement,()=>render(ctx.cut,ctx.position).catch(fail))
const names={
  vito:['비토의 등장','Vito arrives'],threat:['최후통첩','The threat'],confession:['고백','Confession'],
  safe:['17번 금고','Vault 17'],telephone:['자정의 전화','Midnight call'],receiver:['수화기','The receiver'],
  cash:['현금','Cash'],ticket:['영수증','The receipt'],dawn:['동틀 무렵','Daybreak']
}
const WIDTH=FILM_WIDTH, HEIGHT=WIDTH*9/16, FPS=24
const cuts=Object.keys(names),total=cuts.reduce((n,k)=>n+footage[k]*FPS,0)
const who=slot=>Object.keys(models).find(x=>models[x][0]===slot)
const size=n=>(n/1e6).toFixed(1)+' MB'
function b64(data) {
  let out=''
  for(let n=0;n<data.length;n+=24576)out+=btoa(String.fromCharCode(...data.subarray(n,n+24576)))
  return out
}
function unpack(text){
  const s=atob(text),raw=new Uint8Array(s.length)
  for(let n=0;n<s.length;n++)raw[n]=s.charCodeAt(n)
  return raw
}
async function loadCore() {
  // Avoid parsing the entire game until all five filenames are present.
  await new Promise((ok,fail)=>{
    const script=document.createElement('script')
    script.src='core.js'
    script.onload=ok
    script.onerror=()=>fail(Error(l('게임 파일 core.js가 없습니다.','Missing core.js')))
    document.head.appendChild(script)
  })
  const core=globalThis.PawnshopCore
  if(!core)throw Error(l('폴더 전체를 압축 해제한 후 다시 열어 주세요.','Extract the whole folder and reopen the page.'))
  const files=unzipSync(unpack(core))
  globalThis.PawnshopCore=null
  return files
}
function download(body,name,type='application/zip'){
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(body instanceof Blob ? body : new Blob([body],{type}))
  document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),120000)
}
function report(s,p){
  $('#work').textContent=s
  if(p!=null) {
    $('#percent').textContent=Math.floor(p*100)+'%'
    $('progress').value=Math.min(1,Math.max(0,p))
  }
}
function fail(e){
  $('body').classList.remove('busy')
  $('#work').className='failed'
  if(!ctx.ready){
    $('#prep b').hidden=true
    $('#prep h2').textContent=l('원본을 확인해 주세요','Check your input files')
    $('#prep p').textContent=l('문제가 있는 파일은 적용하지 않았습니다.','The batch has not been installed.')
  }
  report((ctx.file?ctx.file+' · ':'')+(e.message||String(e)))
  $('#restart').hidden=false
}
function mode(busy){
  document.body.classList.toggle('busy',busy)
  document.querySelectorAll('.need-idle').forEach(b=>b.disabled=busy)
}
function localize(){
  document.documentElement.lang=l('ko','en')
  for(const x of document.querySelectorAll('[data-en]'))if(!ko)x.textContent=x.dataset.en
  for(const [label,[slot,k,e]] of Object.entries(models)){
    const row=document.createElement('li')
    row.id='slot-'+slot
    row.innerHTML='<span>'+l(k,e)+'</span><small>'+label+'</small><strong>—</strong>'
    $('#cast').append(row)
  }
  for(const id of cuts){
    const b=document.createElement('button')
    b.textContent=l(...names[id])
    b.className='need-idle'
    b.dataset.key=id
    b.onclick=()=>render(id,id==='ticket'?.12:.38).catch(fail)
    $('#edits').append(b)
  }
}
function showSlot(slot){
  return $('#slot-'+slot)
}
function active(id,p){
  showControls(id)
  for(const name of ['cast','edits']) for(const el of $('#'+name).children){
    el.classList.toggle('active',name==='edits'?el.dataset.key===id:!!ctx.reports[who(el.id.slice(5))]?.shots.includes(id))
  }
  const i=cuts.indexOf(id)
  $('#shot').textContent=String(i+1).padStart(2,'0')+' / 09'
  $('#label').textContent=l(...names[id])
  $('#scrub').value=p
  const n=Math.round(p*(footage[id]*FPS-1))
  $('#time').textContent='00:00:'+String(Math.floor(n/FPS)).padStart(2,'0')+':'+String(n%FPS).padStart(2,'0')
}
function options(id,p){
  return {name:id,duration:footage[id],t:Math.min((footage[id]*FPS-1)/FPS,p*footage[id]),retakes:ctx.reports}
}
async function render(id,p){
  if(ctx.drawing){ctx.pending=[id,p];return}
  ctx.drawing=true
  try{
    active(id,p)
    await window.expose(options(id,p))
    ctx.cut=id;ctx.position=p
  }finally{
    ctx.drawing=false
    const next=ctx.pending;ctx.pending=null
    if(next)await render(...next)
  }
}
async function load(input){
  if(ctx.loading)return
  ctx.loading=true
  report(l('ZIP을 확인하는 중','Checking ZIP'),0)
  const read=await importFiles(input)
  $('#select').hidden=true
  $('#prep').hidden=false
  mode(true)
  const packed={}
  const limited=$('#limited').checked
  const media={}
  const worker=globalThis.EncodeTripo
  const ids=new Set()
  let i=0
  for(const [file,[slot,k,e,shots]] of Object.entries(models)){
    ctx.file=file
    const status=phase=>report(file+'   ·   '+phase,i/5)
    const row=showSlot(slot)
    row.classList.add('active')
    status('TRIPO')
    const src=await read[file]()
    const {data,report:item}=await workerRun(worker,status,{slot,raw:src,label:file})
    if(ids.has(item.node)) throw Error('Repeated Tripo file · '+file)
    ids.add(item.node)
    ctx.reports[file]={...item,shots}
    packed['assets/models/'+slot+'.glb']=data
    // Only the shoot sees original maps. The raw camera pass never enters the web ZIP.
    if(limited && (item.sourceTriangles>720000 || slot==='vito')){
      status('CLOSE-UP')
      const film=await workerRun(worker,x=>status('HD · '+x),{slot,raw:await read[file](),filming:true,label:file})
      if(film.report.original.sha256!==item.original.sha256)throw Error('Source changed · '+file)
      media[slot]=film.data
      ctx.reports[file].photography=film.report.proof
    }else{
      // Re-read only the source actually requested by the shot, so that
      // five uncompressed scans never have to be resident together.
      media[slot]=async()=>{
        const original=await read[file]()
        if(await sha256(original)!==item.original.sha256)throw Error('Source changed · '+file)
        return markNegative(original,item.marks)
      }
      ctx.reports[file].photography={triangles:item.sourceTriangles,originalBIN:true}
    }
    row.querySelector('strong').textContent=size(item.web.bytes)
    row.classList.add('done');row.classList.remove('active')
    ++i
    await pause()
  }
  ctx.file=''
  report(l('촬영 세트에 조명을 배치하는 중','Lighting the counter'),1)
  ctx.files=Object.assign(await loadCore(),packed)
  const screen=$('#screen')
  globalThis.PawnshopRetakes={preview:true,width:WIDTH,height:HEIGHT,screen,read:async(slot,loadModel)=>{
    const selected=media[slot]
    const src=typeof selected==='function'?await selected():selected||ctx.files['assets/models/'+slot+'.glb']
    if(!src)throw Error('No scan for '+slot)
    const model=await loadModel(slot,selected && src.byteLength===src.buffer.byteLength ? src.buffer : src.slice().buffer,{timeout:90000})
    if(!model)throw Error('Cannot decode · '+slot)
    if(media[slot]) {
      const entry=ctx.reports[who(slot)]
      if(!model.getObjectByName(entry.node))throw Error('Identity mismatch · '+slot)
      delete media[slot]
    }
    return model
  }}
  await import('../negative.js')
  const {stage}=globalThis.PawnshopRetakes
  if(!await stage.ready)throw Error('Unable to load set')
  ctx.reports.placement=placement
  ctx.stage=stage
  const {renderer,set}=stage
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',()=>fail(Error(l('GPU 메모리가 부족합니다. 다른 3D 앱을 닫고 새로 시작해 주세요.','GPU memory exhausted. Close other 3D apps and retry.'))))
  $('#prep').hidden=true
  $('#screen').hidden=false
  $('#controls').hidden=false
  $('#editrow').hidden=false
  $('#stats').textContent=WIDTH+' × '+HEIGHT+'    /    24 FPS'
  $('#review').hidden=false
  $('#adjust').hidden=false
  renderer.setSize(WIDTH,HEIGHT,false)
  for(const id of ['safe','telephone','cash','ticket','vito']){
    report(l('미리보기 준비','Preparing preview')+' · '+l(...names[id]),1)
    await frame()
    await render(id,id==='ticket'?.12:.32)
  }
  ctx.ready=true
  ctx.limited=limited
  mode(false)
  const usable=window.VideoEncoder && (await VideoEncoder.isConfigSupported({codec:'avc1.640028',width:WIDTH,height:HEIGHT,framerate:FPS,bitrate:2350000,latencyMode:'realtime',avc:{format:'avc'}})).supported
  if(!usable){
    report(l('미리보기 전용입니다. H.264 촬영에는 컴퓨터용 Chrome이나 Edge가 필요합니다.','Preview only. Use desktop Chrome or Edge to encode H.264.'),1)
    $('#shoot').disabled=true
  }else report(l('5종 로드 완료. 구도를 확인한 뒤 촬영하세요.','All five loaded. Review the framing before filming.'),1)
}
function webp(canvas,w,h,quality=.92) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(canvas,0,0,w,h)
  const data=c.toDataURL('image/webp',quality)
  if(!data.startsWith('data:image/webp'))throw Error('WebP support required')
  return unpack(data.split(',')[1])
}
async function shoot(){
  if(!ctx.ready || ctx.drawing || ctx.filming)return
  ctx.filming=true
  $('#adjust').open=false
  $('#adjust').hidden=true
  globalThis.PawnshopRetakes.preview=false
  mode(true)
  // Return control to the browser before submitting any GPU readback.
  await pause()
  const files=ctx.files
  const {renderer}=ctx.stage
  const config={codec:'avc1.640028',width:WIDTH,height:HEIGHT,framerate:FPS,bitrate:2350000,
    latencyMode:'realtime',avc:{format:'avc'}}
  if(!window.VideoEncoder || !(await VideoEncoder.isConfigSupported(config)).supported)
    throw Error(l('H.264 인코딩이 필요합니다. 컴퓨터용 Chrome이나 Edge에서 열어 주세요.','Open this file in desktop Chrome or Edge with H.264 support.'))
  // Test every required silhouette before spending time on the 1,296
  // frames. These same readings and the placement are saved with the ZIP.
  for(const key of Object.keys(window.takeReadings))delete window.takeReadings[key]
  for(const id of cuts) {
    const p=id==='ticket'?.12:.22
    report(l('구도 확인','Checking subjects')+' · '+l(...names[id]),0)
    // A depth query synchronises the renderer. Paint and process input
    // between takes, even when WebGL is running on a software device.
    await frame()
    try {
      await render(id,p)
      if(!window.takeReadings[id]?.subjects?.length)throw Error('Missing subject · '+id)
    } catch(error) {
      ctx.filming=false
      mode(false)
      globalThis.PawnshopRetakes.preview=true
      $('#adjust').hidden=false
      $('#adjust').open=true
      ctx.cut=id
      ctx.position=p
      await render(id,p)
      report(l('모델이 화면 안에 오도록 조정한 뒤 다시 촬영하세요.','Move the model into view and retry.')+' · '+error.message,0)
      return
    }
  }
  let n=0,lastPaint=performance.now()
  ctx.record={}
  const start=performance.now()
  const reelTarget=new ArrayBufferTarget()
  const reel=new Muxer({target:reelTarget,video:{codec:'avc',width:WIDTH,height:HEIGHT},fastStart:'in-memory'})
  // Keep the delivery clock independent of GPU speed. Every original 1/24 s mark has a frame.
  for(const id of cuts){
    const duration=footage[id],count=duration*FPS
    const target=new ArrayBufferTarget()
    const mux=new Muxer({target,video:{codec:'avc',width:WIDTH,height:HEIGHT},fastStart:'in-memory'})
    let failure,frames=0
    const base=n
    const enc=new VideoEncoder({output:(chunk,meta)=>{
      try{
        mux.addVideoChunk(chunk,meta)
        reel.addVideoChunk(chunk,meta,Math.round(base*1e6/FPS)+chunk.timestamp)
        frames++
      }catch(e){failure=e}
    },error:e=>failure=e})
    enc.configure(config)
    try{
      for(let i=0;i<count;i++){
        if(failure)throw failure
        const src=await window.expose({name:id,duration,t:i/FPS,retakes:ctx.reports})
        if(i===0){
          const poster=webp(src,896,504)
          files['assets/cuts/'+id+'.webp']=poster
          if(id==='telephone')files['assets/night-phone.webp']=webp(src,WIDTH,HEIGHT)
          if(id==='vito')files['assets/night-duel.webp']=webp(src,WIDTH,HEIGHT)
        }
        if(id==='vito'&&i===FPS*2){
          ctx.arrival=webp(src,960,540)
          const tall=document.createElement('canvas')
          tall.width=516;tall.height=900
          tall.getContext('2d').drawImage(src,WIDTH*.363,0,HEIGHT*516/900,HEIGHT,0,0,516,900)
          ctx.tall=webp(tall,516,900)
        }
        const timestamp=Math.round(i*1e6/FPS)
        const v=new VideoFrame(src,{timestamp,duration:Math.round((i+1)*1e6/FPS)-timestamp})
        try{enc.encode(v,{keyFrame:i%FPS===0})}finally{v.close()}
        while(enc.encodeQueueSize>5&&!failure)await pause()
        active(id,i/(count-1))
        ++n
        const minutes=Math.ceil((performance.now()-start)*(total-n)/n/60000)
        const left=n>=48 && minutes>1 ? l('   ·   약 '+minutes+'분 남음','   ·   about '+minutes+' min left') : ''
        report(l(...names[id])+'    ·    '+n+' / '+total+left,n/total)
        if(i%2===0 || performance.now()-lastPaint>60) {
          await frame()
          lastPaint=performance.now()
        }
        if(renderer.getContext().isContextLost())throw Error('WebGL context lost')
      }
      await enc.flush()
      if(failure)throw failure
      if(frames!==count)throw Error('Incomplete take · '+id)
      mux.finalize()
      const data=new Uint8Array(target.buffer)
      files['assets/cuts/'+id+'.mp4']=data
      ctx.record[id]={bytes:data.length,seconds:duration,frames}
    }finally{if(enc.state!=='closed')enc.close()}
  }
  reel.finalize()
  ctx.reel=new Blob([reelTarget.buffer],{type:'video/mp4'})
  report(l('일반광과 UV 배경을 찍는 중','Taking standard and UV plates'),1)
  // Counter plates cover the wider landscape crop on touch screens.
  for(const i of [0,1,2]) for(const uv of [false,true]){
    const canvas=await window.counterPlate({visit:i,uv,placement,width:2304,height:720})
    const shot=webp(canvas,2304,720,.93)
    files['assets/plates/'+i+(uv?'-uv':'')+'.webp']=shot
    await frame()
  }
  renderer.setSize(WIDTH,HEIGHT,false)
  globalThis.PawnshopRetakes.preview=true
  await render('vito',.26)
  const {placement:marks,...models}=ctx.reports
  // A second take with the same five scans may have new lighting, a new
  // grade or new blocking. Key the caches to the actual shots as well.
  const pictures={}
  for(const id of cuts) for(const ext of ['mp4','webp']){
    const name='assets/cuts/'+id+'.'+ext
    pictures[name]=await sha256(files[name])
  }
  for(const name of ['assets/night-phone.webp','assets/night-duel.webp',
    ...Object.keys(files).filter(k=>k.startsWith('assets/plates/')).sort()]){
    pictures[name]=await sha256(files[name])
  }
  pictures['src/arrivals/vito.webp']=await sha256(ctx.arrival)
  pictures['src/arrivals/vito-tall.webp']=await sha256(ctx.tall)
  const stamp=Object.values(models).map(r=>r.original.sha256+r.web.sha256).join('')+
    JSON.stringify([marks,ctx.limited,pictures])
  const version='hd-'+(await sha256(strToU8(stamp))).slice(0,20)
  for(const file of ['assets/game.min.js','index.html','style.css']){
    let text=strFromU8(files[file]).replaceAll('__HD_VERSION__',version)
       .replace('__PN_vito__',b64(ctx.arrival)).replace('__PN_vito-tall__',b64(ctx.tall))
    if (file==='assets/game.min.js') {
      for (const {slot,node} of Object.values(models)) {
        const marker='__PN_NODE_'+slot+'__'
        if (!text.includes(marker) || !/^tripo_node_[a-zA-Z0-9_-]+$/.test(node))throw Error('Check retake identity · '+slot)
        text=text.replaceAll(marker,node)
      }
    }
    if(/__PN_(?:vito|NODE_)|__HD_VERSION__/.test(text))throw Error('Check arrival photos and new models')
    files[file]=strToU8(text)
  }
  ctx.log={version,limited:ctx.limited,models,placement:marks,coverage:window.takeReadings,films:ctx.record,
    pictures,width:WIDTH,height:HEIGHT,fps:FPS,seconds:(performance.now()-start)/1000}
  mode(false)
  ctx.done=true
  $('#review').hidden=true
  $('#out').hidden=false
  report(l('9개 컷 촬영 완료. 저장할 버전을 선택하세요.','Nine takes ready. Choose a ZIP to save.'),1)
}
async function save(offline) {
  if(!ctx.done)return
  mode(true)
  report(l('ZIP을 만드는 중','Packaging'),1)
  await frame()
  const files={...ctx.files}
  const list=[]
  for(const [path,data] of Object.entries(files)){
    const slot=path.match(/^assets\/models\/(\w+)\.glb$/)?.[1]
    if(offline && slot){
      list.push(slot)
      files['assets/offline/'+slot+'.js']=strToU8('document.currentScript.modelBytes="'+b64(data)+'"\n')
    }
  }
  files['assets/offline-models.js']=strToU8('globalThis.PawnshopModels = '+JSON.stringify(list)+'\n')
  const archive=zipSync(Object.fromEntries(Object.entries(files).map(([key,v])=>[key,[v,{level:/\.(js|html|css|txt|svg|webmanifest)$/.test(key)?6:0}]])))
  download(archive,'Pawnshop-Noir-HD'+(offline?'-offline':'-web')+'.zip')
  report(l('저장 요청 완료','Download started')+'   ·   '+size(archive.length),1)
  mode(false)
}
localize()
const drop=$('#upload')
$('#pick').onchange=e=>load(e.target.files).catch(fail)
$('#start').onclick=()=>$('#pick').click()
$('#restart').onclick=()=>location.reload()
window.ondragover=e=>{e.preventDefault();if(!ctx.loading)drop.classList.add('over')}
window.ondragleave=()=>drop.classList.remove('over')
window.ondrop=e=>{e.preventDefault();drop.classList.remove('over');load(e.dataTransfer.files).catch(fail)}
$('#scrub').oninput=e=>render(ctx.cut,+e.target.value).catch(fail)
$('#shoot').onclick=()=>shoot().catch(fail)
$('#still').onclick=()=>ctx.stage.renderer.domElement.toBlob(blob=>download(blob,'noir-'+ctx.cut+'.png'))
$('#web').onclick=()=>save(false).catch(fail)
$('#offline').onclick=()=>save(true).catch(fail)
$('#reel').onclick=()=>download(ctx.reel,'Pawnshop-Noir-HD-9-cuts.mp4')
$('#log').onclick=()=>download(JSON.stringify(ctx.log,null,2),'shot-report.json','application/json')
if(!('VideoEncoder' in window)) report(l('컴퓨터용 Chrome 또는 Edge에서 열어 주세요.','Open in desktop Chrome or Edge.'),0)

import {harness,diagnostics} from './setup.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
// Record the live Game tab and its own audio only. Never attach to an
// existing browser. The original timestamps remain available for review.
const {base,browser,close}=await harness('chromium')
const {VIEW='1280x720',TOUCH,DPR='1',LOT='camera',LOCALE='ko-KR'}=process.env
const [width,height]=VIEW.split('x').map(Number)
const out=process.env.CAPTURE || 'test-results/walkthrough'
await mkdir(out,{recursive:true})
const page=await browser.newPage({viewport:{width,height},screen:{width,height},locale:LOCALE,isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:+DPR})
page.setDefaultTimeout(750000)
const diag=diagnostics(page)
const tape=await film(page,out+'/raw')
const start=Date.now()
const log=(...x)=>console.log(Math.round((Date.now()-start)*.01)/10,...x)
const requests=[]
let rolling=false
page.on('request',r=>requests.push([Math.round(Date.now()-start),r.url().slice(base.length,base.length+90)]))
page.on('pageerror',err=>log('pageerror',err.message,err.stack?.slice(0,200)))
page.on('console',m=>log(m.text().slice(0,220)))
const press=async action=>{
 const b=page.locator('[data-action="'+action+'"]:visible').first()
 await (TOUCH?b.tap():b.click())
 log(action)
}
const snap=async k=>{
 await page.screenshot({path:out+'/'+k+'.png',timeout:90000})
 log(k)
}
const wait=t=>page.waitForTimeout(t)
async function clear(){
 await page.waitForFunction(()=> !pawnshop.voice.cut.active && !pawnshop.counter.director.move && !pawnshop.hud.busy && !pawnshop.counter.handling)
}
try {
 await page.goto(base+'?trace=live&lots='+LOT+',jewel_box,chalice')
 await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
 await page.evaluate(()=>{
  const {counter:c,voice}=pawnshop, v=c.venue,d=c.director
  window.filmTrace={initial:{w:v.canvas.width,h:v.canvas.height,far:v.canvas.dataset.background,actor:v.actorLog,lot:c.itemLog,boot:c.titleAt,guard:d.protect,studio:v.timing},audio:[],frames:[]}
  let previous,lastTag
  const movie=()=>{
   const phase=pawnshop.session.phase, stamp=[v.meter.frames,c.renderer.info.render.frame,phase,d.name,voice.cut.part?.i,voice.current?.id,d.move?.time]
   if(previous!==stamp.join('/')){
     previous=stamp.join('/')
     const tag=[phase,voice.current?.id,voice.segment?.i,d.name].join('/')
     if(tag!==lastTag){console.info(tag,Math.round(performance.now()),Math.round(d.time*100),d.protect);lastTag=tag}
     const s=d.state
     filmTrace.frames.push({n:filmTrace.frames.length,ms:performance.now(),audioTime:window.mixClock?.currentTime,phase,cut:voice.cut.active,take:voice.current?.id||null,
       shot:d.name,time:d.time,motion:d.move?.time,questions:pawnshop.hud.game.style.getPropertyValue("--questions")||undefined,beat:voice.cut.part?.i,subtitle:voice.cut.line?.lastElementChild?.textContent,
       view:s.view,guest:s.guest,door:s.door,hero:s.hero||0,light:s.uv||0,zoom:c.zoom,turn:c.pivot.rotation.toArray().slice(0,3),
       venue:stamp[0],item:stamp[1],live:c.ready,prepared:c.warmedAt,tri:v.meter.triangles,
       visible:c.focus.visible,cast:v.cast.visible,exposure:v.renderer.toneMappingExposure,
       assets:[v.renderer.info.memory.textures,c.renderer.info.memory.textures,v.renderer.info.programs.length,c.renderer.info.programs.length]})
   }
   requestAnimationFrame(movie)
  }
  movie()
  const a=voice.player
  for(const ev of ['playing','timeupdate','ended','pause','error','waiting','stalled'])a.addEventListener(ev,()=>{
    const p=voice.segment
    filmTrace.audio.push({ev,ms:performance.now(),id:a.dataset.take,t:a.currentTime,subtitle:voice.cut.line?.lastElementChild?.textContent,
      phrase:p?.i,from:p?.from,to:p?.to,duration:a.duration,bounded:!!voice.url})
  })
 })
 log('boot')
 await wait(530)
 await snap('a-title')
 await tape.begin();rolling=true
 await wait(770)
 await press('start')
 await clear()
 await wait(900)
 await press('approach')
 await clear()
 await wait(1000)
 await press('present')
 await page.waitForFunction(()=>pawnshop.session.phase==='inspect'&&!pawnshop.voice.cut.active)
 log('inspecting')
 await wait(550)
 await snap('b-ready')
 const x=Math.round(width*.51),y=Math.round(height*.467)
 if(!TOUCH){
  await page.mouse.move(x,y)
  await page.mouse.wheel(0,-425)
  await wait(1100)
  await snap('c-inspect')
  await page.mouse.down()
  for(const [dx,dy] of [[.014,.019],[.032,.06],[.049,.069],[.081,.104],[.09,.123],[.065,.086],[.036,.05],[.014,.014],[0,0]]){
   await page.mouse.move(x+dx*width,y+dy*height)
   await wait(156)
  }
  await page.mouse.up()
  await wait(600)
 } else {
  const cd=await page.context().newCDPSession(page)
  const touch=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  await touch('touchStart',[[x-63,y],[x+63,y]])
  await touch('touchMove',[[x-84,y],[x+84,y]])
  await touch('touchMove',[[x-105,y],[x+105,y]])
  await touch('touchEnd',[])
  await wait(1200)
  await snap('c-inspect')
  await touch('touchStart',[[x,y]])
  for(const [dx,dy] of [[10,12],[20,22],[38,36],[68,47],[51,29],[27,14],[6,3],[0,0]]){
   await touch('touchMove',[[x+dx,y+dy]])
   await wait(170)
  }
  await touch('touchEnd',[])
 }
 await press('flip')
 await wait(1550)
 await press('uv')
 await wait(2150)
 await snap('d-uv')
 await wait(850)
}finally{
 try{
   if(rolling)await tape.end()
   const data=await page.evaluate(()=>({...window.filmTrace,phase:pawnshop.session.phase}))
   Object.assign(data,{requests,errors:diag.errors,warnings:[...diag.warnings]})
   await writeFile(out+'/trace.json',JSON.stringify(data))
   log('events',data.frames?.length,data.audio?.filter(x=>x.ev==='playing').map(x=>x.id),'phase',data.phase,diag.errors.length,diag.warnings.size)
   if(rolling)assert.equal(data.phase,'inspect')
   assert(!requests.some(([ms,path])=>/\.(?:mp4|webm)/.test(path)))
   assert(!diag.errors.length)
   const first=data.frames.find(f=>f.take)
   const moving=data.frames.filter(f=>f.phase!=='inspect')
   assert.ok(first&&moving.some(f=>f.door>.98))
   assert.ok(moving.some(f=>f.hero>.96))
   assert.ok(moving.every(f=>f.live && f.prepared<=f.ms))
   assert.equal(new Set(moving.map(f=>f.assets.join('/'))).size,1)
 } finally{await close()}
}

async function film(page, folder) {
  const saves = [], stamps = [], errors = []
  await mkdir(folder,{recursive:true})
  await page.addInitScript(()=>{
    const join = AudioNode.prototype.connect
    AudioNode.prototype.connect = function(...args) {
      const v=join.apply(this,args)
      const context=this.context
      if (args[0]!==context.destination || window.recorder) return v
      // Tap the original ambience bus before any cross-context resampling or
      // recording. An Opus timestamp gap in a busy VM need not mean silence
      // in the game. This worklet has no outputs and never modifies the bus.
      window.mixClock=context
      window.mixActivity={samples:[],rate:context.sampleRate,errors:[]}
      if(context.audioWorklet) {
        const program=`class Evidence extends AudioWorkletProcessor{
          constructor(){super();this.count=0;this.peak=0}
          process(inputs){
            const channel=inputs[0][0]
            if(channel){
              for(let i=0;i<channel.length;i++)this.peak=Math.max(this.peak,Math.abs(channel[i]))
            }
            this.count+=128
            if(this.count>=sampleRate*.1){
              this.port.postMessage([currentFrame+128,this.peak])
              this.peak=0
              this.count=0
            }
            return true
          }
        }
        registerProcessor("noir-ambience",Evidence)`
        const blob=URL.createObjectURL(new Blob([program],{type:'text/javascript'}))
        context.audioWorklet.addModule(blob).then(()=>{
          const listener=window.mixAudit=new AudioWorkletNode(context,'noir-ambience',{numberOfInputs:1,numberOfOutputs:0})
          listener.port.onmessage=e=>mixActivity.samples.push(e.data)
          join.call(this,listener)
        }).catch(e=>mixActivity.errors.push(e.message)).finally(()=>URL.revokeObjectURL(blob))
      }
      // Record the music bus and English voice using one independent clock.
      const live=new AudioContext()
      const stream=live.createMediaStreamDestination()
      const music=context.createMediaStreamDestination()
      join.call(this,music)
      const counter=live.createMediaStreamSource(music.stream)
      join.call(counter,stream)
      const actors=new Map()
      function tap(element) {
        if (actors.has(element)) return
        const input=live.createMediaElementSource(element)
        join.call(input,live.destination)
        join.call(input,stream)
        actors.set(element,input)
      }
      tap(document.querySelector('#voice'))
      live.resume()
      const recorder=window.recorder=new MediaRecorder(stream.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000})
      const data=[]
      recorder.addEventListener('dataavailable',ev=>data.push(ev.data))
      window.soundFilm=new Promise(done=>recorder.addEventListener('stop',async()=>{
        const blob=new Blob(data,{type:recorder.mimeType})
        const reader=new FileReader()
        reader.onload=()=>done(reader.result.split(',')[1])
        reader.readAsDataURL(blob)
      },{once:true}))
      window.beginTime=(performance.timeOrigin+performance.now())/1000
      window.nodes=[live,actors,stream,counter,music]
      recorder.start(500)
      return v
    }
  })
  const cdp=await page.context().newCDPSession(page)
  cdp.on('Page.screencastFrame',({data,sessionId,metadata})=>{
    const id=stamps.length
    stamps.push(metadata.timestamp)
    cdp.send('Page.screencastFrameAck',{ sessionId }).catch(e=>errors.push(e.message))
    saves.push(writeFile(folder+'/'+id+'.jpg',Buffer.from(data,'base64')))
  })
  return {
    begin:()=>cdp.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:2560,maxHeight:1440,everyNthFrame:1}),
    end:async()=>{
      await cdp.send('Page.stopScreencast')
      const audio=await page.evaluate(async()=>{
        const end=(performance.timeOrigin+performance.now())/1000
        window.recorder.stop()
        return {origin:performance.timeOrigin/1000,start:window.beginTime,end,media:await window.soundFilm,
          mixClock:window.mixClock.currentTime,mixActivity:window.mixActivity}
      })
      await Promise.all(saves)
      const {origin,start,end}=audio
      await writeFile(folder+'/live.webm',Buffer.from(audio.media,'base64'))
      await writeFile(folder+'/mix.json',JSON.stringify({clock:audio.mixClock,...audio.mixActivity}))
      await writeFile(folder+'/timing.json',JSON.stringify({stamps,origin,start,end,errors},null,2))
      console.log('Raw page recording',stamps.length,'frames over',(end-stamps[0]).toFixed(3),'s','recording error count',errors.length)
    }
  }
}

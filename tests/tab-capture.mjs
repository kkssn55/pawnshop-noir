// Capture only a freshly launched local Playwright game and its own output.
import {writeFile,mkdir} from 'node:fs/promises'

export function observeTakes() {
  const {counter:c,voice}=pawnshop, v=c.venue,d=c.director
  window.filmTrace={initial:{w:v.canvas.width,h:v.canvas.height,far:v.canvas.dataset.background,actor:v.actorLog,lot:c.itemLog,boot:c.titleAt,guard:d.protect,studio:v.timing},audio:[],frames:[]}
  const gl=v.renderer.getContext()
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  filmTrace.initial.renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
  filmTrace.initial.voiced=voice.audible
  filmTrace.fallbacks=[]
  const unvoiced=voice.unvoiced
  voice.unvoiced=function(...args) {
    const {player,segment}=this
    filmTrace.fallbacks.push({at:performance.now(),id:this.current?.id,i:segment?.i,
      t:player.currentTime,paused:player.paused,ended:player.ended,error:player.error?.code,
      done:segment?.done,buffering:this.buffering,ready:player.readyState})
    return unvoiced.apply(this,args)
  }
  // Check the live run as well as fixed stepping. The latter can hide
  // a late resource if the decoder happens to have extra wall-clock time.
  filmTrace.uploads=[]
  for(const [pass,renderer] of [['venue',v.renderer],['lot',c.renderer]]) {
    const gl=renderer.getContext()
    for(const name of ['texStorage2D','texImage2D','texSubImage2D','compressedTexImage2D',
        'compressedTexSubImage2D','generateMipmap','compileShader','linkProgram','bufferData']) {
      const draw=gl[name]
      gl[name]=function(...args) {
        filmTrace.uploads.push({ms:performance.now(),pass,name,take:voice.current?.id,
          phase:pawnshop.session.phase,index:pawnshop.session.index,shot:d.name})
        return draw.apply(this,args)
      }
    }
  }
  let previous,lastTag
  const movie=()=>{
   const phase=pawnshop.session.phase, stamp=[pawnshop.session.index,v.meter.frames,c.renderer.info.render.frame,phase,d.name,voice.cut.part?.i,voice.current?.id,d.move?.time]
   if(previous!==stamp.join('/')){
     previous=stamp.join('/')
     const tag=[phase,voice.current?.id,voice.segment?.i,d.name].join('/')
     if(tag!==lastTag){console.info(tag,Math.round(performance.now()),Math.round(d.time*100),d.protect);lastTag=tag}
     const s=d.state
     filmTrace.frames.push({n:filmTrace.frames.length,ms:performance.now(),audioTime:window.mixClock?.currentTime,phase,cut:voice.cut.active,take:voice.current?.id||null,
       shot:d.name,time:d.time,index:pawnshop.session.index,actor:c.venue.subject?.id,lot:c.subject?.id,loaded:c.venue.visit,motion:d.move?.time,
       questions:pawnshop.hud.game.style.getPropertyValue("--questions")||undefined,
       outgoing:pawnshop.hud.game.style.getPropertyValue("--outgoing")||undefined,
       beat:voice.cut.part?.i,subtitle:voice.cut.line?.lastElementChild?.textContent,
       view:s.view,guest:s.guest,door:s.door,hero:s.hero||0,light:s.uv||0,zoom:c.zoom,turn:c.pivot.rotation.toArray().slice(0,3),
       lens:{outside:s.outside,stride:s.stride||0,dusk:s.dusk||0,nod:s.nod||0,lift:s.lift,turn:s.turn||0,pulse:s.pulse||0,weather:v.weather||0},
       handling:phase==='inspect'?{down:pawnshop.inspection.pointers.size,occupied:pawnshop.inspection.occupied,
         first:!!pawnshop.firstExposure,waitingForSurface:!!c.exposing,
         time:pawnshop.session.patience,wait:c.reaction?.kind,age:c.reaction?.time,macro:c.macro}:undefined,
       venue:stamp[1],item:stamp[2],live:c.ready,prepared:c.warmedAt,tri:v.meter.triangles,
       visible:c.focus.visible,cast:v.cast.visible,exposure:v.renderer.toneMappingExposure,
       assets:[v.renderer.info.memory.textures,c.renderer.info.memory.textures,v.renderer.info.programs.length,c.renderer.info.programs.length]})
   }
   requestAnimationFrame(movie)
  }
  movie()
  const a=voice.player
  for(const ev of ['playing','timeupdate','ended','pause','error','waiting','stalled','seeking','seeked'])a.addEventListener(ev,()=>{
    const p=voice.segment
    filmTrace.audio.push({ev,ms:performance.now(),id:a.dataset.take,t:a.currentTime,subtitle:voice.cut.line?.lastElementChild?.textContent,
      ready:a.readyState,ended:a.ended,paused:a.paused,buffering:voice.buffering,done:p?.done,phrase:p?.i,from:p?.from,to:p?.to,duration:a.duration,bounded:!!voice.url})
  })
 }

export async function film(page, folder) {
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

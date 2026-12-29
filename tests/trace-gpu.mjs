// Diagnostics on the existing WebGL contexts. Do not read pixels or
// drain the pipeline here. An idle dispatch can still cost GPU time later.
export function traceTransfers() {
  const events=[]
  window.slotTiming=events
  let began
  const view=()=>document.querySelector('#game')?.dataset.phase
  const tag=()=>document.querySelector('#frame-check.running p')?.textContent
  window.addEventListener('DOMContentLoaded',()=>{
    const game=document.querySelector('#game')
    if(!game)return
    new MutationObserver(()=>{
      if(view()==='inspect'&&!began){
        began=performance.now()
        events.push({kind:'inspect',time:began})
        if(!document.querySelector('#frame-check'))return
        const poses=window.poseTiming=[]
        const sample=()=>{
          const game=window.pawnshop, c=game?.counter
          if(!c || view()!=='inspect')return
          const {timing,error}=c.next||{}
          poses.push({at:performance.now()-began,wait:c.reaction?.kind,
            impatient:game.waitShown,idle:game.session.idle,patience:game.session.patience,
            room:c.venue.meter.frames,item:c.renderer.info.render.frame,tool:c.uv,
            motion:c.inMotion,step:tag(),next:{...timing,error:error?.message}})
          if(!document.querySelector('#frame-check[data-complete]'))requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      }
    }).observe(game,{attributes:true,attributeFilter:['data-phase']})
  })
  if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    new PerformanceObserver(list=>{
      if(began)for(const entry of list.getEntries())
        events.push({kind:'task',time:entry.startTime,ms:entry.duration,label:tag()})
    }).observe({entryTypes:['longtask']})
  }
  const gl=WebGL2RenderingContext.prototype
  for(const event of ['bufferData','texStorage2D','texImage2D','compressedTexImage2D',
                    'texSubImage2D','compressedTexSubImage2D','generateMipmap','linkProgram']){
    const fn=gl[event]
    gl[event]=function(...args){
      if(!began)return fn.apply(this,args)
      const time=performance.now()
      const out=fn.apply(this,args)
      const ms=performance.now()-time, source=args.at(-1)
      const bytes=event==='bufferData'?args[1]?.byteLength??Number(args[1]):source?.byteLength
      const size=event==='texStorage2D'?args.slice(3,5):
        event==='texSubImage2D' || event==='compressedTexSubImage2D'?args.slice(4,6):null
      events.push({kind:event,context:this.canvas.id,time,ms,bytes,size,label:tag()})
      return out
    }
  }
}

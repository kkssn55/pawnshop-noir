import { traffic } from '../scene/traffic.js'

// Opt-in, local field test. No device ID, network report or saved results.
// Identical inspection code and camera as normal play. Drive two known
// motions so a tap rate, screen refresh counter or idle screen can't stand
// in for the number of distinct 3D frames submitted by the game.
const round = n => Math.round(n*10)/10
const nextFrame = () => new Promise(resolve => requestAnimationFrame(()=>resolve(performance.now())))
const click = key => document.querySelector('[data-action="'+key+'"]:not([hidden])')?.click()

// A full tour includes every voice cue and the walk across the shop. On a
// software driver this can take longer than the short inspection run. A
// live submission is progress, even if the frame itself was late. Preserve
// its entire duration in the report. Still bound a genuinely stuck run.
export function entranceTimedOut(tour, elapsed, idle) {
  return tour ? idle > 45000 || elapsed > 900000 : elapsed > 420000
}

// An animation callback can run while the previous 3D pose is still on
// screen. Report actual submissions, including a near-only handoff. Keep
// the separate event-loop timing in the download for diagnosing stalls.
export function entryTiming(scene, rafGap) {
  if (!scene.length) return null
  const elapsed=scene.at(-1).time
  const worst=scene.reduce((peak,frame)=>frame.delta>peak.delta?frame:peak)
  const frequency=value=>Math.round(value*1000)/1000
  return {
    frames:scene.length,elapsed,
    roomFrames:scene.filter(f=>f.draws>0).length,
    nearFrames:scene.filter(f=>f.nearDraws>0).length,
    nearOnly:scene.filter(f=>!f.draws).length,
    average:frequency(scene.length*1000/elapsed),
    low:frequency(1000/worst.delta),
    longestMs:worst.delta,longestShot:worst.shot,longestAtMs:worst.time,
    longestCallbackMs:round(rafGap),
    over100:scene.filter(f=>f.delta>100).length
  }
}

export function fieldTest(game) {
  const {hud,display,inspection,counter} = game
  const pick = hud.pick
  const ready = () => counter.ready && counter.itemLog?.triangles>0 && counter.venue.actorLog?.triangles>0
  // This entry point only runs in the opt-in ?fps=1 lab. Set the size
  // before the first model arrives so initialisation is part of the test.
  const compare=new URL(location.href)
  const tour=compare.searchParams.get('tour')==='1'
  const reference=compare.searchParams.get('room')==='full'
  const room=counter.venue.composite
  if(reference) {
    room.reference=true
    room.resize()
    compare.searchParams.delete('room')
  } else compare.searchParams.set('room','full')
  const result={roomScale:reference?1:.5,passes:[],transitions:[]}
  const panel = document.createElement('section')
  panel.id = 'frame-check'
  const url = new URL(location.href)
  for (const key of ['fps','tour','lot','room'])url.searchParams.delete(key)
  const title = pick('기기 프레임 측정','Device frame check')
  panel.innerHTML = `<div><h2>${title} · ${pick('배경','Room')} ${result.roomScale}×</h2>
    <p>${pick('장면 준비 후 일반 조명과 UV에서 감정 물건을 자동 회전합니다. 가로 화면을 유지하세요.',
      'Keep the device landscape while the shop loads and the lot spins under the lamp and UV.')}</p>
    <button class="primary">${pick('측정 시작','Start measurement')}</button>
    <button>${pick('게임으로','Play normally')}</button></div>`
  hud.game.append(panel)
  const [start,back] = panel.querySelectorAll('button')
  back.onclick = () => location.replace(url.href)
  const note = panel.querySelector('p')
  const finish = message => {
    game.voice.stop()
    game.sound.pause(true)
    game.checkComplete = true
    panel.classList.remove('running')
    start.hidden = false
    start.textContent = pick('다시 측정','Run again')
    start.onclick = () => location.reload()
    note.textContent = message
    if(result.passes.length===2) {
      const link=document.createElement('a')
      link.textContent=pick('측정 기록 저장','Save measurements')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}))
      link.download=reference?'pawnshop-webgl-1x.json':'pawnshop-webgl.json'
      const other=document.createElement('a')
      other.href=compare.href
      other.dataset.compare='room'
      other.textContent=reference?pick('배경 0.5배로 측정','Test at 0.5× room size'):
        pick('배경 1배로 측정','Test at 1× room size')
      panel.firstElementChild.append(link,other)
    }
    panel.dataset.complete = 'true'
  }
  start.onclick = async () => {
    start.hidden = true
    panel.classList.add('running')
    note.textContent = pick('장면 준비 중','Preparing the scene')
    const interrupted = pick('화면이 바뀌어 측정을 중단했습니다. 가로로 다시 시도하세요.',
      'Measurement interrupted. Retry in landscape with this tab in view.')
    let changed = false
    const stop = () => { if (display.blocked || document.hidden) changed = true }
    const watch = new MutationObserver(stop)
    watch.observe(hud.game,{attributes:true,attributeFilter:['inert']})
    document.addEventListener('visibilitychange',stop)
    const step = async () => {
      const stamp = await nextFrame()
      if (changed || display.blocked || document.hidden || game.graphics.paused) throw Error(interrupted)
      return stamp
    }
    try {
      const requested=performance.now()
      while(!ready() || hud.busy || !counter.titleAt) {
        const time=await step()
        if (time-requested>6000 && !note.dataset.wait)note.dataset.wait='true'
        if (time-requested>360000)throw Error(pick('모델 불러오기 시간 초과','Scene load timed out.'))
        note.textContent=pick('장면 준비 중 ','Preparing the scene ')+Math.floor((time-requested)*.001)+' s'
      }
      const field=counter.venue.canvas.dataset
      Object.assign(result,{model:counter.current.model,titleMs:round(counter.titleAt),
        foreground:field.foreground,background:field.background,devicePixelRatio,
        studio:counter.venue.timing,visit:counter.timings[0],
        item:counter.itemLog,actor:counter.venue.actorLog,releasedBytes:counter.staging,
        viewport:[innerWidth,innerHeight],mode:display.mode,tour,initialTransfers:traffic?.summary()})
      const begin=performance.now()
      let previous=begin,max=0,priorFrames=counter.venue.meter.frames,priorPaint=begin
      // During handoff the room arrives first. Count a frame when the
      // visible lot alone moves too. Rendering both surfaces on one tick
      // is still just one sample. Keep counts separate in the export.
      let priorNear=counter.renderer.info.render.frame
      note.textContent=pick('도입부 측정','Measuring entrance')
      const arrived=()=>game.session.phase==='inspect' && !game.voice.cut.active
      click('start')
      while (!arrived()) {
        const stamp = await step()
        max = Math.max(max,stamp-previous)
        previous = stamp
        const frames=counter.venue.meter.frames
        const near=counter.renderer.info.render.frame
        const nearDraws=counter.focus.visible?near-priorNear:0
        priorNear=near
        if(frames!==priorFrames || nearDraws>0){
          const d=counter.director
          result.transitions.push({time:round(stamp-begin),delta:round(stamp-priorPaint),
            shot:counter.handling||(!d.running && game.session.phase==='inspect')?'handoff':d.name,take:d.running?d.line:null,
            draws:frames-priorFrames,nearDraws,
            triangles:frames!==priorFrames?counter.venue.meter.triangles:0,
            lotTriangles:nearDraws?counter.renderer.info.render.triangles:0,
            lift:round(counter.lift*1000)/1000,
            view:d.state.view.map(n=>Number(n.toFixed(5))),
            visitor:d.state.guest.map(n=>Number(n.toFixed(5))),
            door:d.state.door,exposure:counter.venue.renderer.toneMappingExposure,
            textures:[counter.venue.renderer.info.memory.textures,counter.renderer.info.memory.textures],
            programs:[counter.venue.renderer.info.programs.length,counter.renderer.info.programs.length]})
          priorFrames=frames
          priorPaint=stamp
        }
        if (arrived()) break
        if (entranceTimedOut(tour,stamp-begin,stamp-priorPaint))
          throw Error(pick('시작 장면 시간 초과','Entrance timed out.'))
        if (game.voice.cut.active) {
          if(!tour)click('skip-cut')
        } else if (!hud.busy && !counter.director.move && game.session.phase==='intro') {
          click(game.session.question===null?'approach':'present')
        }
      }
      result.entryMs=round(performance.now()-begin)
      // Count only distinct submitted poses. A GPU fence at the end of
      // each sweep measures outstanding work without stalling the render loop.
      const entry=result.entrance=entryTiming(result.transitions,max)
      if (!entry) throw Error(pick('도입부에서 그린 화면을 찾지 못했습니다.','No entrance frames observed.'))
      const sweep = async label => {
        note.textContent = label
        const settle = await step()
        while (await step()-settle < 1100) {}
        const begin = await step(), gaps = []
        let last = begin, previousTime = begin, t = begin
        const draw = counter.renderer.info.render
        let previous = draw.frame
        while (t-begin < 5200) {
          // Match the drag's immediate pose update and its release path.
          const sec = (t-begin)/1000
          inspection.rotate((t-last)*.00174, .47*Math.sin(sec*3)-inspection.target[0])
          inspection.angles = [...inspection.target]
          inspection.settle = 1
          last = t
          t = await step()
          if (previous !== draw.frame) {
            gaps.push(t-previousTime)
            previousTime = t
            previous = draw.frame
          }
        }
        const n = gaps.length
        if (!n) throw Error(pick('회전 프레임을 확인할 수 없습니다.','No frames observed.'))
        const sample={label,frames:n,ms:round(t-begin),frameMs:gaps.map(round)}
        gaps.sort((a,b)=>a-b)
        sample.fps=round(n*1000/(t-begin))
        sample.low=round(1000/gaps.at(-1))
        sample.p95=round(gaps[Math.ceil(.95*n)-1])
        const gl=counter.renderer.getContext()
        const fence=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        if (fence) {
          try {
            gl.flush()
            let status=gl.TIMEOUT_EXPIRED
            while(status===gl.TIMEOUT_EXPIRED && performance.now()-t<6000) {
              await step()
              status=gl.clientWaitSync(fence,0,0)
            }
            const elapsed=performance.now()-begin
            if(status===gl.ALREADY_SIGNALED || status===gl.CONDITION_SATISFIED) {
              sample.finalFenceMs=round(elapsed-(t-begin))
              sample.throughFenceFps=round(n*1000/elapsed)
            }
          } finally {gl.deleteSync(fence)}
        }
        result.passes.push(sample)
        return label+'   '+sample.fps+' FPS   ·   '+pick('최저 ','min ')+sample.low+'   ·   P95 '+sample.p95+' ms'
      }
      const lamp = await sweep(pick('일반 조명','Lamp'))
      click('uv')
      if (!game.uv) throw Error(pick('UV 전환에 실패했습니다.','UV switch failed.'))
      const uv = await sweep('UV')
      finish([lamp,uv,
        pick('도입부 ','Entry ')+entry.average+' FPS   ·   '+pick('최저 ','min ')+entry.low,
        pick('타이틀 ','Title ')+result.titleMs+' ms · '+
        pick('3D 제출 최장 간격 ','Longest 3D gap ')+entry.longestMs+' ms',
        pick('전경 ','Front ')+field.foreground+'   ·   '+pick('배경 ','Room ')+field.background+'   ·   '+display.mode].join('\n'))
    } catch(error) {
      finish(error.message)
    } finally {
      watch.disconnect()
      document.removeEventListener('visibilitychange',stop)
    }
  }
}

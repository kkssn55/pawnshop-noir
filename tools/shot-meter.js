// A repeatable A/B test for a Tripo export. Render the same three camera
// moves in the same viewport. Count only completed WebGL frames, including
// the cost of the compositor's scheduling interval. No pixel readback.
import board from './storyboard.json' with { type:'json' }

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function sample(renderer,reels,width,signal,progress) {
  const gl=renderer.getContext()
  const check=()=>{
    if(signal.aborted) throw new DOMException('Stopped','AbortError')
    if(gl.isContextLost()) throw Error('Lost context')
  }
  const draw=async t=>{
    check()
    renderer.info.reset()
    reels.draw(t,false)
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!sync) throw Error('No fence')
    gl.flush()
    try {
      let state
      do {
        await nextFrame()
        check()
        state=gl.clientWaitSync(sync,0,0)
      } while(state===gl.TIMEOUT_EXPIRED)
      if(state===gl.WAIT_FAILED) throw Error('Wait failed')
    } finally {
      gl.deleteSync(sync)
    }
  }
  const auto=renderer.info.autoReset
  const rows=[]
  try {
    renderer.info.autoReset=false
    renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=true
    if(width===640) reels.reduceDetail()
    else reels.fullDetail()
    renderer.setSize(width,width*9/16,false)
    for(const [time] of board[reels.id]) {
      progress(rows.length,time)
      // A single static cost sample at exactly the reference time. Skip
      // compilation and allocation here when timing the moving camera.
      await draw(time)
      const {triangles,calls}=renderer.info.render
      const start=performance.now()
      let count=0,ms=0
      while(ms<2000) {
        await draw(time-1+ms*.001)
        count++
        ms=performance.now()-start
      }
      rows.push({time,triangles,calls,count,ms,completedPerSecond:1000*count/ms})
    }
    return rows
  } finally {
    renderer.info.autoReset=auto
    renderer.info.reset()
    reels.fullDetail()
  }
}

export function shotMeter(l,start) {
  const panel=document.querySelector('#meter')
  const el=key=>panel.querySelector(key)
  const size=el('select'),run=el('#run'),save=el('#report')
  const reports=new Map()
  let stop,id
  const key=()=>id+'-'+size.value
  const phase=()=>stop!=null
  // Keep baseline measurements per reel and resolution. Never attribute
  // stale results to a different file just because its name is the same.
  function invalidate() {
    for(const report of reports.values()) delete report.replacement
    el('[role=status]').textContent=''
  }
  function update(current,visible,working) {
    if(current!==id) el('[role=status]').textContent=''
    id=current
    panel.hidden=!visible
    size.disabled=working
    run.disabled=working && !phase()
    el('summary').textContent=l('이 기기에서 모델 성능 비교','Compare model performance on this device')
    el('p').textContent=l('선택한 장면의 세 구간을 2초씩 그립니다. 배포본을 측정한 뒤 GLB를 교체하고 같은 설정으로 다시 측정하세요. 화면 전환 시 취소됩니다.',
      'Three two-second camera moves. Test the shipped scene, swap a GLB and repeat at the same setting. Leaving the tab cancels the test.')
    size.setAttribute('aria-label',l('측정할 화질','Test resolution'))
    size.options[0].textContent=l('경량','Reduced')+' · 640 × 360'
    size.options[1].textContent=l('원본 메시','Full mesh')+' · 1280 × 720'
    run.textContent=phase()?l('취소','Cancel'):l('측정 시작','Run test')
    save.textContent=l('결과 저장','Save results')+' ↓'
    drawTable()
  }
  function drawTable() {
    const report=reports.get(key())
    const result=el('#measurements')
    result.replaceChildren()
    save.hidden=!report?.shipped && !report?.replacement
    save.disabled=phase()
    if(save.hidden) return
    const labels=[l('배포','Shipped'),l('교체','New GLB')]
    const table=document.createElement('table')
    const title=document.querySelector('nav [aria-pressed=true] span').textContent
    const models=report.replacement?.models.map(x=>x.slot+'.glb') || []
    table.createCaption().textContent=[title,report.width+' × '+report.height,...models].join(' · ')
    const head=table.createTHead().insertRow()
    for(const name of [l('시점','Time'),l('모델','Model'),l('완료/초','Frames/s'),l('삼각형','Triangles'),l('호출','Calls')]){
      const th=document.createElement('th')
      th.textContent=name
      head.append(th)
    }
    const body=table.createTBody()
    for(let i=0;i<3;i++) {
      for(const [j,data] of [report.shipped,report.replacement].entries()) {
        if(!data) continue
        const {time,triangles,calls,completedPerSecond}=data.rows[i]
        const row=body.insertRow()
        if(j) row.className='new'
        for(const value of [time.toFixed(2),labels[j],completedPerSecond.toFixed(1),triangles.toLocaleString('en-US'),calls]){
          row.insertCell().textContent=value
        }
      }
    }
    const note=document.createElement('p')
    note.textContent=l('완료/초는 브라우저에서 WebGL 작업 완료를 확인한 횟수입니다. 삼각형과 그리기 호출은 각 기준 시점의 그림자와 화면 효과를 포함합니다. 게임에서는 해상도와 모델 정밀도가 자동으로 바뀝니다.',
      'Frames/s counts WebGL completions in this tab. Triangles and draw calls include shadows and screen effects at the reference instant. During play, the game adapts resolution and mesh detail.')
    result.append(table,note)
  }
  const cancel=()=>stop?.abort()
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  document.addEventListener('keydown',e=>{
    if(!phase()) return
    if(e.key==='Escape') cancel()
    if(/^[1-4]$|^Arrow(Left|Right)$/.test(e.key))e.stopImmediatePropagation()
  },true)
  size.onchange=()=>{el('[role=status]').textContent='';drawTable()}
  save.onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(reports.get(key()),null,2)],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url
    a.download='pawnshop-'+key()+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
  }
  run.onclick=async()=>{
    if(phase()) return cancel()
    const status=el('[role=status]')
    const width=Number(size.value)
    stop=new AbortController()
    const progress=(i,t)=>{
      status.textContent=l('측정 중','Testing')+' · '+(i+1)+' / 3 · '+t.toFixed(2)+'s'
    }
    let complete=false
    try {
      await start(async(renderer,reels,models)=>{
        const rows=await sample(renderer,reels,width,stop.signal,progress)
        const report=reports.get(key()) || {scene:id,width,height:width*9/16}
        report[models.length?'replacement':'shipped']={models,rows}
        reports.set(key(),report)
        status.textContent=l('측정 완료','Test complete')
        complete=true
      })
    } catch(error) {
      status.textContent=error.name==='AbortError' ? l('측정 취소','Cancelled') :
        l('WebGL 상태를 확인하세요.','Check WebGL availability.')
    } finally {
      stop=null
      update(id,true,false)
      if (complete && panel.open) panel.scrollIntoView({block:'nearest'})
    }
  }
  return {update,invalidate}
}

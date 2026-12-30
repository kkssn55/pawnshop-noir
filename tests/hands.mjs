// Browser-level gesture checks for the existing night walkthrough.
// The known normals tell a tester which way to rotate. Pointers still
// have to travel through the live GLB, UV hit area and receipt controls.
import assert from 'node:assert/strict'

export async function openHands(page,{width,height,mobile,engine}) {
  const cdp=mobile && await page.context().newCDPSession(page)
  if(mobile)assert.equal(engine,'chromium')
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:points.map(([x,y],id)=>({x,y,id}))
  })
  const cx=Math.round(width*.514), cy=Math.round(height*.46)
  const record={touch:!!mobile,lot:[],turns:[],scale:[],rubbings:0}
  await page.addInitScript(()=>{
    const receipt=window.contactSheet={events:{},other:0}
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','wheel','keydown']){
      document.addEventListener(type,e=>{
        if(!e.isTrusted){receipt.other++;return}
        const k=(e.pointerType||'')+type
        receipt.events[k]=(receipt.events[k]||0)+1
      },{passive:true,capture:true})
    }
  })
  const pose=()=>page.evaluate(()=>({
    model:pawnshop.counter.current.model,
    angles:pawnshop.inspection.target.slice(),
    zoom:pawnshop.inspection.magnification,
    seconds:pawnshop.session.patience,
    phase:pawnshop.session.phase
  }))
  const unit=Math.PI/Math.max(150,Math.min(360,width*.24))
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
  async function drag(dx,dy) {
    const x=cx-dx*.5,y=cy-dy*.5
    if(cdp){
      await touch('touchStart',[x,y])
      await touch('touchMove',[x+dx,y+dy])
      await touch('touchEnd')
    }else{
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x+dx,y+dy)
      await page.mouse.up()
    }
  }
  async function zoom(factor){
    if(cdp) {
      const pair=r=>[[cx-r,cy],[cx+r,cy]]
      await touch('touchStart',...pair(54))
      await touch('touchMove',...pair(54*factor))
      await touch('touchEnd')
    }else{
      await page.mouse.move(cx,cy)
      await page.mouse.wheel(0,-Math.log(factor)/.0014)
    }
    await page.waitForFunction(()=>pawnshop.counter.effectiveZoom>1.14,null,{timeout:6000})
    record.scale.push(await pose())
  }
  async function turn(clue,axis,hit) {
    if(await page.locator('[data-action="uv"]').getAttribute('aria-pressed')==='true')await hit('lamp')
    const [x,y,z]=axis
    const start=await pose()
    assert.equal(start.phase,'inspect')
    // Every pointer turn damps the initial roll. Solve for the residual
    // roll and take the shortest arc. In the very tall lot a 180° pitch
    // change needs more than one swipe.
    let current=start
    for(let i=0;i<3;i++){
      const [pitch,yaw,roll]=current.angles
      const r=roll*.72
      const u=Math.cos(r)*x-Math.sin(r)*y
      const v=Math.sin(r)*x+Math.cos(r)*y
      const delta=wrap(Math.atan2(-u,z)-yaw)
      const dx=delta/unit
      const limit=height*.31
      const dy=Math.max(-limit,Math.min(limit,(Math.asin(Math.max(-1,Math.min(v,1)))-pitch)/unit))
      if(Math.hypot(dx,dy)<7)break
      await drag(dx,dy)
      current=await pose()
      record.turns.push({clue:clue.id,dx,dy,...current})
      if(Math.abs(dy)<limit && Math.abs(wrap(current.angles[1]-yaw)-delta)<.09 &&
         Math.abs(current.angles[0]-pitch-dy*unit)<.09)break
    }
    if(clue.micro && current.zoom<1.14)await zoom(1.32)
    if(clue.uv)await hit('uv')
    const mark=page.locator('[data-clue="'+clue.id+'"].focused')
    await mark.waitFor({state:'visible',timeout:6200})
    const trace=await mark.evaluate(el=>{
      const rect=el.getBoundingClientRect(),point=[rect.x+rect.width/2,rect.y+rect.height/2]
      // Match the actual pointerup hit test. Two nearby markers can
      // share padded touch margins even when their printed centres differ.
      const all=document.elementsFromPoint(...point)
      const hits=all.filter(n=>n.matches('.marker'))
      return {x:point[0],y:point[1],reachable:hits.includes(el)&&!!all[0]?.closest('#play'),
        top:hits[0]?.dataset.clue,angle:el.facing}
    })
    const note={clue:clue.id,uv:!!clue.uv,micro:!!clue.micro,...await pose(),...trace}
    record.lot.push(note)
    console.log('probe',note.model,note.clue,trace.top,trace.angle.toFixed(3),Math.round(note.seconds))
    assert.ok(trace.reachable,'Clue button occluded: '+JSON.stringify(note))
    return mark
  }
  async function rub(rect) {
    let first=true
    for(const [i,y] of [.32,.66].entries()){
      for(let n=0;n<=5;n++){
        const x=.04+.92*(i?1-n/5:n/5)
        const p=[rect.x+rect.width*x,rect.y+rect.height*y]
        if(cdp)await touch(first?'touchStart':'touchMove',p)
        else {
          await page.mouse.move(...p)
          if(first)await page.mouse.down()
        }
        first=false
      }
    }
    if(cdp)await touch('touchEnd')
    else await page.mouse.up()
    record.rubbings++
  }
  return {turn,rub,zoom,save:async()=>({...record,...await page.evaluate(()=>window.contactSheet)})}
}

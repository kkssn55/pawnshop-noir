// Native, deterministic inserts from the live set. The position of the
// camera for the two travelling frames comes from the actual ending rail.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { lens, seat, endings, rail } from '../src/live/rail.js'

const {CAPTURE='test-results/till',TOUCH}=process.env
const host=await harness()
try {
  const viewport=TOUCH?{width:844,height:390}:{width:1280,height:720}
  await mkdir(CAPTURE,{recursive:true})
  const page=await host.browser.newPage({viewport,isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:TOUCH?2:1})
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(400000)
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const setup=await page.evaluate(async()=>{
    const {cash,camera,visibility,renderer:r,set}=pawnshop.counter.venue
    const gl=r.getContext()
    const hash=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',input)))
      .map(n=>n.toString(16).padStart(2,'0')).join('')
    const streams={}
    const props=[cash,set.nodes.safe,set.nodes.telephone]
    for(const node of props) {
      let body
      node.traverse(n=>{if(n.isMesh&&!body)body=n})
      const geometry=body.geometry
      const values={index:geometry.index,...geometry.attributes}
      if(body.instanceMatrix)values.instance=body.instanceMatrix
      const item=streams[body.name]={instances:body.count??1,triangles:geometry.index.count/3,hashes:{}}
      for(const [k,a]of Object.entries(values))item.hashes[k]=await hash(a.array)
    }
    const plate=cash.material.letterpress.image
    window.tillImage=state=>{
      const v=pawnshop.counter.venue
      const focus=v.pose(state,5)
      visibility.update(camera,state)
      r.info.reset()
      v.composite.draw(set.scene,camera,focus,null)
      const png=gl.canvas.toDataURL('image/png').split(',')[1]
      return {png,error:gl.getError(),eye:camera.matrixWorld.toArray(),lens:camera.projectionMatrix.toArray(),
        prop:props.map(p=>p.matrixWorld.toArray()),visible:props.map(p=>p.visible),calls:r.info.render.calls,
        triangles:r.info.render.triangles}
    }
    return {streams,plate:[plate.width,plate.height],size:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  })
  const sheets=Object.values(setup.streams)[0]
  assert.equal(sheets.instances,15)
  assert.equal(sheets.triangles,10865)
  assert.deepEqual(setup.plate,[2048,1024])
  const move=rail(endings.marked.map(([t,stop])=>[t,...lens[stop]]))
  const frames={}
  for(const [key,view]of Object.entries({telephone:lens.telephone,receiver:lens.receiver,
      approach:move(2.96),cash:lens.cash,leave:move(3.87),debt:lens.debt,safe:lens.safe,lock:move(8.33)})){
    const {png,...info}=await page.evaluate(s=>tillImage(s),{view,guest:seat,door:0,outside:0,lift:-1})
    assert.equal(info.error,0)
    if(key==='cash')assert.equal(info.visible[0],true)
    if(key==='safe')assert.equal(info.visible[1],true)
    if(key==='telephone')assert.equal(info.visible[2],true)
    await writeFile(CAPTURE+'/'+key+'.png',Buffer.from(png,'base64'))
    console.log(key,info.triangles,info.calls,info.visible)
    frames[key]=info
  }
  await writeFile(CAPTURE+'/till.json',JSON.stringify({setup,frames,errors,warnings:[...warnings]},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
}finally{await host.close()}

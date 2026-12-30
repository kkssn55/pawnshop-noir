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
    const {cash,latch,camera,visibility,renderer:r,set}=pawnshop.counter.venue
    const gl=r.getContext()
    const hash=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',input)))
      .map(n=>n.toString(16).padStart(2,'0')).join('')
    const streams={}
    const props=[cash,set.nodes.safe,set.nodes.telephone,latch]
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
        contact:set.nodes.imprint?.axis.value.toArray(),prop:props.map(p=>p.matrixWorld.toArray()),visible:props.map(p=>p.visible),calls:r.info.render.calls,
        triangles:r.info.render.triangles}
    }
    return {streams,cast:set.nodes.imprint?.print.value.image.data.length||0,plate:[plate.width,plate.height],size:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  })
  const sheets=Object.values(setup.streams)[0]
  assert.equal(sheets.instances,15)
  assert.equal(sheets.triangles,10865)
  assert.deepEqual(setup.plate,[2048,1024])
  const move=rail(endings.marked.map(([t,stop])=>[t,...lens[stop]]))
  const frames={}
  const travel=state=>{
    const u=Math.min(1,Math.max(0,(state-10.34)/1.69))
    return u*u*(3-2*u)
  }
  for(const [key,view,collect=0]of [
     ['cash',lens.cash],['debt',lens.debt],['telephone',lens.telephone],['safe',lens.safe],
     ['approach',move(2.96)],['leave',move(3.87)],['lock',move(8.33)],['receiver',lens.receiver],
     ['at-rest',lens.key],['hold',lens.take,1],
     ...[9.15,9.67,10.24,10.45,10.84,11.19,11.67,12.12,12.51].map(t=>['turn-'+t,move(t),travel(t)])
  ]){
    const {png,...info}=await page.evaluate(s=>tillImage(s),{view,guest:seat,door:0,outside:0,lift:-1,collect})
    assert.equal(info.error,0)
    if(key==='cash')assert.equal(info.visible[0],true)
    if(key==='safe')assert.equal(info.visible[1],true)
    if(key==='telephone')assert.equal(info.visible[2],true)
    await writeFile(CAPTURE+'/'+key+'.png',Buffer.from(png,'base64'))
    console.log(key,info.triangles,info.calls,info.visible)
    frames[key]={...info,collect}
  }
  await writeFile(CAPTURE+'/till.json',JSON.stringify({setup,frames,errors,warnings:[...warnings]},null,2))
  assert.equal(Object.values(setup.streams)[3].triangles,2454)
  assert.equal(setup.cast,process.env.BASELINE?0:192*192*2)
  for(const {prop,collect,contact} of Object.values(frames)){
    const key=prop[3]
    assert.ok(Math.abs(key[12]-(.334-.272*collect))<.000001)
    if(!process.env.BASELINE) {
      assert.ok(Math.abs(prop[0][13]-.00408)<.000001)
      assert.ok(key[13]<0 && key[13]>-.003)
      assert.ok(Math.abs(contact[0]-Math.cos(.771-.796*collect)/(.222*1.13))<.00001)
    }
  }
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
}finally{await host.close()}

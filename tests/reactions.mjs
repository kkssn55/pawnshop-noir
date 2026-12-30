// Hold the camera, clock, acting rig and scene still. Change only how
// the three shared droplets follow the visitor's head. Also see the
// triangle intersections in tools/optimize/check-drops.mjs.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { diagnostics, harness } from './setup.mjs'
import { lens, seat } from '../src/live/rail.js'

const {CAPTURE='test-results/reactions',TOUCH}=process.env
const mobile=!!TOUCH
const viewport=mobile?{width:844,height:390}:{width:1280,height:720}
const root=await harness()
try {
  await mkdir(CAPTURE,{recursive:true})
  const page=await root.browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(400000)
  await page.goto(root.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const frames=[]
  let ids
  for(const [visitor,name]of ['luca','mara','vito'].entries()){
    const model=await page.evaluate(async index=>{
      const {counter:c,session}=pawnshop
      if(index)await c.prepare(index,session.lineup[index])
      const v=c.venue
      if(!v.follow)throw Error('Missing registered head')
      return {id:v.subject.children[0].children[0].name,beads:v.beads.map(b=>b.uuid)}
    },visitor)
    ids??=model.beads
    assert.deepEqual(ids,model.beads)
    assert.ok(model.id.includes(['ae1643f9','3093bbc3','1e907e6f'][visitor]))
    for(const [kind,time]of [['lie',.32],['wait',.43],['caught',.57]]) {
      const state={view:lens.eyes,guest:seat,door:0,outside:0,lift:-1,reaction:{kind,time,duration:1}}
      let rig
      for(const follow of [false,true]) {
        const key=name+'-'+kind+(follow?'-new':'-old')
        const {png,...info}=await page.evaluate(({state,follow})=>{
          const v=pawnshop.counter.venue,r=v.renderer,gl=r.getContext(),cam=v.camera
          const original=v.follow
          if(!follow)v.follow=undefined
          try {
            const focus=v.pose(state,5)
            v.visibility.update(cam,state)
            r.info.reset()
            v.composite.draw(v.set.scene,cam,focus,null)
            const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
            const marks=v.beads.filter(b=>b.visible).map(b=>{
              const p=b.getWorldPosition(b.position.clone()).project(cam)
              return {x:(1+p.x)*.5*w,y:(1-p.y)*.5*h,z:p.z,radius:b.scale.x*.069}
            })
            return {png:gl.canvas.toDataURL('image/png').split(',')[1],
              pixels:[w,h],err:gl.getError(),marks,rig:[v.head.matrixWorld.toArray(),
                v.subject.matrixWorld.toArray(),cam.matrixWorld.toArray(),cam.projectionMatrix.toArray()]}
          } finally {v.follow=original}
        },{state,follow})
        assert.equal(info.err,0)
        rig??=info.rig
        assert.deepEqual(rig,info.rig)
        const expected={lie:[3,2,1],wait:[2,1,1],caught:[1,2,3]}
        assert.equal(info.marks.length,expected[kind][visitor])
        if(follow) {
          const prior=frames.at(-1).marks
          info.marks.forEach(({x,y,z,radius},i)=>{
            assert.ok(x>0&&x<info.pixels[0]&&y>0&&y<info.pixels[1]&&Math.abs(z)<1)
            assert.ok(radius<prior[i].radius)
          })
        }
        console.log(key,...info.marks.map(b=>[Math.round(b.x),Math.round(b.y)]))
        frames.push({key,model,kind,time,follow,...info})
        await writeFile(CAPTURE+'/'+key+'.png',Buffer.from(png,'base64'))
      }
    }
  }
  await writeFile(CAPTURE+'/reactions.json',JSON.stringify({frames,errors,warnings:[...warnings]},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
} finally {await root.close()}

// Only the distant stand is allowed to use assets/distance. The collector
// should keep his full costume even after the shop WebGL context is lost.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {harness,diagnostics} from './setup.mjs'
import {lens,seat} from '../src/live/rail.js'

const {CAPTURE='test-results/wardrobe',TOUCH,BASELINE,LOSS}=process.env
const host=await harness()
try {
  const viewport=TOUCH?{width:844,height:390}:{width:1280,height:720}
  const page=await host.browser.newPage({viewport,isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:TOUCH?2:1})
  await mkdir(CAPTURE,{recursive:true})
  const ledger=[]
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(430000)
  page.on('pageerror',e=>console.error(e.stack))
  page.on('request',r=>{
    const path=new URL(r.url()).pathname
    if(path.includes('hd_coat_rack.glb'))ledger.push(path)
  })
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const opening=[...ledger]
  const setup=await page.evaluate(async()=>{
    const {counter:c,session:s}=pawnshop
    await c.prepare(2,s.lineup[2])
    const v=c.venue,r=v.renderer,gl=r.getContext()
    const rack=v.set.library.coat_rack.children[0]
    const hat=v.subject.getObjectByName(rack.name+'_fedora')
    const torso=v.subject.children[0].children[0]
    const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
      .map(n=>n.toString(16).padStart(2,'0')).join('')
    const spec=async obj=>{
      const geometry=obj.geometry,material=obj.material
      const attributes={}
      for(const [key,a]of Object.entries({index:geometry.index,...geometry.attributes})){
        attributes[key]=await hash(a.array)
      }
      const maps=['map','normalMap','roughnessMap'].map(key=>{
        const m=material[key]
        if(!m)return null
        return {key,width:m.image.width,height:m.image.height,format:m.format,
          resident:r.properties.get(m).__version===m.version,shared:m===rack.material[key]}
      })
      return {name:obj.name,triangles:geometry.index.count/3,vertices:geometry.attributes.position.count,
        source:obj.userData.sourceTriangles,attributes,maps}
    }
    window.poseShot=async state=>{
      const focus=v.pose(state,5)
      v.visibility.update(v.camera,state)
      r.info.reset()
      v.composite.draw(v.set.scene,v.camera,focus,null)
      const png=gl.canvas.toDataURL('image/png').split(',')[1]
      const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      return {png,digest:await hash(bytes),triangles:r.info.render.triangles,error:gl.getError(),
        hat:hat.matrixWorld.toArray(),eye:v.camera.matrixWorld.toArray(),lens:v.camera.projectionMatrix.toArray()}
    }
    return {stand:await spec(rack),hat:await spec(hat),vito:await spec(torso),actor:v.actorLog,
      log:v.stageLog.fedora,viewport:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  })
  console.log('stand, hat',setup.stand.triangles,setup.hat.triangles,setup.hat.maps.map(t=>t?.width))
  assert.equal(setup.stand.triangles,10688)
  assert.equal(setup.vito.triangles,14642)
  assert.equal(setup.hat.triangles,BASELINE?1550:23539)
  assert.equal(setup.actor.triangles,BASELINE?21602:43591)
  assert.ok(!opening.some(s=>s.endsWith('/models/hd_coat_rack.glb')))
  if(!BASELINE){
    assert.equal(setup.hat.vertices,12978)
    assert.equal(setup.hat.source,97968)
    assert.ok(setup.hat.maps.every(t=>t&&!t.shared&&t.resident&&t.width===4096&&t.height===4096))
    assert.equal(setup.log.triangles,23539)
    assert.ok(ledger.some(s=>s.endsWith('/models/hd_coat_rack.glb')))
  }
  const poses={
    neutral:['eyes'],under:['guest'],wait:['eyes','wait',.43],lean:['eyes','lie',.32],
    threat:['eyes','caught',.57],offer:['wide','caught',.57],inspect:['inspect','wait',.43]
  }
  const shots={}
  const shoot=async([pose,kind,time])=>page.evaluate(s=>poseShot(s),{view:lens[pose],guest:seat,
    door:0,outside:0,lift:-1,reaction:kind?{kind,time,duration:1}:undefined})
  for(const [name,pose] of Object.entries(poses)){
    const {png,...record}=await shoot(pose)
    console.log(name,record.triangles,record.digest.slice(0,10))
    assert.equal(record.error,0)
    shots[name]=record
    await writeFile(CAPTURE+'/'+name+'.png',Buffer.from(png,'base64'))
  }
  const restored={}
  if(LOSS) {
    const available=await page.evaluate(async()=>{
      const node=document.querySelector('#venue')
      const ext=node.getContext('webgl2').getExtension('WEBGL_lose_context')
      if(!ext)return false
      const gone=new Promise(done=>node.addEventListener('webglcontextlost',()=>setTimeout(done,180),{once:true}))
      ext.loseContext()
      await gone
      ext.restoreContext()
      return true
    })
    if(available){
      await page.waitForFunction(()=>!pawnshop.graphics.paused&&!pawnshop.graphics.lostContexts.size)
      for(const name of ['neutral','threat']){
        const {png,...record}=await shoot(poses[name])
        await writeFile(CAPTURE+'/'+name+'-recovered.png',Buffer.from(png,'base64'))
        console.log('recovered',name,record.digest.slice(0,10))
        restored[name]=record
        assert.deepEqual(record,shots[name])
      }
    }else console.log('Context loss extension unavailable')
  }
  await writeFile(CAPTURE+'/wardrobe.json',JSON.stringify({opening,ledger,setup,shots,restored,errors,warnings:[...warnings]},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
} finally{await host.close()}

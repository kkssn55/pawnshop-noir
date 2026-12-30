// Compare two real builds on the seated collector or Luca (PELT=1). These are controlled
// render tests, not the player walkthrough. Check the complete image first,
// then draw a white coverage mask of the existing skinned body by itself.
import assert from 'node:assert/strict'
import { writeFile,mkdir } from 'node:fs/promises'
import { diagnostics,harness } from './setup.mjs'
import { lens,seat,opening } from '../src/live/rail.js'

const {CAPTURE='test-results/fabric',TOUCH,PELT}=process.env
const size=TOUCH?{width:844,height:390}:{width:1280,height:720}
const root=await harness()
try {
  await mkdir(CAPTURE,{recursive:true})
  const page=await root.browser.newPage({viewport:size,isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:TOUCH?2:1})
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(400000)
  // HD performers release their duplicate CPU buffers on upload.
  // Hash the actual submitted arrays while they are still accessible.
  if(PELT)await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype
    const submit=proto.bufferData
    const streams=window.actorStreams=[]
    proto.bufferData=function(target,data,...args) {
      if(this.canvas.id==='venue'&&data?.byteLength>12000000) {
        streams.push({type:data.constructor.name,count:data.length,hash:crypto.subtle.digest('SHA-256',data)})
      }
      return submit.call(this,target,data,...args)
    }
  })
  await page.goto(root.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const setup=await page.evaluate(async pelt=>{
    const {counter:c,session}=pawnshop
    if(!pelt)await c.prepare(2,session.lineup[2])
    const v=c.venue,r=v.renderer,gl=r.getContext(),cam=v.camera,scene=v.set.scene
    const body=v.subject.children[0].children[0],g=body.geometry,material=body.material
    const hex=b=>Array.from(new Uint8Array(b))
      .map(n=>n.toString(16).padStart(2,'0')).join('')
    const attributes={}
    const streams=(window.actorStreams||[]).slice()
    for(const [k,b]of Object.entries({index:g.index,...g.attributes})) {
      if(b.array)attributes[k]=hex(await crypto.subtle.digest('SHA-256',b.array))
      else {
        const type=k==='index'?'Uint32Array':'Float32Array'
        const i=streams.findIndex(a=>a.count===b.count*b.itemSize&&a.type===type)
        if(i<0)throw Error('No matching upload for '+k+' '+b.count)
        attributes[k]=hex(await streams.splice(i,1)[0].hash)
      }
    }
    const maps=['map','normalMap','roughnessMap','metalnessMap'].map(k=>{
      const image=material[k].image
      return [k,image.width,image.height,material[k].format]
    })
    const mode=material.customProgramCacheKey()
    const compile=material.onBeforeCompile
    let masking=false
    window.fabricFrame=({state,mask})=>{
      const focus=v.pose(state,5)
      // Ignore the independently calibrated drops in this material-only A/B.
      for (const bead of v.beads) bead.visible=false
      v.visibility.update(cam,state)
      // Omit paper ink from the portrait test, it has its own A/B.
      if(pelt && v.cash)v.cash.visible=false
      r.info.reset()
      if(!mask) {
        if(masking)throw Error('Coverage must follow the colour draws')
        v.composite.draw(scene,cam,focus,null)
      } else {
        if(!masking) {
          masking=true
          body.layers.set(3)
          r.setClearColor(0,1)
          material.customProgramCacheKey=()=>mode+'-mask'
          material.onBeforeCompile=function(s,r) {
            compile.call(this,s,r)
            s.fragmentShader=s.fragmentShader.replace(/\}\s*$/,'gl_FragColor=vec4(1.);\n}')
          }
          material.needsUpdate=true
        }
        scene.background.setHex(0)
        cam.layers.set(3)
        r.clear()
        r.render(scene,cam)
        cam.layers.set(0)
      }
      const png=gl.canvas.toDataURL('image/png').split(',')[1]
      return {png,triangles:r.info.render.triangles,err:gl.getError(),
        body:body.matrixWorld.toArray(),pose:body.skeleton?body.skeleton.bones.map(n=>n.matrixWorld.toArray()):
          [body.rig.body.toArray(),body.rig.face.toArray()],
        camera:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray()}
    }
    return {visitor:v.actorLog,triangles:g.index.count/3,attributes,maps,name:body.name,
      pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  },!!PELT)
  assert.match(setup.name,PELT?/^tripo_node_ae1643f9/:/^tripo_node_1e907e6f/)
  assert.equal(setup.triangles,PELT?4990778:14642)
  const width=PELT?4096:2048
  assert.ok(setup.maps.every(([,w,h])=>w===width&&h===width))
  const views=[]
  for (const mask of [false,true]) {
    const frames=PELT?['title','walk','eyes','guest','brow','swerve','inspect']:
      ['eyes','guest','brow','swerve','dusk','lean','inspect']
    for(const name of frames) {
      const state=name==='title'?opening(0):name==='walk'?opening(1.52):
        {view:[...(lens[name]||lens.eyes)],guest:[...seat],door:0,outside:0,lift:-1}
      if(name==='swerve'){state.guest[4]+=.27;state.nod=.06}
      if(name==='dusk'){state.dusk=.93;state.guest[4]-=.18}
      if(name==='brow'){state.view[6]=19.45;state.view[4]+=.031}
      if(name==='lean')state.reaction={kind:'lie',time:.19,duration:1.65}
      const {png,...info}=await page.evaluate(args=>fabricFrame(args),{state,mask})
      assert.equal(info.err,0)
      if(mask&&PELT)assert.ok(info.triangles>0&&info.triangles<=setup.triangles)
      else if(mask)assert.equal(info.triangles,setup.triangles)
      console.log(name,mask?'mask':'light',info.triangles)
      views.push({name,mask,...info})
      await writeFile(CAPTURE+'/'+name+(mask?'-mask':'')+'.png',Buffer.from(png,'base64'))
    }
  }
  await writeFile(CAPTURE+'/fabric.json',JSON.stringify({setup,views,errors,warnings:[...warnings]},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
} finally {await root.close()}

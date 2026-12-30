// Keep the two Tripo probe streams in the same order, including split
// positions, UVs and normals. The controlled frames here complement the
// button-driven flow in night.mjs. Timings include completion of the near
// surface and exclude pixels read for comparison.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {harness,diagnostics} from './setup.mjs'

const {CAPTURE='test-results/instruments',BASELINE,TOUCH,LOSS,REVISIT,ACID_FIRST,REPEAT}=process.env
const host=await harness()
try {
  await mkdir(CAPTURE,{recursive:true})
  const page=await host.browser.newPage({viewport:TOUCH?{width:844,height:390}:{width:1280,height:720},
    isMobile:!!TOUCH,hasTouch:!!TOUCH,deviceScaleFactor:TOUCH?2:1,locale:'ko-KR'})
  const {errors,warnings}=diagnostics(page)
  page.setDefaultTimeout(380000)
  page.on('pageerror',e=>console.error(e.stack))
  await page.goto(host.base+'?trace=live&lots=camera,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready&&!pawnshop.hud.busy)
  const setup=await page.evaluate(async()=>{
    const c=pawnshop.counter,v=c.venue,r=c.renderer,gl=r.getContext()
    const item=v.set.library.loupe_tools.children[0]
    const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
      .map(n=>n.toString(16).padStart(2,'0')).join('')
    const log=[],clock=()=>performance.now()
    let recording=false
    for(const k of ['bufferData','texImage2D','texStorage2D','texSubImage2D',
      'compressedTexImage2D','compressedTexSubImage2D','generateMipmap','linkProgram']){
      const old=gl[k]
      gl[k]=function(...args){
        const begin=clock()
        const value=old.apply(this,args)
        if(recording)log.push({event:k,ms:clock()-begin,bytes:args.at(-1)?.byteLength||args[1]?.byteLength||0})
        return value
      }
    }
    const drain=async()=>{
      const marker=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      try {
        const start=clock()
        for(;;){
          const answer=gl.clientWaitSync(marker,0,0)
          if(answer===gl.WAIT_FAILED||clock()-start>30000)throw Error('Tool frame unavailable')
          if(answer!==gl.TIMEOUT_EXPIRED)break
          await new Promise(done=>setTimeout(done,2))
        }
      }finally{gl.deleteSync(marker)}
    }
    const scan=()=>['map','normalMap','metalnessMap'].map(k=>{
      const t=item.material[k]
      return {k,width:t.image.width,height:t.image.height,format:t.format,
        bytes:t.mipmaps?.length?t.mipmaps.reduce((n,m)=>n+(m.data?.byteLength||0),0):
          (t.image.data?.byteLength||(t.image.close?t.image.width*t.image.height*4:0)),
        version:t.version,uploaded:[v.renderer,r].map(o=>o.properties.get(t).__version===t.version)}
    })
    window.toolPriming=async()=>{
      c.pivot.rotation.set(0,0,0)
      c.lastFrame=null
      const state=c.director.rest('inspect')
      c.paint(state,1,state.view)
      await drain()
      return scan()
    }
    const origin=await window.toolPriming()
    window.probeImage=async([tool,site,progress])=>{
      const state=c.director.rest('inspect')
      const source=progress?{tool,hit:true}:null
      log.length=0
      recording=true
      const start=clock()
      c.assayMode(tool,site,source)
      const prepare=clock()-start
      c.assay.progress=progress
      c.paint(state,1,state.view)
      const submitted=clock()-start
      const tri=r.info.render.triangles
      recording=false
      await drain()
      const elapsed=clock()-start
      // Preserve the default framebuffer by reading in the same task.
      r.clear()
      r.render(c.evidence,c.camera)
      const png=gl.canvas.toDataURL().split(',')[1]
      const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      const pixel=await digest(bytes)
      const id=c.kit.root.id
      const points=c.sitePoints
      c.assayMode(null)
      return {png,pixel,tri,prepare,submitted,elapsed,id,log,points,err:gl.getError(),roomErr:v.renderer.getContext().getError()}
    }
    window.probeIndices=async()=>{
      const result=[]
      for(const m of c.kit.root.children.slice(0,2)){
        const g=m.geometry, index=g.index.array
        const pieces={}
        let memory=index.byteLength
        for(const [key,a]of Object.entries(g.attributes)){
          const stream=new a.array.constructor(index.length*a.itemSize)
          let n=0
          for(const id of index)for(let j=0;j<a.itemSize;j++)stream[n++]=a.array[id*a.itemSize+j]
          pieces[key]=await digest(stream)
          memory+=a.array.byteLength
        }
        result.push({name:m.name,memory,triangles:index.length/3,vertices:g.attributes.position.count,
          pieces,shared:m.material.map===item.material.map})
      }
      return {result,maps:scan()}
    }
    return {name:item.name,parentVertices:item.geometry.attributes.position.count,origin,
      warm:!!c.tools,at:clock(),room:v.timing,visit:c.timings[0],
      released:c.staging,viewport:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  })
  console.log('ready',setup.at,setup.warm,setup.released)
  assert.match(setup.name,/^tripo_node_6bd6e316/)
  const shots=[['magnet',0,0],['magnet',0,.29],['acid',1,0],['acid',1,.44]]
  if(ACID_FIRST)shots.push(...shots.splice(0,2))
  const frames=[],checks=[]
  async function visit(section){
    const entries=[]
    for(const spec of shots) {
      const {png,...row}=await page.evaluate(x=>probeImage(x),spec)
      const name=section+'-'+spec[0]+(spec[2]?'-reaction':'')
      const path=CAPTURE+'/'+name+'.png'
      await writeFile(path,Buffer.from(png,'base64'))
      console.log(name,row.pixel.slice(0,12),row.tri,row.log.length,Math.round(row.elapsed))
      if(row.err||row.roomErr)console.error([...warnings])
      assert.equal(row.err,0)
      assert.equal(row.roomErr,0)
      assert.equal(row.points.length,3)
      if(!BASELINE)assert.deepEqual(row.log,[])
      frames.push({name,...row})
      entries.push(row.pixel)
    }
    const specs=await page.evaluate(()=>probeIndices())
    assert.ok(specs.maps.every(t=>t.uploaded.every(Boolean)))
    if(!BASELINE)assert.ok(specs.maps.every(t=>t.bytes===0))
    checks.push({section,...specs})
    return entries
  }
  const initial=await visit('before')
  if(!BASELINE) {
    assert.ok(setup.warm)
    assert.ok(setup.origin.every(t=>!t.bytes&&t.uploaded.every(Boolean)))
  }
  for(let i=0;i<Number(REPEAT||0);i++) {
    // Alternate which tool goes first, keeping the same interaction poses.
    shots.push(...shots.splice(0,2))
    const current=await visit('repeat-'+i)
    assert.deepEqual(current,(i%2)?initial:[...initial.slice(2),...initial.slice(0,2)])
  }
  if(LOSS)for(const name of ['scene','venue']) {
    const ok=await page.evaluate(async name=>{
      const node=document.getElementById(name)
      const lose=node.getContext('webgl2').getExtension('WEBGL_lose_context')
      if(!lose)return false
      const wait=new Promise(resolve=>node.addEventListener('webglcontextlost',()=>setTimeout(resolve,160),{once:true}))
      lose.loseContext()
      await wait
      lose.restoreContext()
      return true
    },name)
    if(!ok){console.log('unavailable',name);continue}
    await page.waitForFunction(()=>!pawnshop.graphics.paused&&!pawnshop.graphics.lostContexts.size)
    // Context restoration may recompile the variant programs once.
    await page.evaluate(async spec=>{await toolPriming();await probeImage(spec)},shots[0])
    await page.evaluate(spec=>probeImage(spec),shots[3])
    await page.evaluate(spec=>probeImage(spec),shots[1])
    await page.evaluate(spec=>probeImage(spec),shots[2])
    assert.deepEqual(await visit('restored-'+name),initial)
  }
  if(REVISIT) {
    for(const i of [1,2,0]) {
      await page.evaluate(async n=>{
        const {counter:c,session:s}=pawnshop
        await c.prepare(n,s.lineup[n])
        await toolPriming()
      },i)
      const next=await visit('guest-'+i)
      if(!i)assert.deepEqual(next,initial)
    }
    if(!BASELINE)assert.equal(new Set(frames.map(a=>a.id)).size,1)
  }
  await writeFile(CAPTURE+'/tools.json',JSON.stringify({setup,frames,checks,errors,warnings:[...warnings]},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual([...warnings],[])
} finally {await host.close()}

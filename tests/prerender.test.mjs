import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {Vector3,OrthographicCamera} from 'three'
import {plateDefines} from '../tools/build.mjs'
import {pools} from '../src/game/catalog.js'
import {matArea,EvidenceWindow} from '../src/scene/evidence-window.js'
import {prepareMat} from '../src/scene/preflight.js'
import {ActorPlate} from '../src/scene/actor-plate.js'
import {SettledLot} from '../src/scene/settled-lot.js'

test('photographs match the three guests and all nine authored lots', async()=>{
  const definitions=await plateDefines()
  const lots=pools.flat()
  const actors=JSON.parse(definitions.PAWNSHOP_ACTORS)
  const models=JSON.parse(definitions.PAWNSHOP_PRINTS)
  const table=JSON.parse(await readFile('src/scene/present.json'))
  const guests=JSON.parse(await readFile('src/scene/actors.json'))
  assert.equal(models.length,9)
  // The five-slot HD installer replaces Vito and uses the new live rig
  // until that casting has its own set of portraits.
  const retakes=existsSync('docs/retakes-manifest.json')
  assert.deepEqual(actors,retakes?['luca','mara']:['luca','mara','vito'])
  const check=async (file,expected)=>{
    const b=await readFile('assets/'+file+'.webp')
    assert.equal(b.toString('ascii',8,12),'WEBP',file)
    assert.equal(b.readUInt32LE(4)+8,b.length,file)
    if (expected) {
      const tag=b.toString('ascii',12,16)
      const size=tag==='VP8X' ? [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1] :
        tag==='VP8L' ? [(b.readUInt32LE(21)&16383)+1,((b.readUInt32LE(21)>>>14)&16383)+1] : []
      assert.deepEqual(size,expected,'Every pose must keep the full master crop in '+file)
    }
  }
  for (const lot of lots) {
    if (!retakes || lot.character!=='vito') assert.ok(actors.includes(lot.character))
    assert.ok(models.includes(lot.model))
    assert.deepEqual(table.prints[lot.model].pose,lot.pose)
    await check('present/'+lot.model)
  }
  for(const [i,name] of actors.entries()) {
    const [x,y,w,h]=guests.cast[name].rect
    assert.ok(x>0 && y>0 && x+w<guests.width && y+h<guests.height)
    await check('actors/'+name,[2*w,h])
    for(const [key,poses] of Object.entries(guests.poses)) {
      for(const light of ['','-uv']) await check('actors/'+name+'-'+key+light,
        [w*guests.columns,h*poses.length/guests.columns])
    }
    for(const suffix of ['','-uv']) await check('plates-hd/'+i+suffix)
  }
})

test('the turn window keeps the measured silhouette, UV ink and whole shadow at either zoom limit',async()=>{
  const {prints}=JSON.parse(await readFile('src/scene/present.json'))
  for (const [slot,{radius}] of Object.entries(prints)) {
    assert.ok(radius>0 && Number.isFinite(radius),slot)
    // Use the largest base size. Shorter windows and custom slot scales
    // only reduce the footprint, without changing the projected centre.
    const turn=radius*1.685
    for (const [w,h] of [[1280,720],[1920,1080],[844,390],[652,394],[741,569],[353,208]]) {
      const u=h/10
      for (const zoom of [.76,1,1.08]) {
        const b=matArea(w,h,3.2,zoom,false,null,false,turn)
        const x=w*.518, y=(5.952-(zoom-1)*.85)*u
        const inside=(cx,cy,rx,ry)=>{
          assert.ok(b.left<=Math.max(0,cx-rx) && b.left+b.width>=Math.min(w,cx+rx),slot)
          assert.ok(b.top<=Math.max(0,cy-ry) && b.top+b.height>=Math.min(h,cy+ry),slot)
        }
        inside(x,y,turn*zoom*u,turn*zoom*u)
        inside(x,y+1.12*1.685*zoom*u,4.1*.5*.65*1.685*u,.51*.5*.65*1.685*u)
      }
      for (const state of [[1.4,false,null,false],[1,true,null,false],[1,false,{x:-2},false],[1,false,null,true]]) {
        assert.deepEqual(matArea(w,h,3.2,...state,turn),matArea(w,h,3.2,...state))
      }
    }
  }
})

test('the isolated mat preserves all screen coordinates across zoom, touch and testimony',()=>{
  const domElement={dataset:{},style:{setProperty(){}}}
  const renderer={domElement,resizes:0,setDrawingBufferSize(w,h,ratio){
    domElement.width=Math.floor(w*ratio)
    domElement.height=Math.floor(h*ratio)
    this.resizes++
  },setViewport(){}}
  for(const [w,h] of [[1280,720],[1920,1080],[844,390],[652,394],[720,568],[353,208]]) {
    const camera=new OrthographicCamera(-5*w/h,5*w/h,5,-5,.1,60)
    camera.position.z=24
    camera.updateMatrixWorld()
    const mat=new EvidenceWindow(renderer)
    const view={canvasWidth:w,canvasHeight:h,camera,fullRatio:1.731,itemRadius:2.65}
    for (const zoom of [.76,1,1.07,1.25,1.61]) for (const review of [null,{x:-1.17}]) {
      view.zoom=zoom
      const lens=mat.frame(view,review,false,false)
      const {left,top,width,height}=mat.box
      assert.deepEqual(mat.box,matArea(w,h,view.itemRadius,zoom,false,review,false))
      assert.ok(left>=0 && top>=0 && left+width<=w && top+height<=h)
      assert.equal(camera.view,null)
      for(const p of [[0,0,0],[-.86,.34,1],[1.14,-1.43,-1]]) {
        const a=new Vector3(...p).project(camera)
        const b=new Vector3(...p).project(lens)
        assert.ok(Math.abs((a.x+1)*w/2-left-(b.x+1)*width/2)<1e-8)
        assert.ok(Math.abs((1-a.y)*h/2-top-(1-b.y)*height/2)<1e-8)
        assert.equal(a.z,b.z)
      }
      const count=renderer.resizes
      mat.frame(view,review,false,false)
      assert.equal(renderer.resizes,count)
    }
    mat.clear()
    assert.ok(!('mat' in domElement.dataset))
  }
})

test('an intervening question resumes the real passes, a bypass cancels them and GPU fences are released',async()=>{
  const original=globalThis.requestAnimationFrame
  globalThis.requestAnimationFrame=f=>queueMicrotask(f)
  try {
    const seen=[],fences=new Set()
    let live=true,resumes=0,quick=false,lost=false
    const gl={isContextLost:()=>lost,flush(){},TIMEOUT_EXPIRED:1,
      fenceSync(){const s={};fences.add(s);return s},
      clientWaitSync(sync,flags,ns){assert.equal(ns,0);return 0},
      deleteSync(s){assert.ok(fences.delete(s))}}
    let polls=0
    const counter={renderer:{getContext:()=>gl},venue:{prepareBackdrop(){}},
      compileMat(){return ()=>++polls===3},
      materialLocations(){assert.equal(fences.size,0);assert.equal(polls,3)},
      rehearse(pass){seen.push(pass);if(pass==='turn')live=false}}
    const run=()=>prepareMat(counter,()=>live&&!quick,()=>{},async()=>{resumes++;live=true})
    await run()
    assert.deepEqual(seen,['turn','lamp','uv'])
    assert.equal(resumes,1)
    assert.equal(fences.size,0)
    seen.length=0
    quick=true
    await run()
    assert.deepEqual(seen,[])
    quick=false
    lost=true
    await run()
    assert.deepEqual(seen,[])
  } finally {
    if (original) globalThis.requestAnimationFrame=original
    else delete globalThis.requestAnimationFrame
  }
})

test('a new gesture discards unfinished pixels and releases its GPU fence without a blocking wait',()=>{
  const layer=new SettledLot()
  const fence={}
  let freed=0
  layer.gl={isContextLost:()=>false,TIMEOUT_EXPIRED:42,
    clientWaitSync(s,flags,ns){assert.equal(ns,0);return 42},
    deleteSync(s){assert.equal(s,fence);freed++}}
  layer.fence=fence
  layer.until=performance.now()+10000
  layer.mesh={geometry:{}}
  layer.pending=true
  layer.cursor=123
  layer.step({})
  assert.equal(layer.cursor,123)
  layer.cancel()
  assert.ok(!layer.valid && !layer.pending && !layer.mesh)
  layer.release()
  assert.equal(freed,1)
})

test('all reaction poses stay on one seat and load only in the requested light',async()=>{
  const {poses,columns,cast,width,height}=JSON.parse(await readFile('src/scene/actors.json'))
  const previous=globalThis.Image
  const files=[]
  try {
    globalThis.Image=class {
      naturalHeight=960
      set src(url){files.push(url)}
    }
    for (const group of pools) {
      const guest = new ActorPlate(group[0],false)
      const count=files.length
      guest.select(false,null,null)
      assert.equal(guest.sheet,guest.cover)
      const start=guest.bounds(1280,720)
      const [x,y,w,h]=cast[guest.name].rect
      const box=guest.bounds(width,height)
      assert.deepEqual([box.left,box.top,box.width,box.height].map(Math.round),[x,y,w,h])
      for (const [kind,times] of Object.entries(poses)) {
        const keys=new Set()
        for (const uv of [false,true]) {
          for (const [i,time] of times.entries()) {
            keys.add(guest.select(uv,{time,duration:1,kind},null))
            assert.deepEqual(guest.bounds(1280,720),start)
            assert.equal(guest.u,i%columns)
            assert.equal(guest.v,Math.floor(i/columns))
            assert.equal(guest.sheet,guest.prepare(uv,kind))
            assert.ok(guest.strips.size<=2)
          }
          guest.select(uv,{time:1,duration:1,kind},null)
          assert.equal(guest.sheet,guest.cover)
        }
        assert.equal(keys.size,times.length)
      }
      assert.equal(files.length,count+6)
      guest.select(false,null,{})
      assert.ok(guest.bounds(1280,720).left<start.left)
    }
  } finally {
    if (previous) globalThis.Image=previous
    else delete globalThis.Image
  }
})

test('moving scans stay native unless the device actually struggles',async()=>{
  const {TurnQuality}=await import('../src/scene/turn-quality.js')
  const policy=new TurnQuality(false)
  const draws=(n,dt)=>{
    for(let i=0;i<n;i++){
      policy.submitted=true
      policy.frame(dt)
    }
  }
  assert.equal(policy.geometry,'desk')
  policy.prime('lamp',15,true)
  policy.prime('uv',80,true)
  assert.equal(policy.geometry,false)
  for(let i=0;i<90;i++) policy.frame(500) // no orbit, no evidence of pressure
  assert.equal(policy.geometry,false)
  draws(2,80)
  draws(1,16)
  assert.equal(policy.geometry,false)
  draws(3,46)
  assert.equal(policy.geometry,'desk')
  draws(3,46)
  assert.equal(policy.geometry,true)
  assert.equal(policy.previewScale(.33,1),.52)
  assert.equal(policy.previewScale(1,1),1)
  draws(35,16)
  assert.equal(policy.geometry,true)
  draws(1,16)
  assert.equal(policy.geometry,'desk')
  draws(36,16)
  assert.equal(policy.geometry,false)
  policy.prime('lamp',170,false)
  policy.prime('uv',8,false)
  assert.equal(policy.geometry,'desk')
  policy.prime('lamp',124,false)
  policy.prime('uv',77,false)
  assert.equal(policy.geometry,true)
  draws(80,16)
  assert.equal(policy.geometry,'desk')
  assert.equal(new TurnQuality(true).geometry,true)
})

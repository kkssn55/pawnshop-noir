import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {probe} from '../src/scene/props.js'
import {actor,drops} from '../src/scene/acting.js'
import {disposeObject} from '../src/scene/craft.js'
import {fitCollector} from '../src/scene/wardrobe.js'
import {followFace} from '../src/live/reaction.js'
import {handOverTools,rememberScan,restoreScans,stagingBytes} from '../src/live/residency.js'
import {watchLifetime} from '../src/live/context.js'
import {primeTextures} from '../src/live/preload.js'

function kit(texture) {
  const source=new T.Group()
  const m=new T.MeshStandardMaterial({map:texture})
  const mesh=new T.Mesh(new T.BufferGeometry(),m)
  mesh.name='tripo_node_6bd6e316-fixture'
  source.add(mesh)
  return source
}

function context() {
  let versions=new WeakMap()
  const properties={get(key){
    if(!versions.has(key))versions.set(key,{})
    return versions.get(key)
  },reset(){versions=new WeakMap()}}
  const calls=[]
  return {calls,properties,getContext:()=>({isContextLost:()=>false}),
    initTexture(t){
      assert.ok(t.image.data || t.mipmaps[0]?.data)
      properties.get(t).__version=t.version
      calls.push(t)
    }}
}

test('probing keeps the complete indexed stream, repeated corners and split UVs',()=>{
  const scan=kit(null)
  const geometry=scan.children[0].geometry
  const pos=new T.Float32BufferAttribute([
    .2,0,0, 0,1,0, .3,0,.1, 0,1,0, -.05,2,0, 0,.2,-.02
  ],3)
  const uv=new T.Float32BufferAttribute([.1,.2,.3,.4,.5,.6,.7,.8,.9,.1,.2,.3],2)
  geometry.setAttribute('position',pos)
  geometry.setAttribute('uv',uv)
  const selected=Array(18).fill([1,4,5,3,5,4]).flat()
  const ids=[0,1,2,...selected]
  geometry.setIndex(ids)
  const g=probe(scan,new T.Group(),true).geometry
  assert.equal(g.attributes.position.count,4)
  assert.equal(g.index.count,selected.length)
  for(let i=0;i<selected.length;i++) {
    const src=selected[i],dst=g.index.getX(i)
    assert.equal(g.attributes.uv.getX(dst),uv.getX(src))
    assert.equal(g.attributes.uv.getY(dst),uv.getY(src))
  }
  assert.equal(geometry.attributes.position.count,6)
  assert.deepEqual([...geometry.index.array],ids)
})

for(const compressed of [false,true]) {
  const label=compressed?'compressed blocks':'WebKit RGBA'
  test(label+' are held until both renderers acknowledge the same texture and counted once',async t=>{
    globalThis.requestAnimationFrame=fn=>setImmediate(fn)
    t.after(()=>{delete globalThis.requestAnimationFrame})
    const create=()=>{
      const image=compressed?new T.CompressedTexture([
        {data:new Uint8Array(16),width:4,height:4},
        {data:new Uint8Array(16),width:2,height:2}
      ],4,4,T.RGBA_ASTC_4x4_Format):new T.DataTexture(new Uint8Array(64),4,4)
      image.needsUpdate=true
      return image
    }
    const original=create(), source=kit(original)
    const bytes=compressed?32:64
    const data=()=>compressed?original.mipmaps[0].data:original.image.data
    const a=context(),b=context()
    await primeTextures(a,source)
    await primeTextures(a,source)
    assert.equal(a.calls.length,1)
    handOverTools(source,a,b)
    assert.ok(data())
    assert.equal(stagingBytes(a,b),0)
    await primeTextures(b,source)
    assert.equal(b.calls.length,1)
    b.properties.get(original).__version--
    handOverTools(source,a,b)
    assert.ok(data())
    await primeTextures(b,source)
    const version=original.version
    handOverTools(source,a,b)
    assert.equal(data(),null)
    assert.equal(stagingBytes(a,b),bytes)
    const read=async slot=>{
      assert.equal(slot,'hd_loupe_tools')
      return kit(create())
    }
    for (const r of [a,b]){
      r.properties.reset()
      await restoreScans(r,read,()=>{})
      assert.equal(original.version,version)
      assert.equal(data(),null)
      assert.equal(stagingBytes(r),bytes)
      await primeTextures(a,source)
      await primeTextures(b,source)
    }
    assert.deepEqual([a.calls.length,b.calls.length],[2,3])
    original.dispose()
    assert.equal(stagingBytes(a,b),0)
  })
}

function portrait() {
  const subject=new T.Group(), scan=new T.Group(),body=new T.Mesh()
  subject.name='vito'
  subject.userData.portrait='hd_vito'
  subject.add(scan)
  scan.add(body)
  body.name='tripo_node_1e907e6f-registered'
  body.userData.tailored=true
  const head=new T.Group(),coat=new T.Group()
  coat.name='Jacket'
  head.name='Head'
  body.add(coat)
  coat.add(head)
  return {subject,head,coat}
}

test('a worn hat owns the full maps after its source leaves and releases them with the wearer',async()=>{
  const source=kit(null),stock=source.children[0]
  stock.name='tripo_node_daea9047-fixture'
  const atlas=()=>{
    const image=new T.DataTexture(new Uint8Array(8),4096,4096)
    image.needsUpdate=true
    return image
  }
  const maps=[atlas(),atlas(),atlas()]
  const [map,normalMap,roughnessMap]=maps
  Object.assign(stock.material,{map,normalMap,roughnessMap,metalnessMap:roughnessMap})
  const g=stock.geometry
  g.setAttribute('position',new T.Float32BufferAttribute([
    .01,.97,0, 0,.94,.02, -.01,.95,.02, 0,.1,.02
  ],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([.2,.3,.3,.4,.5,.6,.7,.8],2))
  g.setIndex([1,2,3,...Array(40).fill([0,1,2]).flat()])
  const {subject}=portrait()
  const released=new Set()
  for(const t of maps)t.addEventListener('dispose',()=>released.add(t))
  rememberScan(source,'hd_coat_rack')
  const hat=fitCollector(subject,source)
  assert.equal(hat.geometry.index.count,120)
  assert.equal(hat.geometry.attributes.position.count,3)
  assert.equal(hat.material.map,map)
  assert.equal(hat.material.normalMap,normalMap)
  assert.equal(hat.material.roughnessMap,roughnessMap)
  assert.equal(hat.material.metalnessMap,roughnessMap)
  assert.ok(subject.userData.fittedBrim)
  disposeObject(source)
  assert.equal(released.size,0)
  assert.equal(hat.material.userData.sharedMaps,false)
  disposeObject(subject)
  assert.deepEqual(released,new Set(maps))
})

test('the calibrated pitch keeps the lunge and only lifts this hat at the height of a threat',()=>{
  const get=(fitted,kind,age)=>{
    const {subject,head,coat}=portrait()
    subject.userData.fittedBrim=fitted
    actor(2,new T.Group(),subject,undefined,[])(kind,age,false)
    return [head.rotation.x,head.rotation.y,head.rotation.z,coat.rotation.x,coat.rotation.z]
  }
  for(const [kind,delta]of [['caught',.43],['wait',.19],['lie',0]]){
    const a=get(false,kind,.57),b=get(true,kind,.57)
    assert.deepEqual(a.slice(1),b.slice(1))
    assert.ok(Math.abs(a[0]-b[0]-delta)<1e-8)
    assert.deepEqual(get(false,kind,0),get(true,kind,0))
    assert.deepEqual(get(false,kind,1),get(true,kind,1))
  }
})

test('the collector’s cheek markers follow the head in model space and ignore retakes',()=>{
  const {subject,head}=portrait()
  const cast=new T.Group(),beads=drops(cast)
  cast.add(subject)
  const animate=actor(2,cast,subject,undefined,beads)
  const follow=followFace(subject,head,beads)
  const local=[]
  for(const yaw of [-.4,0,.6]){
    animate('caught',.4,false)
    head.rotation.y+=yaw
    follow()
    local.push(head.worldToLocal(beads[0].getWorldPosition(new T.Vector3())))
  }
  assert.ok(local.every(p=>p.distanceTo(local[0])<1e-6))
  subject.userData.retake=true
  assert.equal(followFace(subject,head,beads),undefined)
})

test('disposing a guest after two GPU resets only releases handles of the live context',()=>{
  function drawingSurface() {
    const disposed=[],gl={}
    const canvas=new EventTarget()
    canvas.getContext=()=>gl
    for(const kind of ['Buffer','VertexArray','Texture','Framebuffer','Renderbuffer']){
      gl['create'+kind]=()=>({kind})
      gl['delete'+kind]=item=>disposed.push(item)
    }
    const init=gl.createTexture
    watchLifetime(canvas)
    assert.equal(gl.createTexture,init)
    return {gl,disposed,restore:()=>canvas.dispatchEvent(new Event('webglcontextrestored'))}
  }
  const {gl,disposed,restore}=drawingSurface()
  const other=drawingSurface()
  const old=gl.createTexture()
  const live=other.gl.createTexture()
  restore()
  const previous=gl.createBuffer(),init=gl.createTexture
  restore()
  assert.equal(gl.createTexture,init)
  other.gl.deleteTexture(live)
  gl.deleteTexture(old)
  gl.deleteBuffer(previous)
  assert.deepEqual(disposed,[])
  assert.deepEqual(other.disposed,[live])
  const handles=['Buffer','VertexArray','Texture','Framebuffer','Renderbuffer'].map(kind=>gl['create'+kind]())
  for(const h of handles)gl['delete'+h.kind](h)
  assert.deepEqual(disposed,handles)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { calibrate } from '../src/scene/tripo.js'
import { cashBundle, signReceipt } from '../src/scene/settlement.js'
import { markVito } from '../tools/optimize/mark-vito.mjs'

test('both long-edge orientations of the new bundle touch the walnut without changing the library scan',()=>{
  for (const dimensions of [[1,.18,.5],[.5,.18,1],[.18,1,.5],[1,.5,.18]]) {
    const scan = new T.Group()
    const mesh = new T.Mesh(new T.BoxGeometry(...dimensions))
    mesh.position.set(.03,.12,-.06)
    scan.add(mesh)
    const pose = mesh.position.clone()
    const bundle = cashBundle(scan)
    const box = new T.Box3().setFromObject(bundle,true)
    const size = box.getSize(new T.Vector3())
    assert.ok(Math.abs(box.min.y)<1e-6 && Math.abs(size.z-.512)<1e-6)
    assert.ok(Math.abs(size.x/size.z-.5)<1e-6)
    assert.deepEqual(mesh.position,pose)
    assert.equal(mesh.castShadow,false)
    assert.equal(bundle.children[0].children[0].children[0].geometry,mesh.geometry)
  }
})

test('receipt and copy share only the isolated paper, then restore both meshes after a skip',()=>{
  const source = new T.Group()
  const mesh = new T.Mesh(new T.BoxGeometry(.33,.2,.45,10,10,12))
  mesh.geometry.translate(-.22,.141,.286)
  mesh.name='tripo_node_856431a2-test'
  source.add(mesh)
  const holder = source.clone(), copy = source.clone()
  const set = {nodes:{hand_closeup:holder,duplicate:copy},library:{hand_closeup:source}}
  const paw = new T.Group().add(new T.Mesh(new T.BoxGeometry(.2,.8,.28)))
  for (let n=0;n<3;n++) {
    const release = signReceipt(set,paw)
    const paper = holder.children[0].geometry
    assert.notEqual(paper,mesh.geometry)
    assert.equal(copy.children[0].geometry,paper)
    assert.equal(holder.children.length,2)
    const positions = paper.attributes.position
    for(let i=0;i<positions.count;i++) {
      assert.ok(positions.getY(i)<.084 && positions.getZ(i)>.118)
    }
    assert.equal(paw.parent,null)
    let disposed = 0
    paper.addEventListener('dispose',()=>disposed++)
    release()
    assert.equal(disposed,1)
    assert.equal(holder.children[0].geometry,mesh.geometry)
    assert.equal(copy.children[0].geometry,mesh.geometry)
    assert.equal(holder.children.length,1)
  }
})

test('only the marked visitor receives a new rig and the full face is rigid under the neck',()=>{
  const positions=[]
  for (let i=0;i<=160;i++) {
    const half=i>=102 && i<=112 ? .45 : i>=121 && i<=128 ? .062 : .106
    for(let j=0;j<24;j++) {
      const angle=j/24*2*Math.PI
      positions.push(half*Math.sin(angle),i/160,.04+.094*Math.cos(angle))
    }
  }
  // Whisker tips can be wider than the shoulders. They must stay on the
  // skull even when the sleeve bones are folded down for the close-up.
  positions.push(.32,.87,.14,-.32,.87,.14)
  const p=new Float32Array(positions), marks=markVito(p)
  assert.ok(marks.arms && marks.chin<marks.eyes[0] && marks.shoulder<marks.neck)
  assert.ok(Math.abs((marks.eyes[0]-marks.crop)*marks.height-2.08)<1e-5)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(p.slice(),3))
  const mesh=new T.Mesh(geo)
  mesh.name='tripo_node_custom'
  const scene=new T.Group().add(mesh)
  assert.equal(calibrate(scene,'vito'),null)
  mesh.userData.noirVito={...marks,x:NaN}
  assert.equal(calibrate(scene,'vito'),null)
  mesh.userData.noirVito=marks
  assert.equal(calibrate(scene,'luca'),null)
  assert.equal(calibrate(scene,'vito').retake,true)
  const model=scene.children[0]
  assert.equal(model.isSkinnedMesh,true)
  assert.deepEqual(geo.attributes.position.array,p)
  assert.equal(model.skeleton.getBoneByName('SleeveL').rotation.z,1.31)
  assert.equal(model.skeleton.getBoneByName('SleeveR').rotation.z,-1.31)
  for (let i=0;i<p.length/3;i++) if (p[3*i+1]>=marks.chin) {
    assert.equal(geo.attributes.skinIndex.getX(i),2)
    assert.equal(geo.attributes.skinWeight.getX(i),1)
  }
})

test('a grip adjustment survives a seek without moving the paper or accumulating an offset',async()=>{
  const {placeForTake}=await import('../tools/retake-pose.js')
  const hand=new T.Group(),wrist=new T.Group()
  wrist.name='ReceiptGrip'
  hand.add(wrist)
  const leaf=new T.Mesh(new T.PlaneGeometry())
  hand.add(leaf)
  hand.rotation.x=.3
  hand.updateMatrixWorld(true)
  const origin=leaf.matrixWorld.clone()
  const set={nodes:{hand_closeup:hand}}
  const marks={hd_receipt_paw:{yaw:90,size:110,y:13}}
  for(let n=0;n<3;n++){
    const undo=placeForTake(set,{},marks)
    assert.equal(wrist.position.y,.013)
    assert.equal(wrist.scale.x,1.1)
    assert.ok(Math.abs(wrist.quaternion.y-Math.SQRT1_2)<1e-7)
    hand.updateMatrixWorld(true)
    assert.ok(leaf.matrixWorld.equals(origin))
    undo()
    assert.equal(wrist.position.y,0)
    assert.equal(wrist.quaternion.y,0)
    assert.equal(wrist.scale.x,1)
  }
})

test('in an HD build a stale served GLB is rejected before uploading its textures',async()=>{
  const {matchesRetake}=await import('../src/retakes.js')
  const actor={mesh:0,name:'tripo_node_new'}
  assert.equal(matchesRetake('vito',[actor]),true)
  assert.equal(matchesRetake('vito',[actor],actor.name),false)
  actor.extras={noirVito:{height:12}}
  assert.equal(matchesRetake('vito',[actor],actor.name),true)
  assert.equal(matchesRetake('vito',[actor],'tripo_node_another'),false)
  assert.equal(matchesRetake('hd_telephone',[actor],'tripo_node_other'),false)
  assert.equal(matchesRetake('hd_telephone',[],actor.name),false)
})

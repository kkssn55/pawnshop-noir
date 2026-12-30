// The felt is made of triangles selected from the original stand. Cast
// rays to the two painted irises through the full-resolution fitted brim.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {calibrate} from '../../src/scene/tripo.js'
import {actor,drops} from '../../src/scene/acting.js'
import {fitCollector} from '../../src/scene/wardrobe.js'
import {seat,lens} from '../../src/live/rail.js'
import {readScan,stripe} from './scan-probes.mjs'

const scene=await readScan('vito'),fit=calibrate(scene,'vito',true)
assert.ok(fit && !fit.retake)
const parent=new T.Group(),model=new T.Group(),head=scene.getObjectByName('Head')
const origin=head.getWorldPosition(new T.Vector3())
scene.position.set(-(fit.x??0),-fit.crop,-(fit.z??0))
model.name='vito'
model.scale.setScalar(fit.height)
Object.assign(model.userData,{calibrated:true,portrait:fit.portrait})
model.add(scene)
parent.add(model)
parent.position.fromArray(seat)
parent.rotation.y=seat[3]
parent.scale.setScalar(.27)
const rack=await readScan('hd_coat_rack')
const hat=fitCollector(model,rack)
assert.equal(hat.userData.sourceTriangles,97968)
assert.equal(hat.geometry.index.count/3,23539)
assert.equal(hat.geometry.attributes.position.count,12978)
hat.material.side=T.DoubleSide
const eyes=[[-.016,.8327],[.0655,.8406]].map(([u,v])=>{
  // Same bind-space similarity transform as silhouette.js.
  const x=-.032+(u-fit.centre)*1.044
  const y=fit.glance+(v-fit.eye)*1.044
  const z=stripe(scene.children[0].geometry,x)(y)
  assert.ok(Number.isFinite(z))
  return new T.Vector3(x,y,z).sub(origin)
})
head.rotation.set(-.078,.093,0)
const beads=drops(parent)
const ray=new T.Raycaster(),look=new T.Vector3(),pupil=new T.Vector3(),dir=new T.Vector3()
const poses={wide:lens.wide,inspect:lens.inspect,eyes:lens.eyes,guest:lens.guest}
assert.ok(model.userData.fittedBrim)
console.log('pose,view,version,steps,left_blocked,right_blocked')
for(const kind of ['caught','wait','lie'])for(const calibrated of [false,true]) {
  // Reuse the identical HD hat for the two performances.
  model.userData.fittedBrim=calibrated
  head.rotation.set(-.078,.093,0)
  model.getObjectByName('Jacket').rotation.set(0,0,0)
  const animate=actor(2,parent,model,undefined,beads)
  const losses=Object.fromEntries(Object.entries(poses).map(([name])=>[name,[0,0]]))
  for(let step=0;step<=72;step++) {
    const u=step/72
    animate(kind,u,false)
    head.rotation.y+=seat[4]-.093
    head.rotation.x+=seat[5]+.078+.107
    parent.updateMatrixWorld(true)
    for(const [name,view]of Object.entries(poses)) {
      look.fromArray(view)
      for(const [i,p]of eyes.entries()) {
        pupil.copy(p).applyMatrix4(head.matrixWorld)
        dir.copy(pupil).sub(look)
        ray.far=dir.length()
        ray.set(look,dir.normalize())
        if(ray.intersectObject(hat,false).length)losses[name][i]++
      }
    }
  }
  for(const [name,sides]of Object.entries(losses)) {
    console.log([kind,name,calibrated?'new':'old',73,...sides].join(','))
    if(calibrated)assert.deepEqual(sides,[0,0])
  }
}

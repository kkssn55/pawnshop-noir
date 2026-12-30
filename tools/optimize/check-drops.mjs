// Check the animated droplets against the actual fitted triangles. Run from
// the repository root after npm ci in tools/optimize. No positions are saved
// back to the artist files. Writes one CSV row for each evaluated centre.
import {strict as assert} from 'node:assert'
import * as T from 'three'
import {readScan,stripe} from './scan-probes.mjs'
import {calibrate} from '../../src/scene/tripo.js'
import {actor,drops} from '../../src/scene/acting.js'
import {followFace} from '../../src/live/reaction.js'

console.log('scan,kind,bead,frame,age,local_x,local_y,local_z,skin_z,radius,offset,fit_error')
for(const [index,name] of ['luca','mara','vito'].entries()) {
  const scene=await readScan(name)
  const fit=calibrate(scene,name,true)
  if(fit?.retake){console.error('Unmarked replacement:',name);continue}
  assert.ok(fit?.height)
  const parent=new T.Group(),model=new T.Group()
  const head=scene.getObjectByName('Head')
  const origin=head.getWorldPosition(new T.Vector3())
  scene.position.set(-(fit.x??0),-fit.crop,-(fit.z??0))
  model.scale.setScalar(fit.height)
  model.userData.calibrated=true
  model.userData.fittedBrim=index===2
  model.add(scene)
  parent.add(model)
  parent.position.set(-.93,.375,-1.4)
  parent.rotation.set(0,.19,0)
  parent.scale.setScalar([.17164,.1592,.27][index])
  const beads=drops(parent),animate=actor(index,parent,model,undefined,beads)
  const place=followFace(model,head,beads),traces=[]
  assert.equal(typeof place,'function')
  let count=0,peak=0,gaps=0
  for(const kind of ['wait','lie','caught'])for(let frame=1;frame<72;frame++) {
    animate(kind,frame/72,false)
    head.rotation.x+=.13*Math.cos(frame/19)
    head.rotation.y+=.08*Math.sin(frame/11)
    place()
    for(const [i,b]of beads.entries()) {
      if(!b.visible)continue
      const p=b.position.clone().applyMatrix4(parent.matrixWorld)
        .applyMatrix4(head.matrixWorld.clone().invert()).add(origin)
      const path=traces[i]??={x:p.x,read:stripe(scene.children[0].geometry,p.x)}
      assert.ok(Math.abs(path.x-p.x)<1e-8)
      const z=path.read(p.y)
      assert.ok(Number.isFinite(z))
      const radius=.069*b.scale.x/fit.height
      const offset=p.z-z
      const fitError=offset-.030*b.scale.x/fit.height
      if(Math.abs(offset)>.91*radius)gaps++
      peak=Math.max(peak,Math.abs(fitError))
      count++
      console.log([name,kind,i,frame,...[b.userData.age,...p.toArray(),z,radius,offset,fitError].map(n=>n.toFixed(8))].join(','))
    }
  }
  console.error(name,count,peak,gaps)
  assert.ok(count>160)
  if(gaps)process.exitCode=1
}

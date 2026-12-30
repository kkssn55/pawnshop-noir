import { Vector3 } from 'three'
import { printFor } from '../../src/game/ledger.js'
import { pools } from '../../src/game/catalog.js'
import { Counter } from '../../src/scene/room.js'
import { loadModel } from '../../src/scene/models.js'

const scene = document.querySelector('canvas')
const canvas = () => document.createElement('canvas')
const read = slot => ['luca','mara','vito'].includes(slot) ? null : loadModel(slot)
const view = new Counter(scene,canvas(),read,canvas(),{light:true,progress(){}})
view.touch = view.economy = false
view.fullRatio = 1
view.setResolution(1)
window.lots = pools.flat().map(lot=>lot.model)

// No vertex can travel farther from the pivot in any rotation. Include
// every ink patch and its halo, even when invisible under the lamp. Both
// detail levels reuse subsets of the same scan. Leave room for the 0.001
// decal offset and round outward before writing the capture manifest.
function orbitRadius(pivot) {
  const inverse = pivot.matrixWorld.clone().invert()
  const point = new Vector3()
  let maxSq = 0
  pivot.traverse(node=>{
    if (!node.isMesh) return
    const position = node.geometry.getAttribute('position')
    const local = inverse.clone().multiply(node.matrixWorld)
    for (let i=0;i<position.count;i++) {
      point.fromBufferAttribute(position,i).applyMatrix4(local)
      maxSq = Math.max(maxSq,point.lengthSq())
    }
  })
  return Math.ceil(Math.sqrt(maxSq)*1000 + 5)/1000
}

// Only the initial desk-lamp pose is fixed. All UV marks, including the
// randomly assigned registry, are deliberately absent from the exposure.
window.arrange = async ({slot,span,size}) => {
  const item = pools.flat().find(lot=>lot.model===slot)
  // Registry digits vary from play to play. Their geometry is fixed.
  await view.showCase(pools.findIndex(pool=>pool.includes(item)),printFor(item,123,123))
  if (!view.subject.userData.calibrated || view.performer) throw Error('Check '+slot)
  view.render(0,null,false)
  const {focus,camera,renderer,evidence} = view
  const lens = camera.clone()
  lens.position.set(focus.position.x,focus.position.y,camera.position.z)
  lens.zoom = 10/(focus.scale.x*span)
  lens.updateProjectionMatrix()
  view.shadow.visible = false
  renderer.clear()
  renderer.render(evidence,lens)
  const plate = canvas()
  plate.width = plate.height = size
  const ctx = plate.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(scene,0,0,size,size)
  const pixels = ctx.getImageData(0,0,size,size).data
  for (let i=3;i<pixels.length;i+=4) {
    if (!pixels[i]) continue
    const x=(i>>2)%size, y=Math.floor((i>>2)/size)
    if (x<5 || x>size-6 || y<5 || y>size-6) throw Error(slot+' clipped at '+x+' '+y)
  }
  return {pose:item.pose,radius:orbitRadius(view.pivot),picture:plate.toDataURL('image/webp',.96)}
}

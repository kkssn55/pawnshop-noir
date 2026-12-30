import { Matrix4 } from 'three'

// Paths on the two cheeks in the local coordinates of the fitted Head.
// Measure from the original triangle intersections along +Z, in thousandths
// of a scan unit. Separate paths preserve Mara's asymmetric ruff. A future
// scan in the same slot must never inherit the previous visitor's markers.
const lines = {
  ae1643f9:{scale:.366,runs:[
    [55,103,75,64.8,62.9,62,59.3,51.2],
    [-55,103,75,61,60.2,58.4,56.7,48],
    [44,95,75,74.6,73.2,73,72.7,73.2,72.3,71,70.9]
  ]},
  '3093bbc3':{scale:.353,runs:[
    [-44,95,79,74.8,75.4,75.2,74,70],
    [55,95,73,64.2,62.6,62,62.3,61.5,59.5]
  ]},
  '1e907e6f':{scale:.322,runs:[
    [85,177,153,43.4,45.8,47.6,48.7,48.2],
    [-85,177,153,42.3,43.8,44.3,44.7,45],
    [74,174,154,52.4,54.9,56.7,56.2,56.7,56.9]
  ]}
}
const relative=new Matrix4()

export function followFace(model,head,beads) {
  const scan=model.children[0]?.children[0]
  const id=scan?.name?.match(/^tripo_node_([a-f0-9]{8})-/)?.[1]
  const path=lines[id]
  if(!path || !head || model.userData.retake)return
  // The droplets belong to the stage, not a disposable visitor. Apply
  // the final head transform after the director has added gaze and nod.
  return ()=>{
    if(!beads.some(b=>b.visible))return
    head.updateWorldMatrix(true,false)
    relative.copy(beads[0].parent.matrixWorld).invert().multiply(head.matrixWorld)
    beads.forEach((drop,i)=>{
      if(!drop.visible || !path.runs[i])return
      const data=path.runs[i]
      const age=drop.userData.age
      const u=age*(.27+.73*age)
      const s=u*(data.length-4)
      const k=Math.min(Math.floor(s),data.length-5)
      const z=data[k+3]+(s-k)*(data[k+4]-data[k+3])
      const scale=drop.scale.x*path.scale
      // Seat the meniscus in the fur. Move the centre out by a fraction
      // of its radius as it grows, then let the glint recede with it.
      const lift=.030*scale/model.scale.x
      drop.position.set(.001*data[0],.001*(data[1]+u*(data[2]-data[1])),.001*z+lift)
        .applyMatrix4(relative)
      drop.rotation.z=.095*Math.sign(data[0])
      drop.scale.set(scale,.847*scale,scale)
    })
  }
}

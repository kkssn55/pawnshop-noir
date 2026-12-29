import * as T from 'three'

// The centre of a room-sized scan may be behind the eye while its default
// bounding sphere still encloses the lens. Test each fixed instance against
// the real view planes. Keep the portal open throughout the door crossing.
const vp = new T.Matrix4()
const frustum = new T.Frustum()
const box = new T.Box3()
const through = new T.Box3(new T.Vector3(.465,-1.25,-3.76),new T.Vector3(2.013,1.81,-3.2))

export class Visibility {
  constructor(set,cast,latch) {
    this.set=set
    this.cast=cast
    this.models=[]
    for(const [name,node] of Object.entries(set.nodes)){
      if(!node.isObject3D||!node.visible||name==='crossing'||name==='door')continue
      const bounds=new T.Box3().setFromObject(node)
      if(!bounds.isEmpty())this.models.push({node,bounds})
    }
    for(const node of set.props.children) {
      // The brass key slides into the owner's hand. Its actual swept
      // position, not the tray where it started, owns the last few frames.
      this.models.push({node,bounds:new T.Box3().setFromObject(node),moves:node===latch})
    }
  }

  restore() {
    for(const {node} of this.models) node.visible=true
    this.set.street.visible=this.set.nodes.crossing.visible=this.cast.visible=true
  }
  update(camera,state) {
    const {set,cast}=this
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const z=camera.position.z
    const glimpse=state.door>0 && frustum.intersectsBox(through)
    // The opaque scanned window and its jamb hide the other room.
    const inside=glimpse||z>-4.26
    const outside=glimpse||z<-3.16
    set.street.visible=set.nodes.crossing.visible=outside
    for (const {node,bounds,moves} of this.models) {
      if (moves) bounds.setFromObject(node)
      node.visible=(bounds.min.z<=-3.15||inside) && frustum.intersectsBox(bounds)
    }
    cast.visible=true
    if (cast.children.length) {
      const [x,y,z]=state.guest
      box.min.set(x-.92,y-1.96,z-.96)
      box.max.set(x+.98,y+1.01,z+1.21)
      cast.visible=frustum.intersectsBox(box)
    }
  }
}

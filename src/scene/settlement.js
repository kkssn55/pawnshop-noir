import * as T from 'three'
import { liftFrom } from './props.js'

// Both the rehearsal set and the negative borrow the artist's geometry.
// Never dispose the library's materials or reshape the underlying scan.
function borrowed(scan) {
  const copy = scan.clone()
  copy.traverse(mesh => {
    if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true
  })
  return copy
}

// Match the envelope of the old prop, keeping the new proportions. The
// bundle's long edge points down the counter. Some scans arrive on edge.
export function cashBundle(scan) {
  const bundle = borrowed(scan)
  const bounds = new T.Box3().setFromObject(bundle)
  const size = bounds.getSize(new T.Vector3())
  if (size.y > Math.min(size.x,size.z)) {
    if (size.x < size.z) bundle.rotateZ(Math.PI/2)
    else bundle.rotateX(-Math.PI/2)
    bounds.setFromObject(bundle)
    bounds.getSize(size)
  }
  const centre = bounds.getCenter(new T.Vector3())
  const length = Math.max(size.x,size.z)
  if (!(length > 0)) throw Error('Empty cash bundle')
  bundle.position.sub(centre.setY(bounds.min.y))
  const axis = new T.Group()
  axis.add(bundle)
  axis.scale.setScalar(.512 / length)
  if (size.x > size.z) axis.rotation.y = -Math.PI/2
  const anchor = new T.Group()
  anchor.add(axis)
  return anchor
}

// Cut out the actual paper, including its curled lower edge. The original
// hand is fused to the paper above this cut. A fragment discard alone would
// still leave its shadow on the receipt. Keep the two existing stamp shaders.
export function signReceipt(set, scan, fit = {}) {
  const {hand_closeup:holder,duplicate} = set.nodes
  const slip = liftFrom(set.library.hand_closeup, '856431a2', (x,y,z) => z>.118 && y<.084)
  if (!slip) throw Error('Missing the original stamped slip')
  slip.mat.dispose()
  const meshes = [holder.children[0],duplicate.children[0]]
  const originals = meshes.map(m=>m.geometry)
  const paw = borrowed(scan)
  const wrist = new T.Group()
  wrist.add(paw)
  // Lay a horizontal forearm down the grip axis. A measured pose and a
  // point in the source scan can override this first-pass registration.
  const original = new T.Box3().setFromObject(paw).getSize(new T.Vector3())
  if (fit.rotation) wrist.rotation.set(...fit.rotation)
  else if (original.x > original.y && original.x > original.z) wrist.rotation.z = Math.PI/2
  else if (original.z > original.y) wrist.rotation.x = Math.PI/2
  const box = new T.Box3().setFromObject(wrist)
  const span = box.getSize(new T.Vector3())
  const scale = (fit.length ?? .84) / Math.max(span.x,span.y,span.z)
  const grasp = box.getCenter(new T.Vector3())
  grasp.y = box.min.y + .041*span.y
  if (fit.grip) grasp.fromArray(fit.grip).applyQuaternion(wrist.quaternion)
  else {
    // The cuff is often off-axis. Use the pads near the end of the scan,
    // not the sleeve centre, to place the contact against the paper.
    const pads=new T.Box3(), vertex=new T.Vector3()
    wrist.traverse(mesh=>{
      if (!mesh.isMesh) return
      const p=mesh.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        vertex.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
        if(vertex.y <= box.min.y + .087*span.y) pads.expandByPoint(vertex)
      }
    })
    if (!pads.isEmpty()) {
      const mid=pads.getCenter(new T.Vector3())
      grasp.set(mid.x,grasp.y,mid.z)
    }
  }
  wrist.scale.setScalar(scale)
  wrist.position.copy(grasp).multiplyScalar(-scale)
  // Rotate around the pinched paper, never around the middle of the cuff.
  const grip = new T.Group()
  grip.name = 'ReceiptGrip'
  grip.position.set(...(fit.contact || [-.219,.079,.139]))
  grip.add(wrist)
  holder.add(grip)
  for (const mesh of meshes) mesh.geometry = slip.geo
  // Seeking backwards uses the same animated parent. A later take may
  // use the composite scan again, so restore both original references.
  return () => {
    grip.removeFromParent()
    meshes.forEach((m,i) => { m.geometry = originals[i] })
    slip.geo.dispose()
  }
}

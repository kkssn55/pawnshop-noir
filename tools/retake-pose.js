import { MathUtils } from 'three'

// A single correction follows the subject across coverage. Apply it after
// blocking and undo it immediately so re-seeking never compounds a pose.
export function placeForTake(set, reel, placement) {
  if (!placement) return
  const targets = {
    hd_safe: set.nodes.safe,
    hd_telephone: set.nodes.telephone,
    vito: reel.vito,
    cash_bundle: reel.cash,
    hd_receipt_paw: set.nodes.hand_closeup.getObjectByName('ReceiptGrip')
  }
  const restore = []
  for (const [slot, values] of Object.entries(placement)) {
    const target = targets[slot]
    if (!target) continue
    const {x=0,y=0,z=0,yaw=0,pitch=0,roll=0,size=100} = values
    const {position:p, quaternion:q, scale:s} = target
    const origin = p.clone(), rotation = q.clone(), scale = s.clone()
    restore.push(()=>{
      p.copy(origin)
      q.copy(rotation)
      s.copy(scale)
      target.updateMatrixWorld(true)
    })
    p.x += x / 1000
    p.y += y / 1000
    p.z += z / 1000
    target.rotateY(MathUtils.degToRad(yaw))
    target.rotateX(MathUtils.degToRad(pitch))
    target.rotateZ(MathUtils.degToRad(roll))
    target.scale.multiplyScalar(size / 100)
    target.updateMatrixWorld(true)
  }
  return ()=>restore.forEach(rollback=>rollback())
}

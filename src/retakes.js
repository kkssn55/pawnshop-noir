// Supplied by the HD build after verifying all five scans. The regular
// 51-model release omits these keys and its archive remains self-contained.
const batch = typeof PAWNSHOP_HD === 'object' ? PAWNSHOP_HD : null
export const retakeRevision = batch?.revision || ''

// A stale CDN response can be a perfectly valid GLB in the wrong slot.
// Reject it before allocating textures or constructing the old rig.
export function matchesRetake(slot, nodes, expected = batch?.nodes?.[slot]) {
  if (!expected) return true
  const subject = nodes?.find(n=>n.mesh !== undefined)
  return subject?.name === expected && (slot !== 'vito' || !!subject.extras?.noirVito)
}

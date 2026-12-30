import { clamp, group, lathe, oval, surface, unlit } from './craft.js'

// Yaw, pitch, head tilt, lean, eye dart and number of beads. Positive
// rotation about X lowers the muzzle. Each visitor has their own tempo.
const performances = [
  { // Luca looks to the door and recoils.
    tempo: 18, eye: 2.27, temple: 1.06,
    lie: [-0.54, -0.14, 0.17, -0.15, -1, 3],
    wait: [-0.72, 0.06, -0.12, -0.13, -1, 2],
    caught: [0.28, 0.16, -0.19, 0.27, 1, 1]
  },
  { // Mara tilts her chin, looking past the appraiser.
    tempo: 12, eye: 2.34, temple: .98,
    lie: [0.41, 0.18, -0.24, -0.10, -1, 2],
    wait: [0.64, -0.16, 0.14, 0.08, 1, 1],
    caught: [-0.28, -0.19, 0.25, 0.17, 1, 2]
  },
  { // Vito lowers his head, then leans into a threat.
    tempo: 7, eye: 2.07, temple: 1.1,
    lie: [-0.25, 0.24, -0.09, -0.06, 1, 1],
    wait: [0.26, 0.23, 0.07, 0.15, -1, 1],
    caught: [0.13, 0.27, -0.16, 0.32, -1, 3]
  }
]

export function drops(parent) {
  const water = surface(0x9ce5ec, 0.11, 0.18, {
    transparent: true, opacity: 0.75, emissive: 0x236779, depthWrite: false
  })
  const shine = unlit(0xedffff)
  return [0, 1, 2].map(() => {
    const bead = group(parent)
    lathe(bead, water, [[0, -0.074], [0.052, -0.063], [0.069, -0.024],
      [0.058, 0.036], [0.015, 0.135], [0, 0.178]], 0, 0, 0, 14).name = 'Sweat'
    oval(bead, shine, 0.024, 0.017, 0.057, 0.014, 0.028, 0.009, 8)
    bead.visible = false
    return bead
  })
}

export function actor(index, parent, scan, fallback, beads = drops(parent)) {
  const spec = performances[index]
  const root = scan || fallback.root
  // An artist can opt in by exporting a neck pivot, an upper body and
  // a pupil group. Restore authored rest transforms before every reaction.
  const head = root.getObjectByName('Head')
  const jacket = scan?.getObjectByName('Jacket')
  const eyes = scan?.getObjectByName('Gaze')
  // The counter looks down from above the guest's left shoulder. Bring
  // the scanned eyeline up to the player, keeping the brim off the pupils.
  if (head && scan?.userData.calibrated && index < 2) {
    head.rotation.set(index === 0 ? -.354 : -.217, index === 0 ? .233 : .197, index === 0 ? -.018 : .031)
  }
  const fittedBrim = index === 2 && scan?.userData.fittedBrim
  const headRest = head?.rotation.clone()
  const jacketRest = jacket?.rotation.clone()
  const restX = eyes?.position.x
  const glanceX = eyes && !scan.userData.calibrated
    ? .052 / Math.max(.00001, eyes.parent.getWorldScale(root.position.clone()).x)
    : .009
  const original = root.rotation.clone()
  // The fallback cat has its own breathing/blinking pose every frame.
  return (kind, t, reduced) => {
    const [yaw, pitch, tilt, lean, gaze, count] = spec[kind] || [0, 0, 0, 0, 0, 0]
    const pose = Math.min(1, t * 8, (1 - t) * 3.8) * (reduced ? 0.5 : 1)
    const recoil = Math.sin(t * spec.tempo) * (1 - t) ** 2 * pose
    const glance = Math.min(1, t * 16, (1 - t) * 6)
    const weight = jacket || root
    root.rotation.copy(original)
    weight.rotation.x = (jacket ? jacketRest.x : original.x) + lean * (pose + recoil * 0.4)
    weight.rotation.z = (jacket ? jacketRest.z : original.z) + tilt * (pose * 0.38 - recoil * 0.65)
    if (head) {
      if (!fallback) head.rotation.copy(headRest)
      head.rotation.y += yaw * (pose + recoil * 0.42)
      // Let the shoulders carry the lunge. With this particular brim,
      // pitching the skull as well would bury both eyes for most of the
      // threat. Leave the turn, recoil, and an artist's own hat untouched.
      const lift = fittedBrim ? (kind === 'caught' ? .43 : kind === 'wait' ? .19 : 0) : 0
      head.rotation.x += (pitch - lift) * pose - Math.abs(tilt) * recoil * 0.61
      head.rotation.z += tilt * (pose + recoil * 0.73)
      // A scan has no movable iris. Lead with a quick turn, followed by
      // the larger recoil. Keep artist-supplied gaze rigs independent.
      if (scan?.userData.calibrated && !reduced) {
        head.rotation.y += .067 * gaze * glance
        head.rotation.x += .018 * Math.sin(t * spec.tempo * 1.53) * pose
      }
    } else root.rotation.y += yaw * pose
    if (eyes) eyes.position.x = restX + gaze * glanceX * glance
    if (fallback) fallback.eyes.forEach(eye => { eye.children[0].position.x = gaze * 0.043 * glance })
    beads.forEach((drop, i) => {
      const life = clamp((t - i * 0.115) / 0.74, 0, 1)
      drop.userData.age = life
      drop.visible = i < count && life > 0 && life < 1
      if (!drop.visible) return
      const x = (fallback ? 1.08 : spec.temple) + 0.075 * i
      const y = (fallback ? 2.88 : spec.eye) + 0.36 - life ** 2 * 1.18
      drop.position.set((i === 1 ? -1 : 1) * x - tilt * pose * 1.6, y, 2.21)
      drop.rotation.z = i === 1 ? -0.23 : 0.18
      drop.scale.setScalar(Math.sin(life * Math.PI) ** 0.46 * (1.19 - 0.17 * i))
    })
    return pose
  }
}

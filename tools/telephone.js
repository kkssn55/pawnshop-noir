import { Vector3 } from 'three'

// The Tripo receiver has a short lead that ends in mid-air. In the two
// macro shots bend its free end down into the side of the Bakelite base.
// Keep the original conductor, UVs and shader. Only this source export
// has the measured cross-section. Leave other telephones as supplied.
export function seatCord(phone) {
  phone.traverse(mesh => {
    if (!mesh.isMesh || !mesh.name.startsWith('tripo_node_be72e0fd') ||
        mesh.geometry.index?.count !== 97212*3 || mesh.userData.seated) return
    const geometry = mesh.geometry.clone()
    const { position, normal } = geometry.attributes
    const p = new Vector3(), n = new Vector3()
    let count = 0
    for (let i = 0; i < position.count; ++i) {
      p.fromBufferAttribute(position,i)
      if (p.x >= -.46 || p.y >= .54) continue
      const t = (.54 - p.y) / .1
      // Carry the cross-section around the bend so the lead keeps its
      // gauge as it turns into the side of the case.
      const offset = p.x + .489
      p.x += t*t*(.225*t - .31*offset)
      p.y -= t*t*(.72 - .396*t - .91*offset)
      p.z -= .052*t*t
      position.setXYZ(i,p.x,p.y,p.z)
      // Inverse transpose of the local bend, including the part of
      // the curve that meets the socket almost horizontally.
      n.fromBufferAttribute(normal,i)
      const a = 1 - .31*t*t, b = 6.2*t*offset - 6.75*t*t
      const c = .91*t*t, d = 1 + 14.4*t - 11.88*t*t - 18.2*t*offset
      const v = n.y - 1.04*t*n.z
      n.set(d*n.x - c*v, a*v - b*n.x, (a*d-b*c)*n.z).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
      count++
    }
    if (count !== 298) throw Error('Unexpected lead on the Tripo telephone')
    geometry.computeBoundingSphere()
    geometry.computeBoundingBox()
    mesh.geometry = geometry
    mesh.userData.seated = true
  })
}

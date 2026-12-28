import * as T from 'three'

// Only for macro photography of the original Tripo key board. Tripo welded
// the peg into the top of the bow. Split at the bow centre and fold the
// unobstructed half of the same scan over the peg, retaining its UVs, teeth
// and bevel. Work in the local frame after latchKey has laid it flat.
export function unhook(key) {
  if (!key?.name.startsWith('tripo_node_06e95967') || key.geometry.index.count < 6000) return
  const source = key.geometry
  const {position,normal,uv} = source.attributes
  const vertices = [], normals = [], coords = []
  const seam = -.041
  const point = index => {
    const i = source.index.getX(index)
    return [position.getX(i),position.getY(i),position.getZ(i),
      normal.getX(i),normal.getY(i),normal.getZ(i),uv.getX(i),uv.getY(i)]
  }
  const emit = (p, flip) => {
    const [x,y,z,nx,ny,nz,u,v] = p
    vertices.push(x,y,flip ? 2*seam-z : z)
    normals.push(nx,ny,flip ? -nz : nz)
    coords.push(u,v)
  }
  const cut = (polygon, line, sign) => {
    const result = []
    let prev = polygon.at(-1)
    for (const v of polygon) {
      const a = sign*(prev[2]-line), b = sign*(v[2]-line)
      if (a*b < 0) result.push(prev.map((n,i) => n+(v[i]-n)*a/(a-b)))
      if (b >= 0) result.push(v)
      prev = v
    }
    return result
  }
  for (let j=0; j<source.index.count; j+=3) {
    const clean = cut([point(j),point(j+1),point(j+2)], seam, 1)
    for (const flip of [false,true]) {
      const polygon = flip ? cut(clean,-.0125,-1) : clean
      for (let i=2; i<polygon.length; i++) {
        emit(polygon[0],flip)
        emit(polygon[flip ? i : i-1],flip)
        emit(polygon[flip ? i-1 : i],flip)
      }
    }
  }
  key.geometry = new T.BufferGeometry()
    .setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    .setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    .setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  source.dispose()
  key.material.roughness=.65
  key.material.emissive.setHex(0x180d03)
}

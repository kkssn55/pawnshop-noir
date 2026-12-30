// Keep the conversion path and the independent audit on the same
// decoded, indexed Tripo representation. Positions, normals and UVs
// remain distinct even where two UV islands meet on the same vertex.
export function scanGeometry(doc,sha) {
  const primitives = doc.listMeshes().flatMap(m => m.listPrimitives())
  if (primitives.length !== 1 || primitives[0].getMode() !== 4) throw Error('Expected a single scanned mesh')
  const mesh = primitives[0]
  const read = key => {
    const field = mesh.getAttribute(key)
    if (!field) throw Error('Missing '+key)
    const array = field.getArray()
    if (field.getNormalized() || !(array instanceof Float32Array)) throw Error('Expected floating-point '+key)
    return array
  }
  if (!mesh.getIndices()?.getCount()) throw Error('Expected indexed triangles')
  return { p:read('POSITION'), uv:read('TEXCOORD_0'), n:read('NORMAL'), tri:mesh.getIndices().getArray(),
    textures:doc.listTextures().map(t=>sha(t.getImage())).sort() }
}

function span(p, step) {
  let extent=0
  for(let i=0;i<step;i++) {
    let min=Infinity, max=-Infinity
    for(let j=i;j<p.length;j+=step) {
      min=Math.min(min,p[j])
      max=Math.max(max,p[j])
    }
    extent=Math.max(extent,max-min)
  }
  return extent
}

// Use full positions and texture coordinates for the comparison. The grid
// merely accelerates the search. It cannot hide a mismatched or missing face.
export function verifyGeometry(a,b) {
  if(a.tri.length!==b.tri.length || a.tri.length%3) throw Error('Changed triangle count')
  if(JSON.stringify(a.textures)!==JSON.stringify(b.textures))throw Error('Image mismatch')
  const total=a.tri.length/3
  const size=span(a.p,3), tex=span(a.uv,2)
  if(!Number.isFinite(tex) || !(size>0) || !Number.isFinite(size))throw Error('Invalid scan extent')
  const xyz=size*.56/(2**18-1), uv=tex*.56/(2**16-1)
  // A three-dimensional bin is wider than the permitted error. Search
  // adjacent bins if the reference corner is close to a cell boundary.
  const grid=8192/size
  const hash=(x,y,z)=>(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)) & mask
  const buckets=new Int32Array(2**Math.ceil(Math.log2(2*total)))
  const mask=buckets.length-1
  const next=new Int32Array(total)
  for(let f=0;f<total;f++) {
    const i=3*b.tri[f*3]
    const k=hash(Math.floor(b.p[i]*grid),Math.floor(b.p[i+1]*grid),Math.floor(b.p[i+2]*grid))
    next[f]=buckets[k]
    buckets[k]=f+1
  }
  let matched=0, worst=0, texture=0, sum=0, cos=1, undefinedNormals=0
  function match(face,rotation,slot) {
    let prev=-1
    for(let token=buckets[slot];token;token=next[prev]) {
      const f=token-1
      let valid=true, longest=0, squared=0, distance=0, minDot=1, zeros=0
      for(let c=0;c<3;c++) {
        // Rotating the three corners is permitted. Reversing them is not.
        const i=a.tri[face*3+(rotation+c)%3], j=b.tri[f*3+c]
        const dx=a.p[i*3]-b.p[j*3],dy=a.p[i*3+1]-b.p[j*3+1],dz=a.p[i*3+2]-b.p[j*3+2]
        const du=a.uv[i*2]-b.uv[j*2],dv=a.uv[i*2+1]-b.uv[j*2+1]
        if(!(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))<=xyz && Math.max(Math.abs(du),Math.abs(dv))<=uv)){
          valid=false
          break
        }
        const x=a.n[i*3],y=a.n[i*3+1],z=a.n[i*3+2]
        const u=b.n[j*3],v=b.n[j*3+1],w=b.n[j*3+2]
        const mag=Math.sqrt((x*x+y*y+z*z)*(u*u+v*v+w*w))
        if(mag>0){
          const dot=(x*u+y*v+z*w)/mag
          if(!(dot>=.999999)) {valid=false;break}
          minDot=Math.min(minDot,dot)
        } else zeros++
        const d=dx*dx+dy*dy+dz*dz
        longest=Math.max(longest,d)
        squared+=d
        distance=Math.max(distance,Math.abs(du),Math.abs(dv))
      }
      if(valid) {
        if(prev<0)buckets[slot]=next[f]
        else next[prev]=next[f]
        worst=Math.max(worst,longest)
        sum+=squared
        texture=Math.max(texture,distance)
        cos=Math.min(cos,minDot)
        undefinedNormals+=zeros
        return true
      }
      prev=f
    }
    return false
  }
  outer:for(let f=0;f<total;f++) {
    for(let r=0;r<3;r++) {
      const first=a.tri[3*f+r]*3
      const x=a.p[first],y=a.p[first+1],z=a.p[first+2]
      for(let u=Math.floor((x-xyz)*grid);u<=Math.floor((x+xyz)*grid);u++)
        for(let v=Math.floor((y-xyz)*grid);v<=Math.floor((y+xyz)*grid);v++)
          for(let w=Math.floor((z-xyz)*grid);w<=Math.floor((z+xyz)*grid);w++) {
            const slot=hash(u,v,w)
            if(buckets[slot]!==0 && match(f,r,slot)){matched++;continue outer}
          }
    }
  }
  return {
    triangles:total, matched_oriented_triangles:matched, unmatched:total-matched,
    vertices_in:a.p.length/3, vertices_out:b.p.length/3, identical_images:a.textures.length,
    max_position_ppm:(Math.sqrt(worst)/size*1e6).toFixed(6),
    rms_position_ppm:matched?(Math.sqrt(sum/(3*matched))/size*1e6).toFixed(6):null,
    max_uv_px_at_4096:(texture*4096).toFixed(6),
    max_normal_deg:(Math.acos(cos)*180/Math.PI).toFixed(6),
    undefined_normal_corners:undefinedNormals
  }
}

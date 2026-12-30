import * as T from 'three'

// Sort *all* source triangles into short, spatially coherent index ranges.
// Positions, normals, UVs and winding stay byte-for-byte as decoded. Range
// tests below are conservative, even when the performer turns their head.
// This function is self-contained so it can run in a disposable Worker.
export function partition(points, index, batch = 192) {
  const count = index.length / 3
  const grid = new Uint32Array(512)
  for (let i=0; i<512; i++) {
    let x=i
    x=(x|x<<16)&0x30000ff
    x=(x|x<<8)&0x300f00f
    x=(x|x<<4)&0x30c30c3
    grid[i]=(x|x<<2)&0x9249249
  }
  const bins=new Uint32Array(32768)
  const high=new Uint32Array(32768)
  const keys=new Uint32Array(count)
  const bucket=new Uint32Array(count)
  const ordered=new Uint32Array(count)
  // Coordinates are the original Tripo unit volumes before the stage fit.
  // Include the octant of the normal only for stable back-facing groups.
  for (let j=0,i=0; j<count; j++,i+=3) {
    const a=3*index[i], b=3*index[i+1], c=3*index[i+2]
    const x=points[a], y=points[a+1], z=points[a+2]
    const bx=points[b]-x, by=points[b+1]-y, bz=points[b+2]-z
    const cx=points[c]-x, cy=points[c+1]-y, cz=points[c+2]-z
    const nx=by*cz-bz*cy, ny=bz*cx-bx*cz, nz=bx*cy-by*cx
    const X=Math.abs(nx), Y=Math.abs(ny), Z=Math.abs(nz)
    const side=X>Y&&X>Z?(nx>0?0:1):Y>Z?(ny>0?2:3):(nz>0?4:5)
    // Keep neighbouring islands in one range, separate opposite sides.
    const cell=grid[((x+(bx+cx)/3)*501+256)&511] |
        grid[((y+(by+cy)/3)*501)&511]<<1 | grid[((z+(bz+cz)/3)*501+256)&511]<<2
    // Keep neighbouring triangles of a similar orientation together. A
    // 4x4 direction grid on each major face tightens the cone, especially
    // around a moving coat. The rejection test still uses the true normals.
    const m=Math.max(X,Y,Z,1e-25)
    const u=Math.min(3,((side<=1?ny:nx)/m+1)*2|0)
    const v=Math.min(3,((side<=3?nz:ny)/m+1)*2|0)
    const face=(side<<4)|((u&2)<<2)|((v&2)<<1)|((u&1)<<1)|(v&1)
    const key=((cell>>>12)<<15)|(face<<8)|((cell>>>4)&255)
    keys[j]=key
    bins[key&32767]++
    high[key>>>15]++
  }
  for(let i=0,a=0,b=0;i<32768;i++) {
    const x=bins[i],y=high[i]
    bins[i]=a;high[i]=b;a+=x;b+=y
  }
  for(let i=0;i<count;i++) bucket[bins[keys[i]&32767]++]=i
  for(let i=0;i<count;i++) {
    const id=bucket[i]
    ordered[high[keys[id]>>>15]++]=id
  }
  const sequence=new index.constructor(index.length)
  const groups=Math.ceil(count/batch)
  const boxes = new Float32Array(groups*12)
  // A conservative upper bound of n.(eye-v0) over all triangles in
  // a packet is sufficient to discard *only* entirely back-facing sets.
  for (let start=0,g=0;start<count;start+=batch,g+=12) {
    const end=Math.min(start+batch,count)
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity
    let nx=0,ny=0,nz=0
    for(let t=start;t<end;t++) {
      const j=ordered[t]*3
      for(let s=0;s<3;s++) {
        const id=index[j+s]
        sequence[3*t+s]=id
        const p=id*3
        minX=Math.min(minX,points[p])
        maxX=Math.max(maxX,points[p])
        minY=Math.min(minY,points[p+1])
        maxY=Math.max(maxY,points[p+1])
        minZ=Math.min(minZ,points[p+2])
        maxZ=Math.max(maxZ,points[p+2])
      }
      const a=3*index[j], b=3*index[j+1], c=3*index[j+2]
      const x=points[a], y=points[a+1], z=points[a+2]
      const bx=points[b]-x, by=points[b+1]-y, bz=points[b+2]-z
      const cx=points[c]-x, cy=points[c+1]-y, cz=points[c+2]-z
      nx+=by*cz-bz*cy;ny+=bz*cx-bx*cz;nz+=bx*cy-by*cx
    }
    const ax=(maxX+minX)*.5,ay=(maxY+minY)*.5,az=(maxZ+minZ)*.5
    const rx=(maxX-minX)*.5,ry=(maxY-minY)*.5,rz=(maxZ-minZ)*.5
    const mag=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-26)
    nx*=mag;ny*=mag;nz*=mag
    let deviation=1
    for(let i=start*3;i<end*3;i+=3) {
      const a=sequence[i]*3,b=sequence[i+1]*3,c=sequence[i+2]*3
      const x=points[a], y=points[a+1], z=points[a+2]
      const bx=points[b]-x,by=points[b+1]-y,bz=points[b+2]-z
      const cx=points[c]-x,cy=points[c+1]-y,cz=points[c+2]-z
      const u=by*cz-bz*cy,v=bz*cx-bx*cz,w=bx*cy-by*cx
      const l=u*u+v*v+w*w
      if(l>0) deviation=Math.min(deviation,(nx*u+ny*v+nz*w)/Math.sqrt(l))
      if(deviation<=0) break
    }
    boxes[g]=ax; boxes[g+1]=ay; boxes[g+2]=az
    boxes[g+3]=rx;boxes[g+4]=ry;boxes[g+5]=rz
    boxes[g+6]=nx;boxes[g+7]=ny;boxes[g+8]=nz
    boxes[g+9]=deviation>0?Math.sqrt(Math.max(0,1-deviation*deviation)):2
    boxes[g+10]=Math.sqrt(rx*rx+ry*ry+rz*rz)
    boxes[g+11]=end*3
  }
  return {sequence,boxes}
}

function work() {
  const text='const cluster='+partition.toString()+
    ';self.onmessage=({data:[p,i]})=>{const {sequence,boxes}=cluster(p,i);self.postMessage({p,sequence,boxes},[p.buffer,sequence.buffer,boxes.buffer])}'
  const url=URL.createObjectURL(new Blob([text],{type:'text/javascript'}))
  try {return new Worker(url)}
  finally {URL.revokeObjectURL(url)}
}

export async function preparePackets(model) {
  const mesh=model.children[0]?.children[0], geo=mesh?.geometry
  if(!mesh?.stride || !geo?.index || geo.index.count<1e6) return
  const attr=geo.getAttribute('position'),idx=geo.index
  const p=attr.array,i=idx.array
  if(p.byteLength!==p.buffer.byteLength || i.byteLength!==i.buffer.byteLength || p.buffer===i.buffer) return
  if (typeof Worker!=='function') return
  let w
  try{ w=work() } catch { return }
  try {
    const packet=await new Promise((resolve,reject)=>{
      w.onmessage=e=>resolve(e.data)
      w.onerror=e=>reject(Error(e.message))
      w.postMessage([p,i],[p.buffer,i.buffer])
    })
    attr.array=packet.p
    idx.array=packet.sequence
    mesh.visibility=packet.boxes
  } finally {w.terminate()}
}

const inverse=new T.Matrix4()
// A heel below the last weight of the walk and fully on one side of
// the seam undergoes exactly the rigid hip motion in rig.js. Transform
// the eye/frustum instead of expanding a whole leg's swept volume.
function footVolume() {
  const pose=new T.Matrix4()
  const joint=new T.Matrix4()
  const leg=new Volume()
  return (camera,mesh,stride,hip)=>{
    pose.makeTranslation(0,.481,hip).multiply(joint.makeRotationX(stride*.388))
      .multiply(joint.makeTranslation(0,-.481,-hip))
    return leg.from(camera,mesh,pose)
  }
}

// Each list of 6 planes is in the untransformed export's coordinates.
// A single plane must reject every possible skin transform of a packet.
class Volume {
  constructor() {
    this.matrix=new T.Matrix4()
    this.clip=new T.Matrix4()
    this.frustum=new T.Frustum()
    this.eye=new T.Vector3()
  }
  from(camera,model,bone,screen) {
    const m=this.matrix.multiplyMatrices(camera.matrixWorldInverse,model)
    if (bone) m.multiply(bone)
    this.eye.setFromMatrixPosition(inverse.copy(m).invert())
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,m))
    if(screen)this.plane=screen(this.plane||new T.Vector4(),m)
    else this.plane=null
    return this
  }
}

function visible(boxes,k,volume,coat,face,stride,profile,cull,left,right) {
  const x=boxes[k],y=boxes[k+1],z=boxes[k+2]
  const rx=boxes[k+3]+.000001,ry=boxes[k+4]+.000001,rz=boxes[k+5]+.000001
  const bottom=y-ry,top=y+ry
  const head=top>profile.neck-.029
  const body=top>profile.shoulder-.07&&bottom<profile.chin
  const leg=bottom<profile.shoulder+.064
  const foot=stride&&top<.31&&top<=profile.shoulder-.07&&(
    x+rx<profile.x-.018?left:x-rx>profile.x+.018?right:null)
  const walk=stride&&!foot&&bottom<.564?Math.abs(stride)*.388*(Math.abs(y-.481)+ry+Math.abs(z-profile.z)+rz):0
  const box=head?face:body?coat:foot||volume
  const rigid=head+body+leg===1
  // Packets below the desk edge cannot be visible from the teller's
  // lens. The cut is conservative and includes the width of the walk.
  if(box.plane && (rigid || !stride) &&
     behind(box.plane,x,y,z,rx,ry+walk,rz+walk)) {
    // A sleeve is a convex blend of the bind, jacket and head positions.
    // Reject a flexible patch only if every contributing pose is hidden.
    if (rigid || ((!head || !body || behind(coat.plane,x,y,z,rx,ry,rz)) &&
                  (!leg || behind(volume.plane,x,y,z,rx,ry,rz)))) return false
  }
  const a=box.frustum.planes, b=coat.frustum.planes, c=volume.frustum.planes
  for(let i=0;i<6;i++) {
    if(!away(a[i],x,y,z,rx,ry+walk,rz+walk)) continue
    if(!rigid) {
      if(body && head && !away(b[i],x,y,z,rx,ry+walk,rz+walk)) continue
      if(leg && !away(c[i],x,y,z,rx,ry+walk,rz+walk)) continue
    }
    return false
  }
  // The projection of a sphere of radius r onto a unit direction is
  // no wider than r. Near a contour or a flexible joint, draw everything.
  if(cull && rigid && !walk && boxes[k+9]<1) {
    const u=x-box.eye.x,v=y-box.eye.y,w=z-box.eye.z
    const projected=u*boxes[k+6]+v*boxes[k+7]+w*boxes[k+8]
    if(projected>boxes[k+9]*Math.sqrt(u*u+v*v+w*w)+boxes[k+10]+.00001)return false
  }
  return true
}
function behind(n,x,y,z,rx,ry,rz) {
  return n.w+n.x*x+n.y*y+n.z*z+Math.abs(n.x)*rx+Math.abs(n.y)*ry+Math.abs(n.z)*rz<-.00001
}
function away(p,x,y,z,rx,ry,rz){
  const n=p.normal
  return p.constant+x*n.x+y*n.y+z*n.z+rx*Math.abs(n.x)+ry*Math.abs(n.y)+rz*Math.abs(n.z)<0
}

// r180's indexed batched draw contract. One transform, many ranges.
// The vertex shader uses the actual bone transforms, never an indirection
// texture. Switching off the extension falls back to ordinary indexed draws.
const unbatched=new WeakSet()
function spans(mesh,length) {
  const starts=new Int32Array(length), counts=new Int32Array(length)
  Object.assign(mesh,{isBatchedMesh:true,_multiDrawInstances:null,_multiDrawStarts:starts,_multiDrawCounts:counts,
    _multiDrawCount:1,_colorsTexture:null,colorTexture:null,_matricesTexture:null,_indirectTexture:null})
  counts[0]=mesh.geometry.index.count
  const mat=mesh.material
  if(!unbatched.has(mat)) {
    unbatched.add(mat)
    const compile=mat.onBeforeCompile
    mat.onBeforeCompile=function(shader,r) {
      compile.call(this,shader,r)
      shader.vertexShader='#undef USE_BATCHING\n'+shader.vertexShader
    }
  }
  return {starts,counts,width:mesh.geometry.index.array.BYTES_PER_ELEMENT}
}

const fixed=new WeakMap()
const block=192*3
function fixedBounds(geo) {
  const p=geo.attributes.position
  const idx=geo.index.array
  // Draco's adjacent faces usually share a patch. Keep their exact order
  // and all original buffers. Repeated wall panels share the same table.
  const bounds=[]
  for(let offset=0;offset<idx.length;offset+=block) {
    const end=Math.min(idx.length,offset+block)
    const box=new T.Box3(), v=new T.Vector3()
    for(let i=offset;i<end;i++)box.expandByPoint(v.fromBufferAttribute(p,idx[i]))
    bounds.push(box.expandByScalar(.00001))
  }
  fixed.set(geo,bounds)
  return bounds
}

export function fixedPackets(mesh,renderer) {
  const geo=mesh.geometry
  if(mesh.isBatchedMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh ||
    mesh.material?.transparent || !geo.index || geo.index.count<200000 || geo.groups.length ||
    geo.morphAttributes.position || !renderer.extensions.has('WEBGL_multi_draw'))return
  const boxes=fixed.get(geo)||fixedBounds(geo)
  const {starts,counts,width}=spans(mesh,boxes.length)
  const previous=mesh.onBeforeRender
  const space=new T.Matrix4(), frustum=new T.Frustum()
  const projected=new T.Matrix4()
  let fresh=true
  mesh.onBeforeRender=function(r,s,camera,...args) {
    previous.call(this,r,s,camera,...args)
    space.multiplyMatrices(camera.matrixWorldInverse,this.matrixWorld)
    space.premultiply(camera.projectionMatrix)
    // The colour target and native depth draw share the exact same
    // clipping planes. A stationary room may also stay behind a moving
    // guest. Reuse the packet list, never the depth samples themselves.
    if(!fresh && space.equals(projected))return
    fresh=false
    projected.copy(space)
    frustum.setFromProjectionMatrix(space)
    let start=-1, count=0
    for(let i=0;i<boxes.length;i++) {
      if(frustum.intersectsBox(boxes[i])) {
        if(start<0) start=i*block
      } else if(start>=0) {
        starts[count]=start*width
        counts[count++]=i*block-start
        start=-1
      }
    }
    if(start>=0) {
      starts[count]=start*width
      counts[count++]=geo.index.count-start
    }
    this._multiDrawCount=count
  }
}

// Two levels share the same index buffer. A broad bound only skips
// tests for consecutive, invisible packets. It never accepts a face or
// changes a cone. Bound every child including the original rounding pad.
function enclose(boxes,stride) {
  const outer=new Float64Array(Math.ceil(boxes.length/stride)*12)
  for(let j=0,p=0;j<boxes.length;j+=stride,p+=12){
    const stop=Math.min(boxes.length,j+stride)
    for(let axis=0;axis<3;axis++) {
      let min=Infinity,max=-Infinity
      for(let i=j+axis;i<stop;i+=12) {
        min=Math.min(min,boxes[i]-boxes[i+3])
        max=Math.max(max,boxes[i]+boxes[i+3])
      }
      outer[p+axis]=(min+max)*.5
      outer[p+axis+3]=(max-min)*.5+.000004
    }
    outer[p+9]=2
  }
  return outer
}

export function installPackets(root,renderer,shop=false) {
  const mesh=root.children[0]?.children[0]
  if(!mesh?.visibility || mesh.isBatchedMesh) return
  const boxes=mesh.visibility
  const span=36*12
  const outside=boxes.length>span ? enclose(boxes,span) : null
  const {starts,counts,width}=spans(mesh,boxes.length/12)
  const multiple=renderer.extensions.has('WEBGL_multi_draw')
  const unite=multiple?0:192*3*8
  const previous=mesh.onBeforeRender
  const leftFoot=footVolume(), rightFoot=footVolume()
  const bind=new Volume(), jacket=new Volume(), head=new Volume()
  const mat=mesh.material
  mesh.onBeforeRender=(r,s,camera)=>{
    previous()
    const {body,face,profile}=mesh.rig
    const eye=camera.position
    // Conservative silhouette of the opaque walnut counter, in metres.
    // Apply only within the counter's verified lens/actor corridor.
    const wz=mesh.matrixWorld.elements[14], wx=mesh.matrixWorld.elements[12]
    let plane
    if(shop && eye.z>=.05 && eye.x>=-1.4 && eye.x<=1.5 && eye.y>=.46 &&
      wz>=-2.36 && wz<=-1.1 && wx>=-1.36 && wx<.47) {
      const slope=(eye.y+.069)/(eye.z+.738)
      const toWorld=camera.matrixWorld
      const view=new T.Vector4(0,1,-slope,.069-slope*.738).applyMatrix4(inverse.copy(toWorld).transpose())
      plane=(target,m)=>target.copy(view).applyMatrix4(inverse.copy(m).transpose())
    }
    bind.from(camera,mesh.matrixWorld,null,plane)
    jacket.from(camera,mesh.matrixWorld,body,plane)
    head.from(camera,mesh.matrixWorld,face,plane)
    const stride=mesh.stride.value
    const left=stride&&leftFoot(camera,mesh.matrixWorld,-stride,profile.z)
    const right=stride&&rightFoot(camera,mesh.matrixWorld,stride,profile.z)
    const single=mat.side===T.FrontSide
    let count=0,start=0,tail=-Infinity
    for(let base=0,h=0;base<boxes.length;base+=span,h+=12) {
      const stop=Math.min(boxes.length,base+span)
      // Opposite feet move in opposite directions. In a walking pose
      // keep each leg's individual swept bound right up to the waist.
      if(outside && (!stride || outside[h+1]-outside[h+4]>.57) &&
         !visible(outside,h,bind,jacket,head,stride,profile,false,left,right)) {
        start=boxes[stop-1]
        continue
      }
      for(let k=base;k<stop;k+=12) {
        const end=boxes[k+11]
        if(visible(boxes,k,bind,jacket,head,stride,profile,single,left,right)) {
          if(start-tail>unite) {
            starts[count]=start*width
            counts[count]=end-start
            count++
          } else counts[count-1]+=end-tail
          tail=end
        }
        start=end
      }
    }
    mesh._multiDrawCount=count
  }
}

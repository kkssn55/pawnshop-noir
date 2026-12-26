import * as T from 'three'

// Work in the pan socket, where the pose is independent of beam rotation.
// Project triangles down onto a 2.6 mm grid, retaining both faces of a
// piece. A corner of a bar or the edge of a tipped coin can be its first
// point of contact. The mesh origin alone gives a visible gap in close-up.
const N=129, centre=64, pitch=118
const field=()=>new Float32Array(N*N)

// Include the point of a tipped object even when it falls between four
// grid samples. Interpolate only over a continuous patch of support.
function contact(field,x,z) {
  if(x<0||z<0||x>=N-1||z>=N-1)return -Infinity
  const i=Math.floor(x), j=Math.floor(z), k=i+j*N
  const a=field[k],b=field[k+1],c=field[k+N],d=field[k+N+1]
  if(!Number.isFinite(a+b+c+d))return -Infinity
  const u=x-i, v=z-j
  return (1-v)*(a+(b-a)*u)+v*(c+(d-c)*u)
}

function project(socket,subject,upper,lower,limit,support) {
  let first=-Infinity
  const fromWorld=socket.matrixWorld.clone().invert()
  const matrix=new T.Matrix4()
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  subject.traverse(n=>{
    if(!n.isMesh || !n.geometry.index)return
    const {index,attributes}=n.geometry
    matrix.multiplyMatrices(fromWorld,n.matrixWorld)
    const read=(v,i)=>{
      v.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(matrix)
      v.x=centre+pitch*v.x
      v.z=centre+pitch*v.z
      if(support)first=Math.max(first,contact(support,v.x,v.z)-v.y)
    }
    for(let i=0;i<index.count;i+=3){
      // The sleeve follows a shader joint. Only the rigid pads can
      // actually touch the goods, never the undeformed sleeve vertices.
      if(attributes.arm && attributes.arm.getX(index.getX(i))>0)continue
      read(a,i)
      read(b,i+1)
      read(c,i+2)
      if(Math.max(a.y,b.y,c.y)>limit)continue // leave the chains out
      const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)))
      const x1=Math.min(N-1,Math.floor(Math.max(a.x,b.x,c.x)))
      const z0=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)))
      const z1=Math.min(N-1,Math.floor(Math.max(a.z,b.z,c.z)))
      b.sub(a)
      c.sub(a)
      const det=b.x*c.z-b.z*c.x
      if(Math.abs(det)<1e-9)continue
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const u=((x-a.x)*c.z-(z-a.z)*c.x)/det
        const v=((z-a.z)*b.x-(x-a.x)*b.z)/det
        if(u<0 || v<0 || u+v>1)continue
        const h=a.y+b.y*u+c.y*v
        const k=z*N+x
        if(upper)upper[k]=Math.max(upper[k],h)
        if(lower)lower[k]=Math.min(lower[k],h)
      }
    }
  })
  return first
}

// The inspector reaches for the back-left cell. Use a tighter patch
// (1 mm in world space) and test the actual palm against all overlapping
// goods. The tallest item can be on the other side of the pan. A cover
// can bridge levels. Neither is represented by a single pile height.
export function palmHeight(paw,rack,cover,x,z) {
  const unit=.118
  const patch={matrixWorld:new T.Matrix4().makeScale(unit,unit,unit).setPosition(x,0,z+.046)}
  const surface=field().fill(-Infinity),pad=field().fill(Infinity)
  for(const load of [rack,cover])if(load?.visible){
    load.updateWorldMatrix(true,true)
    project(patch,load,surface,null,Infinity)
  }
  paw.updateWorldMatrix(true,true)
  let delta=project(patch,paw,null,pad,Infinity,surface)
  for(let i=0;i<surface.length;i++)delta=Math.max(delta,surface[i]-pad[i])
  if(Number.isFinite(delta))return paw.position.y+unit*delta
}

// Only recompute on a change of contents. Neither a new frame nor a
// different camera needs to project the pieces again.
export function panFit(socket,tray,limit) {
  if(!tray)return
  const plate=field().fill(-Infinity)
  socket.updateWorldMatrix(true,false)
  tray.updateWorldMatrix(true,false)
  project(socket,tray,plate,null,limit)
  const pile=plate.slice(),top=field(),bottom=field()
  return {
    reset(){pile.set(plate)},
    place(piece,fallback) {
      piece.position.y=0
      piece.updateWorldMatrix(true,true)
      let dy=project(socket,piece,top.fill(-Infinity),bottom.fill(Infinity),Infinity,pile)
      for(let i=0;i<pile.length;i++)dy=Math.max(dy,pile[i]-bottom[i])
      if(!Number.isFinite(dy))dy=fallback
      else dy+=.0009 // one tenth of a sample of clearance at the bevel
      for(let i=0;i<pile.length;i++)pile[i]=Math.max(pile[i],top[i]+dy)
      piece.position.y=dy
      return dy
    }
  }
}

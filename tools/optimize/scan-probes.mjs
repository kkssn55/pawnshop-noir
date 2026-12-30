// Decode the real positions and seams for offline, CPU-only rig checks.
import * as T from 'three'
import {join} from 'node:path'
import {NodeIO} from '@gltf-transform/core'
import {KHRDracoMeshCompression} from '@gltf-transform/extensions'
import draco from 'draco3dgltf'

const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()})

export async function readScan(name,directory='assets/models/') {
  const doc=await io.read(join(directory,name+'.glb'))
  const source=doc.getRoot().listMeshes()[0].listPrimitives()[0]
  const geometry=new T.BufferGeometry()
  for(const [field,key] of [['position','POSITION'],['normal','NORMAL'],['uv','TEXCOORD_0']]){
    const a=source.getAttribute(key)
    geometry.setAttribute(field,new T.BufferAttribute(a.getArray(),a.getElementSize()))
  }
  geometry.setIndex(new T.BufferAttribute(source.getIndices().getArray(),1))
  const scene=new T.Group(),m=new T.Mesh(geometry,new T.MeshStandardMaterial())
  m.name=doc.getRoot().listNodes()[0].getName()
  scene.add(m)
  scene.userData.atlases=doc.getRoot().listTextures().map(t=>t.getSize()?.join('x')??'?')
  return scene
}

// A stripe of the scan under the measured path. Interpolate the front
// surface itself, not a box, silhouette or the nearest isolated vertex.
export function stripe(g,x) {
  const p=g.attributes.position.array,j=g.index.array
  const candidates=[]
  for(let i=0;i<j.length;i+=3){
    const a=j[i]*3,b=j[i+1]*3,c=j[i+2]*3
    if(Math.min(p[a],p[b],p[c])<=x && Math.max(p[a],p[b],p[c])>=x)candidates.push(a,b,c)
  }
  return y=>{
    let z=-Infinity
    for(let i=0;i<candidates.length;i+=3){
      const a=candidates[i],b=candidates[i+1],c=candidates[i+2]
      const ax=p[b]-p[a],ay=p[b+1]-p[a+1],bx=p[c]-p[a],by=p[c+1]-p[a+1]
      const area=ax*by-ay*bx
      if(Math.abs(area)<1e-14)continue
      const dx=x-p[a],dy=y-p[a+1]
      const u=(dx*by-dy*bx)/area,v=(dy*ax-dx*ay)/area
      if(u>=0 && v>=0 && u+v<=1)z=Math.max(z,p[a+2]+u*(p[b+2]-p[a+2])+v*(p[c+2]-p[a+2]))
    }
    return z
  }
}

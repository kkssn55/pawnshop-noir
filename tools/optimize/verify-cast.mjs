// Compare a Tripo export to its web GLB before fitting. Draco can reorder
// vertices and triangles. A face count alone misses flipped faces, broken
// UV seams, moved eyelids or an old scan republished under the same name.
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const square = (x) => x*x
const dist = (a,i,b,j,w) => {
  let d=0
  for(let k=0;k<w;k++) d+=square(a[i*w+k]-b[j*w+k])
  return d
}
const grid=512
const key=(x,y,z) => (x*65536+y)*65536+z
const centroid=({pos,indices:a},f,k) => (pos[3*a[f]+k]+pos[3*a[f+1]+k]+pos[3*a[f+2]+k])/3
const limit={position:2e-5,uv:2e-5,normal:1.3e-3}

export function verify(source,web,{splitSeams=false}={}) {
  assert.equal(web.name,source.name,'Different Tripo nodes')
  // Edgebreaker can split a retained vertex across components. The
  // per-triangle comparison below still checks every corner and attribute.
  for(const attr of splitSeams ? ['indices'] : ['indices','pos','uv','normal']) {
    assert.equal(source[attr].length,web[attr].length,'Changed '+attr+' count')
  }
  for(const scan of [source,web]) {
    const count=scan.pos.length/3
    assert.ok(Number.isInteger(count) && count>0 && scan.indices.length>0 &&
      scan.indices.length%3===0 && scan.uv.length===count*2 && scan.normal.length===count*3,
      'Invalid Tripo attribute size')
    assert.ok(scan.indices.every(n=>Number.isInteger(n)&&n>=0&&n<count),'Invalid triangle index')
    assert.ok(scan.pos.every(n=>Number.isFinite(n)&&Math.abs(n)<32),'Expected a normalized Tripo export')
  }
  const bins=new Map()
  // These Tripo scans have a normalized height of one. Store the source
  // triangle offsets by centroid, consuming each match exactly once.
  for(let f=0;f<source.indices.length;f+=3) {
    const cell=k=>Math.floor(centroid(source,f,k)*grid)
    const id=key(cell(0),cell(1),cell(2))
    if(!bins.has(id))bins.set(id,[])
    bins.get(id).push(f)
  }
  const report={triangles:web.indices.length/3,position:0,uv:0,normal:0}
  const match=(f,j,r) => {
    let p=0,uv=0,n=0
    for(let c=0;c<3;c++){
      const a=source.indices[f+c],b=web.indices[j+(r+c)%3]
      p=Math.max(p,dist(source.pos,a,web.pos,b,3))
      uv=Math.max(uv,dist(source.uv,a,web.uv,b,2))
      n=Math.max(n,dist(source.normal,a,web.normal,b,3))
      if(!(p<=square(limit.position)&&uv<=square(limit.uv)&&n<=square(limit.normal)))return false
    }
    report.position=Math.max(report.position,Math.sqrt(p))
    report.uv=Math.max(report.uv,Math.sqrt(uv))
    report.normal=Math.max(report.normal,Math.sqrt(n))
    return true
  }
  faces: for(let j=0;j<web.indices.length;j+=3) {
    const cell=(k,sign)=>Math.floor((centroid(web,j,k)+sign*limit.position)*grid)
    const x1=cell(0,1),y1=cell(1,1),z1=cell(2,1)
    for(let x=cell(0,-1);x<=x1;x++)for(let y=cell(1,-1);y<=y1;y++)for(let z=cell(2,-1);z<=z1;z++){
      const bin=bins.get(key(x,y,z))
      if(!bin)continue
      for(let i=0;i<bin.length;i++) {
        // A cyclic permutation keeps the winding. A mirror reverses it.
        for(let r=0;r<3;r++)if(match(bin[i],j,r)){
          bin.splice(i,1)
          continue faces
        }
      }
    }
    throw Error(web.name+' has no matching source triangle for face '+j/3)
  }
  return report
}

async function run([originals,output,overrides]) {
  if(!originals||!output)throw Error('Usage: node verify-cast.mjs ORIGINAL_DIR WEB_DIR [NEW_CAST_DIR]')
  const {NodeIO}=await import('@gltf-transform/core')
  const {KHRDracoMeshCompression:Draco}=await import('@gltf-transform/extensions')
  const {default:draco}=await import('draco3dgltf')
  const io=new NodeIO().registerExtensions([Draco]).registerDependencies({
    'draco3d.decoder':await draco.createDecoderModule()
  })
  async function read(file) {
    const root=(await io.read(file)).getRoot()
    const primitives=root.listMeshes().flatMap(mesh=>mesh.listPrimitives())
    assert.equal(primitives.length,1,'Expected a one-piece Tripo scan in '+file)
    const [p]=primitives
    return {name:root.listNodes()[0].getName(),indices:p.getIndices().getArray(),
      pos:p.getAttribute('POSITION').getArray(),uv:p.getAttribute('TEXCOORD_0').getArray(),
      normal:p.getAttribute('NORMAL').getArray()}
  }
  const {callers,reduceCaller}=await import('./callers.mjs')
  for(const id of ['vito','boss','luca','mara']){
    const caller=overrides && callers[id]
    const override=caller?.file || {vito:'hd_vito.glb',boss:'hd_owner.glb'}[id]
    const input=override&&overrides?join(overrides,override):join(originals,id+'.glb')
    const original=await read(input)
    const source=caller ? await reduceCaller(id,original) : original
    const report=verify(source,await read(join(output,id+'.glb')),{splitSeams:!!caller})
    console.log(id,JSON.stringify(report))
  }
}
if (fileURLToPath(import.meta.url)===process.argv[1]) await run(process.argv.slice(2))

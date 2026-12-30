// Keep the full WebGL resources. Only their now redundant CPU staging
// arrays are released. The original slot is the recovery copy, both in the
// portable archive and over HTTP. No device-specific casts or resized maps.
const catalog=new WeakMap()
const byRenderer=new WeakMap()
const channels=['map','normalMap','metalnessMap','roughnessMap']
const attributes=geometry=>[geometry.index,...Object.values(geometry.attributes)]

export function rememberScan(model,slot) {
  // The test kit is also used by the near camera, in another WebGL context.
  // The collector's full-size hat now owns its maps in this context.
  if (slot==='hd_loupe_tools'||!model)return
  let source
  model.traverse(n=>{
    if(!n.isMesh||source)return
    source=n
  })
  if(!source||!source.name.startsWith('tripo_node_'))return
  const identity={slot,node:source.name}
  for(const key of channels){
    const tex=source.material[key]
    if(!tex||tex.image?.width<1536 || catalog.has(tex))continue
    if(tex.isCompressedTexture || tex.isDataTexture || tex.image?.close)
      catalog.set(tex,{...identity,key})
  }
  if (source.visibility && source.stride) catalog.set(source.geometry,identity)
}

function take(renderer,resource,bytes) {
  const profile=catalog.get(resource)
  if (!profile||!bytes)return
  if(!byRenderer.has(renderer)) byRenderer.set(renderer,new Map())
  const entries=byRenderer.get(renderer)
  if(entries.has(resource))return
  const record={...profile,bytes}
  entries.set(resource,record)
  const forget=()=>{
    entries.delete(resource)
    resource.removeEventListener('dispose',forget)
  }
  resource.addEventListener('dispose',forget)
  return record
}

export function mapBytes(tex) {
  return tex.mipmaps?.length?tex.mipmaps.reduce((s,m)=>s+(m.data?.byteLength||m.bytes||0),0):
    tex.image?.width*tex.image?.height*4*4/3||0
}

function releasePixels(tex) {
  if(tex.isCompressedTexture){
    for(const level of tex.mipmaps) {
      level.bytes=level.data.byteLength
      level.data=null
    }
  } else if (tex.isDataTexture) tex.image.data=null
  else {
    const {width,height}=tex.image
    tex.image.close()
    tex.image={width,height}
  }
}

// The stationary kit and its two working instruments share the very same
// maps. Keep their pixels until BOTH contexts acknowledge this version.
// On a driver reset, the lost context can recover from the original GLB
// without invalidating the texture already in the other renderer.
export function handOverTools(model,stage,counter) {
  const mesh=model?.children[0]
  if(!mesh?.name.startsWith('tripo_node_6bd6e316'))return
  for(const key of channels) {
    const tex=mesh.material[key]
    if (!tex || catalog.has(tex) || !tex.version ||
        !(tex.isCompressedTexture || tex.isDataTexture || tex.image?.close))continue
    if([stage,counter].some(r=>r.getContext().isContextLost() ||
       r.properties.get(tex).__version!==tex.version))continue
    catalog.set(tex,{slot:'hd_loupe_tools',node:mesh.name,key,shared:true})
    const bytes=tex.isCompressedTexture?mapBytes(tex):tex.image.width*tex.image.height*4
    if(take(stage,tex,bytes) && take(counter,tex,bytes))releasePixels(tex)
  }
}

export function upload(renderer,tex) {
  renderer.initTexture(tex)
  if(!catalog.has(tex)||renderer.getContext().isContextLost())return
  // Do not free uninitialised textures, including the fallback in an
  // unsupported format. This is the r180 upload acknowledgement.
  if(renderer.properties.get(tex).__version!==tex.version)return
  const bytes=tex.isCompressedTexture?mapBytes(tex):tex.image.width*tex.image.height*4
  if(take(renderer,tex,bytes)) releasePixels(tex)
}

export function retainPerformer(renderer,object) {
  if(!object)return
  object.traverse(n=>{
    const g=n.geometry
    if(!n.isBatchedMesh||!catalog.has(g))return
    const buffers=attributes(g)
    const bytes=buffers.reduce((s,b)=>s+b.array.byteLength,0)
    if(!take(renderer,g,bytes))return
    for(const b of buffers){
      // r180 invokes this only after gl.bufferData() has copied the array.
      // Bounding volumes and the visibility packet table are already ready.
      b.onUpload(()=>{b.array=null})
    }
  })
}

export function stagingBytes(...renderers) {
  const counted=new Set()
  let sum=0
  for(const renderer of renderers) {
    for(const [resource,{bytes}] of byRenderer.get(renderer)||[]) {
      if(counted.has(resource))continue
      counted.add(resource)
      sum+=bytes
    }
  }
  return sum
}

// A lost context invalidates the copies on the driver. Reopen each GLB
// once, in series, and reattach its maps to the *existing* meshes and rig.
// A missing/changed slot stops recovery instead of presenting a blank face.
export async function restoreScans(renderer,read,dispose) {
  const entries=byRenderer.get(renderer)
  if(!entries?.size)return
  const groups=new Map()
  for(const [item,profile] of entries){
    const {slot}=profile
    if(!groups.has(slot))groups.set(slot,[])
    groups.get(slot).push([item,profile])
  }
  for(const [slot,group] of groups) {
    const root=await read(slot,undefined,{live:true})
    if(!root)throw Error('Could not reload '+slot)
    try {
      for(const [target,{node,key,shared}] of group) {
        if(!entries.has(target))continue
        const source=root.getObjectByName(node)
        if(!source)throw Error('Artist file changed: '+slot)
        if(key) {
          const fresh=source.material[key]
          if(!fresh || fresh.format!==target.format || fresh.image.width!==target.image.width ||
            fresh.image.height!==target.image.height)throw Error('Changed surface: '+slot)
          target.image=fresh.image
          target.mipmaps=fresh.mipmaps
          // A restored renderer has fresh properties. Incrementing the
          // shared version would ask the *other* context for released pixels.
          if(!shared)target.needsUpdate=true
          renderer.initTexture(target)
          if(renderer.properties.get(target).__version!==target.version)throw Error('Could not upload '+slot)
          releasePixels(target)
        } else {
          const geometry=source.geometry
          if(!source.visibility||target.index.count!==geometry.index.count)throw Error('Changed topology: '+slot)
          target.index.array=geometry.index.array
          for(const [name,attribute] of Object.entries(target.attributes)) {
            if(geometry.attributes[name]?.count!==attribute.count)throw Error('Changed attribute: '+slot)
            attribute.array=geometry.attributes[name].array
          }
        }
      }
    } finally {dispose(root)}
    await new Promise(requestAnimationFrame)
  }
}

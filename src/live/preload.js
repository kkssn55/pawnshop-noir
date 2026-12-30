import * as T from 'three'
import { waitForGPU } from '../scene/preflight.js'
import { upload,retainPerformer } from './residency.js'
import { DISTANT } from './composite.js'

export const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))

// Share lights and environment uniforms with the counter, without attaching
// either incoming mesh to the set visible to the player.
function understudy(source,object) {
  if(!object)return source
  const room=new T.Scene()
  room.environment=source.environment
  room.environmentIntensity=source.environmentIntensity
  room.fog=source.fog
  for (const lamp of source.children) if(lamp.isLight)room.add(lamp.clone())
  room.add(object)
  return room
}

function warmTarget(renderer,depth=false) {
  const screen=new T.WebGLRenderTarget(8,8)
  // Match the display program's colour transform while drawing privately.
  // The half-resolution linear room pass needs no output transfer.
  if(!depth) {
    screen.isXRRenderTarget=true
    screen.texture.colorSpace=renderer.outputColorSpace
  }
  return screen
}
function useTarget(r,target,draw) {
  const screen=r.getRenderTarget()
  try {r.setRenderTarget(target);return draw()}
  finally {r.setRenderTarget(screen)}
}

// compileAsync covers the shaders alone. Submit tiny private draws as well
// so the first visible frame will not allocate the original vertex/index
// buffers or compile a new material variant. Never modify draw ranges in
// the visible pass, and never leave a private target bound across an await.
export function drawOnce(renderer,room,camera) {
  const restore=[]
  const first=new Int32Array([0]), triangle=new Int32Array([3])
  room.traverseVisible(o=>{
    if(!o.isMesh || !o.layers.test(camera.layers))return
    const {frustumCulled,geometry:g}=o
    const {start,count}=g.drawRange
    o.frustumCulled=false
    g.setDrawRange(start,3)
    if(o.isBatchedMesh) {
      // BatchedMesh bypasses geometry.drawRange. Its first span can
      // comprise the entire scan, or its current view can be empty.
      // Prime one real source triangle and leave the visible lists alone.
      const cb=o.onBeforeRender, n=o._multiDrawCount
      const starts=o._multiDrawStarts, counts=o._multiDrawCounts
      o.onBeforeRender=()=>{
        o._multiDrawStarts=first
        o._multiDrawCounts=triangle
        o._multiDrawCount=1
      }
      restore.push(()=>{
        o.onBeforeRender=cb
        o._multiDrawCount=n
        o._multiDrawStarts=starts
        o._multiDrawCounts=counts
      })
    }
    restore.push(()=>{o.frustumCulled=frustumCulled;g.setDrawRange(start,count)})
  })
  try { renderer.render(room,camera) }
  finally {for(let i=restore.length-1;i>=0;i--)restore[i]()}
}

export async function primeTextures(renderer,room,valid=()=>true,onBudget) {
  const all=new Set()
  room.traverseVisible(o=>{
    if (!o.material) return
    for (const tex of Object.values(o.material)) if(tex?.isTexture)all.add(tex)
  })
  if(room.environment)all.add(room.environment)
  let start=performance.now()
  for(const tex of all) {
    // The desk and the probe use one atlas but two WebGL contexts.
    // Check the acknowledgement on this renderer, also after context loss.
    if(tex.version>0 && renderer.properties.get(tex).__version===tex.version)continue
    if(onBudget)await onBudget()
    if(!valid())return
    upload(renderer,tex)
    if(performance.now()-start>3||tex.image?.width>1500){
      await nextPaint()
      start=performance.now()
    }
  }
}
// WebGLRenderer.compile traverses the entire tree even on a masked
// camera. Give it only the materials that will use this colour transform.
// Pass the intact room as targetScene so the actual lighting is compiled.
export function passObjects(room,lens) {
  const pass=new T.Group()
  room.traverseVisible(o=>{
    if((o.isMesh||o.isPoints||o.isLine||o.isSprite)&&o.layers.test(lens.layers)) {
      // Borrow references for traversal only, keeping the parents intact.
      pass.children.push(o)
    }
  })
  return pass
}

// In r180 a visible mesh uploads its vertex attributes before looking at
// material.visible. Pawnshop's next full-body scan can be over 140 MB
// decoded. Give input an opportunity between position, normal, UV and
// index transfers. Only a private, undrawn model is borrowed here. Its
// original attribute table is always back in place before an await.
export function stageAttribute(mesh,name,submit) {
  const g=mesh.geometry, all=g.attributes, material=mesh.material
  const {visible}=material, {frustumCulled}=mesh
  try {
    mesh.frustumCulled=false
    material.visible=false
    g.attributes={[name]:all[name]}
    submit()
  } finally {
    g.attributes=all
    mesh.frustumCulled=frustumCulled
    material.visible=visible
  }
}

async function stageVisitor(r,target,scene,lens,valid,onBudget,object) {
  const mesh=object.children[0]?.children[0]
  if(!mesh?.stride || !mesh.isBatchedMesh || !mesh.geometry.boundingSphere ||
    mesh.geometry.index?.count<1e6 || Array.isArray(mesh.material))return
  for(const name of Object.keys(mesh.geometry.attributes)) {
    await onBudget()
    if(!valid())return
    useTarget(r,target,()=>stageAttribute(mesh,name,()=>r.render(scene,lens)))
    await waitForGPU(r.getContext(),valid)
  }
}

export async function readyForLens(renderer,source,eye,valid,object=null,onBudget) {
  const room=understudy(source,object)
  const lens=eye.clone()
  const shields=[]
  try {
    const passes=object?[0]:[0,DISTANT]
    for(const layer of passes) {
      if(onBudget)await onBudget()
      if(!valid())return
      lens.layers.set(layer)
      const target=warmTarget(renderer,layer===DISTANT)
      shields.push(target)
      const pass=passObjects(room,lens)
      await useTarget(renderer,target,()=>renderer.compileAsync(pass,lens,room))
    }
    await primeTextures(renderer,room,valid,onBudget)
    if(onBudget)await onBudget()
    if(!valid())return
    retainPerformer(renderer,object)
    if(onBudget && object)await stageVisitor(renderer,shields[0],room,lens,valid,onBudget,object)
    for(const [i,layer] of passes.entries()) {
      if(onBudget)await onBudget()
      if(!valid())return
      lens.layers.set(layer)
      useTarget(renderer,shields[i],()=>drawOnce(renderer,room,lens))
      await waitForGPU(renderer.getContext(),valid)
    }
  } finally {
    if(object)object.removeFromParent()
    for(const target of shields)target.dispose()
  }
}

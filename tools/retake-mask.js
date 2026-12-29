// A loaded GLB may still be behind the counter or outside the camera.
// Take a low-resolution, depth-tested ID pass without post processing.
// Restore the real materials before the master frame is photographed.
import * as T from 'three'

export function measureSubjects(set, records) {
  const width=320, height=180
  const {renderer,camera,scene}=set
  const palette = [0xff0000,0x00ff00,0x0000ff,0xffff00,0xff00ff]
  const stamp = color=>new T.MeshBasicMaterial({color, fog:false, toneMapped:false, side:T.DoubleSide})
  const black = stamp(0)
  const ids = new Map(records.map(({node},i)=>[node,stamp(palette[i])]))
  const buffer = new T.WebGLRenderTarget(width,height)
  const pixels = new Uint8Array(width*height*4)
  const materials = new Map()
  const old = {target:renderer.getRenderTarget(), background:scene.background,
    clear:renderer.getClearColor(new T.Color()),alpha:renderer.getClearAlpha(),
    shadow:renderer.shadowMap.autoUpdate, update:renderer.shadowMap.needsUpdate}
  try {
    scene.traverseVisible(mesh=>{
      if (!mesh.isMesh) return
      materials.set(mesh,mesh.material)
      mesh.material = ids.get(mesh.name) || black
    })
    renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false
    scene.background=null
    renderer.setRenderTarget(buffer)
    renderer.setClearColor(0,1)
    renderer.clear()
    renderer.render(scene,camera)
    renderer.readRenderTargetPixels(buffer,0,0,width,height,pixels)
  } finally {
    for (const [mesh,mat] of materials) mesh.material=mat
    renderer.setRenderTarget(old.target)
    scene.background=old.background
    renderer.setClearColor(old.clear,old.alpha)
    renderer.shadowMap.autoUpdate=old.shadow
    renderer.shadowMap.needsUpdate=old.update
    buffer.dispose()
    black.dispose()
    for (const mat of ids.values()) mat.dispose()
  }
  return records.map(({slot,node},j)=>{
    let n=0, left=width, right=-1, top=height, bottom=-1
    for(let y=0;y<height;y++) for(let x=0;x<width;x++){
      const i=(x+(height-1-y)*width)*4
      if ((pixels[i]*65536+pixels[i+1]*256+pixels[i+2])!==palette[j]) continue
      n++
      left=Math.min(left,x); right=Math.max(right,x)
      top=Math.min(top,y); bottom=Math.max(bottom,y)
    }
    if(!n)throw Error('No visible pixels in the first half of this shot for '+slot)
    return {slot,node,pixels:n,bounds:[left,top,right+1,bottom+1],width,height}
  })
}

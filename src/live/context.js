// Three r180 registers dispose handlers on meshes, render targets and
// textures. After a context reset the objects survive, but the old GL
// handles do not. A later customer change calls both sets of handlers.
// Start a new registry *before* Three rebuilds its caches. No isBuffer()
// queries on the render thread, and no interception on a normal launch.
export function watchLifetime(canvas) {
  let current
  canvas.addEventListener('webglcontextrestored',()=>{
    const replaced=!!current
    current=new WeakSet()
    if(replaced)return
    const gl=canvas.getContext('webgl2')
    for(const type of ['Buffer','VertexArray','Texture','Framebuffer','Renderbuffer']) {
      const create=gl['create'+type].bind(gl)
      const drop=gl['delete'+type].bind(gl)
      gl['create'+type]=()=>{
        const handle=create()
        if(handle)current.add(handle)
        return handle
      }
      gl['delete'+type]=handle=>{
        if(current.has(handle))drop(handle)
      }
    }
  },{capture:true})
}

import * as T from 'three'

// A complete 200k triangle frame can stall a slow driver for half a
// second. Accumulate the real, indexed surface in one private colour +
// depth buffer. Only publish it once ALL triangles have been shaded.
// A new pose cancels the exposure immediately, without a readback.
export class SettledLot {
  constructor() {
    this.camera = new T.Camera()
    this.quad = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      uniforms: { plate:{value:null}, z:{value:null} },
      depthFunc:T.AlwaysDepth, transparent:true, premultipliedAlpha:true,
      vertexShader:`
        varying vec2 tex;
        void main() { tex = uv; gl_Position = vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        uniform sampler2D plate;
        uniform highp sampler2D z;
        varying vec2 tex;
        void main() {
          gl_FragColor = texture2D(plate,tex);
          gl_FragDepth = texture2D(z,tex).x;
        }
      `
    }))
    this.quad.frustumCulled = false
    this.batch = 12000
  }

  clearFence() {
    if (this.fence && !this.gl.isContextLost()) this.gl.deleteSync(this.fence)
    this.fence = null
  }

  cancel() {
    this.clearFence()
    this.pending = this.valid = false
    this.mesh = null
  }

  release() {
    this.cancel()
    this.target?.dispose()
    this.target = null
    const {plate,z} = this.quad.material.uniforms
    plate.value = z.value = null
  }

  start(view, lens) {
    const mesh = view.subject.children[0]?.children[0]
    const g = mesh?.geometry
    if (!mesh?.isMesh || mesh.isSkinnedMesh || !g?.index || mesh.children.length ||
        g.drawRange.start !== 0 || g.drawRange.count !== Infinity || g.groups.length) return
    const {width,height} = view.renderer.domElement
    // Single-sample accumulation keeps depth intact across frames (an
    // MSAA resolve may invalidate it on tile GPUs). Supersample within
    // a fixed 8 MiB phone / 16 MiB desktop budget including depth.
    const budget = view.touch ? 1048576 : 2097152
    const scale = Math.min(view.samples ? 2 : 1, Math.sqrt(budget/(width*height)))
    if (!(scale >= 1)) return
    this.gl = view.renderer.getContext()
    this.w = Math.floor(width*scale)
    this.h = Math.floor(height*scale)
    this.lens = lens
    this.mesh = mesh
    this.assay = !!view.assay
    this.cursor = 0
    this.pending = true
  }

  step(view) {
    const {mesh,lens} = this
    const {renderer,evidence,marks,shadow} = view
    const {gl} = this
    const g = mesh.geometry
    // Do not enqueue an entire scan ahead of the player's next touch.
    // One non-blocking poll per animation frame, with a driver watchdog.
    if (this.fence) {
      if (performance.now()<this.until && gl.clientWaitSync(this.fence,0,0)===gl.TIMEOUT_EXPIRED) return
      this.clearFence()
    }
    if (this.cursor===g.index.count) {
      this.pending = false
      this.valid = true
      return this.show(view)
    }
    const first = !this.cursor
    const previous = renderer.getRenderTarget()
    if (!this.target) {
      // Same display transfer as TurnLayer. RGBA8 avoids decoding
      // sRGB twice when displaying the result on iPhone WebKit.
      this.target = new T.WebGLRenderTarget(this.w,this.h,{
        depthTexture:new T.DepthTexture(this.w,this.h,T.UnsignedIntType),
        internalFormat:'RGBA8',colorSpace:T.SRGBColorSpace
      })
      this.target.isXRRenderTarget = true
      const {plate,z} = this.quad.material.uniforms
      plate.value = this.target.texture
      z.value = this.target.depthTexture
    }
    if (first) this.target.setSize(this.w,this.h)
    const visible = marks.map(mark=>mark.ink.visible)
    const shadowOn = shadow.visible
    const kit = view.kit?.root
    const toolOn = kit?.visible
    const end = Math.min(this.cursor+this.batch*3,g.index.count)
    try {
      shadow.visible = false
      if (kit) kit.visible = false
      for (const mark of marks) mark.ink.visible = false
      g.setDrawRange(this.cursor,end-this.cursor)
      renderer.setRenderTarget(this.target)
      if (first) renderer.clear()
      renderer.render(evidence,lens)
    } finally {
      g.setDrawRange(0,Infinity)
      renderer.setRenderTarget(previous)
      shadow.visible = shadowOn
      if (kit) kit.visible = toolOn
      marks.forEach((mark,i)=>mark.ink.visible=visible[i])
    }
    this.cursor = end
    this.fence = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if (this.fence) {
      this.until = performance.now()+240
      gl.flush()
    }
  }

  show({renderer,subject,evidence}) {
    renderer.clear()
    renderer.render(this.quad,this.camera)
    subject.visible = false
    try { renderer.render(evidence,this.lens) }
    finally { subject.visible = true }
  }
}

import * as T from 'three'

// On slow renderers a single stationary pawn can cost 200k triangles per
// UV pointer move. Retain its colour and depth only while this pose lasts.
// Ink is still projected geometry, with the original lighting, occlusion
// and hit tests. There is no CPU readback or full-screen history buffer.
export class InkLayer {
  constructor(samples) {
    this.samples = samples
    this.camera = new T.Camera()
    this.quad = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      uniforms: {
        colour:{ value:null }, depth:{ value:null },
        region:{ value:new T.Vector4() }, origin:{ value:new T.Vector2() }
      },
      transparent:true, premultipliedAlpha:true, depthFunc:T.AlwaysDepth,
      vertexShader:`
        uniform vec4 region;
        void main() { gl_Position = vec4(region.xy + uv*region.zw, 0., 1.); }
      `,
      fragmentShader:`
        uniform sampler2D colour;
        uniform highp sampler2D depth;
        uniform vec2 origin;
        void main() {
          ivec2 p = ivec2(gl_FragCoord.xy) - ivec2(origin);
          gl_FragColor = texelFetch(colour,p,0);
          gl_FragDepth = texelFetch(depth,p,0).x;
        }
      `
    }))
    this.quad.frustumCulled = false
  }

  release() {
    this.valid = false
    this.target?.dispose()
    this.target = null
    const {colour,depth} = this.quad.material.uniforms
    colour.value = depth.value = null
  }

  capture(renderer,scene,camera,subject,marks,shadow) {
    const {width,height} = renderer.domElement
    const transform = new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    transform.multiply(subject.parent.matrixWorld)
    const box = new T.Box3().setFromArray(subject.userData.bounds).applyMatrix4(transform)
    // Leave a two-pixel margin and align the crop on BOTH sides. Shifting
    // the GPU's fragment quads by one pixel changes normal-map derivatives,
    // making polished metal shimmer even though the object hasn't moved.
    const pad = (v,size) => Math.max(0, Math.floor(((1+v)*size*.5-2)/8)*8)
    const x = pad(box.min.x,width), y = pad(box.min.y,height)
    const w = width-x-pad(-box.max.x,width), h = height-y-pad(-box.max.y,height)
    // Bound RGBA8 and depth, including multisample storage, to 8 MiB.
    // An extreme zoom takes the original direct path.
    if (this.target?.width !== w || this.target?.height !== h) this.release()
    if (!(w>0 && h>0 && w*h*(1+this.samples) <= 1048576)) return
    if (!this.target) {
      this.target = new T.WebGLRenderTarget(w,h,{
        samples:this.samples, depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),
        internalFormat:'RGBA8', colorSpace:T.SRGBColorSpace
      })
      // Use the display colour transform exactly once, as in TurnLayer.
      this.target.isXRRenderTarget = true
    }
    const target = this.target
    const previous = renderer.getRenderTarget()
    const visible = marks.map(mark=>mark.ink.visible)
    const shadowOn = shadow.visible
    try {
      shadow.visible = false
      for (const mark of marks) mark.ink.visible = false
      target.viewport.set(-x,-y,width,height)
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)
    } finally {
      renderer.setRenderTarget(previous)
      shadow.visible = shadowOn
      marks.forEach((mark,i)=>mark.ink.visible=visible[i])
    }
    const {colour,depth,region,origin} = this.quad.material.uniforms
    colour.value = target.texture
    depth.value = target.depthTexture
    region.value.set(2*x/width-1,2*y/height-1,2*w/width,2*h/height)
    origin.value.set(x,y)
    this.valid = true
  }

  draw(renderer,scene,camera,subject,marks,shadow) {
    if (!this.valid) this.capture(renderer,scene,camera,subject,marks,shadow)
    if (!this.valid) return renderer.render(scene,camera)
    renderer.render(this.quad,this.camera)
    subject.visible = false
    try { renderer.render(scene,camera) }
    finally { subject.visible = true }
  }
}

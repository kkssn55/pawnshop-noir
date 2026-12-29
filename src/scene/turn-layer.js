import * as T from 'three'

// SwiftShader spends most of a turn waiting for multisampled PBR shading.
// Draw the moving lot and its ink at 1.2x in each dimension, then filter
// once. Keep the original antialiased canvas for the guest and every
// stationary close-up. No second GL context or CPU pixel transfer.
export class TurnLayer {
  constructor() {
    this.target = new T.WebGLRenderTarget(1, 1, {
      samples: 0, internalFormat: 'RGBA8', colorSpace: T.SRGBColorSpace
    })
    // Three r180 only applies its display transfer function to the default
    // framebuffer and XR presentation targets. Use that same output path
    // for this display layer so translucent ink blends in the exact same
    // space. RGBA8 prevents a second hardware sRGB conversion on sampling.
    // No XR session is involved. See tests/turn-layer.mjs for colour checks.
    this.target.isXRRenderTarget = true
    this.camera = new T.Camera()
    this.quad = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      uniforms: { plate: { value:this.target.texture } },
      transparent:true, premultipliedAlpha:true, depthTest:false, depthWrite:false,
      vertexShader:`
        varying vec2 tex;
        void main() {
          tex = uv;
          gl_Position = vec4(position.xy,0.,1.);
        }
      `,
      fragmentShader:`
        uniform sampler2D plate;
        varying vec2 tex;
        void main() { gl_FragColor = texture2D(plate,tex); }
      `
    }))
    this.quad.frustumCulled = false
  }

  draw(renderer, scene, camera, scale = 1.2) {
    const {width,height} = renderer.domElement
    this.target.setSize(Math.round(width*scale), Math.round(height*scale))
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    try {
      renderer.clear()
      renderer.render(scene,camera)
    } finally {
      renderer.setRenderTarget(previous)
    }
    renderer.render(this.quad,this.camera)
  }
}

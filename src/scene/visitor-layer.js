import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Cache the visitor and the depth mask in their own GPU pass. Reading the
// drawing buffer back through a 2D canvas here forced a synchronous finish
// on every light switch, counter-offer and head movement.
export class VisitorLayer {
  constructor() {
    this.target = new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace})
    this.quad = new FullScreenQuad(new T.ShaderMaterial({
      uniforms:{actor:{value:this.target.texture}},
      blending:T.NoBlending, depthTest:false, depthWrite:false,
      vertexShader:`
        varying vec2 tex;
        void main(){ tex=uv; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        uniform sampler2D actor;
        varying vec2 tex;
        void main(){
          gl_FragColor=texture2D(actor,tex);
          if(gl_FragColor.a==0.) discard;
          #include <colorspace_fragment>
        }
      `
    }))
  }

  invalidate() { this.key = null }

  paint(renderer, width, height, key, draw) {
    const target = this.target
    if (this.key !== key || target.width !== width || target.height !== height) {
      target.setSize(width,height)
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try {
        renderer.clear()
        draw()
        this.key = key
      } finally { renderer.setRenderTarget(previous) }
    }
    renderer.clear()
    this.quad.render(renderer)
  }
}

import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Cache the two settled light states as *display pixels*. The caller is
// already drawn into the antialiased canvas, in the final colour space.
// Copy within WebGL, without a 2D canvas readback, a second depth buffer
// or another sRGB decode/encode on every single drag frame.
export class VisitorLayer {
  constructor() {
    this.plates = [null, null]
    this.quad = new FullScreenQuad(new T.ShaderMaterial({
      uniforms: { actor: { value: null } },
      blending: T.NoBlending, depthTest: false, depthWrite: false,
      vertexShader:`
        varying vec2 tex;
        void main(){ tex=uv; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        uniform sampler2D actor;
        varying vec2 tex;
        void main(){ gl_FragColor=texture2D(actor,tex); }
      `
    }))
  }

  invalidate() {
    for (const plate of this.plates) plate?.dispose()
    this.plates.fill(null)
    this.quad.material.uniforms.actor.value = null
  }

  paint(renderer, index, draw) {
    const { width, height } = renderer.domElement
    const plate = this.plates[index]
    renderer.clear()
    if (plate && plate.image.width >= width && plate.image.height >= height) {
      this.quad.material.uniforms.actor.value = plate
      this.quad.render(renderer)
      return
    }
    draw()
    // A recoil, camera move or review has no reusable pose.
    if (index >= 0) {
      plate?.dispose()
      const copy = new T.FramebufferTexture(width, height)
      copy.minFilter = copy.magFilter = T.LinearFilter
      renderer.copyFramebufferToTexture(copy)
      this.plates[index] = copy
    }
    renderer.clearDepth()
  }
}

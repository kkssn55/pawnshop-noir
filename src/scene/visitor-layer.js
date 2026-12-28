import * as T from 'three'

// Cache the two settled light states as *display pixels*. The caller is
// already drawn into the antialiased canvas, in the final colour space.
// Copy within WebGL, without a 2D canvas readback, a second depth buffer
// or another sRGB decode/encode on every single drag frame.
export class VisitorLayer {
  constructor() {
    this.plates = [null, null]
    this.camera = new T.Camera()
    this.quad = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      uniforms: { actor: { value: null }, extent: { value: new T.Vector2() } },
      blending: T.NoBlending, depthTest: false, depthWrite: false,
      vertexShader:`
        uniform vec2 extent;
        varying vec2 tex;
        void main(){
          tex = uv;
          vec2 corner = vec2(-1.,1.);
          gl_Position = vec4(corner + (position.xy - corner)*extent,0.,1.);
        }
      `,
      fragmentShader:`
        uniform sampler2D actor;
        varying vec2 tex;
        void main(){ gl_FragColor=texture2D(actor,tex); }
      `
    }))
    this.quad.frustumCulled = false
  }

  invalidate() {
    for (const plate of this.plates) plate?.texture.dispose()
    this.plates.fill(null)
    this.quad.material.uniforms.actor.value = null
  }

  // Return true only when this pass had to create a new light plate.
  paint(renderer, index, draw, crop = false) {
    const { width, height } = renderer.domElement
    const plate = this.plates[index]
    renderer.clear()
    if (plate && plate.crop === crop && plate.width >= width && plate.height >= height) {
      const { actor, extent } = this.quad.material.uniforms
      actor.value = plate.texture
      extent.value.set(plate.texture.image.width / plate.width, plate.texture.image.height / plate.height)
      renderer.render(this.quad, this.camera)
      return false
    }
    draw()
    // A recoil, camera move or review has no reusable pose.
    if (index >= 0) {
      plate?.texture.dispose()
      // Only the top left of a fitted landscape shot contains a guest.
      // Keep a margin around hat and shoulders. Copy exact device pixels
      // from the framebuffer's bottom-left origin. No CSS screen reads.
      const w = crop ? Math.ceil(width * .56) : width
      const h = crop ? Math.ceil(height * .68) : height
      const texture = new T.FramebufferTexture(w, h)
      texture.minFilter = texture.magFilter = T.LinearFilter
      renderer.copyFramebufferToTexture(texture, new T.Vector2(0, height-h))
      this.plates[index] = { texture, width, height, crop }
    }
    renderer.clearDepth()
    return index >= 0
  }
}

import * as T from 'three'

// This layer is used only while turning under pressure. It uses the
// existing WebGL context and keeps the original lighting and colour space.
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
    this.surface = new T.ShaderMaterial({
      uniforms:{plate:{value:this.target.texture},pixel:{value:new T.Vector2()}},
      vertexShader:`
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader:`
        uniform sampler2D plate;
        uniform vec2 pixel;
        void main() {
          vec2 p = gl_FragCoord.xy * pixel;
          vec4 c = texture2D(plate,p);
          // The centre of a narrow chain link can lie between samples.
          // Recover its lit colour without extending the outline.
          if (c.a == 0.) {
            vec2 d = 1. / vec2(textureSize(plate,0));
            c = texture2D(plate,p+d) + texture2D(plate,p-d)
              + texture2D(plate,p+vec2(d.x,-d.y)) + texture2D(plate,p+vec2(-d.x,d.y));
          }
          gl_FragColor = vec4(c.rgb / max(c.a,0.0001), 1.);
        }
      `
    })
    this.probe = new T.Mesh(this.quad.geometry,this.surface)
  }

  light(renderer, scene, camera, scale) {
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
  }

  // Only the PBR colour pass uses the smaller buffer. Project it back
  // onto the same moving mesh so silhouette, depth, ink and the changing
  // serial number are sampled at the native mat resolution.
  expose(view, camera, scale) {
    const {renderer,evidence,subject,shadow,marks} = view
    const mesh = subject.children[0]?.children[0]
    if (!mesh?.isMesh || mesh.isSkinnedMesh || mesh.children.length || mesh.material.transparent ||
        Array.isArray(mesh.material)) return this.draw(renderer,evidence,camera,scale)
    const visible = marks.map(mark=>mark.ink.visible)
    const shade = shadow.visible
    try {
      shadow.visible = false
      for (const mark of marks) mark.ink.visible = false
      this.light(renderer,evidence,camera,scale)
    } finally {
      shadow.visible = shade
      marks.forEach((mark,i)=>mark.ink.visible=visible[i])
    }
    const original = mesh.material
    const {width,height} = renderer.domElement
    this.surface.uniforms.pixel.value.set(1/width,1/height)
    this.surface.side = original.side
    mesh.material = this.surface
    try { renderer.render(evidence,camera) }
    finally { mesh.material = original }
  }

  draw(renderer, scene, camera, scale = 1.2) {
    this.light(renderer,scene,camera,scale)
    renderer.render(this.quad,this.camera)
  }
}

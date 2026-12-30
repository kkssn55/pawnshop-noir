import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Only the architecture and background furniture use the circle of confusion.
// The small depth buffer determines optical blur only. Native occlusion
// at the door and at the counter needs the real sample positions. The
// depth pass has no map, environment, lights, animation or colour writes.
export const DISTANT = 1
export class RoomPass {
  constructor(renderer) {
    this.renderer = renderer
    this.target = new T.WebGLRenderTarget(1,1,{
      minFilter:T.LinearFilter, magFilter:T.LinearFilter, generateMipmaps:false,
      depthTexture:new T.DepthTexture(1,1),
      type:renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
    })
    const uniforms = this.uniforms = {
      room:{value:this.target.texture}, range:{value:this.target.depthTexture},
      pixel:{value:new T.Vector2()}, lens:{value:new T.Vector3()}
    }
    // All distance-layer draws, including multi-draw index spans, use
    // the mesh transform. Bind position only. Match project_vertex's
    // two multiplies instead of a pre-multiplied projection-view matrix.
    this.occluders=new T.ShaderMaterial({
      colorWrite:false,
      vertexShader:`
        void main() {
          vec4 eye = modelViewMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
    })
    this.pass = new FullScreenQuad(new T.ShaderMaterial({
      uniforms, depthTest:false, depthWrite:false,
      vertexShader:`
        varying vec2 at;
        void main() { at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader:`
        varying vec2 at;
        uniform vec3 lens;
        uniform vec2 pixel;
        uniform sampler2D room,range;
        void main() {
          float d=texture2D(range,at).r;
          float z=lens.x*lens.y/(lens.y-d*(lens.y-lens.x));
          vec2 p=pixel*min(1.34,abs(1.-lens.z/z)*2.);
          vec3 c=texture2D(room,at).rgb*2.;
          c+=texture2D(room,at+vec2(p.x,p.y*.41)).rgb;
          c+=texture2D(room,at-vec2(p.x,p.y*.41)).rgb;
          c+=texture2D(room,at+vec2(p.x*.41,-p.y)).rgb;
          c+=texture2D(room,at-vec2(p.x*.41,-p.y)).rgb;
          gl_FragColor=vec4(c/6.,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }))
  }

  resize() {
    const {width,height,dataset}=this.renderer.domElement
    // A full-sized control is selected only by the local frame check,
    // before the assets arrive. No second render target is kept alive.
    const scale=this.reference ? 1 : .5
    const w=Math.ceil(width*scale), h=Math.ceil(height*scale)
    this.target.setSize(w,h)
    this.uniforms.pixel.value.set(1/w,1/h)
    dataset.background=w+'x'+h
    dataset.foreground=width+'x'+height
    this.key=null
  }

  draw(scene,camera,focus,key) {
    const r=this.renderer
    const background=scene.background
    const mask=camera.layers.mask
    const target=r.getRenderTarget()
    const material=scene.overrideMaterial
    try {
      if (!key || key!==this.key) {
        camera.layers.set(DISTANT)
        r.setRenderTarget(this.target)
        r.clear()
        r.render(scene,camera)
        this.key=key
      }
      camera.layers.set(0)
      r.setRenderTarget(target)
      this.uniforms.lens.value.set(camera.near,camera.far,focus)
      r.clear()
      this.pass.render(r)
      scene.background=null
      camera.layers.set(DISTANT)
      scene.overrideMaterial=this.occluders
      r.render(scene,camera)
      scene.overrideMaterial=material
      camera.layers.set(0)
      r.render(scene,camera)
    } finally {
      scene.overrideMaterial=material
      scene.background=background
      camera.layers.mask=mask
      r.setRenderTarget(target)
    }
  }
}

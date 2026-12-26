import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One colour + depth exposure, shared by opening, counter and moving shots.
// No baked backplates. The lens samples in linear light, before the display
// transfer function, so a defocused specular stays brighter than the wood.
export class Lens {
  constructor(renderer) {
    this.renderer = renderer
    const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
    this.frame = new T.WebGLRenderTarget(1, 1, {
      generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter,
      type: hdr ? T.HalfFloatType : T.UnsignedByteType,
      depthTexture: new T.DepthTexture(1, 1)
    })
    const uniforms = {
      plate: this.frame.texture, depth: this.frame.depthTexture,
      optics: new T.Vector4(), viewport: new T.Vector2(),
      heightRay: new T.Vector4(), curb: new T.Vector2(),
      table: new T.Vector4(), sun: new T.Vector3(), time: 0, lift: 1, wet: 0, dawn: 0, fade: 0, warmth: 0, dust: 0, diffusion: 0,
      bank: new T.Vector3(), practical: new T.Vector3(), neon: new T.Vector3(), ember: new T.Vector3()
    }
    this.u = Object.fromEntries(Object.entries(uniforms).map(([id, value]) => [id, { value }]))
    this.pass = new FullScreenQuad(new T.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: `
        varying vec2 screen;
        void main() {
          screen = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        varying vec2 screen;
        uniform sampler2D plate, depth;
        uniform vec4 optics;
        uniform vec2 viewport;
        uniform vec4 heightRay, table;
        uniform vec2 curb;
        uniform vec3 bank, practical, neon, ember, sun;
        uniform float time, lift, wet, dawn, fade, warmth, dust, diffusion;
        float hash(vec2 p) {
          vec3 h = fract(p.xyx * vec3(.1031, .1030, .0973));
          h += dot(h, h.yzx + 33.33);
          return fract((h.x + h.y) * h.z);
        }
        // Perspective depth in metres, not the non-linear 0..1 buffer.
        float metres(vec2 uv) {
          return optics.x * optics.y / (optics.y - texture2D(depth,uv).x * (optics.y-optics.x));
        }
        float radial(vec3 light, vec2 scale) {
          vec2 v = (screen - light.xy) * scale;
          return light.z / (1. + dot(v,v));
        }
        vec2 drops(vec2 p, vec2 grid, float t) {
          vec2 tile = floor(p * grid);
          float seed = hash(tile);
          vec2 f = fract(p * grid) - vec2(.25 + .5*hash(tile + 7.),.5);
          f.y -= sin(seed * 45. + t * (.4 + seed)) * .32;
          f.y *= grid.x/grid.y;
          float d = dot(f,f);
          return f * (1. - smoothstep(.0001,.015,d)) * step(.37,seed);
        }
        void main() {
          vec2 ar = vec2(viewport.x / viewport.y, 1.);
          vec2 uv = screen;
          vec2 p = (uv - .5)*ar;
          vec2 beads = vec2(0.);
          if (wet > .0) {
            beads = drops(p, vec2(19., 5.), time) + drops(p + .1,vec2(38., 17.),time*.7);
            uv -= wet * beads * .29;
          }
          float z = metres(uv);
          float coc = clamp(abs(1. - optics.z / z) * optics.w, .0, .023);
          if(table.x>.0) {
            // Keep the teller readable just behind the pans. Only the
            // curtains and city lights should melt into large discs.
            float distant = smoothstep(optics.z+.854,optics.z+1.726,z);
            coc = min(.028,coc*.204+table.y*distant);
          }
          vec3 col = texture2D(plate, uv).rgb;
          // A small, rotated aperture for glints on chains, glass and brass.
          if (coc * viewport.y > .42) {
            float blur = max(.0,log2(coc * viewport.y * .32));
            vec2 spoke = vec2(.248, 0.);
            vec3 sum = col;
            float weight = 1.;
            for (int i=0; i<12; i++) {
              vec2 pt = uv + spoke * coc / ar;
              float dz = metres(pt);
              float tap = .06 + .94 * smoothstep(-.20, -.015, (dz-z) / z);
              if (table.x>0.) tap*=smoothstep(-.134,-.025,(metres(uv+spoke*coc/ar*1.36)-z)/z);
              vec3 s = textureLod(plate, pt, blur).rgb;
              tap *= 1. + min(dot(s, vec3(.9, .7, .55)), 2.);
              sum += s * tap;
              weight += tap;
              spoke = mat2(-.73737, .67549, -.67549, -.73737) * spoke;
              spoke *= sqrt((float(i)+2.)/(float(i)+1.));
            }
            col = mix(col, sum/weight, smoothstep(.42, 1.75, coc*viewport.y));
          }
          vec3 lamp = mix(vec3(1.,.58,.19),vec3(.36,.22,1.),step(lift,.79));
          if (wet > .0) lamp = vec3(.44,.86,1.);
          col += lamp * (.039*radial(practical, ar*7.) + .22*radial(practical,ar*31.));
          col += vec3(1.,.07,.03)*(.096*radial(neon,ar*8.) + .016*radial(neon,ar*4.));
          if (ember.z > 0.) {
            vec2 s = (screen-ember.xy)*ar;
            float height = max(.0,s.y);
            float path = s.x + sin(16.*height-time*.72)*(.008+.066*height)
              + sin(58.*height + 1.7*time)*.052*height - height*height*.23;
            float w = .0017 + height*.068;
            float smoke = exp(-path*path/(w*w)) + .54*exp(-pow(abs(path/w+1.7),2.));
            if(table.x>0.){
              float emberGlow=1.861*radial(ember,ar*79.)+.263*radial(ember,ar*35.);
              col+=vec3(1.883,.214,.021)*emberGlow*(.862+.137*cos(time*3.4));
              smoke*=.69;
            } else if(ember.z>.95){
              // Backwash from the swinging door catches the cigar smoke.
              float phase=s.y*48.-time*1.41;
              float bend=.71*height*sin(phase*.46);
              float curl=s.x+.11*height+(.16*sin(phase)+.31*cos(.037+phase*.45))*height;
              float spread=.003+.076*height;
              float swirl=abs(curl)+.18*bend*sin(phase+cos(phase));
              float sheet=exp(-pow(abs(swirl/spread),2.));
              float rim=exp(-pow(abs(swirl/spread-.93)*4.,2.));
              smoke=.56*smoke+.89*sheet+.528*rim;
            }
            col += vec3(.40,.51,.6)*ember.z*smoke*smoothstep(0.,.04,s.y)*(1.-smoothstep(.05,.58,s.y))*.20;
            col += vec3(1.,.18,.022) * ember.z * (.72+.18*sin(time*4.)) * radial(ember,ar*235.);
          }
          if (wet > 0.) {
            col += vec3(.47,1.,.483)*(.37*radial(bank,ar*34.)+.091*radial(bank,ar*16.));
            // Intersect only pixels on the lower surface of the Tripo
            // pavement. The displaced reflection follows the actual sill,
            // character and neon as the camera backs into the alley.
            float y = heightRay.w+z*dot(heightRay.xyz,vec3(2.*uv-1.,1.));
            if (y < -1.186) {
              float seam = dot(curb,vec2(uv.x,1.));
              float d = max(.0,seam-uv.y);
              float ripple = hash(floor(uv*vec2(93.,416.))+floor(time*4.))-.5;
              vec2 reflected = vec2(uv.x+.024*ripple, seam+d*(1.47+.23*ripple));
              vec3 glint = textureLod(plate,reflected,2.+d*5.).rgb;
              col += min(glint,vec3(1.8)) * (.33+.26*ripple) *
                (1.-smoothstep(.63,1.,reflected.y))*smoothstep(.0,.047,d);
            }
            vec2 q = p * vec2(168.,8.);
            q.x += q.y*1.45;
            float speed = hash(vec2(floor(q.x), 37.));
            q.y += time * (3.4+speed*7.);
            float streak = step(.84, hash(floor(q))) * smoothstep(.32, .5, fract(q.x))
              * (1. - smoothstep(.5,.67,fract(q.x))) * (1. - smoothstep(.04,.44,fract(q.y)));
            col += vec3(.5,.77,.83) * wet * (.24*streak + max(0.,beads.y)*2.);
          }
          if (dust > 0.) {
            vec2 m = p*vec2(14.,10.) + vec2(.06*time,-.18*time);
            vec2 xy = fract(m) - .5;
            xy.x += .28*sin(hash(floor(m))*48.+time*.47);
            col += vec3(1.,.76,.45)*dust * hash(floor(m)+.5)
              * (1.-smoothstep(.001,.022,length(xy))) * (1.-smoothstep(.14,.85,length(p)));
          }
          if (dawn > 0.) {
            vec2 gate = (screen-sun.xy)*ar;
            float rays = atan(gate.y,gate.x);
            float ray = .94 + .025*sin(rays*17.)*sin(rays*11. + 1.1);
            col += vec3(1.42,.783,.305)*ray*dawn/(.26+dot(gate,gate)*12.);
          }
          if(table.x>.0) {
            // Warm haze through the hanging lamp. The beam stops at
            // foreground metal. Tiny defocused specks travel through it.
            vec2 light = (screen-vec2(table.z,table.w))*ar;
            float cone = exp(-pow(abs(light.x)*max(1.64,3.996+light.y*2.9),2.));
            float depth = smoothstep(optics.z+.495,optics.z+1.52,z);
            float fog = depth*cone*smoothstep(-.59,.181,light.y);
            float height = 1.-.63*abs(light.y+.198);
            vec2 sky = p*vec2(9.,8.)+vec2(time*.063,-time*.129);
            vec2 cell = floor(sky);
            float seed = hash(cell);
            vec2 star = fract(sky)-.5+.249*vec2(sin(time*.7+seed*41.),cos(time*.26+seed));
            float sparkle=(1.-smoothstep(.0,.01+.046*seed,length(star)))*step(.57,seed);
            vec3 glow=min(textureLod(plate,uv,3.7).rgb,vec3(2.));
            col+=table.x*(vec3(.336,.167,.058)*fog*height+
              vec3(1.,.64,.184)*sparkle*cone*(.1+.23*depth)+.202*glow*smoothstep(.291,.931,glow.r));
          }
          if (diffusion > .0) {
            // Split the same exposure into the lens core, a narrow halo
            // along the fur and a wider bloom from the practicals.
            float bias=log2(max(viewport.y/720.,.63));
            vec3 fine=textureLod(plate,uv,1.13+bias).rgb;
            vec3 veil=textureLod(plate,uv,3.12+bias).rgb;
            vec3 wide=textureLod(plate,uv,5.19+bias).rgb;
            float focus=1.-smoothstep(.61,4.,coc*viewport.y);
            col=mix(col,fine,diffusion*.423*focus);
            col=mix(col,veil,.07*diffusion);
            col+=diffusion*(vec3(.073,.041,.034)*veil+vec3(.139,.089,.064)*wide);
            col+=vec3(.0017,.0012,.0009)*diffusion;
          }
          // Film shoulder, cool toe, and optical falloff. No crushing solid
          // black areas of the cat's coat when the window light goes blue.
          col *= lift * vec3(1.+warmth*.24, 1.+warmth*.083, 1.-warmth*.21);
          col = max(vec3(0.),col);
          col = pow(col*1.23,vec3(1.23));
          col = col * (1. + col*.11) / (1.+col);
          col = mix(vec3(dot(col,vec3(.22,.71,.07))),col,.96);
          col = max(col, vec3(.0)) + vec3(.00048,.00128,.00177);
          vec2 edge = (screen-.5)*vec2(1.14,1.);
          col *= (1. - smoothstep(.11,.89,dot(edge,edge))*.88) * (1. - fade);
          gl_FragColor = vec4(col,1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (hash(gl_FragCoord.xy + floor(time*12.)) - .5) * .016 * (1. - fade);
        }`
    }))
  }

  draw(scene, camera, options) {
    const r = this.renderer
    const { width, height } = r.domElement
    const u = this.u
    this.frame.setSize(width, height)
    u.viewport.value.set(width, height)
    u.optics.value.set(camera.near, camera.far, options.focus, options.iris)
    for (const key of ['time', 'wet', 'warmth', 'fade', 'dust','dawn','diffusion']) u[key].value = options[key] || 0
    u.lift.value = options.lift ?? 1
    if (options.table) u.table.value.copy(options.table)
    else u.table.value.set(0,0,0,0)
    camera.updateMatrixWorld()
    if (options.sun) u.sun.value.copy(options.sun).project(camera).multiplyScalar(.5).addScalar(.5)
    if (options.wet) {
      const basis = camera.matrixWorld.elements
      const projection = camera.projectionMatrix.elements
      u.heightRay.value.set(basis[1]/projection[0],basis[5]/projection[5],-basis[9],basis[13])
      const a = new T.Vector3(-4,-1.235,-3.954).project(camera)
      const b = new T.Vector3(2,-1.235,-3.954).project(camera)
      const slope = (b.y-a.y)/(b.x-a.x)
      u.curb.value.set(slope,(a.y+1-slope*(a.x+1))*.5)
    }
    for (const id of ['bank', 'practical', 'neon', 'ember']) {
      const p = u[id].value
      const light = options[id]
      if (!light) p.set(-2, -2, 0)
      else {
        p.copy(light[0]).project(camera)
        p.set(.5 + p.x*.5, .5 + p.y*.5, p.z < 1 && p.z > -1 ? light[1] : 0)
      }
    }
    const previous = r.getRenderTarget()
    try {
      r.setRenderTarget(this.frame)
      r.clear()
      r.render(scene, camera)
    } finally {
      r.setRenderTarget(previous)
    }
    r.clear()
    this.pass.render(r)
  }
}

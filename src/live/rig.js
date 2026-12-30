import * as T from 'three'

// The two large scans are solid objects above the chin. Two rigid matrices
// and an analytic collar weight replace four indices and four weights per
// vertex. All source triangles and the original iris, skin and felt UVs stay
// on the mesh, including on a phone and throughout a reaction.
export function rigScan(mesh, profile) {
  const {x, z, neck, chin, shoulder, eyes} = profile
  const bone = (parent,name,...xyz) => {
    const node = new T.Bone()
    node.name = name
    node.position.set(...xyz)
    parent.add(node)
    return node
  }
  const jacket = bone(mesh,'Jacket',x,shoulder,z)
  const head = bone(jacket,'Head',0,neck-shoulder,0)
  bone(head,'Gaze',0,eyes[0]-neck,eyes[1]-z)
  const m = mesh.material
  const step = {value:0}
  mesh.stride = step
  const a = new T.Matrix4(), b = new T.Matrix4()
  const ua = {value:new T.Matrix4()}, ub = {value:new T.Matrix4()}
  mesh.rig = { body:ua.value, face:ub.value, profile }
  a.makeTranslation(-x,-shoulder,-z)
  b.makeTranslation(-x,-neck,-z)
  mesh.onBeforeRender = () => {
    ua.value.multiplyMatrices(jacket.matrix,a)
    ub.value.multiplyMatrices(jacket.matrix,head.matrix).multiply(b)
  }
  const mara = profile.portrait === 'hd_black_cat_female'
  m.customProgramCacheKey = () => profile.portrait
  m.onBeforeCompile = shader => {
    shader.uniforms.walkPhase = step
    shader.uniforms.noirBody = ua
    shader.uniforms.noirHead = ub
    shader.vertexShader = 'uniform mat4 noirBody, noirHead; uniform float walkPhase; varying vec3 rest;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        rest=position;
        float collar=smoothstep(${neck-.029},${chin},position.y);
        float waist=smoothstep(${shoulder-.07},${shoulder+.064},position.y);
        mat4 move=mat4(1.);
        if(collar>=1.) move=noirHead;
        else if(waist>0.) move=mat4(1.)*(1.-waist)+waist*((1.-collar)*noirBody+collar*noirHead);
        vec3 objectNormal=mat3(move)*normal;
      `).replace('#include <begin_vertex>', `
        vec3 transformed=(move*vec4(position,1.)).xyz;
        if (walkPhase!=0. && rest.y<.564) {
          float side=smoothstep(-.018,.018,rest.x-(${x}))*2.-1.;
          float arc=side*walkPhase*(1.-smoothstep(.31,.564,rest.y))*.388;
          float s=sin(arc), c=cos(arc);
          vec2 hip=vec2(.481,${z});
          transformed.yz=hip+mat2(c,s,-s,c)*(transformed.yz-hip);
        }
      `)
    shader.fragmentShader = `
      varying vec3 rest;
      float cornea(vec2 st, vec2 center, vec2 scale, float angle) {
        float s=sin(angle), c=cos(angle);
        vec2 p=mat2(c,-s,s,c)*(st-center)/scale;
        return 1.-smoothstep(.32,1.,dot(p,p));
      }
      float fuzz(vec2 p) {
        vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
    ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      ${mara ? '' : lucaIslands}
      float iris=${mara ?
        'cornea(vMapUv,vec2(.875,.298),vec2(.0157,.0086),1.66)+cornea(vMapUv,vec2(.516,.8916),vec2(.015,.0073),.96);' :
        'cornea(vMapUv,vec2(.6452,.8397),vec2(.012,.0031),.265)+cornea(vMapUv,vec2(.0521,.6938),vec2(.0084,.003),1.02);'}
      roughnessFactor=mix(max(roughnessFactor,.38),.17,iris);
    `).replace('#include <opaque_fragment>', `
      vec3 V=normalize(vViewPosition);
      float grazing=1.-max(0.,dot(normal,V));
      ${mara ? `
      float cheek=smoothstep(${chin},${chin+.018},rest.y)*(1.-smoothstep(.874,.902,rest.y))*(1.-iris);
      float nap=fuzz(floor(vec2(rest.x*790.,(rest.y-.252*abs(rest.x-(${x}))-.32*rest.z)*3591.)));
      float pixels=length(fwidth(rest));
      float fibre=1.-smoothstep(.00051,.00195,pixels);
      outgoingLight*=1.+(nap-.5)*.31*cheek*fibre;
      ` : tabby}
      vec3 rim=mix(vec3(.024,.13,.166),vec3(.187,.073,.028),smoothstep(-.74,.7,normal.x));
      outgoingLight+=rim*grazing*grazing*(.14+.57*cheek)*(.78+.22*normal.y);
      vec3 streak=reflect(-V,normal);
      float shine=pow(max(0.,dot(streak,normalize(vec3(.34,.47,.92)))),55.);
      ${mara ? 'outgoingLight+=iris*(vec3(.012,.022,.036)+vec3(.82,.97,1.)*shine);' : glints}
      #include <opaque_fragment>
    `)
  }
  // A hat can move a little beyond its bind-pose bounds.
  const geo = mesh.geometry
  if (!geo.boundingSphere) geo.computeBoundingSphere()
  geo.boundingSphere.radius *= 1.12
}

// The two blue irises are separate islands in Luca's source atlas. Use
// the slit in each colour map as the origin. Never draw a screen-space eye.
const lucaIslands = `
  vec2 emL=vMapUv-vec2(.6408,.8387);
  vec2 emR=vMapUv-vec2(.052,.6934);
  vec2 irisUV=vMapUv.x>.4?mat2(.96509,-.26191,.26191,.96509)*emL/vec2(.0118,.0038):mat2(.52337,-.85211,.85211,.52337)*emR/vec2(.0084,.0032);
`

const tabby = `
  // Microfibres in the coat follow the direction of the underlying
  // scanned cheek. Fade them before they fall below one display pixel.
  float cheek=smoothstep(.766,.792,rest.y)*(1.-smoothstep(.877,.900,rest.y))*(1.-iris);
  float gauge=length(fwidth(rest));
  float fibre=1.-smoothstep(.00049,.00147,gauge);
  float jaw=abs(rest.x+.014);
  float forehead=smoothstep(.845,.895,rest.y);
  vec2 flow=vec2(jaw+.477*rest.z+.193*rest.y,rest.y-.344*jaw-.197*rest.z);
  vec2 crown=vec2(rest.y,rest.x-3.08*(rest.y-.786)*(rest.x+.014));
  vec2 strand=mix(flow,crown,forehead)*vec2(287.,1540.);
  float stretch=length(fwidth(strand));
  float width=1.-smoothstep(.97,2.05,stretch);
  float tip=fuzz(floor(strand));
  float slant=fuzz(floor(strand*.7+vec2(.5)));
  float pelt=(.55*tip+.45*slant-.5)*width;
  float felt=fuzz(floor(rest.xy*1937.))-.5;
  outgoingLight*=1.+fibre*(.52*cheek*pelt+.121*(1.-iris)*felt);
  outgoingLight+=vec3(.025,.037,.045)*grazing*fibre*cheek*(.5+pelt);
`

const glints = `
  // A slice of the shop window in the cornea. The reflection follows
  // view direction, not the folds of the scanned eyelid normal.
  vec2 glance=irisUV;
  float ao=1.-smoothstep(.21,1.,dot(glance,glance));
  float slit=1.-smoothstep(.024,.215,abs(glance.x));
  float limb=1.-smoothstep(.45,.95,length(glance*vec2(1.05,.84)));
  float light=ao*limb*(.63-.31*glance.y);
  float vwidth=max(.019,length(fwidth(glance))*.405);
  vec2 frame=glance-vec2(.22,.078)+V.xy*vec2(.29,.32)+streak.xy*.039;
  float rainPane=max(abs(frame.x)*2.37,abs(frame.y));
  float coat=1.-smoothstep(.14-vwidth,.14+vwidth,rainPane);
  float blind=1.-smoothstep(.009,.035+vwidth,abs(frame.x));
  float pin=1.-smoothstep(.0,.052+vwidth,length((frame+vec2(.213,.116))*vec2(1.,.61)));
  float lid=1.-smoothstep(.65,1.49,vwidth);
  outgoingLight=mix(outgoingLight,outgoingLight*(.91+.17*limb)+vec3(.015,.092,.134)*light,ao*.97);
  outgoingLight*=1.-.87*slit*ao;
  outgoingLight+=ao*lid*(vec3(1.28,1.68,1.93)*coat*(1.-.48*blind)+vec3(1.62,.91,.37)*pin);
  outgoingLight+=iris*vec3(.42,.57,.72)*shine;
  // Actual tube across the pavement, one wide lobe on the wet
  // wool and a narrower rim on the brim. Same world position
  // through all views, including the reverse angle from the door.
  float outside=1.-smoothstep(-3.63,-2.66,cameraPosition.z);
  if(outside>0.){
    vec3 P=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 L=vec3(-.98,.83,-4.27)-P;
    float falloff=outside*(1.-smoothstep(-4.76,-4.23,P.z))/(.42+dot(L,L));
    vec3 l=mat3(viewMatrix)*normalize(L);
    float scatter=max(0.,dot(l,normal));
    float red=pow(max(0.,dot(streak,l)),9.);
    outgoingLight+=vec3(.058,.009,.003)*falloff*
      (.48*red+.081*scatter+.67*grazing*grazing*scatter);
  }
`

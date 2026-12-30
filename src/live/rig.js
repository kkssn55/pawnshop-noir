import * as T from 'three'
import { sharedPortraitLayout, portraitUV } from './scan-uv.js'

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
  const shareUV = sharedPortraitLayout(m)
  m.customProgramCacheKey = () => profile.portrait + (shareUV ? '/uv' : '')
  m.onBeforeCompile = shader => {
    if (shareUV) portraitUV(shader)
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
      ${mara ? '' : fibreFilter}
    ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      ${mara ? '' : lucaIslands}
      float iris=${mara ?
        'cornea(vMapUv,vec2(.875,.298),vec2(.0157,.0086),1.66)+cornea(vMapUv,vec2(.516,.8916),vec2(.015,.0073),.96);' :
        'cornea(vMapUv,vec2(.6452,.8397),vec2(.012,.0031),.265)+cornea(vMapUv,vec2(.0521,.6938),vec2(.0084,.003),1.02);'}
      float glossFloor=${mara ? '.38' :
        'mix(.38,.42,smoothstep(.78,.82,rest.y)*(1.-smoothstep(.867,.881,rest.y)))'};
      roughnessFactor=mix(max(roughnessFactor,glossFloor),.17,iris);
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

const fibreFilter = `
  // Smooth both ends and let each filament taper into the surrounding
  // albedo when a pixel covers several hairs.
  float furrow(vec2 p) {
    float bandwidth=length(fwidth(p));
    vec2 at=floor(p);
    vec2 v=fract(p);
    v=v*v*(3.-2.*v);
    float edge=mix(fuzz(at),fuzz(at+vec2(1.,0.)),v.x);
    float line=mix(fuzz(at+vec2(0.,1.)),fuzz(at+vec2(1.)),v.x);
    return (mix(edge,line,v.y)-.5)*(1.-smoothstep(.78,1.57,bandwidth));
  }
`

const tabby = `
  // Filter the grain on the original, undeformed surface, in the direction
  // of the coarser tufts above the eyelids and across the two whisker pads.
  vec3 p=rest-vec3(-.014,.839,.146);
  float jaw=abs(p.x);
  float nose=1.-smoothstep(.72,1.1,length((p.xy+vec2(0.,.0117))/vec2(.0143,.0093)));
  float hair=smoothstep(.777,.795,rest.y)*(1.-smoothstep(.872,.882,rest.y));
  float cheek=hair*(1.-iris)*(1.-nose)*(.95+.05*smoothstep(.04,.145,rest.z));
  float gauge=length(fwidth(rest));
  float fibre=1.-smoothstep(.00054,.00159,gauge);
  float forehead=smoothstep(.851,.872,rest.y-.214*jaw);
  float bridge=1.-smoothstep(.008,.021,jaw);
  float crest=max(forehead,bridge*smoothstep(.83,.857,rest.y));
  crest=max(crest,1.-smoothstep(.791,.814,rest.y+.28*jaw));
  float fan=jaw+.637*(.162-rest.z);
  vec2 side=vec2(fan+.115*p.y,p.y-.344*jaw-.202*p.z-1.98*fan*p.y);
  vec2 top=vec2(p.y-.512*p.z,p.x*(1.-6.87*p.y));
  vec2 pitch=vec2(277.,2246.);
  float wind=furrow(side*vec2(98.,286.));
  side.y+=.00056*wind+.000064*sin(side.x*222.-98.*side.y);
  top.y+=.00056*wind;
  float shortHair=furrow(side*pitch);
  float tall=furrow(top*pitch*vec2(1.69,1.082));
  float flakes=mix(shortHair,tall*.62,crest);
  float wide=furrow(vec2(side.x*.72,side.y*.58+side.x*.022)*pitch);
  float pelt=(flakes+.37*wide*(1.-crest))*(1.-.38*grazing);
  pelt*=.93+.77*wind;
  float felt=fuzz(floor(rest.xy*1937.))-.5;
  outgoingLight*=1.+fibre*((.84*pelt-.01)*cheek+.121*(1.-iris)*felt);
  outgoingLight+=vec3(.027,.038,.046)*grazing*fibre*cheek*(.51+.8*pelt);
  outgoingLight+=mix(vec3(.52,.74,.91),vec3(1.,.794,.628),smoothstep(-.62,.52,normal.x))*
    (.023*fibre*cheek*max(0.,pelt-.21)*(.24+grazing));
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

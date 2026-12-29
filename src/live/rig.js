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
      float iris=${mara ?
        'cornea(vMapUv,vec2(.875,.298),vec2(.0157,.0086),1.66)+cornea(vMapUv,vec2(.516,.8916),vec2(.015,.0073),.96);' :
        'cornea(vMapUv,vec2(.6452,.8397),vec2(.012,.0031),.265)+cornea(vMapUv,vec2(.0521,.6938),vec2(.0084,.003),1.02);'}
      roughnessFactor=mix(max(roughnessFactor,.38),.17,iris);
    `).replace('#include <opaque_fragment>', `
      vec3 V=normalize(vViewPosition);
      float grazing=1.-max(0.,dot(normal,V));
      float cheek=smoothstep(${chin},${chin+.018},rest.y)*(1.-smoothstep(.874,.902,rest.y))*(1.-iris);
      float nap=fuzz(floor(vec2(rest.x*790.,(rest.y-.252*abs(rest.x-(${x}))-.32*rest.z)*3591.)));
      float pixels=length(fwidth(rest));
      float fibre=1.-smoothstep(.00051,.00195,pixels);
      outgoingLight*=1.+(nap-.5)*.31*cheek*fibre;
      vec3 rim=mix(vec3(.024,.13,.166),vec3(.187,.073,.028),smoothstep(-.74,.7,normal.x));
      outgoingLight+=rim*grazing*grazing*(.14+.57*cheek)*(.78+.22*normal.y);
      vec3 streak=reflect(-V,normal);
      float shine=pow(max(0.,dot(streak,normalize(vec3(.34,.47,.92)))),55.);
      outgoingLight+=iris*(vec3(.012,.022,.036)+vec3(.82,.97,1.)*shine);
      #include <opaque_fragment>
    `)
  }
  // A hat can move a little beyond its bind-pose bounds.
  const geo = mesh.geometry
  if (!geo.boundingSphere) geo.computeBoundingSphere()
  geo.boundingSphere.radius *= 1.12
}

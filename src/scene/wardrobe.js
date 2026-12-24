import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

// The cutaway and the caller share the same fitted material. Keep these
// controls outside userData so cloning never serializes shader state.
const delivery = new WeakMap()
export function expression(model) {
  return delivery.get(model?.children[0]?.children[0]?.material)
}

// The lobby borrows Luca while his original is still available under
// neutral exhibition lighting. Only his fitted copy owns these buffers.
export function lobbyCostume(source) {
  const model = clone(source)
  model.traverse(n => {
    if (!n.isMesh) return
    n.geometry = n.geometry.clone()
    const copy = m => {
      const c = m.clone()
      c.userData.sharedMaps = true
      return c
    }
    n.material = Array.isArray(n.material) ? n.material.map(copy) : copy(n.material)
  })
  dressCaller(model)
  return model
}

// The runner wears a narrow pinstripe. The smuggler's eyes sit deeper in
// a charcoal face and the left shoulder carries her leather satchel.
// Work in the two known scan spaces, before skinning. Replacement models
// with different measurements keep their own proportions and materials.
export function dressCaller(root) {
  const mesh = root?.children[0]?.children[0]
  if (!root?.userData.calibrated || !mesh || mesh.userData.tailored) return
  const mara = root.name === 'mara'
  if (!mara && root.name !== 'luca') return
  mesh.userData.tailored = true
  const neck = mara ? .469 : .614
  const [eyeY,left,right,radius] = mara ? [.671,-.123,.113,.073] : [.754,-.079,.084,.056]
  const step = T.MathUtils.smoothstep
  const p = mesh.geometry.attributes.position
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const shoulder=step(y,neck-.29,neck-.121)*(1-step(y,neck-.088,neck+.012))
    const face=step(y,neck-.033,neck+.051)
    const width = 1+shoulder*((mara ? .19 : .127)+.25*step(Math.abs(x),.05,.18))-
      face*(mara ? .312 : .188)
    const dx=x-(x<0 ? left : right)
    const dy=y-eyeY
    const eye=step(z,.089,.139)*(1-step(Math.hypot(dx,dy)/radius,.72,1.63))
    const lift = (mara ? .073 : .044)*step(y,neck-.198,neck+.014)
    const slant = Math.sign(x)*dx*(mara ? .091 : .13)
    const height = y+lift-(mara ? .288 : .182)*Math.max(0,y-neck)
    const muzzle = (1-step(Math.abs(x),.034,.14))*step(z,.091,.183)*
      (1-step(Math.abs(y-eyeY+.064),.017,.067))
    p.setXYZ(i,(x-dx*eye*.222)*width,height+eye*(slant-(mara ? .167 : .306)*dy),
      z*(1-face*(mara ? .221 : .111))+.014*muzzle-.009*eye)
  }
  p.needsUpdate=true
  mesh.geometry.computeBoundingBox()
  mesh.geometry.computeBoundingSphere()
  const m = mesh.material
  m.customProgramCacheKey = () => root.name + '_suit'
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 seam;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nseam=position;')
    shader.fragmentShader = 'varying vec3 seam;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',`
      const bool darkCoat = ${mara ? 'true' : 'false'};
      float eyeLine = darkCoat ? .687 : .775;
      float chin = darkCoat ? .545 : .648;
      float brow = smoothstep(eyeLine-.047,eyeLine+.059,seam.y);
      float face = smoothstep(chin-.018,chin+.018,seam.y);
      float brim = darkCoat ? 1. : 1.-smoothstep(.824,.853,seam.y);
      vec2 iris = vec2(abs(seam.x)-(darkCoat ? .081 : .066),seam.y-eyeLine);
      iris.y = (iris.y-iris.x*.14)*(darkCoat ? 1.26 : 1.43);
      float eye = (1.-smoothstep(.034,.059,length(iris)))*smoothstep(.1,.135,seam.z);
      float shadow = 1.-brow*brim*(darkCoat ? .53 : .82);
      vec3 viewDir = normalize(vViewPosition);
      vec3 reflected = reflect(-viewDir,normal);
      float catchlight = pow(max(.0,dot(reflected,normalize(vec3(-.46,.57,.68)))),51.);
      float edge = pow(1.-clamp(dot(normal,viewDir),.0,1.),3.);
      float cheek = (1.-smoothstep(.06,.108,abs(seam.x)))*face*(1.-brow);
      outgoingLight *= shadow * mix(vec3(1.),vec3(.396,.218,.076),eye);
      outgoingLight *= mix(vec3(1.),darkCoat ? vec3(.83,1.03,1.21) : vec3(.7,.91,1.16),face*brim);
      outgoingLight *= mix(.61,1.,face);
      outgoingLight += vec3(1.24,1.05,.74)*eye*catchlight;
      outgoingLight += (darkCoat ? vec3(.018,.019,.026) : vec3(.005)) * cheek;
      outgoingLight += vec3(.012,.026,.032)*edge*face*brim;
      float fabric = (1.-face)*smoothstep(.059,.144,abs(seam.x));
      float thread = pow(.5+.5*sin(411.*(seam.x+seam.y*seam.x*.58)),9.);
      outgoingLight += (darkCoat ? vec3(.006,.008,.013) : vec3(.012,.014,.018)) *
        fabric*(.56+thread);
      #include <opaque_fragment>
    `)
  }
  m.needsUpdate = true
}

// Vito was scanned standing up, with his paws at his sides. For the
// seated angle, take the sleeve, cuff and paw from the unobstructed side
// of the same scan. The open seam is buried in the shoulder. Mirroring it
// avoids duplicating the signet and the tail in the foreground.
function sleeves(vito, body) {
  const g=body.geometry
  const p=g.attributes.position
  const vertices=[],triangles=[]
  const index=new Map()
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i)+.039,y=p.getY(i),z=p.getZ(i)-.024
    const across=x*.941+z*.335, depth=z*.941-x*.335
    if (y<.17 || y>.437 || depth<-.096 || across<.138+(.256-y)*.132) continue
    index.set(i,index.size)
    const tuck = 1-.68*T.MathUtils.smoothstep(y,.357,.431)
    const u = across-.177+.16*(y-.263)
    const v = depth+.004+.268*(y-.247)
    const cuff = tuck*Math.min(1,.053/Math.hypot(u,v))
    vertices.push(u*cuff,v*cuff,(.437-y)*1.36)
  }
  const a=g.index.array
  for (let i=0;i<a.length;i+=3) {
    const x=index.get(a[i]),y=index.get(a[i+1]),z=index.get(a[i+2])
    if (x!==undefined && y!==undefined && z!==undefined) triangles.push(x,y,z)
  }
  if (triangles.length<300) return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const uv=[]
  for (const i of index.keys()) uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  const cloth=body.material.clone()
  cloth.userData.sharedMaps=true
  cloth.customProgramCacheKey=()=>'sleeve'
  cloth.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 seam;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nseam=position;')
    shader.fragmentShader='varying vec3 seam;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),3.);
      float stripe=pow(.5+.5*sin(seam.x*580.),6.);
      outgoingLight *= mix(1.,.165,smoothstep(.261,.277,seam.z));
      outgoingLight += vec3(.006,.009,.016)*(.74+edge+stripe*(1.-smoothstep(.21,.24,seam.z)));
      #include <opaque_fragment>
    `)
  }
  const rest=new T.Group()
  rest.name='SeatedPaws'
  rest.visible=false
  const paw=new T.Mesh(geo,cloth)
  paw.name=body.name+'_sleeve'
  rest.add(paw,paw.clone())
  vito.add(rest)
}

// The shop's felt hat is part of the coat-stand scan. Its brim rests on a
// sloping plane. Take the connected cap above that plane, level it and
// parent it to the calibrated neck so it follows every nod and recoil.
export function dressVito(vito,rack) {
  const head = vito?.getObjectByName('Head')
  const body = vito?.children[0]?.children[0]
  const stock = rack?.children[0]
  if (!body?.name.startsWith('tripo_node_c1034588') || !head ||
      !stock?.name.startsWith('tripo_node_daea9047') || body.userData.tailored) return false
  const source = stock.geometry
  const pos = source.attributes.position
  const index = source.index.array
  const keep = i => pos.getY(i) - .1046*pos.getX(i) + .196*pos.getZ(i) > .844
  const selected = []
  for (let i=0;i<index.length;i+=3) {
    if (keep(index[i]) && keep(index[i+1]) && keep(index[i+2])) {
      selected.push(index[i],index[i+1],index[i+2])
    }
  }
  if (selected.length < 120) return false
  const geo = source.clone()
  geo.setIndex(selected)
  geo.translate(.012,-.87,.012)
  const normal = new T.Vector3(-.1046,1,.196).normalize()
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(normal,new T.Vector3(0,1,0)))
  const felt = stock.material.clone()
  felt.color.set(0xb3b6c6)
  felt.roughnessMap = felt.metalnessMap = null
  felt.roughness = 1
  felt.metalness = 0
  felt.customProgramCacheKey = () => 'hat'
  felt.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.), 3.);
      outgoingLight = mix(outgoingLight,vec3(dot(outgoingLight,vec3(.3,.48,.22))),.52);
      outgoingLight += vec3(.011,.018,.024)*rim;
      #include <opaque_fragment>
    `)
  }
  felt.userData.sharedMaps = true
  const hat = new T.Mesh(geo,felt)
  hat.name = stock.name + '_fedora'
  hat.position.set(-.034,.299,.069)
  hat.scale.set(1.642,1.63,1.701)
  hat.rotation.set(.171,-.213,-.066)
  head.add(hat)

  // Tailor the worn suit on the live copy. Source vertices, UVs, rig
  // weights and texture maps in the shipped artist file remain intact.
  body.userData.tailored = true
  sleeves(vito,body)
  const p = body.geometry.attributes.position
  const step = T.MathUtils.smoothstep
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const shoulders=step(y,.127,.313)*(1-step(y,.459,.528))
    const face=step(y,.478,.55)
    const tuck=step(y,.802,.941)
    const side=x<-.032 ? -.131 : .065
    const eye=step(z,.132,.18)*(1-step(Math.hypot(x-side,y-.709),.04,.101))
    const height=y+.055*step(y,.312,.515)-.245*Math.max(0,y-.514)
    const width=1+(.55+.74*step(Math.abs(x+.035),.05,.18))*shoulders-.303*face-.345*tuck
    const px=(x+.035-.196*eye*(x-side))*width-.035
    p.setXYZ(i,px,height-.387*eye*(y-.709)-.052*tuck,(z-.074)*(1-.172*face)+.074)
  }
  p.needsUpdate=true
  body.geometry.computeBoundingBox()
  body.geometry.computeBoundingSphere()
  const suit = body.material
  const face = new T.Vector2()
  delivery.set(suit,face)
  suit.customProgramCacheKey = () => 'capo'
  suit.onBeforeCompile = shader => {
    shader.uniforms.delivery = {value:face}
    const stage = 'varying vec3 cut;\nuniform vec2 delivery;\n'
    shader.vertexShader = stage + shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cut=position;
      // The jaw and both brows are part of the scan. Deform them in
      // bind space, then let the original head and gaze bones take over.
      vec2 eyePt=vec2(abs(cut.x+.034)-.063,cut.y-.716);
      float eyelid = (1.-smoothstep(.033,.064,length(eyePt)))*smoothstep(.119,.161,cut.z);
      float jaw = (1.-smoothstep(.626,.645,cut.y))*smoothstep(.562,.593,cut.y)*
        smoothstep(.116,.196,cut.z)*(1.-smoothstep(.031,.078,abs(cut.x+.023)));
      transformed.y += eyelid*(.18*eyePt.x-(.119+.733*delivery.y)*eyePt.y);
      transformed.y -= .017*delivery.x*jaw;
      transformed.z -= .006*delivery.x*jaw;
    `)
    shader.fragmentShader = stage + shader.fragmentShader.replace('#include <opaque_fragment>',`
      float brim = smoothstep(.656,.746,cut.y+.07*cut.x);
      vec2 iris = vec2((abs(cut.x+.033)-.068), (cut.y-.716)*1.14);
      float eyes = (1.-smoothstep(.031,.051,length(iris)))*smoothstep(.147,.176,cut.z);
      outgoingLight *= (1. - brim*.901) * mix(vec3(1.),vec3(.412,.295,.157),eyes);
      outgoingLight += vec3(1.54,1.16,.685)*eyes*smoothstep(.701,.712,cut.y)*pow(max(.0,
        dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(-.52,.53,.68)))),82.);
      outgoingLight *= mix(vec3(1.),vec3(.68,.95,1.23),smoothstep(.535,.609,cut.y));
      vec2 cheek = vec2(abs(cut.x+.034),cut.y-.645);
      float chin = 1.-smoothstep(.026,.135,length(cheek));
      float arc = atan(cheek.y,cheek.x+.037);
      vec2 field = vec2(arc*144.+cut.z*69.,length(cheek)*85.);
      vec2 cell = floor(field);
      vec3 seed = fract(cell.xyx*vec3(.109,.139,.141));
      seed += dot(seed,seed.zxy+33.33);
      float strand = fract(seed.x*(seed.z+seed.y));
      float root = (1.-smoothstep(.0,.7,abs(fract(field.x)-.5)));
      float hairs = (strand-.43)*(.51+.51*root);
      float fur = smoothstep(.554,.604,cut.y)*(1.-eyes)*smoothstep(.048,.107,cut.z);
      float rim = pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),3.);
      outgoingLight *= 1.+hairs*fur*.56;
      outgoingLight += fur*(1.-brim)*vec3(.015,.019,.021)*(.42+chin+rim+hairs);
      outgoingLight += vec3(.007,.018,.023)*fur*rim;
      vec2 lip = vec2(cut.x+.0235,cut.y-.635);
      lip.y += .202*abs(lip.x);
      float part = .0015+.0054*delivery.x;
      float gap = length(lip/vec2(.034+delivery.x*.01,part));
      float mouth = (1.-smoothstep(.48,1.4,gap))*smoothstep(.183,.203,cut.z);
      outgoingLight = mix(outgoingLight,vec3(.012,.0015,.002),mouth*(.42+.57*delivery.x));
      vec2 muzzle = vec2(abs(lip.x),cut.y-.657);
      vec2 dots = muzzle*vec2(116.,166.);
      dots.x += .5*mod(floor(dots.y),2.);
      float pore = 1.-smoothstep(.045,.282,length(fract(dots)-.5));
      float pad = 1.-smoothstep(.31,1.,length((muzzle-vec2(.034,.0))*vec2(36.,65.)));
      outgoingLight *= 1.-.44*pore*pad*fur;
      outgoingLight *= mix(.62,1.,smoothstep(.565,.619,cut.y));
      float coat = 1.-smoothstep(.482,.542,cut.y);
      float wool = coat*smoothstep(.069,.193,abs(cut.x+.035));
      float stripe = pow(.5+.5*sin(344.*(cut.x+cut.y*(cut.x+.03)*.53)),8.);
      float lapel = smoothstep(.08,.176,cut.z)*smoothstep(.31,.455,cut.y);
      outgoingLight += vec3(.016,.02,.025)*(wool*(.38+.79*stripe)+coat*lapel*(.37+rim*.57));
      outgoingLight += vec3(.027,.029,.038)*coat*rim;
      #include <opaque_fragment>
    `)
  }
  suit.needsUpdate = true
  return true
}

// The proprietor has one continuous texture atlas from hat to heels.
// Separate the cream coat from the dark glasses and broadcloth by the
// albedo of the actual scan. Comb the grain around the muzzle in object
// space so it stays attached to the moving head at every angle.
export function dressOwner(boss) {
  const body = boss?.children[0]?.children[0]
  if (!body?.name.startsWith('tripo_node_9853e587') || body.userData.tailored) return
  body.userData.tailored = true
  const step = T.MathUtils.smoothstep
  const p = body.geometry.attributes.position
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const head=step(y,.372,.458)
    const shoulder=step(y,.106,.275)*(1-step(y,.34,.422))
    p.setXYZ(i,x*(1+.52*shoulder-.193*head),
      y+.066*step(y,.25,.412)-.177*Math.max(0,y-.407),z*(1-.106*head))
  }
  p.needsUpdate = true
  body.geometry.computeBoundingBox()
  body.geometry.computeBoundingSphere()
  const m = body.material
  m.customProgramCacheKey = () => 'pawnbroker'
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 coat;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ncoat=position;')
    shader.fragmentShader = `
      varying vec3 coat;
      float fleck(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.106,.113,.097));
        q += dot(q,q.zxy+33.4);
        return fract((q.x+q.y)*q.z);
      }
` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float lightFur = smoothstep(.16,.43,diffuseColor.g);
      float face = smoothstep(.371,.414,coat.y) * (1.-smoothstep(.694,.758,coat.y));
      vec2 p = coat.xy - vec2(-.01,.507);
      float jaw = atan(p.y,abs(p.x)+.03);
      float arc = jaw * (.81+length(p)) + .22*coat.z;
      float grain = fleck(floor(vec2(arc*117.,length(p)*83.)));
      float tuft = fleck(floor(vec2(arc*38.,length(p)*30.)));
      float collar = smoothstep(.019,.126,p.y - abs(p.x)*.34);
      float stripe = smoothstep(.48,1.,sin(arc*14. + 8.*p.x + 2.1*tuft));
      float tip = smoothstep(.128,.207,abs(coat.x)) * (.55+.45*stripe);
      float silver = mix(.96,.38,clamp(collar+.76*tip,.0,1.)) * (.71+.45*grain+.14*tuft);
      float shadow = 1.-.51*smoothstep(.554,.695,coat.y);
      outgoingLight *= mix(vec3(1.),vec3(.92,1.02,1.13)*silver,face*lightFur);
      outgoingLight *= mix(1.,shadow,face);
      vec3 v = normalize(vViewPosition);
      float shine = pow(max(.0, dot(reflect(-v,normal),normalize(vec3(-.42,.56,.72)))),54.);
      float reflection = pow(max(.0, dot(reflect(-v,normal),normalize(vec3(.29,.51,.76)))),160.);
      outgoingLight += face*(1.-lightFur)*(vec3(.21,.39,.45)*shine+vec3(1.,.84,.54)*reflection);
      float cloth = (1.-lightFur)*(1.-face);
      outgoingLight *= mix(vec3(1.),vec3(.47,.69,.91)*(.91+.18*fleck(floor(coat.xy*416.))),cloth);
      outgoingLight += vec3(.008,.011,.015)*cloth;
      #include <opaque_fragment>
    `)
  }
  m.needsUpdate = true
}

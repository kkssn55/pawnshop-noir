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
    const shoulder=step(y,neck-.46,neck-.238)*(1-step(y,neck-.082,neck+.002))
    const face=step(y,neck-.033,neck+.051)
    const sleeve=step(Math.abs(x),.05,.173)
    const width = 1+shoulder*((mara ? .178 : .089)+sleeve*(.147+.235*step(y,neck-.19,neck-.07)))-
      face*(mara ? .398 : .288)
    const dx=x-(x<0 ? left : right)
    const dy=y-eyeY
    const eye=step(z,.089,.139)*(1-step(Math.hypot(dx,dy)/radius,.72,1.63))
    const lift = (mara ? .081 : .039)*step(y,neck-.198,neck+.014)
    const slant = Math.sign(x)*dx*(mara ? .156 : .173)
    const height = y+lift-(mara ? .296 : .164)*Math.max(0,y-neck)
    const muzzle = (1-step(Math.abs(x),.034,.14))*step(z,.091,.183)*
      (1-step(Math.abs(y-eyeY+.064),.017,.067))
    p.setXYZ(i,(x-dx*eye*.363)*width,
      height+eye*(slant-(mara ? .343 : .446)*dy)+.045*shoulder*sleeve,
      z*(1-face*(mara ? .307 : .231))+.026*muzzle-.009*eye)
  }
  p.needsUpdate=true
  mesh.geometry.computeBoundingBox()
  mesh.geometry.computeBoundingSphere()
  const m = mesh.material
  const face = new T.Vector2()
  delivery.set(m,face)
  m.customProgramCacheKey = () => root.name + '_suit'
  m.onBeforeCompile = shader => {
    shader.uniforms.delivery = {value:face}
    const profile = `
      varying vec3 seam;
      uniform vec2 delivery;
      const bool darkCoat = ${mara ? 'true' : 'false'};
      const float eyeLine = darkCoat ? .692 : .770;
      const float pitchEye = darkCoat ? .071 : .058;
      const float lipLine = darkCoat ? .609 : .682;
    `
    shader.vertexShader = profile + shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      seam=position;
      vec2 socket = vec2(abs(position.x)-pitchEye,position.y-eyeLine);
      float blink = (1.-smoothstep(.022,.047,length(socket)))*smoothstep(.063,.101,seam.z);
      transformed.y -= blink*delivery.y*socket.y*.76;
      float jaw = (1.-smoothstep(lipLine-.014,lipLine+.006,seam.y))*smoothstep(lipLine-.046,lipLine-.024,seam.y);
      transformed.y -= .013*jaw*delivery.x*smoothstep(.074,.129,seam.z);
    `)
    shader.fragmentShader = profile + shader.fragmentShader.replace('#include <opaque_fragment>',`
      float chin = darkCoat ? .545 : .648;
      float brow = smoothstep(eyeLine-.047,eyeLine+.059,seam.y);
      float face = smoothstep(chin-.018,chin+.018,seam.y);
      float brim = darkCoat ? 1. : 1.-smoothstep(.824,.853,seam.y);
      vec2 iris = vec2(abs(seam.x)-pitchEye,seam.y-eyeLine);
      iris.y = (iris.y-iris.x*.19)*(darkCoat ? 1.67 : 1.76);
      float eye = (1.-smoothstep(.025,.043,length(iris)))*smoothstep(.067,.102,seam.z);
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
      // Keep the catchlight against a darker socket. Fine lines follow
      // the cheek on both sides of the scan, including during a head turn.
      vec2 pad=vec2(abs(seam.x),seam.y-lipLine-.017);
      float fore=smoothstep(.06,.117,seam.z);
      float hair=atan(pad.y,pad.x+.029);
      float tip=fract(sin(dot(floor(vec2(hair*106.,length(pad)*79.)),vec2(.591,19.044)))*416.41);
      float streak=sin(127.*pad.y+371.*pad.x*pad.x+1.84*tip);
      float temple=smoothstep(.053,.104,pad.x)*smoothstep(-.015,.063,pad.y);
      outgoingLight *= 1.+face*brim*(1.-eye)*(.32*(tip-.52)-.39*temple*smoothstep(.13,.88,streak));
      float bridge = (1.-smoothstep(.027,.067,pad.x))*smoothstep(.014,.064,pad.y);
      outgoingLight *= 1.-.39*bridge*brim*fore;
      float dotMask=1.-smoothstep(.021,.078,length(vec2(pad.x-.024,pad.y*1.7)));
      vec2 whiskers=pad*vec2(124.,192.);
      whiskers.x+=.5*mod(floor(whiskers.y),2.);
      float pore=1.-smoothstep(.034,.34,length(fract(whiskers)-.5));
      outgoingLight *= 1.-.56*pore*dotMask*fore;
      vec2 lips=vec2(pad.x,pad.y+.017+.13*pad.x);
      float part=length(lips/vec2(.029,.0024+.006*delivery.x));
      float gap=(1.-smoothstep(.63,1.25,part))*fore;
      outgoingLight=mix(outgoingLight,vec3(.009,.001,.002),gap*(.18+.74*delivery.x));
      float fabric = (1.-face)*smoothstep(.059,.144,abs(seam.x));
      float thread = pow(.5+.5*sin(393.*(seam.x+seam.y*seam.x*.31)),9.);
      float roll = sin(92.*seam.y-28.*seam.x+2.*sin(seam.x*78.));
      outgoingLight *= 1.+fabric*(.21*roll+.23*(tip-.5));
      outgoingLight += (darkCoat ? vec3(.006,.008,.013) : vec3(.012,.014,.018)) *
        fabric*(.56+thread);
      #include <opaque_fragment>
    `)
  }
  m.needsUpdate = true
}

// Reuse the rounded end of Vito's scanned paw as the distal pad of
// each digit. The smaller copies curl down into short horn tips. UVs
// travel with their original triangles, including across atlas seams.
function articulatePaw(points,faces,uv) {
  const cs=Math.cos(1.175),sn=Math.sin(1.175)
  const src=points.slice(), base=faces.slice()
  const part=Array(src.length/3).fill(0)
  const basis=(i)=>[cs*src[i]-sn*src[i+1],sn*src[i]+cs*src[i+1],src[i+2]]
  const write=(i,x,y,z)=>{
    points[i]=cs*x+sn*y
    points[i+1]=-sn*x+cs*y
    points[i+2]=z
  }
  const step=T.MathUtils.smoothstep
  for(let i=0;i<src.length;i+=3) {
    const [x,y,z]=basis(i)
    const palm=step(z,.218,.294)
    const fold=.062*Math.sin(175*z+x*16)*(1.-palm)
    write(i,x*(1.43+fold)+palm*.005,
      Math.max(-.029+y*.081,y*(1.15+fold)-palm*.003),
      z-.613*Math.max(0,z-.271))
  }
  for (let j=0;j<4;j++) {
    const offset=j-1.5
    const reach=[-.006,.01,.012,-.008][j]
    for (const nail of [false,true]) {
      const start=nail ? .326 : .308
      const lookup=new Map()
      for (let i=0;i<src.length;i+=3) {
        if(src[i+2]<start)continue
        const [x,y,z]=basis(i)
        const t=(z-start)/(.348-start)
        const across=offset*(.033+.006*t)+.001*Math.cos(21*j)
        lookup.set(i/3,part.length)
        uv.push(uv[i/3*2],uv[i/3*2+1])
        if(nail) {
          const point=1.-.63*t
          write(points.length,offset*.039+(x+.002)*.274*point-.001*t,
            -.009+(y+.009)*.438*point-.017*t*t,.316+reach+.035*t)
        } else {
          write(points.length,across+(x+.004)*.539,
            (y+.006)*.795+.009-.012*t*t-.0024*offset*offset,.267+reach*t+.071*t)
        }
        part.push(nail?2:1)
      }
      for(let i=0;i<base.length;i+=3) {
        const a=lookup.get(base[i]),b=lookup.get(base[i+1]),c=lookup.get(base[i+2])
        if(a!==undefined && b!==undefined && c!==undefined)faces.push(a,b,c)
      }
    }
  }
  return new T.Float32BufferAttribute(part,1)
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
    const tuck = 1-.53*T.MathUtils.smoothstep(y,.35,.436)
    const u = across-.177+.16*(y-.263)
    const v = depth+.004+.268*(y-.247)
    const cuff = tuck*Math.min(1,.053/Math.hypot(u,v))
    const sleeve = 1+.36*T.MathUtils.smoothstep(y,.249,.378)
    const crease = sleeve+.041*Math.sin(271*y+.56*Math.atan2(u,v))
    vertices.push(u*cuff*crease,v*cuff*crease,(.437-y)*1.36)
  }
  const a=g.index.array
  for (let i=0;i<a.length;i+=3) {
    const x=index.get(a[i]),y=index.get(a[i+1]),z=index.get(a[i+2])
    if (x!==undefined && y!==undefined && z!==undefined) triangles.push(x,y,z)
  }
  if (triangles.length<300) return
  const geo=new T.BufferGeometry()
  const uv=[]
  for (const i of index.keys()) uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i))
  geo.setAttribute('part',articulatePaw(vertices,triangles,uv))
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  const cloth=body.material.clone()
  cloth.userData.sharedMaps=true
  cloth.customProgramCacheKey=()=>'sleeve'
  cloth.onBeforeCompile=shader=>{
    const pose='varying vec3 seam; varying float digit;\n'
    shader.vertexShader=pose+'attribute float part;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nseam=position;digit=part;')
    shader.fragmentShader=pose+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),3.);
      float stripe=pow(.5+.5*sin(seam.x*580.),6.);
      float fibers=fract(sin(dot(floor(seam.xy*1549.),vec2(.7112,4.819)))*7166.);
      outgoingLight *= mix(.94,.156,smoothstep(.261,.277,seam.z))*(.78+.386*fibers);
      float pad = smoothstep(.257,.296,seam.z);
      outgoingLight += vec3(.009,.011,.015)*(.85+edge+stripe*(1.-smoothstep(.21,.24,seam.z)));
      if (digit>.5) {
        vec3 eye=normalize(vViewPosition);
        float key=max(0.,dot(normal,normalize(vec3(-.43,.65,.73))));
        float side=.394*seam.x-.919*seam.y;
        float strand=pow(.5+.5*sin(side*1567.+71.*seam.z+.75*fibers),3.);
        float glow=pow(max(.0,dot(reflect(-eye,normal),normalize(vec3(-.46,.772,.55)))),22.);
        outgoingLight=vec3(.048,.042,.036)*(.146+key*2.013)*(.43+.565*fibers+.177*strand)*pad;
        outgoingLight+=vec3(.011,.013,.015)*edge*key;
        if(digit>1.5)outgoingLight=vec3(.0032,.0037,.0041)+vec3(.328,.277,.217)*glow+vec3(.023,.032,.036)*edge;
      }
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
    shader.vertexShader='varying vec3 shell;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nshell=position;')
    shader.fragmentShader = 'varying vec3 shell;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 3.);
      float grain=fract(sin(dot(floor(shell.xy*1987.),vec2(.7112,4.819)))*7166.);
      float band=smoothstep(.006,.011,shell.y)*(1.-smoothstep(.024,.027,shell.y));
      float felt=max(0.,dot(normal,normalize(vec3(-.87,.432,.36))));
      outgoingLight*=.529;
      outgoingLight+=vec3(.01,.013,.015)*(.51+2.35*felt+rim)*(.71+.57*grain);
      outgoingLight*=1.-.67*band;
      #include <opaque_fragment>
    `)
  }
  felt.userData.sharedMaps = true
  const hat = new T.Mesh(geo,felt)
  hat.name = stock.name + '_fedora'
  hat.position.set(-.034,.254,.074)
  hat.scale.set(1.318,1.273,1.432)
  hat.rotation.set(.225,-.181,.037)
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
    const tuck=step(y,.764,.912)
    const side=x<-.032 ? -.131 : .065
    const eye=step(z,.132,.18)*step(y,.646,.676)*(1-step(Math.hypot(x-side,y-.709),.036,.097))
    const height=y+.055*step(y,.312,.515)-.245*Math.max(0,y-.514)
    const width=1+(.509+.727*step(Math.abs(x+.035),.05,.182))*shoulders-.303*face-.345*tuck
    const sleeve=step(Math.abs(x+.035),.112,.165)*(1-step(y,.339,.476))
    const px=(x+.035-.196*eye*(x-side))*(width-.255*sleeve)-.035
    p.setXYZ(i,px,height-.438*eye*(y-.709)-.052*tuck-.164*sleeve,
      (z-.074)*(1-.172*face)+.074+.086*sleeve)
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
      float eyelid = (1.-smoothstep(.033,.064,length(eyePt)))*smoothstep(.119,.161,cut.z)*smoothstep(.664,.695,cut.y);
      float jaw = (1.-smoothstep(.626,.645,cut.y))*smoothstep(.562,.593,cut.y)*
        smoothstep(.116,.196,cut.z)*(1.-smoothstep(.031,.078,abs(cut.x+.023)));
      transformed.y += eyelid*(.18*eyePt.x-(.283+.681*delivery.y)*eyePt.y);
      transformed.y -= .018*delivery.x*jaw;
      transformed.z -= .006*delivery.x*jaw;
      float head = smoothstep(.535,.592,cut.y);
      float cheekbone = 1.-smoothstep(.642,.71,cut.y);
      float longFace = head*cheekbone;
      float muzzle = longFace * smoothstep(.101,.205,cut.z);
      transformed.x -= (cut.x+.034)*head*(.146+.043*cheekbone);
      transformed.y -= longFace*.008;
      float beard = smoothstep(.542,.582,cut.y)*(1.-smoothstep(.594,.632,cut.y))*smoothstep(.088,.138,cut.z);
      transformed.y -= beard*(.006+.009*(1.-smoothstep(.009,.049,abs(cut.x+.023))));
      transformed.z += beard*.025;
      float side=abs(cut.x+.034);
      float coatFront=smoothstep(.23,.343,cut.y)*(1.-smoothstep(.529,.563,cut.y))*
        smoothstep(.0,.108,cut.z)*(1.-smoothstep(.101,.23,side));
      transformed.y -= max(0.,.546-cut.y)*.454*coatFront;
      transformed.y += .038*(1.-smoothstep(.0,.112,abs(cut.y-.476)))*smoothstep(.076,.19,side);
      transformed.x += (cut.x+.038)*(coatFront*.117+.171*(1.-smoothstep(.487,.542,cut.y))*smoothstep(.095,.228,side));
      transformed.z += muzzle*.018;
    `)
    shader.fragmentShader = stage + shader.fragmentShader.replace('#include <opaque_fragment>',`
      float brim = smoothstep(.633,.717,cut.y+.115*cut.x);
      vec2 iris = vec2((abs(cut.x+.033)-.068), (cut.y-.716)*1.14);
      float eyes = (1.-smoothstep(.024,.041,length(iris)))*smoothstep(.151,.187,cut.z);
      float pupil = eyes*(1.-smoothstep(.704,.724,cut.y));
      outgoingLight *= (1. - brim*.881) * mix(vec3(1.),vec3(.103,.071,.055),eyes);
      outgoingLight += vec3(.573,.483,.327)*pupil*smoothstep(.68,.702,cut.y)*pow(max(.0,
        dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(-.52,.53,.68)))),41.);
      vec2 catchlight = vec2((abs(cut.x+.031)-.062),cut.y-.718);
      // Both sides of the head share x and y in object space.
      outgoingLight += vec3(.402,.281,.108)*(1.-smoothstep(.0007,.0046,length(catchlight)))*
        (1.-delivery.y)*smoothstep(.051,.126,cut.z);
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
      float hairs = (strand-.51)*(.55+.46*root);
      float fur = smoothstep(.554,.604,cut.y)*(1.-eyes)*smoothstep(.048,.107,cut.z);
      float rim = pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),3.);
      outgoingLight *= 1.+hairs*fur*.74;
      float bridge = (1.-smoothstep(.013,.046,abs(cut.x+.024)))*smoothstep(.636,.678,cut.y);
      float stripeLine = sin(156.*cut.y + 49.*cheek.x + hairs*1.4 + sin(cheek.x*66.)*.49);
      float tabby = smoothstep(.55,1.,stripeLine)*smoothstep(.053,.116,cheek.x)*smoothstep(.594,.663,cut.y);
      outgoingLight *= 1.-.45*fur*tabby;
      outgoingLight += vec3(.009,.008,.007)*bridge*(1.-brim)*fur;
      float pale = 1.-smoothstep(.046,.127,length(vec2(cheek.x,cheek.y*1.56)));
      outgoingLight += vec3(.006,.008,.012)*pale*fur*(.68+.61*hairs);
      outgoingLight += fur*(1.-brim)*vec3(.017,.021,.024)*(.13+1.174*chin+rim+hairs);
      float nose=1.-smoothstep(.315,1.,length(vec2(cheek.x-(.009),cheek.y-.025)*vec2(36.,64.)));
      outgoingLight *= 1.-.58*nose*smoothstep(.11,.18,cut.z);
      // The original albedo loses its comb direction behind the ears.
      // Carry the same fine grain around the nape in local, unposed space.
      float nape=(1.-smoothstep(.034,.113,cut.z))*smoothstep(.55,.602,cut.y);
      float comb=cut.y+pow(abs(cut.x+.035),2.)*.99+.12*cut.z;
      float fiberLine=sin(comb*272.+1.2*strand+.49*sin(cut.x*92.));
      outgoingLight *= 1.+nape*(.67*hairs+.13*fiberLine);
      outgoingLight += nape*vec3(.021,.022,.027)*(.5+.75*hairs+.15*fiberLine);
      float keyFalloff=smoothstep(-.143,.098,cut.x);
      outgoingLight *= 1.-.44*keyFalloff;
      outgoingLight += vec3(.157,.079,.057)*fur*(1.-smoothstep(-.188,-.126,cut.x))*rim;
      outgoingLight *= 1.-.443*fur*smoothstep(.017,.046,cheek.x)*(1.-smoothstep(.056,.089,cheek.x));
      outgoingLight += vec3(.007,.018,.019)*fur*rim;
      vec2 lip = vec2(cut.x+.0235,cut.y-.623);
      lip.y -= .058*abs(lip.x);
      float part = .0026+.006*delivery.x;
      float gap = length(lip/vec2(.032+delivery.x*.011,part));
      float mouth = (1.-smoothstep(.66,1.31,gap))*smoothstep(.132,.169,cut.z);
      outgoingLight = mix(outgoingLight,vec3(.004,.002,.0018),mouth*(.73+.27*delivery.x));
      vec2 muzzle = vec2(abs(lip.x),cut.y-.657);
      vec2 dots = muzzle*vec2(116.,166.);
      dots.x += .5*mod(floor(dots.y),2.);
      float pore = 1.-smoothstep(.045,.282,length(fract(dots)-.5));
      float pad = 1.-smoothstep(.31,1.,length((muzzle-vec2(.034,.0))*vec2(36.,65.)));
      outgoingLight *= 1.-.44*pore*pad*fur;
      float beard=(1.-smoothstep(.593,.627,cut.y))*smoothstep(.558,.585,cut.y)*smoothstep(.064,.135,cut.z);
      float combed=(cut.x+.024)*(1.+3.4*(.602-cut.y))-.022*sin(cut.y*26.);
      float tufts=.5+.376*sin(1034.*combed+strand)+.33*sin(657.*combed+sin(cut.y*67.)+hairs);
      outgoingLight+=vec3(.082,.073,.057)*beard*(1.-smoothstep(.021,.083,cheek.x))*(.22+1.27*tufts+.51*hairs);
      outgoingLight *= mix(.59,1.,smoothstep(.57,.619,cut.y));
      float coat = 1.-smoothstep(.488,.547,cut.y);
      float wool = coat*smoothstep(.069,.193,abs(cut.x+.035));
      float stripe = pow(.5+.5*sin(344.*(cut.x+cut.y*(cut.x+.03)*.53)),8.);
      float lapel = smoothstep(.08,.176,cut.z)*smoothstep(.31,.455,cut.y);
      outgoingLight += vec3(.016,.02,.025)*(wool*(.42+.91*stripe)+coat*lapel*(.37+rim*.57));
      outgoingLight += vec3(.032,.037,.048)*coat*rim;
      float front = smoothstep(.017,.095,cut.z)*smoothstep(.284,.487,cut.y);
      float fold = abs(cut.x+.038)-(cut.y-.311)*.621;
      float lapelEdge = 1.-smoothstep(.002,.008,abs(fold));
      float shade = 1.-smoothstep(-.042,.011,fold);
      float woolen = 1.-smoothstep(.251,.348,cut.y);
      float clothStripe = pow(.5+.5*sin(367.*(cut.x+cut.y*(cut.x+.03)*.37)),8.);
      outgoingLight += coat*front*vec3(.013,.015,.019)*
        (.18+1.3*lapelEdge+.16*woolen+.53*clothStripe*(1.-shade));
      float sheen = (1.-smoothstep(.019,.087,abs(cut.x+.048)))*front*smoothstep(.34,.428,cut.y);
      outgoingLight *= 1.+sheen*.58;
      float overcoat = coat*smoothstep(.053,.129,abs(cut.x+.047))*front;
      float key = max(0.,dot(normal,normalize(vec3(-.637,.294,.587))));
      outgoingLight+=overcoat*vec3(.022,.024,.028)*(key+.43*lapelEdge);
      float fiber=fract(sin(dot(floor(cut.xy*1973.),vec2(1.119,9.111)))*9215.);
      float crease=sin(121.*(cut.y+.16*cut.x)+7.*sin(11.*cut.x+2.*cut.y));
      float satin=smoothstep(.09,.27,abs(cut.x+.041))*(1.-smoothstep(.237,.446,cut.y));
      outgoingLight*=1.+coat*(.29*(fiber-.5)+.29*crease*satin);
      outgoingLight+=vec3(.14,.053,.046)*rim*smoothstep(.134,.28,-cut.x);
      float panel=smoothstep(.11,.164,cut.z);
      float inset=1.-smoothstep(.043,.066,abs(cut.x+.034));
      outgoingLight *= mix(vec3(1.),vec3(.926,.966,.86),coat);
      float seamX=abs(cut.x+.037);
      float shirt=front*coat*(1.-smoothstep(.078,.099,seamX));
      float satinBand=(1.-smoothstep(.018,.026,seamX-.179*max(.472-cut.y,.0)))*smoothstep(.3,.397,cut.y);
      float pleat=pow(max(.0,cos(seamX*168.-.83*cos(27.*cut.y))),2.);
      outgoingLight+=shirt*satinBand*vec3(.064,.058,.047)*(.05+pleat)*(.86-.47*sheen);
      outgoingLight*=1.+shirt*(1.-satinBand)*smoothstep(.019,.118,outgoingLight.g)*1.26;
      // A folded burgundy handkerchief at the breast pocket.
      vec2 square=vec2(cut.x-.143,cut.y-.41);
      float pocket=smoothstep(.066,.115,cut.z)*(1.-smoothstep(.044,.053,abs(square.x)));
      float welt=square.y+.217*square.x;
      outgoingLight *= 1.-.72*pocket*(1.-smoothstep(.002,.009,abs(welt+.004)));
      float silk=max(0.,.031-abs(square.x+.01)*1.16);
      silk=max(silk,.022-abs(square.x-.014)*1.16);
      float hem=smoothstep(.0,.002,welt)*(1.-smoothstep(silk,silk+.003,welt));
      float tuck=pow(.5+.5*sin(274.*(square.x+.435*welt)),3.);
      outgoingLight=mix(outgoingLight,vec3(.08,.019,.018)*(.316+1.31*tuck),pocket*hem);
      float under=smoothstep(.202,.269,cut.y)*(1.-smoothstep(.313,.38,cut.y));
      outgoingLight+=under*panel*vec3(.011,.012,.013)*inset;
      float btn=length(vec2(cut.x+.036,mod(cut.y-.054,.091)-.0455));
      outgoingLight *= 1.-.87*panel*(1.-smoothstep(.005,.012,btn))*under;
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
  const joints = body.geometry.attributes.skinIndex
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const head=joints.getX(i)===1 ? step(y,.383,.446) : 0
    const shoulder=step(y,.06,.249)*(1-step(y,.32,.417))
    // Preserve the loupe island and a clean gap beside the spectacles.
    const lapel=step(Math.abs(x),.044,.212)
    const grip=step(-x,.081,.177)*step(z,.017,.148)
    const chest=step(y,.136,.261)*(1-step(y,.31,.407))
    const muzzle=(1-step(Math.abs(x),.039,.147))*step(z,.16,.27)*(1-step(y,.54,.61))*head
    p.setXYZ(i,x*(1+(.298+.177*lapel)*shoulder*(1-grip)-.344*head),
      y+.081*step(y,.162,.387)-.166*Math.max(0,y-.407)+.046*lapel*chest*(1-grip),
      z*(1-.277*head)+.032*muzzle)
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
      float face = smoothstep(.455,.512,coat.y) * (1.-smoothstep(.713,.758,coat.y));
      vec2 p = coat.xy - vec2(-.01,.507);
      float jaw = atan(p.y,abs(p.x)+.03);
      float arc = jaw * (.81+length(p)) + .22*coat.z;
      float grain = fleck(floor(vec2(arc*117.,length(p)*83.)));
      float tuft = fleck(floor(vec2(arc*38.,length(p)*30.)));
      float collar = smoothstep(.019,.126,p.y - abs(p.x)*.34);
      float stripe = smoothstep(.48,1.,sin(arc*14. + 8.*p.x + 2.1*tuft));
      float tip = smoothstep(.128,.207,abs(coat.x)) * (.55+.45*stripe);
      float silver = mix(.88,.33,clamp(collar+.76*tip,.0,1.)) * (.47+.61*grain+.33*tuft);
      float shadow = 1.-.64*smoothstep(.537,.682,coat.y);
      outgoingLight *= mix(vec3(1.),vec3(.92,1.02,1.13)*silver,face*lightFur);
      float fold=sin(266.*arc+1.87*grain+4.*length(p)+1.33*tuft);
      outgoingLight *= 1.+face*lightFur*(.2*fold-.36*tip*stripe);
      outgoingLight *= mix(1.,shadow,face);
      vec3 v = normalize(vViewPosition);
      float shine = pow(max(.0, dot(reflect(-v,normal),normalize(vec3(-.42,.56,.72)))),54.);
      float reflection = pow(max(.0, dot(reflect(-v,normal),normalize(vec3(.29,.51,.76)))),160.);
      outgoingLight += face*(1.-lightFur)*(vec3(.21,.39,.45)*shine+vec3(1.,.84,.54)*reflection);
      float cloth = (1.-lightFur)*(1.-smoothstep(.404,.498,coat.y));
      float bowler=smoothstep(.706,.807,coat.y);
      outgoingLight *= mix(vec3(1.),vec3(.32,.51,.67)*(.69+.45*grain),bowler);
      float fibers=fleck(floor(coat.xy*416.));
      float rib=pow(.5+.5*sin(434.*(p.x-.4*p.x*p.y)),10.);
      float pleat=sin(157.*p.y+7.*sin(51.*p.x)+.56*fibers);
      outgoingLight *= mix(vec3(1.),vec3(.31,.47,.69)*(.76+.47*fibers+.18*pleat),cloth);
      outgoingLight += vec3(.009,.012,.016)*cloth*(.87+rib);
      #include <opaque_fragment>
    `)
  }
  m.needsUpdate = true
}

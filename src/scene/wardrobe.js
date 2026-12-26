import * as T from 'three'
import { tailorVito } from './bespoke.js'
import { groom } from './groom.js'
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
    const sleeve=1-step(z,.223,.241)
    const elbow=1-step(z,.029,.186)
    write(i,x*(1.27+fold+.181*sleeve)+palm*.005-.009*elbow,
      Math.max(-.029+y*.081,y*(1.15+fold+.304*sleeve)-palm*.003)+elbow*.059,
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
      float sideLight=max(0.,dot(normal,normalize(vec3(-.62,.73,.57))));
      float band=smoothstep(.227,.235,seam.z)*(1.-smoothstep(.24,.248,seam.z));
      float bellows=.49+.51*sin(seam.z*156.+seam.x*74.+sin(seam.y*85.));
      vec3 wool=vec3(.0123,.0124,.0126)*(.31+1.39*sideLight+.21*fibers)*(.479+.796*bellows);
      vec3 shirt=vec3(.472,.367,.238)*(.29+.83*sideLight);
      outgoingLight=mix(wool,shirt,band)*(.91+.175*fibers);
      float pad = smoothstep(.257,.296,seam.z);
      outgoingLight+=vec3(.016,.017,.019)*(.7*edge+stripe*(1.-smoothstep(.21,.24,seam.z)));
      if (digit>.5) {
        vec3 eye=normalize(vViewPosition);
        float key=max(0.,dot(normal,normalize(vec3(-.43,.65,.73))));
        float side=.394*seam.x-.919*seam.y;
        float strand=pow(.5+.5*sin(side*1567.+71.*seam.z+.75*fibers),3.);
        float glow=pow(max(.0,dot(reflect(-eye,normal),normalize(vec3(-.46,.772,.55)))),22.);
        outgoingLight=vec3(.031,.029,.026)*(.146+key*2.013)*(.43+.565*fibers+.177*strand)*pad;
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
  // Roll the brim and pinch the two sides of the felt crown. The
  // fitted crown is kept low enough to cast across the brow.
  const cap=geo.attributes.position
  for(let i=0;i<cap.count;i++) {
    const x=cap.getX(i),y=cap.getY(i),z=cap.getZ(i)
    const radius=Math.hypot(x,z*.927)
    const crown=T.MathUtils.smoothstep(y,.011,.047)
    const high=T.MathUtils.smoothstep(y,.023,.111)
    const brim=T.MathUtils.smoothstep(radius,.089,.154)
    const pinch=high*Math.exp(-((Math.abs(x)-.051)**2+((z-.051)*.79)**2)/.00057)
    const roll=brim*(.017*(1-T.MathUtils.smoothstep(z,-.16,.014))+.172*x*x)
    const taper=.092-.008*high
    const band=1+.62*crown*(1-T.MathUtils.smoothstep(y,.081,.11))*
      T.MathUtils.smoothstep(radius,.038,.081)*(taper/Math.max(radius,.025)-1)
    const fold=.017*Math.exp(-((x/.045)**2+((z-.02)/.082)**2))
    const height=T.MathUtils.lerp(y,.111-fold-.043*Math.abs(x),T.MathUtils.smoothstep(y,.089,.129))
    cap.setXYZ(i,x*band*(1.+high*.133-.129*pinch),height-.005*pinch+roll,z*band-.012*pinch)
  }
  geo.computeVertexNormals()
  const felt = stock.material.clone()
  felt.color.set(0xb3b6c6)
  felt.roughnessMap = felt.metalnessMap = null
  felt.roughness = 1
  felt.metalness = 0
  felt.customProgramCacheKey = () => 'hat'
  felt.onBeforeCompile = shader => {
    const shell='varying vec3 shell; varying vec3 radial;\n'
    shader.vertexShader=shell+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      shell=position;
      radial=normalMatrix*vec3(position.x,.013+.039*smoothstep(.089,.114,position.y),.87*position.z);
      `)
    shader.fragmentShader=shell+shader.fragmentShader.replace('#include <opaque_fragment>', `
      float tall=smoothstep(.008,.022,shell.y);
      vec3 surface=normalize(mix(normal,normalize(radial),.781*tall));
      float rim=pow(1.-clamp(dot(surface,normalize(vViewPosition)),.0,1.),2.);
      float stitch=fract(sin(dot(floor((shell.xy+.36*shell.z)*1726.),vec2(.71,4.819)))*7166.);
      float line=shell.y+.023*shell.x;
      float band=smoothstep(.009,.012,line)*(1.-smoothstep(.034,.036,line));
      float hem=1.-smoothstep(.0,.0016,abs(line-.036));
      float side=1.-smoothstep(-.112,.029,shell.x);
      float felt=max(0.,dot(surface,normalize(vec3(-.943,.372,.229))));
      float depth=smoothstep(.024,.087,shell.z);
      float dent=exp(-length(vec2((abs(shell.x)-.056)*51.,(shell.y-.089)*71.)))*depth;
      float pinch=exp(-length(vec2((abs(shell.x)-.065)*61.,(shell.y-.087)*39.)))*depth;
      float soft=.0053+.036*felt+.0042*rim;
      vec3 lit=vec3(.975,.981,1.)*(soft+side*.013)*(1.-.95*dent+.67*pinch);
      lit+=min(vec3(.007),outgoingLight*.091);
      lit+=vec3(.061,.024,.019)*rim*side;
      lit*=1.-.24*band-.488*hem;
      lit*=1.-.38*smoothstep(.031,.082,shell.x);
      lit*=1.-.675*(1.-tall)*smoothstep(.02,.41,-normal.y);
      lit+=vec3(.105,.079,.063)*side*(1.-smoothstep(.0,.004,abs(length(shell.xz*vec2(1.,1.014))-.157)));
      outgoingLight=lit*(.906+.183*stitch);
      #include <opaque_fragment>
    `)
  }
  felt.userData.sharedMaps = true
  const hat = new T.Mesh(geo,felt)
  hat.name = stock.name + '_fedora'
  hat.position.set(-.027,.227,.069)
  hat.scale.set(.998,.967,1.112)
  hat.rotation.set(.102,-.078,.106)
  head.add(hat)

  // Tailor the worn suit on the live copy. Source vertices, UVs, rig
  // weights and texture maps in the shipped artist file remain intact.
  body.userData.tailored = true
  sleeves(vito,body)
  const face = new T.Vector2()
  delivery.set(body.material,face)
  tailorVito(body,face)
  groom(body,head,face)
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

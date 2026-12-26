import * as T from 'three'
import { compact } from './motion.js'
import { liftFrom } from './props.js'
import { suspension, removePlates, standard } from './suspension.js'

// The two balances use the casting, plate lips, links, screws and blade of
// the delivered Tripo scan. Fit a longer neck to the contract shot and a
// lower beam to the game. Work on the stand-in, never on the gallery asset.
const smooth = T.MathUtils.smoothstep
const lerp = T.MathUtils.lerp
const TAU = 2 * Math.PI

// The scan has four slightly asymmetric runs per pan. Thinning about
// each run's own measured centre line preserves the link pattern and welds.
const chains=[
  [[-.3867,-.1279,-.3415,-.0037],[-.2305,-.0489,-.34,-.0027],
   [-.4556,.0451,-.3418,-.0024],[-.2816,.1304,-.3392,.0016]],
  [[.3159,-.1356,.3426,.0003],[.4535,-.0439,.3422,.0041],
   [.2333,.0445,.3449,.0002],[.3845,.1313,.3431,.0024]]
]
function fit(geo, playable, teaser) {
  const p = geo.attributes.position
  const beam = playable ? .503 : .665
  const dish = playable ? .184 : .178
  for (let i=0;i<p.count;i++) {
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const r=Math.abs(x)
    if (r>.173 && y>.18 && (y<.678 || r>.318 && y<.724)) {
      // Fine links and the two shallow, raised rims of the pans.
      const k = playable ? .553 : .831
      if (y>.281 && y<.681) {
        let min=1, cx=x, cz=z
        const t=(y-.282)/.398
        for(const [a,b,c,d] of chains[+(x>0)]) {
          const ax=lerp(a,c,t), az=lerp(b,d,t)
          const width=(x-ax)**2+(z-az)**2
          if (width<min) { min=width; cx=ax; cz=az }
        }
        const pinch=(playable?.521:.273)*smooth(y,.281,.3)*(1-smooth(y,.64,.68))
        x=lerp(x,cx,pinch)
        z=lerp(z,cz,pinch)
      }
      const hook = beam - .045
      const rise = dish + (.275-.2135)*k
      const stem = smooth(y,.282,.68)
      const chain = rise+(y-.275)*(hook-rise)/(.703-.275)
      const face = dish+(y-.2135)*k
      // The tip ring is welded to the beam. Blend across the weld,
      // but leave the lower edge of the blade in the beam's coordinates.
      const eye=playable ? beam+(y-.748)*.48+.019 : beam+(y-.748)*.929
      y = lerp(lerp(face,chain,smooth(y,.27,.291)),eye,smooth(y,.681,.724))
      const rx = x - Math.sign(x)*.343
      const extra = (playable ? .041 : -.055)*(1-stem)
      x += rx*extra
      z *= 1+extra
    } else if (y<.194) {
      const t = smooth(y,.078,.191)
      if(teaser){
        // Press the oblong plinth into a low, scalloped bell.
        const a=Math.atan2(x-.007,z)
        const radius=Math.hypot(x-.007,z)
        const rim=Math.hypot((x-.007)*.684,z)
        const limit=.86*rim*(1+.021*Math.cos(8.*a))
        const k=lerp(1.079,limit/(radius+.0001),1-smooth(y,.075,.109))
        const toes=smooth(rim,.173,.212)*(1-smooth(y,.047,.096))
        const arch=1-smooth(Math.cos(8*a),-.391,.721)
        x=(x-.007)*k; z*=k
        y=.817*y+.003+.032*arch*toes
      }else if (playable) {
        // Turn the oblong foot into a round plinth below the petals.
        const radius = Math.hypot(x,z)
        const ellipse = Math.hypot(x-.007,z*1.395)
        const hull = (1-smooth(y,.077,.097))*smooth(ellipse,.09,.17)
        const plate = .046 + .244*ellipse
        const rho = lerp(1,plate/(radius+.0001),hull)
        x *= rho
        z *= rho
        y = lerp(y*.889,.018+.402*y,(1-smooth(y,.071,.113))*smooth(ellipse,.075,.169))
      } else {
        // Ebonised base with gilt mounts and the original four feet.
        x *= 1.265-.265*t
        z *= .891+.109*t
        y *= .92
      }
    } else if (y<.7) {
      let k = playable ? .549 : .711
      if (playable) {
        const a = Math.atan2(x,z)
        k += .045*Math.cos(a*12)*smooth(y,.214,.254)*(1-smooth(y,.47,.6))
        k *= 1+1.189*Math.pow(Math.sin(Math.PI*smooth(y,.478,.657)),2)
      }
      k=lerp(1,k,smooth(y,.171,.287)*(1-smooth(y,.636,.7)))
      x*=k
      z*=k
      y=lerp(.194*(playable?.95:.92),beam-.048,(y-.194)/.506)
    } else if (y<.791) {
      const waist = smooth(r,.039,.081)
      const shrink = playable ? .276 : .059
      x *= 1-shrink*(1-waist)
      z *= 1-shrink
      if (playable) {
        const end=smooth(r,.169,.267)
        const arm=beam+(y-.748)*(.64-.16*waist)
        y=arm+.008*waist+.018*end
        z*=1-.367*end
      } else {
        const arch=Math.sin(Math.PI*smooth(r,.067,.311))
        y=beam+(y-.748)*(1-.076*waist)+.019*arch
      }
    } else {
      const rise=smooth(y,.795,.834)
      const k = playable ? .169 : 1.641
      const w=playable ? .353 : .287+1.142*smooth(y,.852,.882)
      x *= lerp(.96,w,rise)
      z *= lerp(.96,w,rise)
      y = beam+(playable?.027:.043)+(y-.791)*k
    }
    p.setXYZ(i,x,y,z)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return {beam,dish}
}

// Lift a section of the actual pillar, retaining all its triangle edges,
// irregular cross section, and texture coordinates. The jeweller's scrolls,
// flutes, plinth edging and needle are bends of this one length of brass.
function stock(source, low=.259, high=.555, accept) {
  const p=source.attributes.position
  const uv=source.attributes.uv
  const index=source.index.array
  const count=source.userData.pan?.full || index.length
  const map=new Uint32Array(p.count)
  const faces=[], points=[], chart=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    if (y<low || y>high || (accept ? !accept(x,y,z) : Math.abs(x)>.047)) continue
    points.push(x,y,z)
    chart.push(uv.getX(i),uv.getY(i))
    map[i]=points.length/3
  }
  for(let i=0;i<count;i+=3) {
    const a=map[index[i]], b=map[index[i+1]], c=map[index[i+2]]
    if(a&&b&&c) faces.push(a-1,b-1,c-1)
  }
  return {points,chart,faces,low,high}
}

// Coordinates are in the scan's bind space. Batch symmetric details into
// a single indexed mesh per moving joint instead of dozens of draw calls.
function engraver(source, name) {
  const faces=[], vertices=[], chart=[]
  const cast = (strip, transform, flip=false) => {
    const off = vertices.length/3
    const p=strip.points, f=strip.faces
    for(let i=0;i<p.length;i+=3) {
      const xyz=transform(p[i],p[i+1],p[i+2],(p[i+1]-strip.low)/(strip.high-strip.low))
      vertices.push(...xyz)
      chart.push(strip.chart[i/3*2],strip.chart[i/3*2+1])
    }
    for(let i=0;i<f.length;i+=3) {
      faces.push(off+f[i],off+f[i+(flip?2:1)],off+f[i+(flip?1:2)])
    }
  }

  function chase(strip, path, size, mirror=1) {
    const axis = new T.CatmullRomCurve3(path.map(pt=>new T.Vector3(...pt)))
    const stops = []
    // Evaluate a shared set of tangents for each band of the shaft.
    for(let i=0;i<=80;i++) {
      const t=i/80
      const center=axis.getPoint(t)
      const tangent=axis.getTangent(t)
      const r = (typeof size==='number' ? size : size(t)) / (.031-.009*t)
      const cross = path[0][1]===path.at(-1)[1] && Math.abs(tangent.y)<1e-6
        ? new T.Vector3(0,1,0) : new T.Vector3(tangent.y,-tangent.x,0).normalize()
      const along = new T.Vector3().crossVectors(cross,tangent)
      stops.push({center,cross:cross.multiplyScalar(r),along:along.multiplyScalar(r)})
    }
    const point = new T.Vector3()
    function place(x,y,z,t) {
      const section = t*80
      const j = Math.min(79,Math.floor(section))
      const a=stops[j],b=stops[j+1]
      const k=section-j
      point.copy(a.center).lerp(b.center,k)
      point.addScaledVector(a.cross,x*(1-k)).addScaledVector(b.cross,x*k)
      point.addScaledVector(a.along,z*(1-k)).addScaledVector(b.along,z*k)
      return [point.x*mirror, point.y, point.z]
    }
    cast(strip,place,mirror<0)
  }

  function finish(parent, material, label) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(chart,2))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    geo.userData.source=source.userData.source || source.uuid
    const mesh=new T.Mesh(geo,material)
    mesh.name=name+'_'+label
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  return {cast,chase,finish}
}

function curves(source, name, pedestal, arm, beam, material, play, teaser, baluster) {
  const stockBar=stock(source)
  const bell=stock(source,.119,.219)
  const point=stock(source,.79,.9011)
  const rail=stock(source,.354,.526)
  const fixed=engraver(source,name), mobile=engraver(source,name)
  const leaf=t=>.0016+.0033*Math.pow(Math.sin(t*Math.PI),.63)
  const bent=t=>.0027+.0039*Math.pow(1-t,.71)
  for (const s of [-1,1]) {
    // Brass under-scroll, curled foliage above the beam, and the end eye.
    mobile.chase(stockBar, [
      [.021,-.012,.012],[.058,-.034,.018],[.101,-.029,.02],[.139,-.01,.023],[.181,-.007,.022]
    ],play ? leaf : t=>.006+.005*Math.sin(t*Math.PI),s)
    mobile.chase(stockBar, [
      [.025,.014,.021],[.061,.051,.016],[.094,.05,.014],[.121,.031,.017],
      [.12,.019,.018],[.105,.017,.018],[.099,.025,.017],[.108,.032,.016]
    ],bent,s)
    mobile.chase(stockBar, [
      [.09,.009,.021],[.126,.028,.022],[.17,.034,.016],[.19,.021,.014],
      [.185,.007,.016],[.176,.009,.017],[.174,.017,.017]
    ],bent,s)
    mobile.chase(rail,[
      [.132,.016,.024],[.19,-.009,.02],[.236,-.019,.017],[.249,-.01,.014]
    ],leaf,s)
    mobile.chase(stockBar,play ? [
      [.227,-.003,.012],[.297,-.008,.006],[.336,.002,.005],[.349,.022,.007],
      [.332,.029,.01],[.325,.016,.01],[.333,.01,.011],[.341,.014,.011]
    ] : [
      [.222,-.025,.011],[.257,-.033,.008],[.33,-.026,.006],[.355,-.006,.005],[.348,.011,.007],
      [.332,.009,.01],[.329,-.004,.01],[.339,-.008,.011],[.343,-.003,.011]
    ],bent,s)
    if (play) {
      mobile.chase(stockBar,[
        [.16,.013,.021],[.19,.032,.019],[.23,.033,.014],[.24,.021,.012],
        [.234,.013,.015],[.221,.017,.015],[.224,.025,.017]
      ],bent,s)
      fixed.chase(rail, [
        [.043,.079,.017],[.063,.033,.058],[.077,.018,.076],[.085,.011,.085]
      ],t=>.016+.005*Math.sin(t*Math.PI),s)
      fixed.chase(rail, [
        [.043,.079,-.017],[.063,.033,-.058],[.077,.018,-.076],[.085,.011,-.085]
      ],t=>.016+.005*Math.sin(t*Math.PI),s)
    } else {
      // Return the outside of the cut blade to the scroll beneath the eye.
      mobile.chase(stockBar,[
        [.166,.016,.019],[.219,.003,.016],[.26,-.022,.014],[.301,-.035,.009],
        [.327,-.026,.008],[.336,-.009,.008]
      ],t=>.0064-.0028*t,s)
      mobile.chase(stockBar,[
        [.211,.028,.011],[.256,.023,.007],[.29,-.008,.004],[.312,-.024,.006]
      ],t=>.0049-.0017*t,s)
      // A double lyre around the crown. The central figures are re-strikes
      // of the original fleur-de-lis, including its uneven edge and seams.
      fixed.chase(stockBar,[
        [.009,.702,.004],[.046,.733,.008],[.042,.816,.004],[.061,.872,.001],
        [.037,.861,.008],[.003,.861,.011]
      ],t=>.0099+.0026*t,s)
      fixed.chase(rail,[
        [.008,.723,.011],[.035,.737,.018],[.028,.815,.017],[.032,.844,.012],[.009,.842,.009]
      ],.0045,s)
      mobile.chase(rail,[
        [.002,.062,.032],[.037,.031,.034],[.042,.001,.037],[.03,-.026,.042],[.002,-.055,.029]
      ],.0087,s)
      mobile.chase(stockBar,[
        [.006,.002,.032],[.057,-.014,.026],[.139,.031,.028],[.216,.026,.027],[.266,-.016,.022]
      ],.0064,s)
      fixed.cast(point,(x,y,z,t)=>[s*(.019+.066*t)+x*.754,.842+.044*t,z*.851+.009])
      if(teaser)continue
      fixed.cast(bell,(x,y,z,t)=>[s*(.313-.036*t)+x*.769,.0015+t*.056,z*.758+.123])
      fixed.cast(bell,(x,y,z,t)=>[s*(.313-.044*t)+x*.736,.002+t*.046,z*.741-.127])
      for (let j=0;j<3;j++) {
        const x=.09*j
        const z=.157-.014*j
        fixed.chase(stockBar,[
          [x+.001,.024,z],[x+.023,.054,z],[x+.064,.059,z],[x+.078,.039,z],
          [x+.067,.027,z],[x+.047,.035,z+.004],[x+.051,.045,z+.005]
        ],t=>.0047+.0056*(1-t),s)
      }
    }
  }
  if (!play) {
    // The dealer's crest has a small round boss over the rectangular pivot.
    mobile.cast(stockBar,(x,y,z,t)=>{
      const r=(.021+.006*Math.sin(t*9.14)-.02*t**6)/(.031-.009*t)
      return [x*r,-z*r,.03+.044*t]
    })
    if(!baluster)fixed.cast(bell,(x,y,z,t)=>[x*.796,.123+t*.158,z*.796])
    fixed.cast(bell,(x,y,z,t)=>[x*.615,.564+t*.105,z*.615])
    fixed.cast(point,(x,y,z,t)=>[x*.726,.852+.057*t,z*1.16-.004])
  }
  if(teaser)chaseBell(fixed,stockBar,bell,point,rail)
  if (play) {
    // The visible head of the axle, the fluted skirt and beaded skirt rim
    // are formed from the polished post. The head turns with the beam.
    mobile.cast(stockBar,(x,y,z,t)=>{
      const r=(.032+.003*Math.cos(t*20.3)-.028*t**6)/(.031-.009*t)
      return [x*r,-z*r,.028+.043*t]
    })
    for (let i=0;i<16;i++) {
      const a=TAU*i/16
      fixed.cast(stockBar,(x,y,z,t)=>{
        const k=Math.sin(t*Math.PI)
        const round=Math.sqrt(Math.max(0,1-((t-.512)*1.997)**2))
        const r=.035+.078*t+.016*k+z*(.466+.129*k)*round
        const u=x*(.43+.471*t)*round**.42
        return [u*Math.cos(a)+r*Math.sin(a),.124-.074*t+.011*k,r*Math.cos(a)-u*Math.sin(a)]
      },true)
    }
    for (const y0 of [.054,.032]) {
      for(const side of [-1,1]){
        const arc=Array.from({length:16},(_,i)=>[Math.sin(i*Math.PI/15)*.11,y0,Math.cos(i*Math.PI/15)*.11])
        fixed.chase(rail,arc,.0047,side)
      }
    }
  }
  return [fixed.finish(pedestal,material,'ornament'),mobile.finish(arm,material,'scroll')]
}

// Polished faces reflect a broad lamp above the desk and two vertical
// window strips. Leave the original Tripo normal and roughness maps in
// play. In particular, the wear along the links should still read in close-up.
function brass(material, play, glow, tray, trim=false, teaser=false) {
  material.userData.sharedMaps=true
  material.color.setHex(0xffdc9c)
  material.metalness=.829
  material.roughness=.559
  material.customProgramCacheKey=()=>'gilt_'+play+'_'+trim+'_'+teaser
  material.onBeforeCompile=shader=>{
    shader.uniforms.verdict=glow
    shader.uniforms.tray=tray
    shader.vertexShader='varying vec3 die;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ndie=position;')
    shader.fragmentShader='uniform vec2 verdict; uniform vec4 tray; varying vec3 die;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      const bool game = ${play};
      const bool trimEdge = ${trim};
      vec3 eye = normalize(vViewPosition);
      vec3 polished=reflect(-eye,normal);
      vec3 key=normalize(vec3(-.23,.874,.51));
      float lamp=pow(max(0.,dot(polished,key)),12.);
      float castOff=dot(normal,key);
      float daylight=max(0.,castOff);
      float edge=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      float box = pow(max(0.,dot(polished,normalize(vec3(.69,.73,-.14)))),29.);
      float rim = pow(max(0.,dot(polished,normalize(vec3(-.75,.1,-.32)))),13.);
      float strip=exp(-abs(polished.x+.43)*16.)*(.51+.49*polished.y);
      float bar=exp(-abs(polished.x-.68)*12.)*(.46+.43*polished.z);
      float roof=smoothstep(.14,.69,polished.y);
      float alloy=dot(min(vec3(2.),outgoingLight),vec3(.237,.687,.076));
      float tarnish=dot(diffuseColor.rgb,vec3(.395,.319,.251));
      float grain=fract(sin(dot(floor(die.xz*2460.)+floor(die.y*1121.),vec2(11.43,38.3)))*1713.429);
      float reflection = .011+.055*daylight+.039*roof+.034*edge+.175*strip+.143*bar;
      float spec = lamp*.669 + box*.491 + rim*.294;
      float scrape = .789+.293*grain;
      vec3 gold=vec3(.89,.544,.214);
      if(game) {
        gold=vec3(1.,.372,.038);
        reflection+=.063*roof*daylight+.089*strip;
        spec+=1.68*pow(lamp,3.)+.89*pow(bar,2.)+.38*box;
      }
      bool base=!trimEdge && die.y<.119;
      bool plate=!trimEdge && abs(die.x)>.173 && die.y<(game?.243:.239) && die.y>.161;
      float occlusion=0.;
      float inside=0.;
      float engraved=0.;
      if(plate) {
        vec2 st=vec2(abs(die.x)-.343,die.z);
        float d=length(st);
        float lip=smoothstep(.136,.157,d);
        reflection+=.172*daylight+.094*lip;
        spec+=.348*lip*daylight;
        if(game){
          // Seat each object in the same four cells as the 3D stack.
          // During payment it is replaced by a single diffuse heap shadow.
          bool left=die.x<0.;
          inside=1.-smoothstep(.131,.149,d);
          float qty=left ? tray.x : min(tray.y,4.);
          float radius=left ? (.044+.007*qty)*smoothstep(1.,2.,qty) : .052;
          for(int i=0;i<4;i++) {
            float f=float(i);
            float a=-.61+f*6.28319/max(qty,1.);
            vec2 offset=left ? vec2(-cos(a),sin(a)) : vec2(mod(f,2.),floor(f/2.))*2.-1.;
            vec2 shade=(st-offset*radius-vec2(.003,.008))/(left?.034:.056);
            occlusion+=exp(-dot(shade,shade)*1.32)*step(f+.5,qty);
          }
          if(!left) occlusion=mix(occlusion,1.23*exp(-d*d*103.),tray.z);
          if(!left) occlusion+=.76*tray.w*exp(-d*d*117.);
          occlusion=clamp(.833*occlusion,.0,.868)*inside;
          vec2 grid=abs(fract(st*12.+.5)-.5);
          vec2 wire=1.-smoothstep(vec2(.003),max(.72*fwidth(st*12.),vec2(.018)),grid);
          float border=abs(d-.142);
          engraved=max(.774*max(wire.x,wire.y)*inside,.724*(1.-smoothstep(.0,.0026,border)));
          reflection+=.24*max(0.,-st.y*5.);
          spec+=.14*pow(max(.0,dot(normal,key)),12.);
        }
        if(normal.y<-.17) reflection*=.474;
      }
      if(base){
        float theta=atan(die.x,die.z+.00001);
        float angle=cos(theta*(game?16.:32.));
        float flute=pow(.5+.5*angle,3.);
        float band=.5+.5*cos(die.y*462.);
        float bead=pow(.5+.5*cos(theta*51.),2.);
        float banding=smoothstep(.037,.064,die.y)*(1.-smoothstep(.066,.083,die.y));
        reflection*=.73+.48*band+.29*flute;
        spec+=banding*(.087*flute+.229*bead)*daylight;
      }
      float polish=(game?1.495:1.)*(trimEdge?1.341:1.);
      float aged=(.712+.288*scrape)*(.973+.201*min(1.,tarnish*3.));
      if(game && plate) alloy*=.31;
      vec3 amber=gold*(reflection*polish+(.464+.084*daylight)*alloy)*aged;
      amber+=mix(gold,vec3(1.,.95,.8),game?.103+.21*lamp:.298+.219*lamp)*spec*polish*scrape;
      if(game) {
        float falloff = .291 + .709*smoothstep(.321,.589,die.y);
        amber*=.71+1.019*falloff+.341*daylight;
        if(trimEdge) {
          amber*=1.387+.338*daylight;
          amber+=vec3(.093,.052,.003)*pow(.5+.5*sin(die.y*651.),4.)*daylight;
        }
        if(base) amber*=1.12;
        if(!trimEdge && die.y>.185 && die.y<.428 && abs(die.x)<.044){
          float flute=pow(.5+.5*cos(atan(die.x,die.z+.0001)*11.),3.);
          amber*=.831+.577*flute;
          amber+=vec3(.069,.027,.004)*flute*daylight;
        }
        if(plate) {
          amber*=mix(vec3(.983,.801,.576),vec3(.435,.37,.219),inside);
          amber+=vec3(.126,.054,.006)*inside*(.593+grain);
          float ring = smoothstep(.116,.158,length(vec2(abs(die.x)-.343,die.z)));
          amber+=vec3(.093,.876,.272)*verdict.x*(.43+.561*ring+edge);
          amber+=vec3(.891,.057,.023)*verdict.y*(.32+.31*ring+edge);
          amber*=(1.-engraved)*(1.-occlusion);
        }
        if(trimEdge || die.y>.448) amber+=vec3(.058,.393,.136)*verdict.x*(.33+edge);
        if(trimEdge && die.z>.023 && die.y>.117 && abs(die.x)<.014) amber+=vec3(.719,.513,.095);
      } else {
        amber=mix(amber,vec3(dot(amber,vec3(.21,.71,.08))),.109);
        amber*=.609+.128*daylight;
        amber+=vec3(.312,.149,.047)*pow(strip,1.74)*daylight;
        amber+=vec3(.426,.356,.233)*pow(lamp,3.)+.08*rim;
        if(base) amber*=.796;
        if(plate) amber*=.847;
        if(${teaser}){
          float footFall=1.-smoothstep(.197,.362,die.y);
          float t=atan(die.x,die.z+.0001);
          float spiral=sin(die.y*138.13+4.6*cos(t*16.));
          float bead=pow(.5+.5*cos(t*47.),4.);
          float chase=.46+.52*pow(abs(spiral),2.)+.197*bead;
          float fill=exp(-abs(polished.x+.48)*17.3)*(.21+.95*roof);
          vec3 keyGold=vec3(1.,.549,.147);
          amber*=vec3(.94,.813,.652)*(.56+.25*daylight);
          amber+=keyGold*(1.29*fill+.33*strip+.143*roof+.586*lamp);
          amber+=vec3(1.,.81,.472)*(1.67*spec+.275*box+.78*rim);
          amber+=vec3(.276,.018,.009)*pow(max(0.,polished.x),6.);
          float windowBar=exp(-abs(polished.x+.021)*7.39);
          float pocket=1.-.672*windowBar*(1.-lamp);
          float chisel=1.-smoothstep(.061,.34,abs(sin(die.y*257.+2.3*cos(17.*t+die.y*31.))));
          float filigree=1.-.621*chisel*smoothstep(.043,.075,die.y);
          float bell=1.-smoothstep(.176,.227,die.y);
          amber*=mix(1.,chase,footFall)*(.331+.568*daylight);
          amber*=mix(1.,filigree,bell)*pocket;
          amber+=vec3(1.,.541,.147)*.635*pow(lamp,2.)*bell;
          float brassEdge=smoothstep(.129,.179,length(die.xz));
          amber*=vec3(.918,.872,.773)*mix(.746,1.,daylight);
          amber+=vec3(1.,.628,.221)*.173*lamp*brassEdge;
          if(plate)amber*=.84-.28*step(.10,die.x);
          if(!plate && !trimEdge && die.y>.33 && die.y<.539 && abs(die.x)<.062)amber*=.56;
        }
      }
      outgoingLight=amber;
      #include <opaque_fragment>`)
  }
  material.needsUpdate=true
  return material
}

// root is a SkeletonUtils clone. The input actor and its draw ranges must
// survive a replay, an interrupted transition and the archive viewer.
export function chaseBalance(root,play=false,scan,teaser=false) {
  const mesh=root.children[0]?.children[0]
  if(!mesh?.isSkinnedMesh || !mesh.name.startsWith('tripo_node_c744e225')) return
  const post=mesh.getObjectByName('Pedestal')
  const arm=mesh.getObjectByName('Beam')
  const original=mesh.geometry
  const geo=mesh.geometry=original.clone()
  geo.userData={...original.userData,source:original.uuid}
  geo.setDrawRange(0,original.userData.pan?.full || original.index.count)
  const {beam,dish}=fit(geo,play,teaser)
  arm.position.y=beam
  const trays=suspension(scan,mesh,beam,dish,play)
  for (const pan of ['Pan_L','Pan_R']) {
    const pivot=mesh.getObjectByName(pan)
    const anchor=pivot.children[0]
    anchor.position.y=dish-beam-pivot.position.y
  }
  // SkeletonUtils shares inverse matrices on clone. Recompute them in
  // local rest space, making sure replays never deform the inspection rig.
  post.removeFromParent()
  post.updateMatrixWorld(true)
  mesh.skeleton.boneInverses=[]
  mesh.skeleton.calculateInverses()
  mesh.add(post)
  const glow={value:new T.Vector2()}
  const tray={value:new T.Vector4()}
  brass(mesh.material,play,glow,tray,false,teaser)
  const trim=brass(mesh.material.clone(),play,glow,tray,true,teaser)
  const stockModel=compact({name:mesh.name,geometry:original}) || original
  const stem=trays && teaser && standard(scan,post)
  const parts=curves(stockModel,mesh.name,post,arm,beam,trim,play,teaser,stem)
  if(trays){
    const lite=compact(mesh)
    if(lite){
      mesh.geometry=lite.clone()
      mesh.geometry.userData={...lite.userData}
    }
    removePlates(mesh.geometry)
    for(const trayMesh of trays)brass(trayMesh.material,play,glow,tray,false,teaser)
    parts.push(...trays)
    if(stem){
      brass(stem.material,play,glow,tray,false,teaser)
      parts.push(stem)
    }
  }
  if (play) parts.push(...instrument(stockModel,mesh.name,post,arm,beam,trim))
  return {
    glow:glow.value, tray:tray.value, beam, dish, trays,
    close(){
      trim.dispose()
      if(mesh.geometry!==geo)mesh.geometry.dispose()
      geo.dispose()
      for (const m of parts) {
        if (m.material!==trim) m.material.dispose()
        m.geometry.dispose()
      }
    }
  }
}

// Fold the underside of the scanned plinth into the enamel index. The
// engraved angles are measured in radians around the real beam pivot.
// At zero the brass needle passes through the middle of the green sector.
function instrument(source,name,post,arm,beam,gold) {
  const casing=engraver(source,name)
  const edging=engraver(source,name)
  const pointer=engraver(source,name)
  const blank=stock(source,0,.086,()=>true)
  const stem=stock(source,.266,.553)
  const ferrule=stock(source,.139,.213)
  const arrow=stock(source,.853,.9011)
  const arc=(a,r,z)=>[Math.sin(a)*r,beam+Math.cos(a)*r,z]
  casing.cast(blank,(x,y,z)=>{
    const a=(x-.009)*1.217
    const radius=.302+z*.273
    return arc(a,radius,.012-y*.291)
  })
  const enamel = new T.MeshBasicMaterial()
  enamel.side = T.DoubleSide
  enamel.customProgramCacheKey=()=>'enamel'
  enamel.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 degree;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ndegree=position;')
    shader.fragmentShader='varying vec3 degree;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float t=degree.y-${beam.toFixed(5)};
      float a=atan(degree.x,t);
      float pos=abs(a);
      float r=length(vec2(degree.x,t));
      float noise=fract(sin(dot(floor(degree.xy*1187.),vec2(18.342,98.177)))*3572.4991);
      vec3 dark=vec3(.052,.022,.016)*(.82+noise*.22);
      float red=smoothstep(.179,.184,pos);
      float green=1.-smoothstep(.05,.053,pos);
      vec3 color=mix(vec3(.362,.233,.144),vec3(.961,.074,.042),red);
      color=mix(color,vec3(.262,1.179,.079),green);
      float band=1.-smoothstep(.011,.014,abs(r-.307));
      dark=mix(dark,color,band*(1.-smoothstep(.274,.279,pos)));
      float tick=1.-smoothstep(.002,.007,abs(mod(a+.049,.098)-.049));
      float num=1.-smoothstep(.008,.011,pos);
      tick*=step(.318,r)*(1.-smoothstep(.329+.007*num,.331+.007*num,r));
      float ends=1.-smoothstep(.0,.005,min(abs(pos-.314),abs(abs(r-.302)-.048)));
      float gleam=pow(max(.0,1.-abs(a+.194)*5.),2.);
      outgoingLight=mix(dark,vec3(1.,.696,.263),max(ends,tick));
      outgoingLight+=vec3(.167,.114,.051)*gleam*(.731+.269*noise);
      #include <opaque_fragment>`)
  }
  const face=casing.finish(post,enamel,'enamel')
  for(const [r,a] of [[.352,.328],[.252,.316]]) {
    const path=Array.from({length:13},(_,i)=>arc((i/6-1)*a,r,.012))
    edging.chase(stem,path,.0039)
  }
  for (const side of [-1,1]) {
    edging.chase(stem,[arc(.315,.254,.012),arc(.32,.297,.012),arc(.326,.353,.012)],.0045,side)
    edging.chase(stem,[
      [.002,.689,0],[.051,.725,0],[.067,.748,0],[.073,.764,.004]
    ],.0031,side)
    edging.chase(stem,[
      [.006,.701,.005],[.026,.717,.009],[.032,.734,.013],[.022,.743,.011],
      [.016,.737,.011],[.019,.728,.007],[.024,.733,.007]
    ],.0024,side)
    edging.chase(stem,[
      [0,.853,0],[.008,.878,0],[.021,.882,.003],[.031,.867,.006],
      [.025,.859,.005],[.017,.869,.006],[.024,.872,.006]
    ],.0048,side)
  }
  edging.cast(arrow,(x,y,z,t)=>[x*.389,.857+.032*t,z*.65])
  edging.cast(stem,(x,y,z,t)=>[x*.157,.532+t*.216,z*.181-.006])
  pointer.cast(stem,(x,y,z,t)=>[x*.119,.007+t*.275,.027+z*.133])
  pointer.cast(ferrule,(x,y,z,t)=>[x*.159,.156+t*.024,.027+z*.228])
  pointer.cast(arrow,(x,y,z,t)=>[x*.459,.267+t*.032,.029+z*.59])
  return [face,edging.finish(post,gold,'dial'),pointer.finish(arm,gold,'pointer')]
}

// The Tripo contract set has a seal already standing on the wax.
// Lift the copper die, the turned brass stem and the knob together and
// fit the handle to the actual space between the folded fingers.
function stampFrom(scan,material) {
  const part=liftFrom(scan,'93c9c445',(x,y,z)=>y>.164 && Math.hypot(x-.108,z-.304)<.063)
  if(!part)return
  const {geo,mat,name}=part
  mat.dispose()
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),x=p.getX(i)-.108,z=p.getZ(i)-.304
    const r=Math.hypot(x,z)
    const face=1-smooth(y,.178,.191)
    const neck=smooth(y,.181,.198)*(1-smooth(y,.227,.253))
    const k=lerp(.746+.671*neck,.047/Math.max(.055,r),face)
    p.setXYZ(i,x*k,Math.max(0,y-.166)*1.121+.033*smooth(y,.235,.278),z*k)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const stamp=new T.Mesh(geo,material)
  stamp.name=name+'_inkStamp'
  stamp.castShadow=stamp.receiveShadow=true
  return stamp
}

// Shape an alternate stamp from the brass pedestal when the optional
// contract scan has not arrived. Both grips use the same hand animation.
function spareStamp(source,name,frame,material) {
  const marking=engraver(source,name)
  const seal=stock(source,0,.403,(x,y)=>y<.173||Math.abs(x)<.081)
  marking.cast(seal,(x,y,z)=>{
    const depth=lerp(.187,.513,smooth(y,.076,.108))
    const cap=(1+.631*smooth(y,.148,.267))*(1-.99*smooth(y,.319,.386))
    return [(x-.003)*depth*cap,Math.min(y,.386)*.299,z*depth*cap]
  })
  marking.cast(stock(source),(x,y,z,t)=>{
    const r=(.021+.003*Math.sin(t*4.2)-.018*t**7)/(.031-.009*t)
    return [x*r,.081+.053*t,z*r]
  })
  return marking.finish(frame,material,'inkStamp')
}

export function assayKit(root,contract) {
  const mesh=root.children[0]?.children[0]
  if(!mesh?.name.startsWith('tripo_node_c744e225')) return
  const source=compact(mesh)||mesh.geometry
  const plate=stock(source,0,.089,()=>true)
  const gold=engraver(source,mesh.name)
  gold.cast(plate,(x,y,z)=>{
    const u=(x-.009)*.393, w=-z*.934
    const h=.105-y*1.196
    const taper=1.014-h*1.41
    return [u*taper,h,w*taper]
  })
  const frame=new T.Group()
  const finish=(stamp)=>{
    const m=mesh.material.clone()
    m.userData.sharedMaps=true
    m.roughness=.411
    m.metalness=.754
    m.customProgramCacheKey=()=>stamp?'punch':'foolsGold'
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 mark;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nmark=position;')
      shader.fragmentShader='varying vec3 mark;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray=normalize(vViewPosition);
        vec3 shiny=reflect(-ray,normal);
        float lamp=pow(max(.0,dot(normal,vec3(.22,.856,.452))),9.);
        float edge=pow(1.-clamp(dot(normal,ray),0.,1.),2.);
        float shine=pow(max(0.,dot(shiny,normalize(vec3(-.43,.58,.676)))),11.);
        vec3 metal=vec3(.853,.323,.039)*(.129+.861*max(.0,normal.y)+.264*edge);
        metal+=vec3(1.56,.874,.169)*(shine+.394*lamp);
        if(${stamp}) {
          float band=1.-smoothstep(.002,.004,abs(mark.y-.012));
          float join=1.-smoothstep(.001,.003,abs(mark.y-.052));
          vec3 oak=vec3(.082,.011,.004)*(.463+.468*edge+.331*lamp+.262*sin(mark.y*561.));
          if(mark.y>.026) metal=mix(oak+.121*shine,metal,join);
          if(mark.y>.143) {
            float lip=1.-smoothstep(.0,.002,abs(mark.y-.151));
            metal=vec3(.262,.006,.011)*(.43+lamp)+.48*shine+.43*metal*lip;
          }
          outgoingLight=mix(metal*.716,vec3(.271,.007,.013),band);
        } else {
          vec2 p=abs(mark.xz);
          float bevel=1.-smoothstep(.0,.005,abs(max(p.x-.063,p.y-.124)));
          float star=1.-smoothstep(.0,.005,abs(p.x*1.74+p.y-.044));
          float face=smoothstep(.058,.073,mark.y);
          outgoingLight=metal*(1.-(.62*star+.591*bevel)*face)+vec3(.78,.314,.033)*edge+.17*min(outgoingLight,vec3(.441));
        }
        #include <opaque_fragment>`)
    }
    return m
  }
  const lacquer=finish(true)
  return {
    bar:gold.finish(frame,finish(false),'gilt_bar'),
    stamp:stampFrom(contract,lacquer) || spareStamp(source,mesh.name,frame,lacquer)
  }
}

// Swags, cabriole feet and turned brass acanthus leaves on the reveal.
// All four sections are taken from the same Tripo metalwork as the dial.
function chaseBell(fixed,bar,bell,point,rail) {
  for(const [y,r,w] of [[.049,.161,.0038],[.075,.146,.0032],[.105,.09,.0041],[.145,.059,.0041],[.159,.049,.0038],[.223,.043,.0051]]){
    const path=Array.from({length:25},(_,i)=>[r*Math.sin(i*TAU/24),y,r*Math.cos(i*TAU/24)])
    fixed.chase(rail,path,w)
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8
    const radial=(u,y,r)=>[r*Math.sin(a)+u*Math.cos(a),y,r*Math.cos(a)-u*Math.sin(a)]
    fixed.cast(bell,(x,y,z,t)=>{
      const roll=Math.sin(Math.PI*t)*.007+.008*Math.sin(t*13.61)
      return radial(x*(.39+.158*t),.002+t*.069,.165-.024*t+roll+.3*z)
    })
    for(const s of [-1,1]){
      fixed.cast(bar,(x,y,z,t)=>{
        const r=.16+.011*Math.cos(4.63*t)
        const crest=Math.sin(t*3.141)
        const u=s*(.009+.053*t-.016*t**5)
        const h=.032+.016*crest-.007*Math.sin(8.916*t)
        return radial(u+x*.229,h+z*.314,r+.002*crest)
      },s<0)
      fixed.cast(point,(x,y,z,t)=>radial(
        x*.46+s*(.034*t+.017*Math.sin(4.19*t)),.057+.043*t,
        .148-.041*t+.007*Math.sin(t*5.1)+z*.327),s<0)
    }
    fixed.cast(rail,(x,y,z,t)=>radial(
      x*(.218+.327*Math.sin(Math.PI*t)),.15+.076*t,.033+.006*Math.sin(4.4*t)+.29*z))
  }
}

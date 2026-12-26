import * as T from 'three'
import { compact } from './motion.js'
import { liftFrom } from './props.js'

// A second angle in the pawnshop. All of the furniture, curtains, carpet
// and glass are copies of the Tripo set. This camera can run while a film
// is queued, so none of its materials or local transforms are shared.
const light = (set, color, intensity, x,y,z, distance) => {
  const lamp=new T.PointLight(color,intensity,distance,1.86)
  lamp.position.set(x,y,z)
  set.add(lamp)
  return lamp
}

const velvet = `
  float folds=sin(86.*p.x+.91*sin(7.44*p.y));
  float grain=.5+.5*sin(217.*p.x+14.*p.y+2.63*folds);
  float key=pow(.5+.5*folds,2.)*.78+.22*grain;
  float raised=.16+.79*key;
  float belt=1.-smoothstep(.009,.018,abs(p.y-.402));
  vec3 cloth=vec3(.206,.006,.032)*raised*(.38+.81*diffuseColor.r);
  cloth+=vec3(.091,.009,.038)*key;
  outgoingLight=mix(cloth,vec3(.476,.187,.027)*(.54+.91*key),belt);
  outgoingLight*=.373+.368*sin(p.y*3.17);
  outgoingLight*=.162+.838*smoothstep(.239,.459,p.y);
`

const city = `
  float hashPane(vec2 p){
    vec3 q=fract(p.xyx*vec3(.131,.093,.137));
    q+=dot(q,q.yzx+15.726);
    return fract(q.x*q.z+q.y*q.z);
  }
`
const street = `
  vec2 grid=(p.xy-vec2(.001,.391))*vec2(23.1,12.91);
  float seed=hashPane(floor(grid));
  vec2 cell=abs(fract(grid)-.5);
  vec2 aperture=vec2(.23,.299)+.038*sin(seed*16.);
  float window=(1.-smoothstep(.0,.119,max(cell.x-aperture.x,cell.y-aperture.y)));
  float glass=1.-smoothstep(.316,.346,abs(p.x));
  float rail=(1.-smoothstep(.003,.011,abs(p.x+.157)))+(1.-smoothstep(.006,.014,abs(p.x-.169)));
  rail+=1.-smoothstep(.006,.016,abs(p.y-.393));
  float amber=smoothstep(.341,.921,seed);
  vec3 tungsten=mix(vec3(.734,.264,.056),vec3(1.73,1.213,.463),seed);
  float sparkle=.961+.039*sin(seed*136.+clock*.82);
  vec3 haze=vec3(.283,.039,.043)*exp(-29.*abs(p.y-.417));
  vec3 lane=vec3(.016,.008,.019)+.713*tungsten*amber*window*sparkle;
  vec2 uv=(p.xy-vec2(.033,.643))*vec2(-4.81,11.11)+.5;
  float neon=texture2D(business,uv).r*(1.-step(.5,max(abs(uv.x-.5),abs(uv.y-.5))));
  lane+=vec3(2.36,.174,.35)*neon;
  lane+=vec3(.327,.031,.037)*exp(-8.*length((uv-.5)*vec2(.422,1.)));
  vec3 oak=vec3(.111,.024,.026)*(.68+.68*diffuseColor.r);
  float frame=1.-smoothstep(.011,.018,abs(p.y-.381));
  outgoingLight=glass*mix(lane,oak+vec3(.231,.043,.039)*frame,clamp(rail,.0,1.))+haze;
  outgoingLight*=smoothstep(.264,.4,p.y)*(1.-smoothstep(.678,.726,p.y));
  outgoingLight*=.196+.804*(1.-smoothstep(.193,.326,abs(p.x)));
`

const table = `
  float feltSpot(vec2 v, vec2 center, vec2 extent) {
    vec2 d=(v-center)/extent;
    return exp(-dot(d,d));
  }
  float panOcclusion(vec2 uv, vec3 location) {
    // Project from the warm practical through the plane of each moving
    // tray. A lifted tray casts a wider and softer shadow on the felt.
    float h=clamp(location.y/1.31,.0,.44);
    vec2 q=mix(uv,vec2(.062,.131),h)-location.xz;
    float d=length(q);
    float penumbra=.007+.182*h;
    float shadow=1.-smoothstep(.143-penumbra,.154+penumbra,d);
    float clip=1.-smoothstep(.134,.218,d);
    return (.768-.294*h)*shadow+.138*clip;
  }
`

const leather = `
  vec2 uv=p.xz*vec2(4.16,7.49)+vec2(.0,.047);
  // The ledger is carried a few centimetres above the felt.
  float shadow=feltSpot(uv,vec2(-.621,-.351),vec2(.184,.113))*ledger;
  float fabric=dot(diffuseColor.rgb,vec3(.72,1.54,.17));
  float pore=fract(sin(dot(floor(uv*1129.),vec2(87.279,72.241)))*1943.416);
  float grain=.487+.409*sin(uv.x*47.+uv.y*13.+cos(uv.y*73.)*2.+fabric*2.);
  float weave=.553+.413*fabric+.265*pore+.079*grain;
  float beam=feltSpot(uv,vec2(.0,-.054),vec2(.623,.49));
  float corner=feltSpot(uv,vec2(.238,.247),vec2(.593,.517));
  float red=feltSpot(uv,vec2(-.321,-.468),vec2(.79,.281));
  float slit=1.-smoothstep(.011,.032,abs(uv.y+.734));
  vec3 oak=vec3(.019,.007,.012);
  oak+=vec3(.247,.057,.027)*beam+vec3(.074,.021,.016)*corner;
  oak+=vec3(.539,.073,.039)*red*(.271+.83*slit);
  oak+=vec3(.209,.041,.027)*feltSpot(uv,vec2(.524,-.63),vec2(.317,.104));
  float side=1.-smoothstep(.679,1.48,abs(uv.x));
  vec3 field=oak*weave*side;
  vec2 foot=uv-vec2(.0,slide);
  float heel=feltSpot(foot,vec2(0.,0.),vec2(.141,.116));
  float base=1.-smoothstep(.094,.145,length(foot));
  float left=panOcclusion(uv,panL);
  float right=panOcclusion(uv,panR);
  float arm=feltSpot(uv,vec2(-.201,-.219),vec2(.084,.574))*plunge;
  float palm=feltSpot(uv,hand.xy,vec2(.092,.14)+hand.z*vec2(.049,.03))*(1.-.72*hand.z);
  float paper=feltSpot(uv,contract,vec2(.195,.126));
  float stem=feltSpot(foot,vec2(-.013,-.088),vec2(.061,.274));
  float stamp=feltSpot(uv,contract+vec2(.094,.0),vec2(.051,.065))*plunge;
  float ao=clamp(.572*base+.687*heel+left+right+.608*arm+.618*palm+.719*paper+
    .263*stem+.579*stamp+.791*shadow,.0,.928);
  float stash=feltSpot(uv,vec2(.651,-.083),vec2(.23,.183));
  field*=(1.-ao)*(1.-.398*spilled*stash);
  if(spilled>.0 && uv.x>.319){
    for(int i=0;i<5;i++){
      vec4 spot=ground[i];
      float r=length((uv-spot.xy)*vec2(.93,1.));
      float penumbra=1.-smoothstep(.019,1.64,r/max(.001,spot.z));
      field*=1.-.933*spot.w*penumbra;
    }
  }
  field+=vec3(.066,.043,.014)*heel;
  field+=vec3(.046,.024,.014)*beam*(1.-left-right)*(1.-spilled*stash);
  field+=vec3(.039,.012,.006)*(left+right)*weave;
  float pool=pow(.5+.5*cos(24.*uv.x+4.*grain),2.)*heel;
  field+=vec3(.093,.039,.003)*pool*smoothstep(.0,.11,uv.y);
  field+=vec3(.011,.027,.021)*level*(left+right);
  outgoingLight=mix(diffuseColor.rgb*.027,field,smoothstep(.607,.657,p.y));
`

// Visible anchors used for shadows and paper. Project the pan shadows from
// the same moving sockets used by the pointer hit test and the dropped loot.
export function dealRoom(scene, library, business, dispose) {
  const uniforms={
    ground:Array.from({length:5},()=>new T.Vector4()),
    hand:new T.Vector3(), panL:new T.Vector3(-.343,.2,.0), panR:new T.Vector3(.343,.2,.0),
    contract:new T.Vector2(-.638,.112), plunge:0, clock:0, business, level:0, ledger:0, slide:0, spilled:0
  }
  const controls=Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}]))
  const build=(id,name,position,scale,code,helpers='',bend=false)=>{
    const model=library[id]?.clone()
    if(!model)return
    model.position.fromArray(position)
    model.scale.fromArray(scale)
    model.traverse(n=>{
      if(!n.isMesh)return
      if (!bend) n.geometry=compact(n) || n.geometry
      if(bend){
        const src=n.geometry
        n.geometry=src.clone()
        n.geometry.userData.source=src.userData.source||src.uuid
        const pos=n.geometry.attributes.position
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
          const tie=Math.exp(-((y-.402)**2)/.061)
          pos.setXYZ(i,x*(.831-.399*tie)-.045*tie,y,z+.042*Math.sin(86*x+Math.sin(7.44*y)*.91))
        }
        dispose.push(n.geometry)
      }
      const m=n.material=new T.MeshBasicMaterial({map:n.material.map,side:T.DoubleSide})
      m.customProgramCacheKey=()=>name
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,controls)
        shader.vertexShader='varying vec3 p;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\np=position;')
        shader.fragmentShader=`varying vec3 p;
          uniform vec3 panL,panR,hand;
          uniform vec2 contract;
          uniform float plunge,clock,level,spilled;
          uniform vec4 ground[5];
          uniform float ledger,slide;
          uniform sampler2D business;
        `+helpers+shader.fragmentShader.replace('#include <opaque_fragment>',code+'\n#include <opaque_fragment>')
      }
      dispose.push(m)
    })
    scene.add(model)
    return model
  }
  scene.background=new T.Color(0x170e18)
  scene.fog=new T.FogExp2(0x310e1a,.088)
  scene.environmentIntensity=.316
  const felt=build('counter','velvetCounter',[0,-.679,.047],[4.16,1.,7.49],leather,table)
  build('window_rain','lightsInTheAlley',[0,-1.075,-2.04],[4.98,3.578,1.51],street,city)
  for(const s of [-1,1]) {
    build('rug','crimsonCurtain',[s*1.17,-.502,-1.496],[s*1.42,2.623,1.132],velvet,'',true)
  }
  scene.add(new T.HemisphereLight(0xffc89a,0x60293f,.496))
  const spot=light(scene,0xffcf73,1.041,.062,1.31,.131,2.1)
  const red=light(scene,0xff2234,3.28,-.218,.67,-1.431,1.37)
  light(scene,0x8878ff,1.89,-.882,.762,-1.244,1.34)
  light(scene,0xffc283,.294,-.481,.849,-.421,.862)
  light(scene,0xff8c3d,.38,-.853,.312,.61,1.56)
  return { ...controls, spot, red, felt }
}

// The lit end, not the centre of the head, drives the haze. A look over
// the shoulder takes the light with it. Other replacement actors can play
// the part without the bespoke head attachment.
export function cigar(boss,scan,resources) {
  const head=boss.getObjectByName('Head')
  if(!head || !boss.userData.calibrated)return
  const part=liftFrom(scan,'bdc4bed7',(x,y,z)=>x>.102&&z<.023&&z>-.167&&y>.183)
  if(!part)return
  const {geo,mat,name}=part
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const t=(.498-x)/.391
    const wide=(z+.112-.078*t)*.414
    const lift=(y-.234+.016*t)*.391
    p.setXYZ(i,-.017-.121*t+.79*wide, .086-.046*t+lift, .173+.161*t+.613*wide)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  mat.roughness=.847
  mat.metalness=.017
  mat.customProgramCacheKey=()=>'scalesCigar'
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 point;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npoint=position;')
    s.fragmentShader='varying vec3 point;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float t=dot(point-vec3(-.017,.086,.173),vec3(-.6,.0,.8))/.201;
      float band=1.-smoothstep(.037,.051,abs(t-.314));
      vec3 ash=vec3(.063,.019,.009)*(.61+1.13*diffuseColor.r);
      outgoingLight=mix(ash,vec3(.742,.313,.049),band)+.203*outgoingLight;
      outgoingLight+=vec3(5.68,.419,.023)*smoothstep(.913,.985,t);
      #include <opaque_fragment>`)
  }
  const roll=new T.Mesh(geo,mat)
  roll.name=name+'_cigar'
  if(boss.userData.portrait) {
    roll.position.set(.005,-.005,-.083)
    roll.scale.set(.806,.717,.775)
  }
  head.add(roll)
  resources.push(geo,mat)
  const tip=new T.Vector3()
  return fade=>[roll.localToWorld(tip.set(-.137,.041,.335)),fade]
}

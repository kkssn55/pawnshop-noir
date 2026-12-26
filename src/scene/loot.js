import * as T from 'three'
import { compact } from './motion.js'
import { panFit } from './pan-fit.js'
import { token } from './props.js'
import { MASS } from '../game/balance.js'

const TAU=Math.PI*2
const smooth=T.MathUtils.smoothstep

// The rough Tripo stone remains in the collection. Cut the smaller table
// copy along eight pavilion planes using the scan's original faces and UVs.
export function jewel(template, red, resources) {
  const prop=template.clone()
  prop.traverse(n=>{
    if(!n.isMesh)return
    const src=compact(n) || n.geometry
    const g=n.geometry=src.clone()
    g.userData.source=src.userData.source || src.uuid
    const p=g.attributes.position
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i)/.781, z=p.getZ(i)*1.117
      const a=Math.atan2(z,x)
      const r=Math.hypot(x,z)
      const sector=Math.round(a*8/TAU)*TAU/8
      const width=.436/Math.cos(a-sector)
      const cut=width*(y<.471 ? .075+1.964*y : y<.767 ? 1.03-.622*(y-.471) : .852)
      const k=T.MathUtils.lerp(r,cut,smooth(r,.089,.27))
      const h=.68*Math.min(.803,y)+.018*Math.max(0,y-.813)
      p.setXYZ(i,Math.cos(a)*k,h,Math.sin(a)*k)
    }
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    const m=n.material=n.material.clone()
    m.metalness=.374
    m.roughness=.144
    m.customProgramCacheKey=()=>red?'burmese':'glass'
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 cut;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\ncut=position;')
      shader.fragmentShader='varying vec3 cut;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float theta=atan(cut.x,cut.z+.0001)*1.27324;
        float facet=floor(theta+.5)+step(.388,cut.y)*1.51;
        float side=fract(theta+.5);
        float polish=.5+.5*cos(facet*3.721+step(.529,cut.y)*2.083);
        vec3 v=normalize(vViewPosition);
        vec3 sharp=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        vec3 flame=reflect(-v,sharp);
        float key=max(0.,dot(flame,normalize(vec3(.179,.724,.59))));
        float lamp=pow(key,12.);
        float rim=pow(1.-clamp(dot(v,sharp),0.,1.),2.);
        float ring=1.-smoothstep(.0,.012,abs(cut.y-.321));
        float knife=(1.-smoothstep(.0,.05,min(side,1.-side)))*(1.-step(.521,cut.y));
        vec3 pigment=${red?'vec3(.943,.003,.014)':'vec3(.013,.48,.724)'};
        // Narrow softboxes travel over the facets as the stone turns.
        // Bounced light on the pavilion keeps a dark centre and red rim.
        float face=dot(v,sharp);
        float pane=pow(max(0.,dot(flame,normalize(vec3(-.39,.59,.81)))),19.);
        float table=step(.54,cut.y);
        float flare=1.-smoothstep(.004,.063,abs(flame.x-.594));
        float bounce=.36+.64*pow(.5+.5*cos(4.27*facet+face*5.31),2.);
        vec3 crystal=pigment*(.023+.68*polish*polish+.331*rim+.12*knife+.243*ring);
        crystal+=pigment*table*(.341+.176*cut.x+.236*flame.z);
        crystal*=mix(.079,1.19,smoothstep(.08,.42,cut.y))*bounce;
        vec3 reflection=vec3(.998,.906,.803)*(lamp*2.38+.026*knife+.031*ring);
        reflection+=vec3(1.,.79,.461)*(2.67*pane+1.84*flare*max(.0,flame.y));
        reflection+=pigment*.497*pow(max(0.,dot(-flame,normalize(vec3(-.34,.71,-.57)))),11.);
        float gloss=1.-.944*table*smoothstep(.16,.26,abs(face));
        // Light returned from the opposite pavilion. The internal facets
        // move across the table as the camera orbits the stone.
        vec3 through=refract(-v,sharp,.566);
        vec2 iris=cut.xz+through.xy*(.147+cut.y*.427);
        float angle=atan(iris.y,iris.x+.0001)*2.54648;
        float radial=length(iris);
        float facetV=floor(angle+radial*2.1);
        float flash=.5+.5*sin(facetV*4.524+1.87*floor(7.23*radial)+through.z*6.);
        float ray=pow(1.-abs(fract(angle+radial*2.1)-.5)*2.,8.);
        vec3 bounceLight=pigment*(.062+.262*ray+.467*pow(flash,5.));
        bounceLight+=vec3(.851,.487,.246)*.179*ray*flash;
        crystal=crystal*mix(.227,.816,flash)+bounceLight*(.261+.487*polish);
        outgoingLight=crystal+reflection*gloss*.618+.053*min(outgoingLight,vec3(.414));
        #include <opaque_fragment>`)
    }
    resources.push(g,m)
  })
  return prop
}

// Drape the scanned fringed rug over a stack. The UV seams and
// woven edge stay attached even as the cloth settles onto a tall pile.
function shroud(rug,resources) {
  const src=rug?.children[0]
  if(!src?.isMesh)return
  const g=src.geometry.clone()
  const p=g.attributes.position
  g.userData.source=src.geometry.uuid
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i)*1.27,y=(p.getY(i)-.5)*.936,z=p.getZ(i)
    const dx=x*2.81,dy=y*2.15
    const fall=Math.max(smooth(Math.abs(dx),.655,1.),smooth(Math.abs(dy),.643,1.))
    const thread=.5+.5*Math.sin(48.*x+27.*y)
    const d=.023*thread+z*(.83+fall)
    p.setXYZ(i,x*(1.-.146*fall),d-fall*(.124+.024*thread),-y*(1.-.28*fall))
  }
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  const m=src.material.clone()
  m.side=T.DoubleSide
  m.customProgramCacheKey=()=>'burgundy'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 folds;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nfolds=position;')
    shader.fragmentShader='varying vec3 folds;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float thread=.5+.5*sin(42.*folds.x+23.*folds.z+cos(folds.y*9.));
      float light=max(0.,dot(normal,normalize(vec3(-.49,.87,.38))));
      float stitch=1.-smoothstep(.0,.005,abs(folds.y+.084));
      float lint=fract(sin(dot(floor(folds.xz*242.),vec2(13.19,1.613)))*9712.81);
      vec3 silk=vec3(.354,.003,.011)*(.194+.891*light)*(.47+.132*lint+.64*thread);
      float embroidery=1.-smoothstep(.002,.009,abs(abs(folds.x)*1.471+abs(folds.z)-.192));
      silk+=vec3(.571,.096,.027)*embroidery*max(0.,light);
      outgoingLight=silk+vec3(.713,.342,.091)*stitch*.74+.041*min(outgoingLight,vec3(1.));
      #include <opaque_fragment>`)
  }
  resources.push(g,m)
  const cloth=new T.Mesh(g,m)
  cloth.name=src.name+'_velvet'
  return cloth
}

function stackShine(prop,resources) {
  prop.traverse(n=>{
    if(!n.isMesh)return
    n.geometry=compact(n)||n.geometry
    const m=n.material=n.material.clone()
    m.customProgramCacheKey=()=>'counterfeit'
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 v=normalize(vViewPosition);
        float edge=pow(1.-clamp(dot(normal,v),0.,1.),3.);
        float light=dot(normal,normalize(vec3(.17,.93,.53)));
        float strip=pow(max(.0,dot(reflect(-v,normal),normalize(vec3(-.32,.57,.611)))),6.);
        outgoingLight=outgoingLight*.713+vec3(.046,.037,.027)*(.39+light)+
          diffuseColor.rgb*(.489+light*1.12)+vec3(.29,.28,.27)*(.468*edge+strip);
        #include <opaque_fragment>`)
    }
    resources.push(m)
  })
  return prop
}

export function mint(scan) {
  const coin=token(scan)
  if(!coin)return
  const metal=coin.material
  const mint=metal.onBeforeCompile
  metal.customProgramCacheKey=()=>'prizeGold'
  metal.onBeforeCompile=s=>{
    mint(s)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 n=normalize(normal);
      vec3 v=normalize(vViewPosition);
      vec3 ray=reflect(-v,n);
      float key=pow(max(.0,dot(ray,normalize(vec3(-.13,.86,-.53)))),9.);
      float window=exp(-18.*abs(ray.x+.293));
      float band=pow(max(.0,1.-abs(ray.y-.73)*3.52),2.);
      float milled=sin(atan(stamp.x,stamp.y+.00001)*51.);
      float edge=smoothstep(.807,.897,r);
      float hot=.769*key+1.216*window+.239*band;
      vec3 ink=vec3(1.,.419,.029)*(.474+.316*max(.0,n.y)+.093*milled*edge);
      ink*=.896-.461*mark-.591*laurel+.583*rim;
      vec3 gold=ink*(.39+.64*max(0.,n.y))+vec3(1.,.653,.138)*hot*(.46+rim+.443*edge);
      outgoingLight=.138*min(outgoingLight,vec3(1.1))+.921*gold;
      #include <opaque_fragment>`)
  }
  return coin
}

// The middle and final payments include a gilded egg and the strongbox.
// Cast down against their actual triangles once, before attaching to the
// pan, so the loose coins settle on the raised relief instead of vanishing
// under the chest. A missing scan simply leaves a loose ruby payout.
function bounty(scan, resources, size, yaw) {
  if (!scan) return
  const model=scan.clone()
  const mesh=model.children[0]
  if(!mesh?.isMesh)return
  mesh.geometry=compact(mesh)||mesh.geometry
  const m=mesh.material=mesh.material.clone()
  m.metalness=.88
  m.roughness=.613
  m.customProgramCacheKey=()=>'crownGold'
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 mirror=reflect(-normalize(vViewPosition),normal);
      float window=pow(max(.0,1.-abs(mirror.x-.389)*2.987),4.);
      float rim=exp(-14.*abs(mirror.x+.782));
      float key=pow(max(0.,dot(mirror,normalize(vec3(-.188,.876,-.52)))),12.);
      float light=.134+.841*max(.0,dot(normal,normalize(vec3(.62,.83,.127))));
      float gilded=smoothstep(.041,.332,diffuseColor.r);
      vec3 metal=mix(vec3(1.),vec3(1.,.658,.34),gilded);
      vec3 glare=metal*(.62*window+.37*rim+.773*key);
      vec3 gold=diffuseColor.rgb*vec3(1.231,.937,.583);
      outgoingLight=min(.826*outgoingLight,vec3(1.23))+(gold*1.35+glare*(.224+1.184*gilded))*(light+.238);
      #include <opaque_fragment>`)
  }
  resources.push(m)
  model.scale.set(size,size*1.08,size)
  model.rotation.y=yaw
  model.position.y=.009
  model.updateMatrixWorld(true)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  const clearance=(x,z)=>{
    ray.ray.origin.set(x,1,z)
    return ray.intersectObject(mesh,false)[0]?.point.y ?? 0
  }
  return { model, clearance, yaw, size }
}

// Fixed launch order and landing coordinates. Each piece has its own
// gravity arc and shorter rebound. Instancing keeps the shower at two draws.
function shower(master, count, stone, resources, awards) {
  let model=master
  if(!model.isMesh) model=master.getObjectByProperty('isMesh',true)
  const pile=new T.InstancedMesh(model.geometry,model.material,count)
  pile.name=model.name+'_hoard'
  pile.frustumCulled=false
  pile.instanceMatrix.setUsage(T.DynamicDrawUsage)
  resources.push(pile)
  const pose=new T.Object3D()
  // Fill the middle first. Angle and radius use independent series so
  // successive landings don't turn into a hollow ring or a floating rim.
  const slot=Array.from({length:count},(_,i)=>{
    const t=(i*.4589567+.257)%1
    const angle=i*2.399963+(stone?.416:0)
    const layer=stone?0:i<19?0:i<32?1:i<40?2:3
    const first=[0,19,32,40][layer]
    const quantity=stone?count:[19,13,8,5][layer]
    const r=Math.sqrt((i-first+.21)/quantity)*(stone?.274:[.314,.243,.174,.112][layer])
    const x=Math.cos(angle)*r, z=Math.sin(angle)*r
    const slope=smooth(r,.086,.339)
    const height=stone?.035+.136*(1-slope)+.012*t:.015+.041*slope+.028*layer+.009*t
    const spin=(i%2?1:-1)*(2.14+2.8*t)
    const stack=awards.map(prize=>{
      if(!prize)return [x,z,height]
      const radius=stone?.236+r*.477:.262+.309*r
      const u=Math.cos(angle)*radius,v=Math.sin(angle)*radius
      const y=prize.clearance(u,v)
      const bed=.014+.042*smooth(radius,.291,.39)
      const cover=stone?i===5:.11<y || i>19
      return [u,v,Math.max(bed,y)+(stone?.009:.005*layer),cover]
    })
    return {stack,angle,spin,t,delay:(stone?.45:.049)+.063*t+i/count*(stone?.353:.553)}
  })
  let last
  return {
    mesh:pile,
    update(age,round){
      pile.visible=age>=0
      if(!pile.visible || last===age+round*3)return
      last=age+round*3
      slot.forEach(({stack,angle,spin,t,delay},i)=>{
        const [x,z,height,hidden]=stack[round]
        const phase=age-delay
        const time=Math.max(0,phase)
        const span=.43+.31*t
        const p=Math.min(1,time/span)
        const flight=4*p*(1-p)
        const bounce=Math.min(1,Math.max(0,time-span)*5.63)
        const rise=(1.+t*.93)*flight+.548*bounce*(1-bounce)
        const flutter=1-smooth(time,span,span+.23)
        const radius=1+Math.sin(p*6.28)*.114
        const clear=hidden?1-smooth(p,.45,.87):1
        const scale=phase<0 ? 0 : (stone?.184:.614)*(.932+.161*t)*(awards[round]?(stone?.823:.622):1)*clear
        pose.position.set(x*radius,height+rise,z*radius)
        pose.rotation.set((stone?.538:-.149)*Math.sin(angle)+spin*flutter*(1.-p),
          angle+3*flight,(stone?.638:.226)*Math.sin(t*18)+flutter*spin*flight)
        pose.scale.set(scale,scale*(stone?1:1.39),scale)
        pose.updateMatrix()
        pile.setMatrixAt(i,pose.matrix)
      })
      pile.instanceMatrix.needsUpdate=true
    }
  }
}

function rigHeight(socket,y) {
  socket.updateWorldMatrix(true,false)
  const matrix=socket.matrixWorld.elements
  return matrix[13]+y*matrix[5]
}
const cells = [0,1,2,3].map(i=>[(i%2-.5)*.332,(Math.floor(i/2)-.5)*.336])
const deck = {fake_gem:.168,scrap_iron:.166,broken_watch:.226,gilt_bar:.108}

// A translucent copy on the moving pan shows exactly where a selected
// piece will land. It never contributes weight or blocks touch events.
function preview(items,material) {
  return Object.fromEntries(Object.entries(items).filter(([,item])=>item).map(([id,item])=>{
    const shadow=item.clone()
    shadow.visible=false
    shadow.traverse(n=>{if(n.isMesh)n.material=material})
    return [id,shadow]
  }))
}

// A soft contact shadow follows the pads, including across the draped rug.
// Use the finished world position so it stays fixed to moving tray contents.
function touchShadow(piece,paw){
  piece?.traverse(n=>{
    if(!n.isMesh)return
    const m=n.material, finish=m.onBeforeCompile
    const key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-inspection'
    m.onBeforeCompile=(shader,renderer)=>{
      finish.call(m,shader,renderer)
      shader.uniforms.fingertip=paw
      shader.vertexShader='varying vec3 underPaw;\n'+shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\nunderPaw=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader='varying vec3 underPaw; uniform vec4 fingertip;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
        if(fingertip.w>.001) {
          vec3 d=underPaw-fingertip.xyz;
          vec3 soft=(d+vec3(-.019,.0,.031))*vec3(12.,18.,13.);
          vec3 point=d*vec3(34.,77.,42.);
          float shade=.42*exp(-dot(soft,soft))+.43*exp(-dot(point,point));
          outgoingLight*=1.-fingertip.w*shade;
        }
        #include <opaque_fragment>`)
    }
  })
}

export class Loot {
  constructor(rig,goods,bar,library,resources,room,trays) {
    const red=jewel(goods.fake_gem,true,resources)
    const coin=mint(library.loupe_tools)
    const awards=this.awards=[null,bounty(library.fake_treasure,resources,.658,.414),
      bounty(library.treasure_pile,resources,.723,-.042)]
    this.prizes=[shower(red,9,true,resources,awards)]
    if (coin) {
      resources.push(coin.material,coin.geometry)
      this.prizes.push(shower(coin,45,false,resources,awards))
    }
    this.items={
      fake_gem:jewel(goods.fake_gem,false,resources),
      scrap_iron:stackShine(goods.scrap_iron.clone(),resources),
      broken_watch:stackShine(goods.broken_watch.clone(),resources),
      gilt_bar:bar
    }
    this.right=panFit(rig.dish,trays?.[1],.116)
    this.left=panFit(rig.cargo,trays?.[0],.116)
    this.seats=[]
    this.lot=Array.from({length:3},(_,i)=>{
      const jewel=red.clone()
      jewel.scale.multiplyScalar(.64)
      jewel.rotation.y=.79+1.4*i
      return jewel
    })
    this.rack=new T.Group()
    this.ground=room?.ground.value
    if(room?.felt){
      room.felt.updateMatrixWorld(true)
      const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
      this.spots=Array.from({length:13},(_,i)=>{
        const covered=i===12
        const x=covered?.617:.557+.117*(i%3)+.018*Math.sin(i*7.5)
        const z=covered?-.222:.061-.126*Math.floor(i/3)-.049*Math.cos(i*9.29)
        ray.ray.origin.set(x,.3,z)
        const contact=ray.intersectObject(room.felt,true)[0]
        return [x,contact?.point.y??-.006,z]
      })
    }
    this.landing=new T.Vector3()
    this.inverse=new T.Matrix4()
    this.cover=shroud(library.rug,resources)
    this.paw={value:new T.Vector4(0,0,0,0)}
    for(const piece of [...Object.values(this.items),this.cover])touchShadow(piece,this.paw)
    this.tint=new T.MeshBasicMaterial({transparent:true,opacity:.63,depthWrite:false})
    resources.push(this.tint)
    this.ghosts=preview({...this.items,velvet:this.cover},this.tint)
    rig.cargo.add(...this.lot)
    for(const prize of awards)if(prize)rig.dish.add(prize.model)
    rig.dish.add(this.rack,...this.prizes.map(entry=>entry.mesh),...Object.values(this.ghosts))
    if(this.cover)rig.dish.add(this.cover)
  }

  arrange(state) {
    while(this.rack.children.length>state.goods.length) this.rack.children.at(-1).removeFromParent()
    const count=state.goods.length
    const heights=[0,0,0,0]
    const deckY=.029
    const changed=this.contents!==state.goods.join()
    if(changed) {
      this.contents=state.goods.join()
      this.right?.reset()
    }
    state.goods.forEach((id,i)=>{
      const source=this.items[id]
      let item=this.rack.children[i]
      if(item?.userData.slot!==id) {
        while(this.rack.children.length>i)this.rack.children.at(-1).removeFromParent()
        item=source.clone()
        item.userData.slot=id
        this.rack.add(item)
      }
      const cell=i%4
      const drift= .042*Math.cos(i*17)
      const scale=id==='gilt_bar' ? 1.036 : .691
      item.scale.copy(source.scale).multiplyScalar(scale)
      item.rotation.y=(id==='gilt_bar' ? .04 : .271)-drift
      item.position.set(cells[cell][0],0,cells[cell][1])
      if(changed){
        item.rotation.x=item.rotation.z=0
        const estimate=deckY+heights[cell]
        this.seats[i]=this.right?.place(item,estimate) ?? estimate
      }
      item.position.y=this.seats[i]
      heights[cell]=this.seats[i]+deck[id]-deckY
      if (state.cover===i+1) this.height=Math.max(...heights)
      // Newly dropped goods settle into their cells. Already landed
      // pieces stay where they are, including after an undo.
      const at=state.landed?.[i]
      const age=at===undefined?1:state.running-at
      const t=Math.min(1,age/.172)
      const bounce=Math.min(1,Math.max(0,age-.172)*7)
      const leap=.42*(1-t*t)+.27*bounce*(1-bounce)
      item.position.y+=leap
      item.rotation.x=-leap*.89
      item.rotation.z=0
    })
    this.top=rigHeight(this.rack.parent,deckY+Math.max(...heights)+(state.cover?.097:0))
    const ghost=this.ghosts[state.carry]
    if(ghost){
      ghost.visible=true
      const cell=count%4
      const id=state.carry
      const extra=state.difference-(MASS[id]||0)
      this.tint.color.setHex(extra<0?0xff4521:extra>0?0xffcf78:0x45ff8a)
      if(id==='velvet'){
        ghost.position.y=Math.max(...heights)+.05
        ghost.rotation.y=.068
      }else{
        ghost.scale.copy(this.items[id].scale).multiplyScalar(id==='gilt_bar'?1.036:.691)
        ghost.rotation.y=(id==='gilt_bar'?.04:.271)-.042*Math.cos(count*17)
        ghost.position.set(cells[cell][0],deckY+heights[cell],cells[cell][1])
      }
    }
    if(this.cover) {
      this.cover.visible=!!state.cover && count>0
      if(this.cover.visible) {
        const age=state.running-(state.hiddenAt??state.running-1)
        this.cover.position.set(0,this.height+.05+.48*(1-smooth(age,0,.271)),0)
        this.cover.rotation.set(0,.068,0)
      }
    }
  }

  // Sweep the spent fakes onto the felt as the light pulls towards the
  // payout. The pan moves under the objects so compute the landing in world
  // space and transform back to its socket before each ballistic arc.
  returnGoods(age) {
    const socket=this.rack.parent
    socket.updateWorldMatrix(true,false)
    this.inverse.copy(socket.matrixWorld).invert()
    if(!this.spots)return
    for (const shadow of this.ground)shadow.w=0
    const toss=(item,i,covered)=>{
      const phase=Math.max(0,age-.009*i-(covered?0:.051))
      const u=Math.min(1,phase/(covered?.737:.51+.082*Math.cos(7.47*i)))
      const [x,h,z]=this.spots[covered?12:i]
      const y=h+(covered?.048:.001)
      if(i<4 || covered){
        const contact=smooth(u,.66,1)
        this.ground[covered?4:i].set(x,z,covered?.117:.061,contact)
      }
      const end=this.landing.set(x,y,z).applyMatrix4(this.inverse)
      item.position.lerp(end,1-(1-u)**1.58)
      const bounce=1-Math.min(1,Math.max(0,phase-.49)*3.27)
      item.position.y+=(covered?1.57:1.106)*u*(1-u)+.145*bounce*(1-bounce)
      const wristwatch=item.userData.slot==='broken_watch'
      item.rotation.y+=(wristwatch?-.283-.031*i:2.19*Math.sin(i+1.2)+.971)*u
      item.rotation.x+=Math.sin(u*TAU)*(covered?.332:1.66)*(1-.59*u)
      item.rotation.z=Math.sin(u*Math.PI)*(covered?.865:-1.27)
    }
    this.rack.children.forEach((item,i)=>toss(item,i,false))
    if(this.cover?.visible)toss(this.cover,0,true)
  }

  move(state,quiet) {
    if(this.round!==state.round){
      this.round=state.round
      this.left?.reset()
      this.lot.forEach((gem,i)=>{
        const r=[0,.134,.18][state.round]
        const a=-.61+i*TAU/(1+state.round)
        gem.visible=i<=state.round
        gem.position.set(Math.cos(a)*r,.006,Math.sin(a)*r)
        if(gem.visible)this.left?.place(gem,.006)
      })
    }
    for(const ghost of Object.values(this.ghosts))ghost.visible=false
    const paid=['haul','won','gift','shop'].includes(state.status)
    this.arrange(state)
    const age=quiet||state.status==='gift'||state.status==='shop'?2:Math.min(2,state.age)
    if(paid)this.returnGoods(age)
    this.awards.forEach((prize,i)=>{
      if(!prize)return
      const {model,yaw,size}=prize
      model.visible=paid && state.round===i && age>.227
      if(!model.visible)return
      const t=Math.min(1,(age-.227)/.403)
      const rebound=Math.max(0,age-.63)
      const arc=4*t*(1-t)
      const reveal=.1+.9*smooth(t,0,.673)
      model.position.y=.009+.174*arc+.087*Math.abs(Math.sin(rebound*18.))*Math.exp(-6*rebound)
      model.rotation.set(.163*arc,yaw+1.56*(1-t),-.183*arc)
      model.scale.set(size*reveal,size*1.08*reveal,size*reveal)
    })
    for(const prize of this.prizes)prize.update(paid?age:-1,state.round)
  }
}

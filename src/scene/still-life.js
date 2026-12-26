import * as T from 'three'
import { compact } from './motion.js'
import { token } from './props.js'

// Turn the scanned shop book over. Its back boards become the closed
// document case, the short stack under the phone and the library spines.
// Preserve edge wear and the curl in the two halves of the binding.
function closeCover(src) {
  const g=src.clone()
  g.userData.source=src.userData.source || src.uuid
  const p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const u=.895*x+.446*z, w=-.446*x+.895*z
    const h=y+.095*w-.033*u-.043
    const leather = Math.min(.111,Math.max(-.007,h))
    const camber=.0023*Math.cos((w-.02)*11.)+.0018*Math.cos(u*12.)
    p.setXYZ(i,-(u+.02)*.549,.065-.55*leather-.052*(h-leather)+camber,(w-.017)*.64)
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

function bind(src,stand=false) {
  const m=src.clone()
  m.customProgramCacheKey=()=>stand?'bookcase':'contract'
  m.roughness=.853
  m.metalness=.074
  m.onBeforeCompile=shader=>{
    const pos='varying vec3 leaf; varying vec3 pigment;\n'
    shader.vertexShader=pos+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leaf=position;
      #ifdef USE_INSTANCING_COLOR
        pigment=instanceColor;
      #else
        pigment=vec3(.228,.125,.071);
      #endif`)
    shader.fragmentShader=pos+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float v=abs(leaf.z);
      float u=abs(leaf.x);
      float pores=fract(sin(dot(floor(leaf.xz*1463.)+floor(leaf.y*1793.),vec2(12.16,31.23)))*8871.11);
      float wear=.59+.41*pores;
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),3.);
      float light=max(0.,dot(normal,normalize(vec3(-.58,.81,.31))));
      float gild=1.-smoothstep(.0008,.0024,min(abs(v-.156),abs(v-.174)));
      float line=1.-smoothstep(.001,.003,max(abs(u-.164),v-.178));
      float margin=max(u-.163,v-.178);
      float marginEdge=1.-smoothstep(.0009,.0028,abs(margin));
      float inset=1.-smoothstep(.0009,.0019,abs(margin+.005));
      float seal=1.-smoothstep(.0007,.003,abs(u-.008));
      float pages=smoothstep(.001,.016,leaf.y)*(1.-smoothstep(.042,.052,leaf.y));
      vec3 dye=pigment*(.137+light*.163)*(.35+.54*wear);
      dye+=min(outgoingLight,vec3(.19))*.078;
      dye+=vec3(.022,.017,.014)*(.16*edge+.19*wear);
      if(${stand}){
        float hoop=1.-smoothstep(.002,.009,min(abs(u-.14),abs(u-.057)));
        float bevel=.81+.19*cos(136.*leaf.y);
        dye*=(.91+.287*light)*bevel;
        dye+=vec3(.198,.096,.042)*(.24*hoop+.197*line+.119*gild)*wear;
      }else{
        float ribbon=1.-smoothstep(.004,.009,u);
        float crossband=1.-smoothstep(.003,.009,abs(leaf.z-.028));
        float rub=smoothstep(.012,.046,margin);
        float faint=(.28+light*.77)*wear;
        dye*=.624+.199*pores;
        dye=mix(dye,vec3(.098,.061,.036)*wear*(.23+.322*light),pages);
        dye+=vec3(.122,.086,.043)*(rub*.4+marginEdge+inset*.31)*faint;
        dye=mix(dye,vec3(.096,.065,.041)*wear*(.41+light),max(ribbon,crossband));
        dye*=1.-.36*seal;
      }
      outgoingLight=dye;
      #include <opaque_fragment>`)
  }
  return m
}

function wax(kit) {
  const seal=token(kit)
  if(!seal) return
  seal.scale.set(.433,.512,.39)
  seal.position.set(0,.067,.028)
  const m=seal.material
  m.customProgramCacheKey=()=>'sealing-wax'
  m.metalness=.17
  m.roughness=.483
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 wax;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nwax=position;')
    shader.fragmentShader='varying vec3 wax;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=wax.xz/.139;
      float border=1.-smoothstep(.034,.125,abs(length(p)-.733));
      float diamond=1.-smoothstep(.031,.111,abs(abs(p.x)*1.3+abs(p.y)-.52));
      vec3 eye=normalize(vViewPosition);
      float lamp=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(-.36,.43,.78)))),14.);
      vec3 carmine=vec3(.211,.007,.006)*(.48+1.2*abs(normal.y));
      outgoingLight=carmine*(1.-.496*(diamond+border))+
        vec3(.471,.23,.171)*(lamp+.19*border*max(0.,p.y));
      #include <opaque_fragment>`)
  }
  return seal
}

export function dressContract(set) {
  const {props,library,nodes}=set
  const book=nodes.ledger.getObjectByProperty('isMesh',true)
  if(!book?.name.startsWith('tripo_node_a84060c3')) return
  const source=book.geometry, original=book.material
  const fittings=[]
  const release=[]
  const volumes=[]
  const place=(key,xyz,size,yaw,tint)=>{
    const model=library[key]?.clone()
    if(!model) return
    model.position.fromArray(xyz)
    model.scale.fromArray(size)
    model.rotation.y=yaw
    model.traverse(n=>{
      if(!n.isMesh) return
      n.geometry=compact(n) || n.geometry
      if(tint) {
        n.material=n.material.clone()
        n.material.color.setHex(tint)
        n.material.emissive.setHex(tint)
        n.material.emissiveIntensity=key==='fan'?.105:key==='safe'?.067:.049
        release.push(n.material)
      }
    })
    props.add(model)
    return model
  }
  const seal=wax(library.loupe_tools)
  if(seal) {
    nodes.ledger.add(seal)
    release.push(seal.material,seal.geometry)
  }
  const page=compact(book)
  book.geometry=closeCover(source)
  book.material=bind(original)
  release.push(book.geometry,book.material)
  const folio=(position,scale,angle,tint,roll=0)=>{
    const pose=new T.Object3D()
    pose.position.fromArray(position)
    pose.scale.fromArray(scale)
    pose.rotation.set(0,angle,roll,'YXZ')
    pose.updateMatrix()
    volumes.push([pose.matrix,new T.Color(tint)])
  }
  if(page) {
    const palette=[0x76453a,0x63342c,0x4d362b,0x513d36,0x774939,0x424039,0x89543a]
    // Readable gaps, reversed volumes and two short runs of reference books.
    for(const [x,y,z,yaw,count,k] of [[.906,.793,-2.528,-.586,6,0],[1.394,.038,-2.104,-.665,6,3]]) {
      for(let i=0;i<count;i++) {
        const height=1.071+.141*Math.sin(i*4.141+k)
        folio([x+i*.053,y+height*.198,z+i*.038],[height,.844,.636],yaw+.05*Math.sin(i+k),
          palette[(i+k)%7],i===0?-1.759:-1.569+.023*Math.sin(i*13.86))
      }
    }
    for(let i=0;i<4;i++){
      folio([1.88,.032+.066*i,-1.683],[1.26,.913,.683],-.857+.094*Math.sin(i*14),
        [0xa46a49,0x8a6943,0x483831,0x835741][i])
    }
    folio([-.519,.035,-2.072],[1.413,1.09,.946],-.19,palette[1])
    folio([-.523,.107,-2.061],[1.417,.813,.971],-.163,palette[0])
    folio([-.997,-.004,.396],[1.176,1.641,1.06],.434,0x52322c)
    folio([-.969,.102,.405],[.984,.861,.959],.143,0x41322d)
    if(!place('debt_ledger',[.973,.002,.237],[.523,.389,.523],-.772,0x97715a)){
      folio([.761,.002,.354],[1.015,.937,1.05],.388,0x765135)
      folio([.967,.009,-.037],[1.082,1.186,1.437],-.718,0xae7246)
    }
    const row=new T.InstancedMesh(closeCover(page),bind(original,true),volumes.length)
    row.name=book.name+'_library'
    volumes.forEach(([matrix,color],i)=>{
      row.setMatrixAt(i,matrix)
      row.setColorAt(i,color)
    })
    props.add(row)
    release.push(row.geometry,row.material,row)
  }
  place('counter',[-.846,-.666,-2.479],[2.278,1.039,3.48],-.032,0x6c5047)
  place('counter',[-.846,-.769,-2.35],[2.28,1.051,2.337],-.032,0x3a2d31)
  if(!place('telephone_book',[-1.109,.036,-1.92],[.816,.784,.816],.349,0xb38573)){
    place('telephone',[-1.172,.038,-1.921],[.398,.316,.429],.393,0xa36c61)
  }
  place('safe',[-.516,.149,-2.081],[.445,.159,.344],-.229,0xa04538)
  place('safe',[-1.744,.031,-1.943],[.513,.518,.493],.526,0x83412c)
  // Set a shallow sideboard against the shelves. A brass fan and the
  // old register sit at different depths from the spines behind them.
  place('counter',[1.741,-.682,-1.738],[1.54,1.036,1.68],-.674,0xc29677)
  place('fan',[1.619,.026,-1.716],[.417,.479,.437],-.893,0xc49e73)
  place('cash_register',[2.193,.025,-1.301],[.427,.401,.437],-.788,0xa27151)
  place('wall_panel',[1.67,-.923,-2.916],[3.059,3.982,1.46],-.684,0x48221e)
  for(const key of ['shelf_goods_a','shelf_goods_b','shelf_goods_c']){
    nodes[key].traverse(n=>{
      if(!n.isMesh) return
      fittings.push([n,n.material])
      n.material=n.material.clone()
      n.material.color.setHex(0xa97058)
      n.material.emissive.setHex(0x241713)
      n.material.emissiveIntensity=.41
      release.push(n.material)
    })
  }
  return ()=>{
    book.geometry=source
    book.material=original
    seal?.removeFromParent()
    for (const [n,m] of fittings) n.material=m
    release.forEach(object=>object.dispose())
  }
}

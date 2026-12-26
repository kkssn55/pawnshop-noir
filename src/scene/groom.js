import * as T from 'three'

// The first island in Vito's Draco scan is one free whisker. Unbend
// its axis while retaining the cross section, faces and atlas coordinates.
// Comb a handful of copies over each whisker pad in head-bone space.
function whiskers(geometry) {
  const {pattern:p,uv}=geometry.attributes
  const index=geometry.index.array
  if (Math.abs(p.getX(0)-.15662)>.0001) return null
  const source=[]
  for (let i=0;i<index.length;i+=3) {
    if (index[i]<179 && index[i+1]<179 && index[i+2]<179) {
      source.push(index[i],index[i+1],index[i+2])
    }
  }
  if(source.length<300) return null
  const xyz=[],tint=[],st=[],faces=[]
  const profile=[]
  for(let i=0;i<179;i++) {
    const x=p.getX(i)
    let y=0,z=0,w=0
    for(let j=0;j<179;j++) {
      const wt=Math.exp(-((x-p.getX(j))**2)/.000022)
      y+=wt*p.getY(j)
      z+=wt*p.getZ(j)
      w+=wt
    }
    profile.push([(x-.07024)/.08638,p.getY(i)-y/w,p.getZ(i)-z/w])
  }
  for(const side of [-1,1]) for(let i=0;i<11;i++) {
    const first=xyz.length/3
    const row=(i-4)*.00257
    const phase=Math.cos(47*i+side)
    const curl=.0038+.0058*phase+.0075*Math.sin(22*i+side)
    const slope=-.018+row*1.93+.013*Math.sin(53*i+side)
    const start=.015+(i%3)*.0028
    const reach=.084+.029*phase+.017*(i%2)
    const light=(side<0 ? .361 : .119)*(.856+.501*phase)
    profile.forEach(([t,dy,dz],j)=>{
      const taper=.249-.188*t
      const arch=t*(1-t)
      xyz.push(
        -.023+side*(start+reach*t),
        .637+row*.49+t*slope+4*arch*curl+dy*taper,
        .244+.007*phase+4*arch*.015-.011*t*t+dz*taper)
      st.push(uv.getX(j),uv.getY(j))
      const shine=light*(1.-t*.679)
      tint.push(shine,shine*.939,shine*.834)
    })
    for(const ix of source)faces.push(first+ix)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  g.setIndex(faces)
  return g
}

// Use the cheek and beard faces themselves as a second, combed layer.
// The bases stay on their source triangles, even around the side of the
// face. Taper each one in the local growth direction, preserving its UVs.
function undercoat(geometry,owner) {
  const {position:p,pattern,uv}=geometry.attributes
  const index=geometry.index.array
  const xyz=[], tint=[], st=[]
  const root=new T.Vector3(), ends=new T.Vector3(), side=new T.Vector3()
  const axis=new T.Vector3(), pad=new T.Vector3(), n=new T.Vector3()
  const step=T.MathUtils.smoothstep
  let seed=97
  const sample=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  for(let i=0;i<index.length;i+=3) {
    const a=index[i], b=index[i+1], c=index[i+2]
    if(owner) {
      if(pattern.getW(a)<.95 || pattern.getY(a)>.645 || pattern.getY(a)<.421)continue
      if((i/3)%3===1)continue
    }else if(a<179 || pattern.getY(a)<.532 || pattern.getY(a)>.824)continue
    root.fromBufferAttribute(p,a)
    ends.fromBufferAttribute(p,b)
    pad.fromBufferAttribute(p,c)
    if(root.distanceToSquared(ends)>.00028 || root.distanceToSquared(pad)>.00028)continue
    root.add(ends).add(pad).multiplyScalar(1/3)
    const x=root.x+(owner?0:.032),y=root.y,z=root.z,u=x-(owner?0:.008)
    if(owner && y>.624 && z>.134 && Math.hypot(Math.abs(x)-.052,y-.687)<.045)continue
    const r=Math.abs(x)
    if (!owner && z>.152 && r>.046 && pattern.getZ(a)+.505*Math.abs(pattern.getX(a)+.033)>.28 && y<.66) continue
    if(z<.014 && sample()<.89)continue
    if(y>.749 || y<.548 || sample()<(y<.61 ? .062 : .448))continue
    const chin=step(z,.115,.171)*(1-step(r,.025,.051))*(1-step(y,.601,.625))
    const padX=Math.abs(u)-.026,padY=y-.645
    const white=step(z,.133,.211)*(1-step(Math.hypot(padX,padY*1.56),.014,.036))
    const span=Math.hypot(u,(y-.622)*3.)
    if(z>.15 && (Math.hypot(r-.042,(y-.711)*1.36)<.024 ||
        (Math.abs(u)<.018 && y>.645 && y<.67) || span<.032))continue
    const light=1.-step(x,-.112,.05)
    const tilt=1.-step(y,.657,.728)
    const comb=Math.sin(303.*y+61.*z+Math.sin(113.*x))
    const tuft=Math.sin(707.*u+177.*y+Math.cos(141.*u))
    const shading=(.194+1.37*sample()**2)*(.84+.24*comb+.317*chin*tuft)
    const sweep=step(r,.061,.106)
    const edge=step(-x,.061,.092)
    const value=(.006+.012*light+.042*light*tilt+.158*chin+.167*white)*shading
    const shade=value*(.938-.58*step(x,.0,.077))
    const color=[
      shade*(.877+.244*(white+chin))+.392*edge*shading,
      shade+.116*edge*shading,
      shade*(1.09-.226*white-.176*chin)+.11*edge*shading]
    n.set(x*12.,(y-.663)*6.7,(z-.085)*6.).normalize()
    axis.set((1.-chin*.43)*Math.sign(u)*(1.+.28*comb+.24*tuft),
      -.38-.34*sweep-2.13*chin+.39*(sample()-.5)+.28*comb+.96*white*padY*28.,
      -.17-.91*sweep+.18*chin)
    axis.addScaledVector(n,.19+.42*sample()-axis.dot(n)).normalize()
    const length=(.0021+.0086*sample())*(1.+1.06*chin+1.4*sweep-.38*white)
    side.set(-axis.y,axis.x,.09).normalize().multiplyScalar(.00021+.00057*sample())
    ends.copy(root).addScaledVector(axis,length)
    root.addScaledVector(n,-.00012)
    for(const v of [a,b,c]) {
      st.push(uv.getX(v),uv.getY(v))
      if(v===c)xyz.push(ends.x,ends.y,ends.z)
      else {
        const dir=v===a?1:-1
        xyz.push(root.x+dir*side.x,root.y+dir*side.y,root.z+dir*side.z)
      }
      tint.push(...color)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  return g
}

export function groom(mesh,head,delivery,owner=false) {
  const source=mesh.geometry
  const fibres=owner?greyWhiskers(source):whiskers(source)
  for (const [kind,g] of [['coat',undercoat(source,owner)],['moustache',fibres]]) {
    if(!g)continue
    g.userData.source=source.uuid
    const material=new T.MeshBasicMaterial({
      side:T.DoubleSide,vertexColors:true,transparent:true,
      opacity:kind==='coat' ? .48 : .64,depthWrite:kind==='moustache',forceSinglePass:true
    })
    material.customProgramCacheKey=()=>'capoGroom'
    material.onBeforeCompile=shader=>{
      shader.uniforms.mouth={value:delivery}
      shader.vertexShader='uniform vec2 mouth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float chin=(1.-smoothstep(.609,.632,position.y))*smoothstep(.55,.582,position.y)*
          (1.-smoothstep(.018,.067,abs(position.x+.023)))*smoothstep(.114,.181,position.z);
        transformed.y-=.007*chin*mouth.x;
        transformed.z-=.005*chin*mouth.x;
      `)
    }
    const fur = new T.Mesh(g,material)
    fur.name=mesh.name+'_'+kind
    fur.renderOrder=kind==='coat'?1:2
    if(owner)fur.position.copy(head.position).multiplyScalar(-1)
    else fur.position.y=-.514
    head.add(fur)
  }
}

// The owner's whiskers are short, blunt and welded to the cheeks.
// Take one from the unobstructed side of the GLB and fan slim copies
// out of the new pads. Keep the original topology and UV coordinates.
function greyWhiskers(geometry) {
  const {pattern:p,uv}=geometry.attributes
  const vertices=new Map(),faces=[],st=[],rgb=[],indices=[],xyz=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(x>.277 && y>.531 && y<.558 && z>.14)vertices.set(i,vertices.size)
  }
  const a=geometry.index.array
  for(let j=0;j<a.length;j+=3){
    const i=vertices.get(a[j]),k=vertices.get(a[j+1]),l=vertices.get(a[j+2])
    if(i!==undefined && k!==undefined && l!==undefined)faces.push(i,k,l)
  }
  if(faces.length<60)return
  for(const side of [-1,1]) for(let n=0;n<13;n++){
    const start=xyz.length/3
    const row=n-6
    const spread=Math.cos(17.1*n+side)
    const offset=.008*spread
    const curl=.014+.006*Math.sin(n*5.712)
    for(const i of vertices.keys()){
      const t=(p.getX(i)-.277)/.044
      const tip=.143-.081*t
      const base=.019+.003*(n%3)
      xyz.push(side*(base+(.107+.047*spread)*t),
        .625+.0018*row+(p.getY(i)-.548)*tip+t*(.006*row-.039)+4*t*(1-t)*curl,
        .19+offset+.024*Math.sin(t*3.64)-.062*t*t+tip*(p.getZ(i)-.161))
      const light=(.303+.149*spread)*(1-.78*t)
      rgb.push(light,light*.874,light*.643)
      st.push(uv.getX(i),uv.getY(i))
    }
    for(const v of faces)indices.push(start+v)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  g.setIndex(indices)
  return g
}

import * as T from 'three'

// The December cast is supplied as two low-poly T-poses, including the
// ledger, watch and brass key in the same mesh as the fingers. These marks
// belong to those two scans only. Other Tripo nodes retain their own rig.
const step = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
const sq = x => x*x
export const fittings = {
  boss: { id:'f63a0eca', portrait:'hd_owner', height:6.2, crop:.328,
    centre:.017, depth:.073, eye:.861, neck:.535, glance:.687 },
  vito: { id:'1e907e6f', portrait:'hd_vito', height:6.99, crop:.411,
    centre:.015, depth:.042, eye:.851, neck:.536, glance:.709 }
}

// Split each triangle along the same edges on both sides of an atlas
// seam. Project the midpoint towards its two endpoint tangent planes.
// At hard corners the offset goes to zero. UVs remain in the source chart.
function soften(geometry) {
  const {position,normal,uv}=geometry.attributes
  const count=position.count
  const src=geometry.index.array
  const points=Array.from(position.array)
  const st=Array.from(uv.array)
  const vectors=Array.from(normal.array)
  const out=[]
  const edges=new Map()
  const a=new T.Vector3(),b=a.clone(),u=a.clone(),v=a.clone()
  const middle=(i,j)=>{
    if (Math.max(position.getY(i),position.getY(j))>.726) return -1
    const key=i<j ? i*count+j : j*count+i
    if (edges.has(key)) return edges.get(key)
    const next=points.length/3
    edges.set(key,next)
    a.fromBufferAttribute(position,i)
    b.fromBufferAttribute(position,j)
    u.fromBufferAttribute(normal,i)
    v.fromBufferAttribute(normal,j)
    b.sub(a)
    // Shorten the correction at hard creases on the fingers and props.
    const amount=.091*step(u.dot(v),.32,.84)
    a.addScaledVector(b,.5).addScaledVector(u,-amount*b.dot(u)).addScaledVector(v,amount*b.dot(v))
    u.add(v).normalize()
    points.push(a.x,a.y,a.z)
    vectors.push(u.x,u.y,u.z)
    st.push((uv.getX(i)+uv.getX(j))*.5,(uv.getY(i)+uv.getY(j))*.5)
    return next
  }
  for(let i=0;i<src.length;i+=3) {
    const a=src[i],b=src[i+1],c=src[i+2]
    const x=middle(a,b),y=middle(b,c),z=middle(c,a)
    // A height cutoff leaves either three, one or zero split edges.
    if(x>=0 && y>=0 && z>=0)out.push(a,x,z,x,b,y,y,c,z,x,y,z)
    else if(x>=0)out.push(a,x,c,x,b,c)
    else if(y>=0)out.push(b,y,a,y,c,a)
    else if(z>=0)out.push(c,z,b,z,a,b)
    else out.push(a,b,c)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(vectors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  geometry.setIndex(out)
}

// Each row is a station measured along the two sleeves. Front depths
// differ between the hand carrying the prop and the free paw.
const ownerSleeve = [
  [.11,.737,.046,.05],[.174,.745,.049,.045],[.224,.745,.071,.063],
  [.28,.736,.097,.08],[.34,.723,.126,.097],[.41,.71,.157,.141]
]
const vitoSleeve = [
  [.105,.688,.015,.009],[.186,.691,.023,.015],[.223,.688,.037,.018],
  [.283,.701,.083,.038],[.339,.709,.101,.077],[.402,.718,.12,.11]
]
export function sleeveAxis(x,owner=false) {
  const line=owner?ownerSleeve:vitoSleeve
  const a=Math.abs(x), column=x>0?3:2
  let k=1
  while(k<line.length-1 && a>line[k][0]) k++
  const A=line[k-1],B=line[k]
  const t=T.MathUtils.clamp((a-A[0])/(B[0]-A[0]),0,1)
  return [mix(A[1],B[1],t),mix(A[column],B[column],t)]
}

function relaxCoat(geo,pattern,owner) {
  // Smooth the bends on the suit without splitting UV seams. The raw
  // wrist and every vertex above the neckline remain pinned.
  const p=geo.attributes.position
  const n=p.count, tris=geo.index.array
  const index=new Uint32Array(n), weight=new Float32Array(n)
  const weld=new Map(), key=v=>Math.round(v*80000)
  const sum=new Float32Array(n*4)
  for (let i=0;i<n;i++) {
    const x=pattern.getX(i), y=pattern.getY(i), z=pattern.getZ(i), side=Math.abs(x)
    if (y>.82 || y<.375 || side<.059 || side>.311 || pattern.getW(i)>0) continue
    const t=step(side,.059,.124)*(1-step(side,.245,.296))*
      step(y,.425,.61)*(1-step(y,owner?.772:.716,owner?.811:.752))
    if (!t) continue
    weight[i]=t
    const k=key(x)+':'+key(y)+':'+key(z)
    if (!weld.has(k)) weld.set(k,i)
    index[i]=weld.get(k)
  }
  const add=(i,j,k)=>{
    if (!weight[i]) return
    const a=index[i]*4
    sum[a]+=p.getX(j)+p.getX(k)
    sum[a+1]+=p.getY(j)+p.getY(k)
    sum[a+2]+=p.getZ(j)+p.getZ(k)
    sum[a+3]+=2
  }
  for(let pass=0;pass<(owner?5:3);pass++){
    sum.fill(0)
    for(let i=0;i<tris.length;i+=3){
      const a=tris[i],b=tris[i+1],c=tris[i+2]
      add(a,b,c)
      add(b,c,a)
      add(c,a,b)
    }
    for(let i=0;i<n;i++) {
      if (!weight[i]) continue
      const a=index[i]*4
      if (!sum[a+3]) continue
      const w=.517*weight[i]
      p.setXYZ(i,mix(p.getX(i),sum[a]/sum[a+3],w),mix(p.getY(i),sum[a+1]/sum[a+3],w),
        mix(p.getZ(i),sum[a+2]/sum[a+3],w))
    }
  }
}

export function bindPortrait(mesh,profile,bone,skin) {
  const owner=profile===fittings.boss
  const geo=mesh.geometry
  geo.userData.sourceTriangles=geo.index.count/3
  soften(geo)
  const normal=geo.attributes.normal.clone()
  const gain=owner ? 1.183 : 1.044
  const p=geo.attributes.position
  const pattern=new T.BufferAttribute(new Float32Array(p.count*4),4)
  const neck=owner?.777:.753
  const offset=owner?0:-.032
  const back=owner?.037:.061
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const d=z-profile.depth, depth=owner?z-.061:z-.008
    // Every facial vertex gets exactly one common similarity transform
    // and 100% neck weight. Never reconstruct painted eyes or stretch
    // a mouth from a closed scan. Even the glasses turn as one unit.
    const outer=step(Math.abs(x-profile.centre),.071,.113)
    const collar=neck+outer*(owner?.035:0)
    const jaw=step(z,owner?.113:.082,owner?.14:.118)*(1-step(Math.abs(x-profile.centre),.047,.085))
    const head=step(y+.009*jaw,collar-.003,collar+.009)*(1-step(Math.abs(x),.135,.149))
    pattern.setXYZW(i,x,y,z,head)
    const band=y-(owner?.744:.69)
    const underarm=1-step(band,.025,.091)*(1-step(Math.abs(x),.123,.165))
    const w=x-(owner?.013:.011)
    const trunk=Math.abs(w)
    const gap=step(Math.abs(x),.092,.149)*Math.max(step(band,-.149,-.046),step(Math.abs(x),.189,.266)*step(y,.361,.493))*underarm
    // Roll a pair of shoulders under the collar and bring the upper
    // arms down. Preserve a separate silhouette at the elbows.
    const top=step(band,-.32,-.068)
    const front=step(depth,.016,.063)
    const breast=.023*Math.exp(-sq(w/.059)-sq((band+.083)/.103))
    const ripple=.0038*Math.sin(93*band+17*w+71*depth)
    const wide=1.43+.438*top
    const fold=.013*Math.exp(-sq((trunk-.063-.147*band)/.014))
    const torsoX=w*wide+offset
    const torsoY=.481+1.648*band-.026*step(trunk,.048,.11)*underarm+.012*top
    const torsoZ=depth*1.69+back-.004+(ripple+breast+fold)*front
    const [sy,sz]=sleeveAxis(x,owner)
    const arm=Math.abs(x)
    // Bend into the cuff, then carry the hand and the complete object
    // with a single rigid rotation. Never skin a key tooth as a hip.
    const sign=Math.sign(x)
    const wrist=owner?.306:.296
    const reach=owner?1.49:1.53
    const q=step(arm,.093,.167)
    const elbow=step(arm,.185,wrist)
    const stop=step(arm,.217,wrist)
    const radius=mix(1.82+.12*q,reach,stop)
    const crease=.006*Math.sin(137*arm+28*depth+31*y)*step(arm,.149,.194)*(1-stop)
    const [wy,wz]=sleeveAxis(sign*wrist,owner)
    const h=(y-mix(sy,wy,stop))*radius+crease
    const v=(z-mix(sz,wz,stop))*radius+crease
    const swing=owner?1.44:.404
    const down=owner?(sign>0?-.728:-.257):1.297
    const tilt=mix(1.388*q,down,elbow)
    const yaw=swing*elbow
    const a1=Math.sin(tilt),a2=Math.cos(tilt)
    const c1=Math.sin(yaw),c2=Math.cos(yaw)
    const reachX=Math.max(0,arm-wrist)*reach
    const along=a2*reachX+a1*h
    const run=Math.min(arm,wrist)-.122
    const dx=sign*(.204+.051*q+.015*elbow+c2*along-c1*v)
    const dy=.468-run*1.925+h*a2-a1*reachX+(owner?.116:.001)*elbow
    const dz=back+.021+(owner?.145:.034)*elbow+c1*along+c2*v
    const bx=mix(torsoX,offset+dx,gap)
    const by=mix(torsoY,dy,gap)
    const bz=mix(torsoZ,dz,gap)
    const fx=offset+(x-profile.centre)*gain
    const fy=profile.glance+(y-profile.eye)*gain
    const fz=back+d*gain
    // Fit the seam independently of its skin weights. Match the two
    // coordinate systems through the entire collar, below the chin.
    const seam=step(y,neck-.139,neck-.022)*(1-step(trunk,.033,.139))
    const fit=Math.max(head,seam)
    p.setXYZ(i,mix(bx,fx,fit),mix(by,fy,fit),mix(bz,fz,fit))
  }
  relaxCoat(geo,pattern,owner)
  geo.setAttribute('pattern',pattern)
  geo.computeVertexNormals()
  for (let i=0;i<p.count;i++) {
    if (pattern.getW(i)===1) geo.attributes.normal.copyAt(i,normal,i)
  }
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  const hips=bone(null,'Hips')
  const coat=bone(hips,'Jacket',0,.32)
  const head=bone(coat,'Head',offset,profile.neck-.32,back)
  const eyes=bone(head,'Gaze',0,profile.glance-profile.neck)
  const joints=[hips,coat,head,eyes]
  if (owner) {
    joints.push(bone(coat,'Book',-.255,-.009,.068),bone(coat,'Watch',.255,-.009,.068))
  }
  skin(mesh,joints,(x,y,z,i)=>{
    if (owner && Math.abs(pattern.getX(i))>.149 && pattern.getY(i)>.48) {
      return [pattern.getX(i)<0?4:5,step(Math.abs(pattern.getX(i)),.149,.285),1]
    }
    const weight=pattern.getW(i)
    if(!weight)return [1,step(pattern.getY(i),.32,.52)]
    if(weight<1)return [2,weight,1]
    return [2]
  })
}

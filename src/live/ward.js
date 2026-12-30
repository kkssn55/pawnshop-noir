import * as T from 'three'

// Heights are calibrated against the walnut surface of this Tripo scan.
// The shop key came from the hook in hd_key_board. A new scan retains
// its own placement until both contact surfaces have been measured.
const walnut='tripo_node_0eae4133-037d-4adc-9e2c-c5d71463319a'
export const onWalnut=counter=>!!counter?.getObjectByName(walnut)
export function keyY(u) {
  // The crown crosses a shallow dip between the drawer and the blotter.
  return -.00293+u*(.00252-.00084*(1-u))
}

// Cast the 2,454 actual triangles once onto the key's own tangent plane.
// The tiny two-channel footprint follows the object's pose, including
// the opening in the bow and each cut of the bit. No extra mesh or pass.
const side=192,span=.222
export function contact(geometry) {
  const {index,attributes:{position:p}}=geometry
  const n=side*side,mask=new Float32Array(n)
  const scale=side/span
  const x=i=>p.getX(i)*scale+side/2-.5
  const y=i=>p.getZ(i)*scale+side/2-.5
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    const ax=x(a),ay=y(a),bx=x(b),by=y(b),cx=x(c),cy=y(c)
    const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx)))
    const r=Math.min(side-1,Math.floor(Math.max(ax,bx,cx)))
    const t=Math.max(0,Math.ceil(Math.min(ay,by,cy)))
    const d=Math.min(side-1,Math.floor(Math.max(ay,by,cy)))
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    if(!area)continue
    for(let v=t;v<=d;v++)for(let u=l;u<=r;u++){
      const s=((u-ax)*(cy-ay)-(v-ay)*(cx-ax))/area
      const h=((v-ay)*(bx-ax)-(u-ax)*(by-ay))/area
      if(s>=0 && h>=0 && s+h<=1)mask[v*side+u]=255
    }
  }
  // Two penumbra widths in the same texture. The unoccupied border
  // around the silhouette is wider than either kernel.
  const temp=new Float32Array(n)
  const blur=(src,dst,r)=>{
    for(let line=0;line<side;line++){
      const start=line*side
      let sum=0
      for(let i=0;i<r;i++)sum+=src[start+i]
      for(let at=0;at<side;at++){
        if(at+r<side)sum+=src[start+at+r]
        if(at>r)sum-=src[start+at-r-1]
        dst[at*side+line]=sum/(2*r+1)
      }
    }
  }
  const map=new Uint8Array(2*n)
  for(const k of [0,1]){
    const radius=k?4:1
    for(let i=0;i<2;i++) {
      blur(mask,temp,radius)
      blur(temp,mask,radius)
    }
    for(let i=0;i<n;i++)map[2*i+k]=Math.round(mask[i])
  }
  const print=new T.DataTexture(map,side,side,T.RGFormat)
  print.minFilter=print.magFilter=T.LinearFilter
  print.needsUpdate=true
  return {print:{value:print},axis:{value:new T.Vector2()}}
}

export function moveKey(key,imprint,u) {
  key.position.set(.334-.272*u,imprint?keyY(u):.021,.489+.364*u)
  const angle=key.rotation.y=.771-.796*u
  if(imprint)imprint.axis.value.set(Math.cos(angle),Math.sin(angle)).divideScalar(span*key.scale.x)
}

// Keep the brass on the original stamping, including the patina
// and scars in the Tripo map. Thin wear lines disappear with distance.
export function burnish(key) {
  const mat=key.material
  const previous=mat.onBeforeCompile,id=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>id+'/night-key'
  mat.emissive.setHex(0x21150c)
  mat.onBeforeCompile=function(shader,r){
    previous.call(this,shader,r)
    shader.vertexShader='varying vec3 ward;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nward=position;')
    shader.fragmentShader='varying vec3 ward;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float rim=length((ward.xz-vec2(-.0012,-.0413))*vec2(1.,1.06));
      float bow=1.-smoothstep(-.029,-.012,ward.z);
      float shaft=(1.-smoothstep(.006,.0079,abs(ward.x)))*smoothstep(-.013,-.007,ward.z)*(1.-smoothstep(.059,.067,ward.z));
      float inset=mix(abs(ward.x-.00071)-.0038,rim-.0243,bow);
      float face=smoothstep(.003,.006,ward.y)*(1.-smoothstep(.014,.018,ward.y));
      float close=1.-smoothstep(.00083,.00213,length(fwidth(ward)));
      float nick=close*face*(bow+shaft);
      float dark=(1.-smoothstep(.00019,.00057,abs(inset)))*nick;
      float edge=(1.-smoothstep(.00012,.00046,abs(inset-.00062)))*nick;
      // Faint directional wear follows the loop into the stem. Filter
      // before sampling: subpixel flecks otherwise crawl during the slide.
      vec2 tool=mix(ward.xz,vec2(rim,ward.z+.63*ward.x),bow)*vec2(381.,58.);
      float resolve=1.-smoothstep(.22,.68,length(fwidth(tool)));
      float grain=sin(6.2831853*tool.x+.31*sin(6.2831853*tool.y))*resolve;
      roughnessFactor=clamp(.241+.41*roughnessFactor+.023*grain+.18*dark,.19,.69);
    `).replace('#include <opaque_fragment>',`
      vec3 sheen=reflect(-normalize(vViewPosition),normal);
      float windowLine=1.-smoothstep(.014,.157,abs(sheen.x+.32*sheen.z+.227));
      float tungsten=1.-smoothstep(.025,.203,abs(sheen.y+.24*sheen.z-.59));
      float fresnel=1.-max(0.,dot(normal,normalize(vViewPosition)));
      vec3 cool=vec3(.093,.173,.213)*windowLine*(.26+.74*smoothstep(-.42,.391,sheen.z));
      vec3 warm=vec3(.57,.362,.154)*tungsten*max(0.,sheen.x);
      outgoingLight=outgoingLight*(.887+.039*grain)+(cool+warm)*(.335+fresnel*.364);
      outgoingLight*=1.-.53*dark;
      outgoingLight+=edge*vec3(.117,.073,.022);
      #include <opaque_fragment>`)
  }
}

// Only the slip lifted from hd_hand_closeup uses this measured base.
// The distinct cash_bundle slot retains its supplied folded bottom.
export function placeCash(cash,calibrated) {
  const slip=cash.isInstancedMesh && cash.name.startsWith('tripo_node_856431a2')
  cash.position.set(-.308,calibrated && slip ? .00408 : .016,.67)
  cash.rotation.y=1.34+Math.PI
}

import * as T from 'three'
import { liftFrom, payment } from './props.js'
import { REVIEW } from '../game/balance.js'
import { painted } from './craft.js'
import { palmHeight } from './pan-fit.js'

const ramp=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp

function paper(scan,dispose) {
  const sheet=payment(scan)
  if(!sheet)return
  const ink=painted(768,448,ctx=>{
    ctx.fillStyle='#e3b367'
    ctx.fillRect(0,0,768,448)
    ctx.strokeStyle=ctx.fillStyle='#562017'
    ctx.lineWidth=2
    for(const m of [24,33])ctx.strokeRect(m,m,768-m*2,448-m*2)
    ctx.textAlign='center'
    ctx.font='bold 56px Georgia,serif'
    ctx.fillText('PAWN  TICKET',384,109)
    for (let i=0;i<6;i++) {
      ctx.fillRect(69,147+29*i,398-(i%3)*26,2)
      for(let j=0;j<49-i*3;j++){
        ctx.fillRect(72+8*j,135+i*29,5+2*Math.cos(683*j),6+5*Math.sin(i+313*j))
      }
    }
    ctx.beginPath()
    ctx.arc(596,252,87,0,Math.PI*2)
    ctx.stroke()
    ctx.font='italic 54px Georgia,serif'
    ctx.fillText('V.  Moretti',247,371)
  })
  const sign={value:0}
  const shade={value:0}
  const m=sheet.material
  m.customProgramCacheKey=()=>'deal-ticket'
  m.onBeforeCompile=shader=>{
    shader.uniforms.ticket={value:ink}
    shader.uniforms.sealed=sign
    shader.uniforms.shade=shade
    shader.vertexShader='varying vec3 offset;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\noffset=position;')
    shader.fragmentShader='uniform float sealed,shade; uniform sampler2D ticket; varying vec3 offset;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec2 uv=vec2(offset.z*2.12+.5,.5+offset.x*3.71);
        float ring=length((uv-vec2(.778,.437))*vec2(1.7,1.));
        float border=1.-smoothstep(.011,.021,abs(ring-.161));
        float crest=1.-smoothstep(.011,.016,abs((abs(uv.x-.778)*2.56+abs(uv.y-.437))-.127));
        vec3 paper=texture2D(ticket,uv).rgb;
        paper=mix(paper,vec3(.411,.009,.008),sealed*max(crest,border));
        vec2 edge=min(uv,1.-uv);
        float warm=smoothstep(.0,.167,min(edge.x,edge.y));
        float stain=.84+.16*cos(27.*uv.x+7.*uv.y);
        float cover=1.-shade*exp(-19.*ring*ring);
        outgoingLight=paper*(.386+.829*warm)*stain*cover;
        #include <opaque_fragment>`)
  }
  sheet.dispose()
  const ticket=new T.Mesh(sheet.geometry,m)
  ticket.name=sheet.name+'_bill'
  ticket.scale.set(.69,.72,.681)
  dispose.push(m,ticket.geometry,ink)
  // Locate the actual surface at the printed ring, including the fold
  // in the scanned paper. Measure once, then reuse in ticket coordinates.
  ticket.updateMatrixWorld(true)
  const mark=new T.Vector3((.437-.5)/3.71,.003,(.778-.5)/2.12)
  const origin=ticket.localToWorld(mark.clone())
  origin.y=.12
  const hit=new T.Raycaster(origin,new T.Vector3(0,-1,0)).intersectObject(ticket)[0]
  if(hit)mark.copy(ticket.worldToLocal(hit.point))
  return {ticket,sign,shade,mark}
}

// Work in the scan's palm frame, with reach measured out from the cuff.
// The knuckles travel around the stamp's vertical axis. Fold the thumb
// against the index from the other direction, keeping the tips clear of
// the seal and preserving the gaps and nail beds of the original mesh.
function grip(p,i,d,s,h) {
  const thumb=ramp(s,.047,.122)*(1-ramp(h,-.031,.023))
  const short=1-ramp(s,-.073,-.021)
  const fore=ramp(s,.07,.097)
  const middle=ramp(s,-.021,.019)*(1-fore)
  // Straighten the last phalanx in the source frame before bending it
  // around the turned wood. The little finger closes a little earlier.
  const q=d-.331*(h-.109)
  const joint=ramp(q,.127,.219)
  const bend=ramp(q,.18,.284)
  const end=ramp(q,.284,.437)
  const back=.011+.051*joint+.049*bend-.073*end+.005*middle-
    (.024*fore+.037*short)*bend+.042*end*short
  const radius=.035+.013*(1-bend)
  const r=radius+.015*Math.tanh(33.*(h-back))
  const angle=(q-.228+.021*short)*11.831
  const x=r*Math.cos(angle),z=r*Math.sin(angle)
  const arc=(q-.225)*12.98
  const thumbR=.036+.014*Math.tanh(-31.*(h+.059))
  const base=.064+.317*(s-.023)
  const crest=(1-ramp(d,.075,.182))
  const height=base-.001*bend-.002*end+.007*crest
  const wrap=ramp(q,.115,.245)
  const palmX=.007+.38*h
  const palmZ=-.069+.211*(d-.055)
  const thumbY=.084+.403*(s-.126)-.021*ramp(q,.265,.363)
  const travel=ramp(q,.131,.229)
  p.setXYZ(i,
    mix(mix(palmX,x,wrap),-thumbR*Math.cos(arc),thumb*travel),
    mix(height,thumbY,thumb*travel),
    mix(mix(palmZ,z,wrap),thumbR*Math.sin(arc),thumb*travel))
}

// The forearm bones remain behind the desk as the grip comes forward.
function hand(scan,shoulder,dispose,rest=false) {
  const part=liftFrom(scan,'856431a2',(x,y,z)=>z<.128 && y+.129*z>.093)
  if(!part)return
  const {geo,mat,name}=part
  const p=geo.attributes.position
  const sleeve=[], palm=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const u=(x+.042)*.581+(y-.339)*.691-(z+.178)*.422
    const section=T.MathUtils.clamp((u+.066)/.616,0,1)
    const side=(x+.042)*.591+(z+.178)*.807
    const above=(y-.339)*.722-(x+.042)*.558+(z+.178)*.408
    palm.push(-u-.331*(above-.109),side,above)
    if(rest){
      // The scan is pinching a slip. Turn those fingertips down to feel
      // the goods, keeping a broad palm and the natural spread of the pads.
      const d=-u-.331*(above-.109)
      const curl=ramp(d,.148,.382)
      const thumb=ramp(side,.044,.143)*(1-ramp(above,-.05,.029))
      const x=.421*(side-.014)+.011*curl
      const h=above+.101*thumb
      const bend=.009+.397*h+.033*(1-curl)+.008*thumb
      p.setXYZ(i,x,bend,-.075+.469*(d-.077)-.012*curl)
      sleeve.push(section,(side-.008)*.492,(above-.014)*.477)
    } else {
      grip(p,i,-u,side,above)
      sleeve.push(section,(above+.018)*.452,(side-.014)*.44)
    }
  }
  if(!rest) {
    // Mirror the dealer's left hand for the opposing grip.
    const tri=geo.index.array
    for (let i=0;i<tri.length;i+=3) [tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]]
  }
  geo.setAttribute('arm',new T.Float32BufferAttribute(sleeve,3))
  geo.setAttribute('palm',new T.Float32BufferAttribute(palm,3))
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  const joint={value:new T.Vector3()}
  mat.normalScale?.setScalar(.34)
  mat.customProgramCacheKey=()=>'inspector'+rest
  mat.onBeforeCompile=shader=>{
    shader.uniforms.joint=joint
    const grip='varying vec3 cuff; varying vec3 handPoint;\n'
    shader.vertexShader=grip+'attribute vec3 arm,palm; uniform vec3 joint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        cuff=arm;
        handPoint=palm;
        float t=arm.x;
        vec3 elbow=vec3(.018,.071,-.081);
        vec3 axis=mix(elbow,joint,t);
        axis.x+=(${rest}?-.078:.029)*sin(3.142*t);
        axis.y+=(${rest}?-.047:.028)*sin(3.142*t);
        vec3 n=normalize(joint-elbow);
        vec3 u=normalize(cross(n,vec3(0.,1.,0.)));
        vec3 v=cross(u,n);
        float fold=1.+.022*sin(45.*t+arm.z*17.+sin(30.*t));
        vec3 jacket=axis+(u*arm.y+v*arm.z)*fold*(1.+t*.329);
        transformed=mix(position,jacket,smoothstep(.0,.192,t));`)
    shader.fragmentShader=grip+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float t=cuff.x;
        float sn=sin(atan(cuff.z,cuff.y+.00001)*20.+.14*sin(21.*t)+1.31*t);
        float stripe=smoothstep(.951-min(.163,fwidth(sn)*.346),.992,sn);
        float silk=.5+.5*cos(37.*t+sin(cuff.y*43.));
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        float key=clamp(.5+cuff.z*8.1,.0,1.);
        vec3 wool=vec3(.007,.006,.006)+(.156+key)*vec3(.031,.019,.012)*(.62+silk);
        wool+=stripe*vec3(.236,.177,.126)*key;
        vec3 face=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        vec3 n=normalize(face*.08+.92*normal);
        vec3 lamp=normalize(vec3(.18,.891,.437));
        float facing=max(0.,dot(n,lamp));
        float edgeLight=pow(max(0.,dot(face,normalize(vec3(-.82,.31,.41)))),2.);
        float glint=pow(max(0.,dot(reflect(-normalize(vViewPosition),n),lamp)),16.);
        wool*=.38+key*.7+.32*abs(face.y);
        wool+=vec3(.29,.177,.054)*edgeLight*.281;
        vec3 linen=vec3(.913,.678,.438)*(.18+.67*key+.42*abs(face.y));
        wool=mix(wool,linen,smoothstep(.007,.015,t)*(1.-smoothstep(.049,.058,t)));
        // Short silver guard hairs pick up the warm desk light. Comb the
        // fibres down each digit in scan space, before it closes on the die.
        float d=handPoint.x, s=handPoint.y;
        float u=s+.071*handPoint.z+.013*sin(12.6*d+7.5*s);
        float hair=sin(u*1337.+2.*sin(172.*d+u*427.));
        float down=sin(7.*d+19.*s+.4*hair);
        float ash=pow(.5+.5*down,2.);
        float comb=.86+.263*hair+.179*sin(u*537.+d*37.);
        float shade=.18+.74*facing+.207*abs(face.y);
        vec3 hide=vec3(.149,.088,.052)*shade*comb*(.546+.633*ash);
        hide+=vec3(.381,.209,.083)*(.51*edge+.42*edgeLight+.387*glint)*comb;
        hide+=vec3(.165,.124,.094)*smoothstep(.31,.448,d)*(.52+.49*facing)*comb;
        float band=abs(d-(${rest}?.299:.345));
        float width=abs(s+.024);
        float ring=(1.-smoothstep(.021,.026,band))*(1.-smoothstep(.023,.034,width));
        float bevel=1.-smoothstep(.001,.004,abs(band-.018));
        float shine=pow(max(0.,dot(n,normalize(vec3(.19,.62,.81)))),8.);
        float bounce=pow(.5+.5*sin(d*283.),6.);
        vec3 gold=vec3(.813,.302,.031)*(.249+.57*facing+.33*bevel+.31*bounce);
        gold+=vec3(1.53,.91,.13)*(glint+shine+.36*edgeLight);
        float jewel=1.-smoothstep(.014,.017,max(band,width));
        vec3 ruby=vec3(.671,.001,.006)*(.169+.633*bounce)+.68*glint;
        hide=mix(hide,mix(gold,ruby,jewel),ring);
        if(!${rest})hide*=.49+.511*smoothstep(-.061,.144,s);
        outgoingLight=mix(hide,wool,smoothstep(.005,.015,t));
        #include <opaque_fragment>`)
  }
  const arm=new T.Mesh(geo,mat)
  arm.name=name+'_cashier'
  arm.frustumCulled=false
  dispose.push(geo,mat)
  return {
    arm,
    place(x,y,z,socket=shoulder) {
      arm.position.set(x,y,z)
      joint.value.copy(socket).sub(arm.position)
    }
  }
}

export function cashier(scene,scan,stamp,room,dispose) {
  const slip=paper(scan,dispose)
  const check=hand(scan,new T.Vector3(-.247,.296,-.943),dispose)
  const rest=hand(scan,new T.Vector3(-.317,.28,-1.069),dispose,true)
  if(!slip || !check || !rest || !stamp)return
  const {ticket,sign,shade,mark}=slip
  stamp.geometry.computeBoundingBox()
  const bottom=stamp.geometry.boundingBox.min.y
  scene.add(ticket,check.arm,rest.arm,stamp)
  const target=new T.Vector3()
  let probed,seat
  const checkJoint=new T.Vector3(), restJoint=new T.Vector3()
  return (state,time,quiet,search,loot,address=0,coat)=>{
    // Stitch both sleeves to the actual moving shoulders. Keep the pads
    // independent so the contact with the velvet or slip remains exact.
    if (coat) {
      coat.localToWorld(checkJoint.set(.154,.068,.022))
      coat.localToWorld(restJoint.set(-.165,.073,.031))
    }
    const review=state.status==='review'
    const filing=state.closing && !review
    const t=review ? state.age : 0
    const reach=review ? (quiet?1:ramp(t,1.863,2.718)) : 0
    const impact=REVIEW-.276
    const down=quiet?1:ramp(t,impact-.197,impact)
    const retract=filing ? (quiet||state.status==='shop'||state.status==='gift'?1:ramp(state.age,0,.418)) : 0
    const wave=quiet?0:Math.sin(time*4.79)*.008
    const x=filing ? -.232 : mix(-.604,-.232,reach)
    const z=filing ? .239 : mix(.091,.239,reach)
    ticket.position.set(x,.003,z)
    ticket.rotation.y=mix(2.411,1.682,filing?1:reach)
    ticket.localToWorld(target.copy(mark))
    target.y-=bottom
    sign.value=Number(filing || t>=impact)
    room.contract.value.set(x,z)
    const pull=filing?1-retract:reach
    const markX=mix(-.213,target.x,pull)
    const markZ=mix(-.85,target.z,pull)
    const height=filing ? target.y+retract*.276 : mix(.206,target.y+(.112+wave)*(1-down),reach)
    stamp.visible=check.arm.visible=pull>.028
    stamp.position.set(markX,height,markZ)
    shade.value=.927*pull/(1+Math.max(0,height-target.y)*21)
    check.place(markX,height+.031,markZ,coat?checkJoint:undefined)
    // Reach between the links. Measure the pads once for each settled
    // load, then let the paw make contact and lift before sealing the deal.
    const dip=quiet?0:ramp(t,.724,1.116)-ramp(t,1.266,1.54)
    const edge=quiet?0:Math.sin(t*10.14)*.009
    const xTouch=.297,zTouch=-.111
    const key=review ? loot.contents+'/'+state.cover : null
    if(!review)probed=null
    if(dip>0 && probed!==key){
      rest.place(xTouch,0,zTouch)
      const contact=palmHeight(rest.arm,loot.rack,loot.cover,xTouch,zTouch)
      seat=(contact??loot.top)-loot.top+.00032
      probed=key
    }
    const reachY=loot.top+mix(.053+edge,seat??0,dip)
    const palm=mix(-.003+Math.max(0,wave)*.143,reachY,search)
    rest.arm.visible=address<.46
    const restX=mix(-.16-.261*pull,mix(.281,xTouch,dip),search)
    const restZ=mix(-.381-.101*pull,mix(-.151,zTouch,dip),search)
    rest.place(restX,palm+.065*Math.sin(search*Math.PI)-.44*address,restZ-.74*address,coat?restJoint:undefined)
    room.hand.value.set(restX,restZ-.74*address,search)
    loot.paw.value.set(restX-.007,rest.arm.position.y+.017,restZ+.063,search*(.43+.57*dip))
    room.plunge.value=pull
  }
}

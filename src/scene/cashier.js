import * as T from 'three'
import { liftFrom, payment } from './props.js'
import { REVIEW } from '../game/balance.js'
import { painted } from './craft.js'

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

// Reuse the cashier's sleeve, fingertips and wrist from the Tripo receipt
// close-up. Positions behind the cuff blend into a curved sleeve. Shoulders
// stay behind the counter while the actual grip can travel to the paper.
function hand(scan,shoulder,dispose,rest=false) {
  const part=liftFrom(scan,'856431a2',(x,y,z)=>z<.128 && y+.129*z>.093)
  if(!part)return
  const {geo,mat,name}=part
  const p=geo.attributes.position
  const sleeve=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const u=(x+.042)*.581+(y-.339)*.691-(z+.178)*.422
    const section=T.MathUtils.clamp((u+.066)/.616,0,1)
    const side=(x+.042)*.591+(z+.178)*.807
    const above=(y-.339)*.722-(x+.042)*.558+(z+.178)*.408
    // The fingers curl around the handle instead of clipping the paper.
    const palm=1-ramp(section,.018,.16)
    const dx=(x+.176)*.356
    const dy=(y-.063)*.357
    const dz=(z-.033)*.382
    const pinch=ramp(.276-y,.0,.2)*palm
    // Pull the lower tips inward around the far side of the knob.
    // Flatten the relaxed hand only. Its fingertips rest on the cloth.
    if(rest){
      const curl=ramp(-u,.057,.26)
      p.setXYZ(i,dx+.018*curl,(dy-.009)*(1-.838*curl),dz+.049*pinch)
    }else {
      const curl=pinch*ramp(z,-.125,-.003)
      const contact=pinch*(1-ramp(Math.abs(dx),.061,.085))
      p.setXYZ(i,dx*(1-.376*pinch)+.007*curl,
        dy+.013*contact-.003*pinch,dz+.023*pinch-.011*curl*curl)
    }
    sleeve.push(section,side*.433,above*.397)
  }
  geo.setAttribute('arm',new T.Float32BufferAttribute(sleeve,3))
  geo.computeVertexNormals()
  const joint={value:new T.Vector3()}
  mat.customProgramCacheKey=()=>'inspector'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.joint=joint
    shader.vertexShader='attribute vec3 arm; uniform vec3 joint; varying vec3 cuff;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        cuff=arm;
        float t=arm.x;
        vec3 elbow=vec3(.034,.084,-.062);
        vec3 axis=mix(elbow,joint,t);
        axis.x+=.027*sin(3.142*t);
        axis.y+=.028*sin(3.142*t);
        vec3 n=normalize(joint-elbow);
        vec3 u=normalize(cross(n,vec3(0.,1.,0.)));
        vec3 v=cross(u,n);
        float fold=1.+.031*sin(69.*t+arm.z*13.);
        vec3 jacket=axis+(u*arm.y+v*arm.z)*fold*(1.+t*.329);
        transformed=mix(position,jacket,smoothstep(.0,.192,t));`)
    shader.fragmentShader='varying vec3 cuff;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float t=cuff.x;
        float sn=sin(atan(cuff.z,cuff.y+.00001)*21.+.17*sin(23.*t)+2.*t);
        float stripe=smoothstep(.944-min(.241,fwidth(sn)*.46),.987,sn);
        float silk=.5+.5*cos(47.*t+sin(cuff.y*43.));
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        float key=clamp(.5+cuff.z*8.1,.0,1.);
        vec3 wool=vec3(.013,.009,.009)+(.246+key)*vec3(.042,.029,.021)*(.56+silk);
        wool+=stripe*vec3(.294,.186,.114)*key;
        vec3 face=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        vec3 n=normalize(face*.273+.727*normal);
        vec3 lamp=normalize(vec3(.18,.891,.437));
        float facing=max(0.,dot(n,lamp));
        float edgeLight=pow(max(0.,dot(face,normalize(vec3(-.82,.31,.41)))),2.);
        float glint=pow(max(0.,dot(reflect(-normalize(vViewPosition),n),lamp)),16.);
        wool*=.38+key*.7+.32*abs(face.y);
        wool+=vec3(.37,.217,.054)*edgeLight*.436;
        vec3 linen=vec3(.913,.678,.438)*(.18+.67*key+.42*abs(face.y));
        wool=mix(wool,linen,smoothstep(.024,.033,t)*(1.-smoothstep(.047,.061,t)));
        float foldShade=.28+.57*facing+.23*max(0.,face.y)+.43*diffuseColor.r;
        vec3 hide=vec3(.351,.083,.026)*(.121+1.188*facing)*foldShade;
        hide+=vec3(.173,.058,.023)*edge+.171*min(outgoingLight,vec3(.377));
        hide+=vec3(.92,.569,.183)*(glint+.42*edgeLight);
        outgoingLight=mix(hide,wool,smoothstep(.02,.04,t));
        #include <opaque_fragment>`)
  }
  const arm=new T.Mesh(geo,mat)
  arm.name=name+'_cashier'
  arm.frustumCulled=false
  dispose.push(geo,mat)
  return {
    arm,
    place(x,y,z) {
      arm.position.set(x,y,z)
      joint.value.copy(shoulder).sub(arm.position)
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
  return (state,time,quiet)=>{
    const review=state.status==='review'
    const filing=state.closing && !review
    const t=review ? state.age : 0
    const reach=review ? (quiet?.956:ramp(t,0,.734)) : 0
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
    check.place(markX,height+.031,markZ)
    rest.place(-.16-.257*pull-.154*retract,.005+Math.max(0,wave)*.143,-.381-.101*pull)
    room.plunge.value=pull
  }
}

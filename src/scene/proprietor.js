import * as T from 'three'
import { cloth, guard } from './bespoke.js'
import { groom } from './groom.js'

// The supplied proprietor, including his spectacles, whiskers, coat and
// loupe, is one welded Tripo print. Work in its measured bind coordinates.
// The loupe stays on the jacket. Only his head can give away the next turn.
const step=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp
const expression=new WeakMap()

export function ownerFace(boss) {
  return expression.get(boss?.children[0]?.children[0]?.material)
}

function tailor(geometry) {
  const {position:p,skinIndex:joints}=geometry.attributes
  const original=new T.BufferAttribute(new Float32Array(p.count*4),4)
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const a=Math.abs(x)
    const head=joints.getX(i)===1 ? step(y,.389,.421) : 0
    original.setXYZW(i,x,y,z,head)
    // Roll the shoulders up towards the collar and shape a full sleeve
    // round each of the raw upper arms. Bring the lapels to the front.
    const shoulder=step(y,.081,.288)*(1-step(y,.369,.423))
    const grip=step(-x,.129,.188)*step(z,.089,.177)
    const breast=1-step(a,.084,.193)
    const sleeve=step(a,.144,.215)*(1-grip)
    const tail=1-step(z,-.182,-.079)
    const arm=1-step(y,.138,.283)
    const fold=Math.sin(132*y+x*36+Math.cos(37*z))*.0039
    const wide=x*(1+(.399+.092*breast)*shoulder*(1-grip))+sleeve*fold
    const lift=.165*step(y,.059,.375)+.069*(1-breast)*shoulder*(1-grip)
    const bx=mix(wide,x-.071,step(y,.262,.363)*grip)
    const by=y+lift*(1-grip)-.115*grip-.184*tail-.079*arm*sleeve
    const bz=z+.037*shoulder+.056*breast*shoulder+.027*sleeve-.142*arm*sleeve+.009*grip
    // The original eyes are wide, with one round lens in front of each.
    // Tuck the eyes below a low brow. Keep the two wire rims circular.
    const brim=step(y-.204*z,.645,.692)*step(Math.hypot(x,z),.294,.326)
    const felt=Math.max(brim,step(y-.098*z,.679,.758))
    const ear=step(a,.174,.26)*step(y,.8,.882)
    const crown=step(y,.817,.984)
    const fore=step(z,.101,.219)
    const jaw=(1-step(y,.429,.534))*fore
    const beard=(1-step(a,.051,.127))*jaw
    const brow=step(y,.603,.662)*(1-step(y,.703,.734))*fore
    const lip=(1-step(a,.033,.098))*step(y,.419,.509)*(1-step(y,.554,.606))*fore
    const nose=(1-step(a,.016,.043))*(1-step(Math.abs(y-.55),.005,.02))*fore
    const pinch=Math.exp(-(((a-.106)/.053)**2+((z-.11)/.094)**2))*crown
    const lens=(1-step(Math.hypot((a-.126)*.89,y-.604),.108,.149))*step(z,.193,.253)
    const rim=lens*step(Math.hypot(a-.126,y-.604),.047,.069)
    const pad=fore*Math.exp(-(((a-.041)/.037)**2+((y-.515)/.027)**2))
    const width=.419+.089*felt-.106*jaw-.113*ear-.043*crown
    const dx=mix(x*width-.033*Math.sign(x)*step(a,.268,.316)*(1.-felt),.052*Math.sign(x)+.359*(x-.126*Math.sign(x)),.891*lens*step(a,.009,.039))
    const face=.559+.641*(y-.407)+.009*step(y,.529,.6)
    const hat=.765+.337*(y-.713-.21*z)+.064*x+.076*step(-z,.1,.34)*.16+
      .048*step(y,.74,.972)-.017*pinch-.016*ear
    const height=mix(face+.003*jaw-.015*beard+.003*brow,hat,felt)
    const dy=mix(height,.687+(y-.604)*.391,lens)
    const depth=z*(.522+.09*felt)+.033*lip+.024*nose+.018*brow+.014*beard-
      .023*pinch-.037*ear+.022*pad-.06*step(a,.269,.346)*(1-felt)
    const dz=mix(depth,.186-.088*a+(z-.281)*.35,rim)
    p.setXYZ(i,mix(bx,dx,head),mix(by,dy,head),mix(bz,dz,head))
  }
  p.needsUpdate=true
  geometry.setAttribute('pattern',original)
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

// Transfer the fur comb and suit pattern into this cat's separate face
// and collar coordinates. Light the thin brass rims in the turning head's
// view vector. The dark brown marks printed on the source map distinguish
// the two circular wires from the flesh beneath them.
const suit=`
  varying vec3 cut;
  varying vec3 uncut;
  varying vec4 source;
  uniform vec2 delivery;
  uniform vec2 glance;
`

export function dressOwner(boss) {
  const body=boss?.children[0]?.children[0]
  if (!body?.name.startsWith('tripo_node_9853e587') || body.userData.tailored) return
  body.userData.tailored=true
  tailor(body.geometry)
  const jacket=body.getObjectByName('Jacket')
  const head=body.getObjectByName('Head')
  head.position.set(0,.535,.021)
  jacket.removeFromParent()
  jacket.updateMatrixWorld(true)
  body.skeleton.calculateInverses()
  body.add(jacket)
  const m=body.material
  const speech=new T.Vector2(), eyes=new T.Vector2()
  expression.set(m,{speech,eyes})
  groom(body,head,speech,true)
  m.customProgramCacheKey=()=>'pawnbroker'
  m.onBeforeCompile=shader=>{
    shader.uniforms.delivery={value:speech}
    shader.uniforms.glance={value:eyes}
    shader.vertexShader=suit+'attribute vec4 pattern;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      source=pattern;
      uncut=pattern.xyz;
      vec3 muzzle=vec3(position.x-.032+.008*(1.-smoothstep(.642,.696,position.y)),
        .658+.945*(position.y-.654)+.021*smoothstep(.651,.683,position.y),position.z);
      vec3 jacket=vec3(.737*position.x-.047,.575+.641*(position.y-.574),position.z);
      cut=mix(jacket,muzzle,pattern.w);
      float jaw=(1.-smoothstep(.608,.636,position.y))*smoothstep(.551,.588,position.y);
      transformed.y-=jaw*.008*delivery.x*smoothstep(.123,.179,position.z);`)
    shader.fragmentShader=suit+cloth+guard+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=normalize(vViewPosition);
      float a=abs(source.x);
      float key=max(.0,dot(normal,normalize(vec3(-.56,.47,.437))));
      float edge=pow(1.-clamp(dot(normal,ray),0.,1.),2.);
      float shine=pow(max(0.,dot(reflect(-ray,normal),normalize(vec3(-.576,.49,.627)))),26.);
      float spec=pow(max(0.,dot(reflect(-ray,normal),normalize(vec3(.46,.741,.278)))),46.);
      float threads=weave(floor((source.xy+.16*source.z)*1036.));
      vec3 lit=outgoingLight;
      if(source.w>.5){
        float hood=max(smoothstep(.672,.711,source.y-.1*source.z),
          smoothstep(.638,.668,source.y-.204*source.z)*smoothstep(.278,.31,length(source.xz)));
        float ear=smoothstep(.225,.273,a)*smoothstep(.816,.84,source.y);
        float rim=smoothstep(.018,.177,source.z);
        vec3 hair=tabby(lit,normal,ray);
        vec2 at=vec2(abs(cut.x+.032)-.041,cut.y-.709);
        float lid=at.y-.206*at.x;
        float pupil=exp(-length(vec2((at.x-.003)*166.,lid*269.)))*rim;
        hair+=vec3(.89,.401,.098)*pupil*(1.-delivery.y);
        float grey=smoothstep(.426,.482,source.y)*(1.-smoothstep(.54,.637,source.y))*(.073+.219*key+.12*edge);
        hair+=vec3(.173,.158,.139)*grey*(.57+.718*threads);
        hair+=vec3(.123,.067,.031)*edge*(.12+.153*key);
        vec2 e=vec2(a-.123,source.y-.597);
        float lens=length(e);
        float rimMask=max(smoothstep(.054,.076,lens),1.-smoothstep(.02,.066,a));
        float frame=(1.-smoothstep(.038,.176,diffuseColor.g))*rimMask;
        frame*=smoothstep(.472,.51,source.y)*(1.-smoothstep(.69,.703,source.y));
        float glint=.047+.353*key+3.56*shine+1.93*spec+.39*edge;
        vec3 gold=vec3(.208,.086,.022)*glint;
        hair=mix(hair,gold,frame);
        float glass=1.-smoothstep(.051,.088,lens);
        hair+=vec3(.004,.007,.009)*glass*rim*(.33+key+.57*cos(99.*source.y));
        float rise=source.y-.163*source.z;
        float satin=smoothstep(.773,.78,rise)*(1.-smoothstep(.857,.861,rise));
        float roll=sin(236.*source.y+16.*source.z);
        vec3 felt=vec3(.016,.015,.018)*(.28+.92*key+.617*edge)*(.641+.41*threads);
        felt+=vec3(.14,.055,.019)*edge*.29+vec3(.029,.013,.007)*satin*(.374+key+.168*roll);
        felt+=vec3(.057,.053,.113)*edge*smoothstep(.13,.27,-source.x);
        outgoingLight=mix(hair,felt,hood*(1.-.93*ear));
      }else{
        vec3 tuxedo=tux(lit,normal,ray);
        float vest=smoothstep(.254,.32,cut.y)*(1.-smoothstep(.04,.061,abs(cut.x+.047)))*
          smoothstep(.059,.133,cut.z)*(1.-smoothstep(.371,.511,cut.y));
        tuxedo*=mix(vec3(1.,.908,.824),vec3(2.77,.697,.532),vest);
        tuxedo+=vec3(.257,.046,.022)*edge*.104;
        float glass=smoothstep(.152,.207,-source.x)*smoothstep(.084,.136,source.z);
        outgoingLight=mix(tuxedo,.179*lit+vec3(.351,.163,.034)*shine,glass);
      }
      #include <opaque_fragment>`)
  }
  m.needsUpdate=true
}

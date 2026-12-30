import {painted} from '../scene/craft.js'

// These markings use the local position and axes of the original scans.
// Never project a calibration on an unrelated replacement in the same slot.
const rotary = 'tripo_node_be72e0fd-4dae-474b-900a-25878ecefa4f'
const vault = 'tripo_node_4014eb45-22a6-4686-863f-b531fd47bb0c'
function outline(c,x,y,r,w,dye,fill) {
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  if(fill) { c.fillStyle=fill; c.fill() }
  c.lineWidth=w
  c.strokeStyle=dye
  c.stroke()
}

function exchange() {
  return painted(1024,1024,c=>{
    c.translate(512,512)
    c.scale(2560,-2560)
    // The dial holes are unevenly spaced on the Tripo telephone.
    const holes=[[.052,.104],[-.013,.115],[-.066,.092],[-.108,.048],[-.123,-.006],
      [-.103,-.062],[-.068,-.107],[-.004,-.12],[.052,-.115]]
    const brass='#d1a064', ebony='#1b1710',ivory='#d1b48a'
    c.textAlign='center'
    c.textBaseline='middle'
    holes.forEach(([x,y],i)=>{
      outline(c,x,y,.023,.0012,brass,ivory)
      outline(c,x,y,.021,.00074,ebony)
      c.save()
      c.translate(x,y)
      c.scale(1/2560,-1/2560)
      c.fillStyle=ebony
      c.font='bold 65px serif'
      c.fillText(String(i+1),0,3)
      c.restore()
    })
    c.translate(.012,-.017)
    outline(c,0,0,.061,.0018,brass,ebony)
    outline(c,0,0,.057,.0007,ivory)
    outline(c,0,0,.051,.0016,brass,ivory)
    outline(c,0,0,.048,.0007,ebony)
    c.scale(1/2560,-1/2560)
    c.fillStyle=ebony
    c.fillRect(-82,-32,164,3)
    c.fillRect(-82,32,164,3)
    c.font='bold 28px serif'
    c.fillText('PAWN',0,-57)
    c.font='bold 45px serif'
    c.fillText('09 · 15',0,4)
    c.font='bold 21px serif'
    c.fillText('CENTRAL',0,60)
  })
}

function scale() {
  return painted(1024,1024,c=>{
    c.translate(512,512)
    const old='#ffd796',gold='#c38443'
    for(const [radius,width] of [[331,3],[338,1],[393,1],[461,3],[468,1]]) {
      outline(c,0,0,radius,width,gold)
    }
    c.font='bold 38px serif'
    c.textAlign='center'
    c.textBaseline='middle'
    for(let i=0;i<100;i++) {
      const major=i%5===0
      c.fillStyle=major?old:gold
      c.fillRect(-1.8,-387,major?4:2.75,major?37:19)
      if(major) c.fillText(String(i),0,-426)
      c.rotate(Math.PI/50)
    }
    c.setTransform(1,0,0,1,512,512)
    // The centre of the same die projects only onto the front boss.
    // A small compass rose cut into dark enamel.
    outline(c,0,0,178,8,old,'#261909')
    outline(c,0,0,164,6,gold,'#0f1719')
    outline(c,0,0,141,3,old)
    for(let i=0;i<8;i++) {
      const length=i%2?91:136
      c.fillStyle=i%2?gold:old
      c.beginPath()
      c.moveTo(0,-length);c.lineTo(32,-32);c.lineTo(0,0)
      c.fill()
      c.rotate(Math.PI/4)
    }
    outline(c,0,0,25,5,old,'#684925')
  })
}

const telephone=`
  vec2 j=vec2(dot(local,vec3(.99933,.01925,.0312)),dot(local.yz,vec2(.85107,-.52506)))-vec2(.02737,.19176);
  float axis=dot(local,vec3(-.03666,.5247,.8505));
  vec4 enamelMark=texture2D(die,j/.4+.5);
  float bore=smoothstep(.268,.279,axis)*(1.-smoothstep(.304,.318,axis));
  float plate=smoothstep(.319,.33,axis);
  float centre=1.-smoothstep(.061,.063,length(j-vec2(.012,-.017)));
  float inlay=mix(bore,plate,centre)*enamelMark.a;
  float metal=smoothstep(.32,.34,axis)*(1.-smoothstep(.139,.188,length(j)));
  vec3 bronze=vec3(.161,.084,.028);
  outgoingLight=mix(outgoingLight,bronze+outgoingLight*.716,metal*.62);
  vec3 type=vec3(.004,.002,.001)+enamelMark.rgb*(.306+.317*plate+.163*normal.y);
  outgoingLight=mix(outgoingLight,type+.036*outgoingLight,min(1.,inlay*1.09));`

const safe=`
  vec2 delta=local.xy-vec2(-.031,.551);
  float dist=length(delta);
  float back=smoothstep(.355,.369,local.z)*(1.-smoothstep(.371,.377,local.z));
  vec4 etch=texture2D(die,delta/.558+.5);
  vec3 reflected=reflect(-normalize(vViewPosition),normal);
  vec2 grainCoord=vec2(dist*1707.,local.y*475.);
  float grain=fract(41.337*fract(dot(floor(grainCoord),vec2(.06711056,.00583715))));
  // Restrict the turned finish to the casting in front of the fixed
  // chapter ring. Sample the large warm lamp and the narrow blue window
  // on opposite sides of the real, normal-mapped bronze.
  float casting=smoothstep(.373,.389,local.z)*(1.-smoothstep(.249,.269,dist));
  vec3 viewEdge=normalize(vViewPosition);
  float contour=1.-clamp(dot(viewEdge,normal),0.,1.);
  float softbox=smoothstep(.44,.92,reflected.y+.23*reflected.z);
  float jamb=1.-smoothstep(.061,.225,abs(reflected.x+.56+reflected.y*.135));
  float wire=1.-smoothstep(.011,.043,abs(reflected.x+.528+reflected.y*.135));
  float streetGlow=(jamb-.37*wire)*smoothstep(.014,.59,reflected.z);
  vec3 warmGlow=vec3(.28,.166,.081)*softbox;
  vec3 streetColour=vec3(.11,.166,.183)*streetGlow;
  float bodyLuma=dot(outgoingLight,vec3(.26,.67,.07));
  vec3 tinted=vec3(1.32,.85,.46)*bodyLuma;
  vec3 swivel=mix(tinted,outgoingLight,.36)*(.88+.09*normal.y);
  float turned=1.+.26*(grain-.5)*(1.-smoothstep(.83,2.8,fwidth(dist)*1707.));
  vec3 glimmer=warmGlow+streetColour+vec3(.066,.044,.017)*contour;
  float cavities=.54+.46*smoothstep(.004,.12,bodyLuma);
  outgoingLight=mix(outgoingLight,(.81*swivel+.897*glimmer*cavities)*turned,casting);

  // The knob is centred on the measured boss, above the four-o'clock pull.
  vec2 centre=delta-vec2(.003,.008);
  vec4 inset=texture2D(die,centre/.154+.5);
  float cap=1.-smoothstep(.028,.030,length(centre));
  float badge=cap*smoothstep(.459,.471,local.z)*inset.a;
  outgoingLight=mix(outgoingLight,inset.rgb*(.229+.062*normal.y)+.126*outgoingLight,badge);
  float plateMark=1.-smoothstep(.002,.0035,abs(dist-.078));
  float seam=1.-smoothstep(.0006,.002,abs(dist-.082));
  float fillet=1.-smoothstep(.0003,.0016,abs(dist-.135));
  outgoingLight*=1.+casting*(.27*seam-.38*plateMark-.18*fillet);
  float patina=fract(41.337*fract(dot(floor(local.xy*917.),vec2(.06711056,.00583715))))-.5;
  float field=1.-smoothstep(.37,.39,local.z);
  float finish=1.-smoothstep(.98,2.8,length(fwidth(local.xy*917.)));
  outgoingLight+=field*vec3(.006,.013,.018)*(.72+.39*normal.y+.32*delta.y+patina*finish*.31)*.374;
  outgoingLight+=etch.rgb*etch.a*back*smoothstep(.14,.163,dist)*(.126+.19*smoothstep(-.26,.19,delta.y));`

export function detailHardware(nodes) {
  for(const key of ['telephone','safe']){
    const isPhone=key==='telephone'
    nodes[key]?.traverse(o=>{
      if(!o.isMesh||o.name!==(isPhone?rotary:vault))return
      const m=o.material
      if(!m.isMeshStandardMaterial||m.die)return
      const ink=m.die=isPhone?exchange():scale()
      const paint=m.onBeforeCompile,id=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>id+'/brass'
      m.onBeforeCompile=function(s,r) {
        paint.call(this,s,r)
        // The counter's lighting already provides this varying. The same
        // scan in the collection has no scenery shader to provide it.
        if (!s.vertexShader.includes('varying vec3 local;')) {
          s.vertexShader='varying vec3 local;\n'+s.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\nlocal=position;')
          s.fragmentShader='varying vec3 local;\n'+s.fragmentShader
        }
        s.uniforms.die={value:ink}
        s.fragmentShader='uniform sampler2D die;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',isPhone ?
          '#include <roughnessmap_fragment>' :
          '#include <roughnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.423*smoothstep(.37,.39,local.z));'
        ).replace('#include <opaque_fragment>',
          (isPhone?telephone:safe)+'\n#include <opaque_fragment>')
      }
      m.needsUpdate=true
    })
  }
}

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
  float fall=1.-smoothstep(.16,.32,dist);
  float gold=smoothstep(.379,.419,local.z)*smoothstep(.076,.25,diffuseColor.r);
  float turn=1.-smoothstep(.0,.4,abs(dot(normal,normalize(vViewPosition))));
  vec3 reflected=reflect(-normalize(vViewPosition),normal);
  float polish=smoothstep(.38,.98,reflected.x)*.68+.8*smoothstep(.54,1.,reflected.y);
  vec3 walnut=vec3(.099,.047,.018)*max(.24,.526+.311*normal.y+.801*polish);
  vec3 edgeColor=mix(vec3(.053,.158,.199),vec3(.634,.335,.116),smoothstep(-.65,.63,normal.x));
  vec2 grainCoord=vec2(dist*1707.,local.y*475.);
  float grain=fract(41.337*fract(dot(floor(grainCoord),vec2(.06711056,.00583715))));
  float brush=1.+.29*(grain-.5)*(1.-smoothstep(.89,4.42,fwidth(dist)*1707.));
  vec3 oldBrass=walnut*brush+.216*turn*edgeColor+outgoingLight*vec3(.412,.459,.578);
  outgoingLight=mix(outgoingLight,oldBrass,gold);
  outgoingLight+=back*(.62+fall)*vec3(.007,.012,.014);
  outgoingLight+=etch.rgb*etch.a*back*(.093+.19*smoothstep(-.26,.19,delta.y));`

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

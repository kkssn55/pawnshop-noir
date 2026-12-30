import { painted } from '../scene/craft.js'

// Printed on the enamel between the barrel and the raised Roman numerals,
// below the cast hands of d7acdb17. The clockwork is stopped at the crime.
function engineTurn() {
  return painted(1024,1024,ctx=>{
    ctx.translate(512,512)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const draw=(colour,width)=>{
      ctx.fillStyle=ctx.strokeStyle=colour
      ctx.lineWidth=width
    }
    const circle=r=>{
      ctx.beginPath()
      ctx.arc(0,0,r,0,Math.PI*2)
      ctx.stroke()
    }
    draw('#000',1)
    ctx.fillRect(-512,-512,1024,1024)
    // Guilloché performed once on the imprint, so the real texture
    // sampler filters the cuts when the clock is tilted in the hand.
    ctx.save()
    draw('#004a00',3.75)
    for(let j=0;j<108;j++){
      ctx.beginPath()
      ctx.ellipse(0,-241,88,154,Math.PI*.097,0,Math.PI*2)
      ctx.stroke()
      ctx.rotate(Math.PI/54)
    }
    ctx.restore()
    draw('#009b00',3)
    circle(405)
    circle(420)
    circle(109)
    draw('#009400',6)
    circle(458)
    for(let i=0;i<60;i++){
      ctx.fillRect(-2,424,4,i%5===0?28:12)
      ctx.rotate(Math.PI/30)
    }
    draw('#000',1)
    ctx.fillRect(-172,-279,344,120)
    ctx.fillRect(-126,189,252,84)
    draw('#f00',3)
    ctx.font='bold 59px serif'
    const word='GENÈVE'
    for(const [i,c] of [...word].entries())ctx.fillText(c,54*(i-2.5),-215)
    ctx.font='bold 36px serif'
    ctx.fillText('S W I S S',0,229)
    for(const side of [-1,1]){
      ctx.save()
      ctx.scale(side,1)
      ctx.stroke(new Path2D('M13 -273 H98 L143 -287 M12 -165 L33 -174 H122 M106 228 H153 L176 244'))
      ctx.restore()
    }
    draw('#00dd00',7)
    ctx.stroke(new Path2D('M-9 -276 L0 -286 L9 -276 L0 -266 Z M-7 -165 L0 -172 L7 -165 L0 -158 Z'))
  },false)
}

export function signWatch(m) {
  const imprint=m.print=engineTurn()
  m.customProgramCacheKey=()=> 'enamel-43'
  m.onBeforeCompile=s=>{
    s.uniforms.guilloche={value:imprint}
    s.vertexShader='varying vec3 dial;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        // Physical pinion fitted in the scan's ZXY frame.
        dial=mat3(.8943772,.1706711,-.4134742, -.0918963,.9747387,.2035672,
                  .4377723,-.1440691,.887468)*position-vec3(-.1177,.37805,.1945);
      `)
    s.fragmentShader='uniform sampler2D guilloche; varying vec3 dial;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 stamp=texture2D(guilloche,dial.xy/.386+.5).rg;
        float enamel=1.-smoothstep(.0035,.007,abs(dial.z));
        enamel*=1.-smoothstep(.173,.188,length(dial.xy));
        // Original wear and the colour variation in the porcelain stay.
        diffuseColor.rgb*=vec3(1.)-enamel*(stamp.r*.933+stamp.g*vec3(.214,.271,.339));
      `)
  }
}

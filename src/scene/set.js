import * as T from 'three'
import { masonry, pavement, streetCoordinates } from './masonry.js'
import dressing from '../dressing.json'
import salon from '../salon.json'
import { loadModel } from './models.js'
import { painted } from './craft.js'
import { Lens } from './photography.js'
import { windowLight, counterLight } from './glass.js'

const PI = Math.PI
const point = (...xyz) => new T.Vector3(...xyz)
const slots = Object.keys(dressing)
const required = ['counter', 'desk_lamp', 'window_rain', 'wall_panel', 'door']
const full = v => typeof v === 'number' ? [v,v,v] : v
const quarter = PI/2

// Per-scan work is applied to the exported PBR material, preserving UVs,
// metal/roughness, normal maps and Apple's RGBA upload path. The coordinates
// below are in the artist's unscaled, Y-up Tripo object space.
function receipt(paid) {
  // Die-stamped type on the existing Tripo paper. No extra quad or prop.
  return painted(384,384,ctx => {
    ctx.fillStyle = '#f9efda'
    ctx.fillRect(0,0,384,384)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#7c3d1e'
    ctx.strokeRect(21,19,342,346)
    ctx.strokeRect(26,25,332,335)
    ctx.fillStyle = '#311510'
    ctx.textAlign = 'center'
    // Use the die's serial and diamond so both localizations read alike.
    ctx.lineWidth=2
    for (const radius of [15,21]) {
      ctx.save()
      ctx.translate(194,111)
      ctx.scale(.81,1)
      ctx.rotate(Math.PI/4)
      ctx.strokeRect(-radius,-radius,radius*2,radius*2)
      ctx.restore()
    }
    ctx.font = 'bold 13px Georgia'
    ctx.fillText('Nº  0045',293,129)
    for (const x of [43,339]) {
      ctx.strokeRect(x-6,52,13,10)
      ctx.strokeRect(x-6,334,13,10)
    }
    ctx.font = 'bold 54px Georgia'
    ctx.fillText('$1,500',191,235)
    for (const y of [147,158,169,255,303,315,327]) ctx.fillRect(60,y,264,2)
    ctx.translate(295,279)
    ctx.rotate(-.23)
    ctx.lineWidth=8
    ctx.strokeStyle=paid ? '#078970' : '#ac180e'
    ctx.beginPath()
    ctx.arc(0,0,53,0,Math.PI*2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-27,paid ? 5 : -22)
    ctx.lineTo(-6,paid ? 21 : 0)
    ctx.lineTo(34,paid ? -22 : 22)
    if (!paid) { ctx.moveTo(-25,22); ctx.lineTo(26,-23) }
    ctx.stroke()
  })
}

// Painted lettering is projected onto the inside of the original wet glass.
// Draw the bent neon strokes once, then read them backwards from the counter.
function typeOnGlass() {
  return painted(640, 240, ctx => {
    ctx.fillStyle = '#241318'
    ctx.fillRect(0,0,640,240)
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = '#92443b'
    ctx.lineWidth = 6
    ctx.strokeRect(7,7,626,226)
    ctx.beginPath()
    ctx.moveTo(58,188)
    ctx.lineTo(58,53)
    ctx.lineTo(109,53)
    ctx.bezierCurveTo(167,53,167,128,109,128)
    ctx.lineTo(58,128)
    ctx.moveTo(167,188)
    ctx.lineTo(218,53)
    ctx.lineTo(269,188)
    ctx.moveTo(187,140)
    ctx.lineTo(249,140)
    ctx.moveTo(278,53)
    ctx.lineTo(314,188)
    ctx.lineTo(360,67)
    ctx.lineTo(405,188)
    ctx.lineTo(442,53)
    ctx.moveTo(477,188)
    ctx.lineTo(477,53)
    ctx.lineTo(582,188)
    ctx.lineTo(582,53)
    ctx.lineWidth = 14
    ctx.shadowColor = ctx.strokeStyle = '#ff3214'
    ctx.shadowBlur = 37
    ctx.stroke()
    ctx.shadowBlur = 13
    ctx.stroke()
    ctx.strokeStyle = '#ffdec0'
    ctx.lineWidth = 8
    ctx.stroke()
  })
}

// The smaller, hand-bent tube seen through the rainy back window.
// Keep the glass clear around the word so window lights show between
// the letters even in the wide shot.
function jewellersSign() {
  return painted(640,240,ctx=>{
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,640,240)
    ctx.lineCap=ctx.lineJoin='round'
    ctx.beginPath()
    ctx.moveTo(84,188)
    ctx.bezierCurveTo(106,132,109,46,138,63)
    ctx.bezierCurveTo(156,77,69,116,47,79)
    ctx.bezierCurveTo(18,25,226,-17,211,75)
    ctx.bezierCurveTo(204,124,97,156,128,118)
    ctx.moveTo(285,86)
    ctx.bezierCurveTo(254,51,178,164,217,174)
    ctx.bezierCurveTo(240,180,269,131,289,95)
    ctx.bezierCurveTo(258,186,282,196,324,126)
    ctx.bezierCurveTo(346,79,315,53,316,108)
    ctx.bezierCurveTo(323,229,366,157,385,106)
    ctx.bezierCurveTo(350,250,461,119,431,83)
    ctx.bezierCurveTo(416,69,413,126,463,107)
    ctx.lineTo(448,169)
    ctx.bezierCurveTo(506,48,544,77,520,130)
    ctx.bezierCurveTo(493,193,533,180,578,125)
    ctx.moveTo(138,208)
    ctx.bezierCurveTo(262,193,447,212,554,190)
    ctx.shadowColor='#ff1426'
    for(const [width,blur,color] of [[16,31,'#ed0817'],[11,18,'#ff421f'],[6,9,'#ffcab4']]){
      ctx.lineWidth=width
      ctx.shadowBlur=blur
      ctx.strokeStyle=color
      ctx.stroke()
    }
  })
}

// Gold leaf on the same pane that catches the night-time neon. The letters
// face passers-by, so the teller sees the reverse through the glass.
function goldLeaf() {
  return painted(512,208,ctx => {
    ctx.fillStyle = '#fff'
    ctx.font = '900 61px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.save()
    ctx.translate(256,546)
    ctx.rotate(-.428)
    for (const glyph of 'PAWNBROKER') {
      ctx.fillText(glyph,0,-467)
      ctx.rotate(.095)
    }
    ctx.restore()
    ctx.font = 'bold 34px Georgia, serif'
    ctx.fillText('L O A N S',256,148)
    ctx.fillRect(86,135,76,3)
    ctx.fillRect(350,135,76,3)
    for (const x of [165,347]) {
      ctx.beginPath()
      ctx.arc(x,136,5,0,2*PI)
      ctx.fill()
    }
  })
}

const finish = {
  hand_closeup: `
    vec2 paper = vec2((local.x+.391)/.339, (.507-local.z)/.433);
    float glove=smoothstep(.071,.135,local.y);
    outgoingLight *= mix(vec3(1.),vec3(.081,.16,.237),glove);
    if (local.y < .102 && all(greaterThan(paper,vec2(.0))) && all(lessThan(paper,vec2(1.)))) {
      outgoingLight *= texture2D(slip,paper).rgb;
    }
  `,
  duplicate: `
    vec2 paper = vec2((local.x+.391)/.339,(.507-local.z)/.401);
    if(local.z < .108 || local.y>.092 || paper.x<.005 || paper.x>.97) discard;
    outgoingLight *= texture2D(slip,paper).rgb * .94;
  `,
  desk_lamp: `
    float green = smoothstep(.0,.05,diffuseColor.g-diffuseColor.r);
    float shade = smoothstep(.724,.8,local.y);
    float shadeLight = exp(-max(.0,local.y-.78)*8.);
    outgoingLight += vec3(.039,.62,.132)*green*shadeLight*shade*bulb;
    outgoingLight += vec3(1.6,.76,.19)*shade*(1.-green)*shadeLight*bulb*(1.-smoothstep(.23,.28,abs(local.x)));
  `,
  rug: `
    if(foot.z>.001 && (lettering>3.5 || (lettering>0.5 && lettering<1.5))) {
      vec2 st=local.xy-vec2(.0,.51);
      float contactShadow=spot(st,vec2(.0),vec2(.147,.221))*min(1.,foot.z*4.);
      outgoingLight*=vec3(.157,.25,.29)*max(.041,1.-contactShadow*1.91);
    }
  `,
  ceiling_lamp: `
    outgoingLight += vec3(1.3,.72,.28) * (1.-smoothstep(.03,.16,local.y)) * bulb;
    if(lettering>3.5){
      float glaze=1.-smoothstep(.111,.433,length(local.xz));
      outgoingLight+=vec3(4.73,2.721,.997)*glaze*(1.-smoothstep(.101,.394,local.y));
    }
  `,
  uv_lamp: `
    float tube = (1.-smoothstep(.063,.11,abs(local.x))) * smoothstep(.16,.22,local.y)*(1.-smoothstep(.77,.82,local.y));
    outgoingLight += vec3(.87,.28,3.)*tube*(1.-bulb);
  `,
  neon_sign: `
    float glow = dot(diffuseColor.rgb,vec3(.4,.65,.42));
    outgoingLight = vec3(2.54,.058,.012)*smoothstep(.029,.35,glow) +
      vec3(3.,.87,.33)*smoothstep(.36,.98,glow) + outgoingLight*.29;
  `,
  window_rain: `
    float inGlass = (1.-smoothstep(.299,.327,abs(local.x))) *
      smoothstep(.176,.209,local.y)*(1.-smoothstep(.607,.65,local.y));
    float slats = .52 + smoothstep(.32,.53,local.y)*.48;
    outgoingLight += inGlass*(diffuseColor.rgb*vec3(.34,1.1,1.23)+vec3(.002,.015,.017))*slats;
    float golden = max(.0, diffuseColor.r - diffuseColor.g);
    outgoingLight += vec3(4.,1.56,.47)*golden*inGlass;
    if (lettering>.5) {
      float panel=1.-smoothstep(.322,.35,abs(local.x));
      panel*=smoothstep(.138,.187,local.y)*(1.-smoothstep(.65,.681,local.y));
      outgoingLight=mix(outgoingLight*.6,contractPane(local.xy,outgoingLight,rainTime),panel);
    } else if (lettering < -.5) {
      vec2 address = (local.xy-vec2(.066,.387))*vec2(-2.68,6.42)+.5;
      float leaf = texture2D(gilding,address).a*inGlass;
      float patina = .74+.25*sin(local.x*114.+local.y*41.);
      vec3 morning = vec3(.121,.083,.052)*(.34+slats)*inGlass;
      outgoingLight = mix(outgoingLight*vec3(1.,.82,.63)+morning,
        vec3(.67,.379,.109)*patina, .86*leaf);
    }
  `,
  opposite: `
    vec3 stucco = diffuseColor.rgb * vec3(1.1,1.32,1.39);
    float shade = smoothstep(.12,.65,local.y);
    outgoingLight = .27*outgoingLight+stucco+vec3(.036,.048,.053)*(.53+shade);
  `,
  across: `
    vec2 p = local.xy*vec2(22.,19.);
    p.x += .5 * mod(floor(p.y),2.);
    vec2 stone = smoothstep(vec2(.0),vec2(.027),.5-abs(fract(p)-.5));
    float light = dot(diffuseColor.rgb,vec3(4.91,3.12,2.38));
    float ripple = sin(local.y*623. + 1.3*sin(local.x*39.) + light*7.);
    outgoingLight += vec3(.417,.322,.248)*(.38+.62*stone.x*stone.y)*
      (.577+.33*light+.163*ripple);
  `,
  masonry,
  pavement,
  // A strip of the long interior parquet extends past the real doorway.
  // Keep the grain indoors, align the end with the adjacent wet pavers.
  floor: `if(wall.z < -3.75){${pavement}}`,
  marquee: `
    vec2 panel=vec2(.5+local.x*1.24,local.y);
    outgoingLight*=.23;
    if(all(greaterThan(panel,vec2(.0))) && all(lessThan(panel,vec2(1.)))) {
      outgoingLight+=texture2D(pawn,panel).rgb*vec3(5.1,3.1,2.6);
    }
  `,
  upstairs: `
    float shade = smoothstep(.146,.27,local.y)*(1.-smoothstep(.539,.633,local.y));
    float paneGlow = (1.-smoothstep(.29,.318,abs(local.x)))*shade;
    float frame = smoothstep(.009,.018,abs(local.x+.133));
    float blind = .74+.24*sin(151.*local.y);
    outgoingLight = outgoingLight*.37+vec3(.42,.29,.118)*frame*paneGlow*blind;
  `,
  fixture: `
    float bulbEdge=1.-smoothstep(.025,.166,local.y);
    outgoingLight+=vec3(1.29,2.8,2.9)*bulbEdge;
  `,
  streetGlass: `
    if (abs(local.x)<.301 && local.y>.213 && local.y<.62 &&
        abs(local.x+.265)>.008 && local.z<.078) {
      // Keep the drops in the shop glass when the camera crosses the alley.
      vec2 tile = local.xy*vec2(137.,43.);
      float cell = fract(sin(17.436*floor(tile.x))*758.13);
      tile.y += rainTime*(.097+cell*1.36);
      float seed = fract(sin(dot(floor(tile),vec2(73.18,2.797)))*5367.44);
      vec2 uv = fract(tile)-vec2(.53,.27);
      uv.x += cell*.197-.082;
      float run = (1.-smoothstep(.027,.11,abs(uv.x)))*
        (1.-smoothstep(.014,.68,uv.y))*smoothstep(-.042,.0,uv.y);
      float bead = (1.-smoothstep(.016,.124,length(uv*vec2(1.,2.38))));
      float drop = (run*.16+bead)*smoothstep(.43,.69,seed);
      float edge = smoothstep(.197,.316,abs(local.x));
      float reflected = smoothstep(.44,.61,local.y+.29*local.x);
      outgoingLight = vec3(.002,.013,.014)*(.41+.83*reflected) +
        vec3(.167,.226,.249)*drop + edge*vec3(.014,.041,.035);
      diffuseColor.a = .142+.241*edge+.086*reflected+.461*drop;
    } else {
      outgoingLight=outgoingLight*vec3(.474,.458,.463)+diffuseColor.rgb*vec3(.128,.089,.062);
      if(abs(local.x+.265)<.013 && local.y>.209 && local.y<.632){
         float divider=abs(local.x+.265);
         outgoingLight=vec3(.007,.013,.017)+.62*diffuseColor.rgb*vec3(.067,.042,.026);
         outgoingLight+=vec3(.129,.063,.024)*smoothstep(.003,.008,divider);
         diffuseColor.a=.91;
      }
    }
  `,
  telephone: `
    // The enamel is almost black. A soft window reflection follows the
    // original scan normal around the handset as the lens circles it.
    vec3 reflection = reflect(-normalize(vViewPosition), normal);
    float strip = smoothstep(.57,.96,reflection.y)*(.49+.51*abs(reflection.x));
    float edge = 1.-max(0.,dot(normalize(vViewPosition),normal));
    float enamel=1.-smoothstep(.028,.102,diffuseColor.r);
    outgoingLight += enamel*(vec3(.069,.028,.018)*strip+
      vec3(.026,.054,.064)*edge*edge+diffuseColor.rgb*.63);
  `,
  safe: `
    float steel=1.-smoothstep(.05,.18,diffuseColor.r);
    float rim=1.-abs(dot(normalize(vViewPosition),normal));
    outgoingLight += steel*vec3(.019,.026,.031)*(.21+rim*.81+.282*normal.y);
  `,
  door: `
    float pane = smoothstep(.075,.32,min(diffuseColor.r,diffuseColor.b));
    // In daylight the street is visible through the centre of the glass.
    if (lettering<-.5 && pane>.51) discard;
    float paneFalloff = .36+smoothstep(.42,.81,local.y)*.48;
    outgoingLight = mix(outgoingLight, paneFalloff*vec3(.026,.098,.146),pane);
    if(lettering>.5 && lettering<1.5) {
      if(pane>.002)outgoingLight=mix(outgoingLight,frosted(local.xy,normalize(vViewPosition),rainTime),pane);
      else {
        vec3 v=normalize(vViewPosition);
        vec3 R=reflect(-v,normal);
        float gloss=pow(max(0.,1.-abs(dot(normal,v))),3.);
        float brass=smoothstep(.096,.32,diffuseColor.g);
        float cut=max(smoothstep(.158,.192,abs(local.x)),smoothstep(.931,.968,local.y));
        vec2 origin=mix(local.xy,local.yx,step(.942,local.y));
        float x=origin.x+.001*sin(27.*origin.y)+.00076*sin(origin.y*83.+origin.x*116.);
        float fibre=sin(x*1440.+sin(798.*x))*.61+.39*sin(521.*x);
        float patina=shopSeed(floor(origin*vec2(962.,23.)));
        float hairline=shopSeed(floor(origin*vec2(662.,281.)));
        float close=1.-smoothstep(.0008,.002,max(fwidth(origin.x),fwidth(origin.y)));
        float fine=(hairline*.44+patina*.56-.5)*close;
        vec3 maple=vec3(.841,.694,.611)*(1.+.173*fine+.127*fibre*close);
        vec3 metal=vec3(1.24,.838,.398);
        outgoingLight*=mix(maple,metal,brass);
        vec3 bezel=vec3(.138,.028,.011)*max(-R.x,0.)+vec3(.027,.126,.179)*max(R.x,0.);
        float reflection=smoothstep(.28,.97,.315+.69*R.y);
        float worn=(1.-smoothstep(.0025,.0073,abs(abs(local.x)-.155)))+.43*cut;
        outgoingLight+=bezel*gloss+vec3(.086,.037,.017)*(.11+.12*cut)*(.21+.7*patina);
        outgoingLight+=vec3(.069,.021,.006)*worn*(.156+.291*patina);
        outgoingLight+=vec3(.234,.153,.057)*brass*(.229+.53*reflection);
        outgoingLight+=bezel*(.026+.099*reflection)*(.67+fine);
      }
    }
    if(lettering>2.5){
      float frost = fract(sin(dot(floor(local.xy*377.),vec2(11.149,53.62)))*1573.146);
      float lamp = exp(-24.*length(local.xy-vec2(.043,.656)));
      float vertical = .57+.17*sin(local.x*108.)+.26*frost;
      outgoingLight = mix(outgoingLight,
        (vec3(.012,.047,.052)+lamp*vec3(.121,.301,.284))*vertical,pane);
    }
  `,
  counter: `
    if (local.y>.62) {
      // Contact footprints of the lamp, phone, ledger, ashtray and UV tube.
      vec2 q = local.xz * vec2(7.6,9.5) + vec2(0.,.48);
      if(lettering>1.5 && lettering<2.5) outgoingLight=oxhide(q,outgoingLight);
      float ao = .87*spot(q, desk_lamp.xz+vec2(-.073,0.),vec2(.34,.29)) +
        .96*spot(q, telephone.xz, vec2(.41,.3)) +
        .87*spot(q, ledger.xz,vec2(.49,.3)) +
        .76*spot(q,ashtray_cigar.xz,vec2(.245,.215)) +
        .94*spot(q,uv_lamp.xz,vec2(.19,.22));
      if(lettering>.5 && lettering<1.5) {
        vec2 bank=mat2(.9735,-.2288,.2288,.9735)*(q-vec2(-.323,.663));
        vec2 rim=abs(bank)-vec2(.25,.143);
        float mark=length(max(rim,0.));
        ao+=.457*exp(-mark*mark*894.)+.18*spot(q,vec2(-.372,.646),vec2(.47,.286));
        #ifdef WALNUT_KEY
          vec2 shadow=q-latch.xz;
          if (dot(shadow,shadow)<.0196) {
            mat2 turn=mat2(keyAxis,vec2(-keyAxis.y,keyAxis.x));
            float direct=texture2D(keyFace,turn*(shadow+vec2(.0015,-.0006))+.5).r;
            float soft=texture2D(keyFace,turn*(shadow+vec2(.0076,-.0021))+.5).g;
            ao+=.424*direct+.24*soft+.067*spot(shadow,vec2(0.),vec2(.108,.083));
          }
        #else
          ao+=.56*spot(q,latch.xz,vec2(.153,.036));
        #endif
      }
      if (foot.z>.001) ao += 1.48*spot(q,foot.xy,vec2(foot.z,foot.z*.79));
      if (wrists.x > .0) {
        ao += .978*spot(q,wrists.xy,vec2(.204,.414)) +
              .946*spot(q,wrists.zw,vec2(.193,.323));
      }
      {
        // Fine wear on the lacquer, revealed by the grazing light.
        float scratch = sin(q.y*669.+5.7*sin(13.*q.x-q.y)+7.*diffuseColor.r);
        float glint = pow(max(.0,scratch),14.);
        float rough = fract(sin(dot(floor(q*581.),vec2(13.131,17.13)))*3465.);
        float key = spot(q, vec2(-.34,-.24),vec2(.57,.89));
        outgoingLight += vec3(.016,.013,.009)*key*(.28+.68*rough+.71*glint);
        outgoingLight += vec3(.083,.013,.007)*spot(q, vec2(-1.3,.13),vec2(.28,.83))*
          (.58+.42*sin(319.*q.y+4.*rough));
      }
      if (lettering<-.5) {
        ao += 1.291*spot(q,vec2(-.875,.964),vec2(.273,.331));
        ao += .791*spot(q,vec2(-.425,.54),vec2(.51,.468));
      }
      float shade = spot(q,vec2(.02,.32),vec2(.78,.47));
      outgoingLight *= max(.017,1.-ao*1.38) * (1.-.37*shade);
      float venetian = smoothstep(-.94,-.49,sin(q.y*27.-q.x*7.));
      outgoingLight *= mix(.73,1.,venetian) * (.32+.68*spot(q,vec2(.34,.54),vec2(2.03,1.83)));
    }
  `
}

// The exported panels have wallpaper on the shop side. Wet masonry is
// projected only onto the reverse face visible from the street.
finish.facade = `
  if(surfaceSide<-.05) {
    ${finish.masonry}
  }
`
function lightSurface(root, id, bulb, nodes) {
  if(/^(east|west)\d/.test(id))id='facade'
  if (!finish[id]) return
  root.traverse(node => {
    if (!node.isMesh) return
    const m = node.material = node.material.clone()
    if (id === 'streetGlass') m.transparent = true
    m.customProgramCacheKey = () => 'pawnshop_' + id + (id==='counter' && nodes.imprint ? '/contact':'')
    m.onBeforeCompile = shader => {
      shader.uniforms.bulb = bulb
      if (id === 'hand_closeup' || id === 'duplicate') shader.uniforms.slip = nodes.slip
      if (id === 'streetGlass') shader.uniforms.rainTime = nodes.rainTime
      if (id === 'rug') shader.uniforms.foot = nodes.foot
      if (id === 'door' || id === 'rug' || id === 'counter' || id === 'ceiling_lamp') shader.uniforms.lettering = nodes.lettering
      if (id === 'window_rain' || id === 'marquee' || id==='door') {
        shader.uniforms.pawn = nodes.pawn
        shader.uniforms.scriptTube = nodes.scriptTube
        shader.uniforms.gilding = nodes.gilding
        shader.uniforms.lettering = nodes.lettering
        shader.uniforms.rainTime = nodes.rainTime
      }
      if (id === 'counter') {
        shader.uniforms.foot = nodes.foot
        shader.uniforms.wrists = nodes.wrists
        shader.uniforms.latch = nodes.latch
        if (nodes.imprint) {
          shader.uniforms.keyFace = nodes.imprint.print
          shader.uniforms.keyAxis = nodes.imprint.axis
          shader.defines = {...shader.defines, WALNUT_KEY:1}
        }
        for (const key of ['ledger','ashtray_cigar','desk_lamp','uv_lamp','telephone']) {
          shader.uniforms[key] = { value: nodes[key].position }
        }
      }
      shader.vertexShader = 'varying vec3 local;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nlocal=position;')
      if (['facade','masonry','pavement','floor'].includes(id)) streetCoordinates(shader)
      if (id==='facade') {
        shader.vertexShader='varying float surfaceSide;\n'+shader.vertexShader
          .replace('local=position;', 'local=position; surfaceSide=normal.z;')
        shader.fragmentShader='varying float surfaceSide;\n'+shader.fragmentShader
      }
      if (id==='window_rain') {
        // Level the inner sheet beneath the tube. The embossed slats and
        // workshop sign occupy different faces of the same shopfront.
        shader.vertexShader = 'uniform float lettering;\n'+shader.vertexShader.replace(
          'local=position;',`local=position;
          if(lettering>1.5 && abs(position.x)<.302 && position.y>.2 && position.y<.641 && position.z>.02) transformed.z=.044;`)
      }
      shader.fragmentShader = `varying vec3 local;
        uniform float bulb;
        uniform sampler2D slip, pawn, gilding, scriptTube;
        uniform float lettering, rainTime;
        uniform vec4 wrists;
        #ifdef WALNUT_KEY
        uniform sampler2D keyFace;
        uniform vec2 keyAxis;
        #endif
        uniform vec3 ledger, ashtray_cigar, desk_lamp, uv_lamp, telephone, foot, latch;
        float spot(vec2 p, vec2 c, vec2 size) {
          vec2 d = (p-c)/size;
          return exp(-dot(d,d)*1.65);
        }\n` + (id==='window_rain' || id==='door' ? windowLight : id==='counter' ? counterLight : '') + shader.fragmentShader
        .replace('#include <opaque_fragment>', finish[id] + '\n#include <opaque_fragment>')
    }
  })
}

// A single physical set, in metres. The top of the walnut counter is Y=0.
// Additional shots stage actors on this set, never on a flat still.
export class Pawnshop {
  constructor(renderer, environment, read = loadModel, startup = {}) {
    this.renderer = renderer
    this.lens = startup.live ? null : new Lens(renderer)
    this.scene = new T.Scene()
    this.scene.background = new T.Color(0x0c1c21)
    this.scene.environment = environment
    this.scene.environmentIntensity = .24
    this.scene.fog = new T.FogExp2(0x12323b,.037)
    this.camera = new T.PerspectiveCamera(31, 16/9, .025, 32)
    this.bulb = { value: 1 }
    this.library = {}
    this.nodes = {}
    this.waiting = []
    this.street = new T.Group()
    this.interiors = new T.Group()
    this.props = new T.Group()
    this.scene.add(this.street, this.interiors, this.props)
    this.light()
    this.read = read
    this.streams = startup.priority ? 2 : 3
    this.fixedView = !!startup.priority
    // The ready promise deliberately resolves to a boolean. It must not
    // retain the first guest or let a refused asset block the foreground.
    this.ready = startup.light ? Promise.resolve(false) :
      Promise.resolve(startup.priority).then(async () => {
        if (!this.fixedView) return this.load()
        // The actor plates already include the hat from the rack.
        await this.stream(startup.prerender ? ['hd_loupe_tools'] : ['hd_loupe_tools','hd_coat_rack'])
        this.renderer.domElement.dataset.set = 'exposure'
        return false
      }).catch(() => false)
  }

  // The salon is behind the third customer. Opening the title or the
  // first two cases never has to transfer these six detailed scans.
  prepareSalon() {
    return this.salon ??= this.ready.then(async ok => {
      if (!ok) return false
      const slots = Object.keys(salon)
      await this.stream(slots)
      this.renderer.domElement.dataset.salon = slots.filter(key => this.library[key.slice(3)]).join(' ')
      return true
    })
  }

  async stream(slots) {
    // Keep the first customer's two decoders ahead of scenery. A small
    // queue also bounds concurrent workers, file: scripts and RGBA decodes.
    const pending = [...slots]
    const stream = async () => {
      while (pending.length) {
        const key = pending.shift()
        const model = await this.read(key)
        if (model) this.library[key.slice(3)] = model
      }
    }
    await Promise.all(Array.from({ length: this.streams }, stream))
  }

  async load() {
    await this.stream(slots)
    const { dataset } = this.renderer.domElement
    dataset.dressing = Object.keys(this.library).sort().join(' ')
    if (!this.open()) {
      dataset.set = 'fallback'
      return false
    }
    // The doorway can open before every box and ledge has arrived.
    // Attach the remaining scans to their original anchors in one batch.
    for (const finish of this.waiting) finish()
    this.waiting.length = 0
    dataset.set = 'tripo'
    return true
  }

  open() {
    if (this.available) return true
    if (!required.every(k => this.library[k])) return false
    this.build()
    this.available = true
    this.renderer.domElement.dataset.set = 'streaming'
    return true
  }

  light() {
    this.scene.add(new T.HemisphereLight(0x8fd1e7, 0xd07c51, .16))
    const lamp = (color, energy, distance, x,y,z) => {
      const source = new T.PointLight(color,energy,distance,1.7)
      source.position.set(x,y,z)
      this.scene.add(source)
      return source
    }
    this.key = lamp(0xffb75e, 2.45, 3.9, .98,.62,.18)
    this.pool = lamp(0xffd59b, 2.5, 3.3, -.23,1.8,.1)
    this.top = new T.SpotLight(0xffddad, 12.5, 6., .71, .84, 1.9)
    this.top.position.set(1.03, 2.38, 1.36)
    this.top.target.position.set(.09, .11, -.36)
    this.top.castShadow = true
    this.top.shadow.mapSize.set(1024, 1024)
    this.top.shadow.camera.near = .26
    this.top.shadow.camera.far = 6
    this.top.shadow.normalBias = .006
    this.top.shadow.bias = -.00025
    this.renderer.shadowMap.enabled = !!this.lens
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.scene.add(this.top, this.top.target)
    this.rim = lamp(0x59eaff, 3.98, 4., -.98,1.34,-2.53)
    this.red = lamp(0xff321d, 1.74, 3.65, -.11,1.19,-2.37)
    this.wash = lamp(0xffb05b, 1.75, 3.7, 2.54,1.65,-1.93)
    this.dawn = lamp(0xffbd71, 0, 5., 1.66,.71,-3.6)
  }

  build() {
    const { nodes, street, interiors, library } = this
    const place = (slot, x, y, z, size, yaw=0, label=slot, room=interiors) => {
      const model = library[slot]?.clone() || new T.Group()
      model.position.set(x,y,z)
      model.scale.set(...full(size))
      model.rotation.y = yaw
      model.name = label
      nodes[label] = model
      room.add(model)
      const finish = label === 'streetNeon' ? 'neon_sign' :
        label.startsWith('brick') || label==='nextDoor' ? 'masonry' : label
      if (library[slot]) lightSurface(model, finish, this.bulb, nodes)
      else this.waiting.push(() => {
        if (!library[slot]) return
        const child = library[slot].clone()
        child.traverse(n => {
          if (room === interiors && n.isMesh) n.receiveShadow = n.castShadow = true
        })
        model.add(child)
        lightSurface(child,finish,this.bulb,nodes)
      })
      return model
    }
    // Put the entrance on a working hinge. Nothing spans its opening.
    this.hinge = new T.Group()
    this.hinge.position.set(1.91,-1.18,-3.37)
    interiors.add(this.hinge)
    place('door',-.658,0,0,[2.71,2.85,2.57],0,'door',this.hinge)
    place('window_rain',-1.067,-1.18,-3.66,[4.34,4.64,2.64])
    place('wall_panel',1.169,1.587,-3.881,[2.98,1.98,1.16],0,'lintel')
    place('wall_panel',.438,-1.227,-3.94,[.597,3.05,1.285],0,'jamb')
    for (let i=0;i<2;i++) {
      place('wall_panel',-4.33-i*2.99,-1.23,-3.75,[3.62,4.23,1.41],0,'west'+i)
      place('wall_panel',3.39+i*2.99,-1.23,-3.75,[3.62,4.23,1.41],0,'east'+i)
    }
    for (const k of [-1,1]) {
      place('wall_panel',4.78*k,-1.23,.57,[9.85,4.23,1.56],-k*quarter,'side'+k)
    }
    place('floor',0,-1.24,4.48,[10.4,10.4,1.53]).rotation.x = -quarter
    place('rug',0,-1.193,-.38,[5,2.87,.43]).rotation.x = -quarter
    place('shelf_goods_a',-3.44,-1.18,-2.57,2.95,.24)
    place('shelf_goods_c',2.95,-1.18,-2.69,3.16,-.17)
    place('back_shelf',4.14,-1.18,-1.78,3.2,-PI+.14)
    place('shelf_goods_b',-4.06,.161,-1.02,1.8,1.29)
    place('safe',-3.91,-1.2,-1.16,1.38,1.24)
    place('fan',-3.83,.116,-.49,.86,1.22)
    place('key_board',2.659,.46,-2.005,1.14,-.17)
    place('coat_rack',.43,-1.18,-2.83,2.38,-.61)
    place('armchair',-1.28,-1.18,-2.28,1.61,.19)
    place('neon_sign',-.52,.55,-3.02,.79,.02)
    place('ceiling_lamp',-.52,1.971,-.13,1.06)
    place('counter',0,-1.213,.48,[7.6,1.8,9.5])
    place('desk_lamp',1.36,.002,-.04,.946,-.36)
    place('uv_lamp',1.76,.005,-.21,.613,-.49)
    place('cash_register',-2.36,.0,-.12,1.24,.52)
    place('telephone',-1.48,.006,.39,.786,.22)
    place('ledger',.67,.007,.91,.875,-.23)
    place('ashtray_cigar',-.87,.007,.92,.478,.56)
    place('loupe_tools',.1,.008,1.16,.459,.31)
    place('cat_bed',2.21,.008,.52,.861,-.31)
    place('hand_closeup',0,0,0,.963,PI)
    place('hand_closeup',0,0,0,1,0,'duplicate')
    // The reverse angle looks into the same shop. The aperture of the
    // scanned window is cut only for this view, preserving the wet frame.
    place('window_rain',-1.067,-1.18,-3.66,[4.34,4.64,2.64],PI,'streetGlass',street)
    place('neon_sign',-.52,.55,-4.04,.79,PI,'streetNeon',street)
    place('street_exterior',-3.2,-1.24,-5.05,1.93,-2.82,'letterbox',street)
    place('rain_props',.10,-1.25,-4.56,1.46,.38,'crate',street)
    place('floor',0,-1.256,-1.94,[19.,16.6,1.15],0,'pavement',street).rotation.x = -quarter
    place('floor',-1.08,-.247,-2.51,[3.34,1.09,1.35],0,'sill',street).rotation.x = -quarter
    // Only this side of the facade is loaded into the exterior camera's
    // draw list. The street reuses the existing panels, fixture and sign.
    place('wall_panel',-4.636,-1.25,-3.87,[4.33,4.,1.22],PI,'brickWest',street)
    place('wall_panel',-.276,1.78,-3.69,[5.8,3.91,1.29],PI,'brickLintel',street)
    place('wall_panel',2.22,-1.25,-3.7,[.896,4.,1.25],PI,'brickPier',street)
    place('wall_panel',1.996,-1.25,-1.908,[4.6,4.04,1.96],quarter,'brickReturn',street)
    place('wall_panel',2.37,-1.25,2.195,[5.44,4.04,1.96],quarter,'brickEast',street)
    place('wall_panel',2.466,-1.25,-1.91,[4.98,4.51,.61],quarter,'brickCorner',street)
    place('wall_panel',.22,2.89,-3.94,[12.19,3.67,1.2],PI,'brickRoof',street)
    place('wall_panel',6.706,-1.24,-7.55,[7.87,4.97,1.48],PI+.1,'brickAlley',street)
    place('wall_panel',-4.86,-1.24,-12.59,[9.42,4.97,1.48],quarter,'brickLeft',street)
    place('wall_panel',1.996,2.66,-2.05,[4.6,4.05,1.96],quarter,'brickUpper',street)
    place('window_rain',2.692,-1.246,-1.63,[3.51,3.97,1.86],quarter,'sideBay',street)
    place('window_rain',-4.72,-1.22,-3.88,[3.1,3.28,1.61],PI,'otherShop',street)
    place('ceiling_lamp',-.94,1.806,-4.641,[.68,1.91,.68],0,'fixture',street)
    place('window_rain',-1.622,2.066,-4.168,[1.578,1.58,1.27],PI,'upstairs',street)
    place('wall_panel',-3.728,1.121,-4.664,[1.77,.653,.46],PI-.31,'marquee',street)
    interiors.traverse(n => {
      if (n.isMesh) n.receiveShadow = n.castShadow = true
    })
    // An opposite shopfront and its letterbox are revealed only when
    // the player steps outside at sunrise. Reuse the actual street scans.
    const crossing = nodes.crossing = new T.Group()
    crossing.visible = false
    interiors.add(crossing)
    place('window_rain',-1.505,-1.18,-8.79,[4.39,4.82,2.16],0,'opposite',crossing)
    place('wall_panel',4.389,-1.23,-8.96,[4.78,4.23,1.41],0,'nextDoor',crossing)
    place('street_exterior',.84,-1.17,-5.92,1.91,.52,'post',crossing)
    place('rain_props',1.97,-1.17,-5.58,1.37,.19,'box',crossing)
    place('floor',0,-1.26,-3.6,[12.,7.6,1.15],0,'across',crossing).rotation.x = -quarter
    this.street.visible = false
    this.nodes.hand_closeup.visible = false
    this.nodes.duplicate.visible = false
    this.nodes.duplicate.traverse(n=>{n.castShadow=false})
    this.blocking = new Map(Object.values(this.nodes).map(n => [n, {
      position: n.position.clone(), scale: n.scale.clone(), rotation: n.rotation.clone(), visible: n.visible
    }]))
    this.mask = new T.Group()
    this.mask.add(nodes.counter.clone(), nodes.telephone.clone(), nodes.desk_lamp.clone())
    this.receipts = [receipt(false),receipt(true)]
    nodes.slip = { value:this.receipts[0] }
    nodes.pawn = { value:typeOnGlass() }
    nodes.scriptTube = { value:jewellersSign() }
    nodes.gilding = { value:goldLeaf() }
    // Glass treatments: plain (0), dawn (-1), interior neon (1),
    // the contract (2), the street door (3) and the jeweller's sign (4).
    nodes.lettering = { value:0 }
    nodes.rainTime = { value:0 }
    nodes.wrists = { value:new T.Vector4() }
    nodes.latch = { value:point(.334,.021,.476) }
    nodes.foot = this.foot = { value:point(0,0,0) }
    const invisible = new T.MeshBasicMaterial({ colorWrite: false })
    this.mask.traverse(n => { if (n.isMesh) { n.material = invisible; n.renderOrder = -5 } })
  }

  reset() {
    for (const [node, pose] of this.blocking) {
      node.position.copy(pose.position)
      node.rotation.copy(pose.rotation)
      node.scale.copy(pose.scale)
      node.visible = pose.visible
    }
    this.props.clear()
  }

  lighting(uv = false, outside = false) {
    const { nodes, scene } = this
    this.street.visible = outside
    nodes.floor.visible = !outside
    nodes.east0.visible=nodes.east1.visible=nodes.side1.visible=!outside
    nodes.neon_sign.visible = nodes.window_rain.visible = !outside
    nodes.hand_closeup.visible = false
    nodes.duplicate.visible = false
    nodes.lettering.value = 0
    nodes.foot.value.z = 0
    nodes.wrists.value.x = 0
    this.hinge.rotation.y = 0
    this.nodes.crossing.visible = false
    this.bulb.value = uv ? 0 : 1
    this.dawn.intensity = 0
    this.scene.environmentIntensity = .24
    this.red.position.set(-.11,1.19,-2.37)
    this.red.color.set(0xff321d)
    this.dawn.color.set(0xffbd71)
    this.dawn.position.set(1.66,.71,-3.6)
    this.rim.position.set(-.98,1.34,-2.53)
    this.rim.color.set(0x59eaff)
    this.pool.position.set(-.23,1.8,.1)
    this.key.position.set(.98,.62,.18)
    this.key.color.set(uv ? 0x836bff : 0xffb75e)
    this.key.intensity = uv ? 3.9 : 2.45
    this.pool.color.set(0xffd59b)
    this.pool.intensity = uv ? .45 : 1.64
    this.top.intensity = uv ? .26 : 12.5
    this.red.intensity = uv ? .46 : 1.74
    this.rim.intensity = 3.98
    this.wash.intensity = 1.75
    scene.background.set(outside ? 0x041015 : 0x0c1c21)
    scene.fog.color.set(outside ? 0x0e2835 : 0x12323b)
    scene.fog.density = outside ? .067 : .037
  }

  aim(eye, target, fov, aspect, roll=0) {
    const c = this.camera
    c.position.fromArray(eye)
    c.fov = fov
    c.aspect = aspect
    c.lookAt(...target)
    c.rotateZ(roll)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    return c.position.distanceTo(point(...target))
  }

  expose(optics) {
    const street = this.street.visible
    this.nodes.rainTime.value = optics.time || 0
    this.lens.draw(this.scene, this.camera, {
      practical: this.nodes.desk_lamp.visible && [this.nodes.desk_lamp.localToWorld(point(-.054,.766,.101)),street ? .02 : .78],
      neon: [(street ? this.nodes.streetNeon : this.nodes.neon_sign).localToWorld(point(0,.51,.09)), .85],
      ember: [this.nodes.ashtray_cigar.localToWorld(point(.114,.244,-.076)), street || !this.nodes.ashtray_cigar.visible ? 0 : .87],
      ...optics
    })
  }

  weather() {
    const project = (node,x,y,z) => {
      const p = node.localToWorld(point(x,y,z)).project(this.camera)
      return { x:(1+p.x)/2, y:(1-p.y)/2 }
    }
    const pane = (node, bottom, top, w, z) => {
      const a = project(node,-w,top,z)
      const b = project(node,w,bottom,z)
      return { x:a.x,y:a.y,w:b.x-a.x,h:b.y-a.y }
    }
    const n = this.nodes
    return {
      panes: [pane(n.window_rain,.21,.61,.301,.08),pane(n.door,.512,.862,.138,.04)],
      lamp:project(n.desk_lamp,-.054,.766,.101),
      neon:project(n.neon_sign,0,.5,.14),
      ember:project(n.ashtray_cigar,.12,.24,-.08)
    }
  }

  // Both the streamed set and the initial cached exposure use this lens.
  frameCounter(aspect, visit) {
    const tall = aspect <= 1.1
    const offset = tall ? 0 : [0,.284,-.181,.056][visit]
    return this.aim([.04+offset,tall ? 1.73 : 1.38,3.42], [0,tall ? -.174 : .254,-.76],
      tall ? 46.5 : 32.1, aspect)
  }

  alignCounter(aspect, uv, visit) {
    this.reset()
    this.lighting(uv)
    const tall = aspect <= 1.1
    if (tall) {
      const { desk_lamp, uv_lamp, neon_sign, coat_rack, ledger, loupe_tools } = this.nodes
      desk_lamp.position.set(.573,.003,-.521)
      desk_lamp.scale.setScalar(.692)
      uv_lamp.position.set(.364,.002,-.46)
      uv_lamp.scale.setScalar(.406)
      neon_sign.position.set(.02,.614,-3.)
      coat_rack.visible = false
      ledger.position.x = .53
      loupe_tools.position.x = -.27
    }
    // The clock runs from the warm opening to a colder smuggler's
    // interview, then Vito's red rim and the proprietor's tight pool.
    if (visit === 1) {
      this.rim.intensity = 7.06
      this.wash.intensity = .94
      this.scene.fog.color.set(0x164c65)
      this.scene.fog.density = .061
      this.red.intensity *= .55
      this.nodes.armchair.rotation.y = -.31
    } else if (visit === 2) {
      this.red.intensity *= 2.94
      this.rim.intensity = 1.85
      this.wash.intensity = .63
      this.scene.fog.color.set(0x562027)
      this.scene.fog.density = .057
    } else if (visit === 3) {
      this.red.intensity = .53
      this.rim.intensity = 1.29
      this.wash.intensity = .31
      this.pool.intensity = 1.08
      this.nodes.loupe_tools.visible = false
    }
    this.mask.children[2].position.copy(this.nodes.desk_lamp.position)
    this.mask.children[2].scale.copy(this.nodes.desk_lamp.scale)
    return this.frameCounter(aspect,visit)
  }

  counter(aspect, uv, visit, dress) {
    const focus = this.alignCounter(aspect,uv,visit)
    const lift = [1.,.95,.89,.71][visit]
    const restore = dress?.()
    try {
      this.expose({ focus:focus*.86, iris:aspect <= 1.1 ? .012 : .009, lift:uv ? .72 : lift,
        warmth:[0,-.37,.22,.14][visit], ember:null })
    } finally { restore?.() }
  }
}

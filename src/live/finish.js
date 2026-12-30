import { signWatch } from './escapement.js'
import { minuit } from './minuit.js'
import * as T from 'three'
import { painted } from '../scene/craft.js'
import { printScrip } from './letterpress.js'

// The lens is a cast part of the Tripo body. Use its measured axis and
// enamel lip for type, grooves and glass response, independent of the ink
// clue. There is no floating cover, proxy ring or substitute turn mesh.
function engraving() {
  return painted(1536,1536,(ctx,w,h)=>{
    ctx.translate(.5*w,.5*h)
    ctx.strokeStyle=ctx.fillStyle='#fff'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const arc=(text,angle,delta,size=54)=>{
      ctx.save()
      ctx.font='bold '+size+'px serif'
      ctx.rotate(angle-delta*(text.length-1)/2)
      for(const letter of text){
        ctx.fillText(letter,0,-584)
        ctx.rotate(delta)
      }
      ctx.restore()
    }
    arc('N O C T U R N E',0,.072)
    arc('1 : 2   f = 5 0 m m',Math.PI,.064,50)
    arc('35',1.55,.083,57)
    arc('NR',-1.55,.091,57)
    for(let i=0;i<100;i++) {
      ctx.fillRect(-1.45,-652,2.9,i%5===0?29:16)
      ctx.rotate(Math.PI/50)
    }
    for(const r of [485,528,664,691]){
      ctx.lineWidth=r===485?5:2
      ctx.beginPath()
      ctx.arc(0,0,r,0,Math.PI*2)
      ctx.stroke()
    }
    // The centre of the ring atlas is unused by the annular lip. Lay
    // two strips there at the measured angles of the silver mount. Leave
    // the button, notch and screw heads between the strips exposed.
    ctx.save()
    ctx.scale(1.26,1.26)
    ctx.translate(-1224,-191)
    ctx.font='bold 29px serif'
    ctx.fillText('NR  ∙  50 mm',1055,98)
    const ticks=(start,step,row,labels)=>{
      ctx.font='bold 24px serif'
      for(const [i,mark] of labels.entries()){
        const x=start+step*i
        ctx.fillText(mark,x,row)
        ctx.fillRect(x-1.5,row+16,3,16)
        if(i)ctx.fillRect(x-1-step*.5,row+23,2,9)
      }
    }
    ticks(1221,44,90,['2','2.8','4','5.6','8','11','16'])
    ctx.translate(-563,190)
    ticks(1637,49,90,['m','1.2','1.5','2','3','5','10','∞'])
    ctx.restore()
  },false)
}

// The markings sit in the source Tripo mesh coordinates. This texture
// changes the ink on top of the three real dials, never the outline.
function dials() {
  return painted(1536,512,c=>{
    c.textAlign='center'
    c.textBaseline='middle'
    for(const [i,marks] of [
      ['100','200','400','800','1600','50'],
      ['15','30','60','125','250','500','B','8'],
      ['12','14','16','18','20','22','24','26']
    ].entries()) {
      c.save()
      c.translate(256+512*i,256)
      c.fillStyle='#fff'
      for(let n=0;n<48;n++) {
        c.fillRect(-2,-223,n%6?4:6,n%6?12:20)
        c.rotate(Math.PI/24)
      }
      c.lineWidth=3
      for(const r of [231,118]) {
        c.beginPath()
        c.arc(0,0,r,0,2*Math.PI)
        c.strokeStyle='#fff'
        c.stroke()
      }
      c.font='bold 46px serif'
      for(const label of marks) {
        c.fillText(label,0,-161)
        c.rotate(2*Math.PI/marks.length)
      }
      c.restore()
    }
  },false)
}

// The shop window slips across the existing flask and the bevel of the
// blade as the player turns them. No transmissive screen copy, fake bottle
// geometry or extra pass. Keep the original coloured glass and metal maps.
function glaze(material,flask) {
  const plate=flask&&(material.print=minuit())
  material.customProgramCacheKey=()=>flask?'minuit-43':'grind-43'
  material.onBeforeCompile=s=>{
    if(plate)s.uniforms.gilt={value:plate}
    const fields='varying vec3 part, incident;\n'
    s.vertexShader=fields+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      part=position;
      incident=(-mvPosition.xyz)*mat3(modelViewMatrix);
    `)
    s.fragmentShader=fields+(plate?'uniform sampler2D gilt;\n':'')+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 look=normalize(incident);
        `+(flask?`
          float varnish=(1.-smoothstep(.673,.694,part.y))*smoothstep(.02,.06,part.y);
          vec2 oblique=vec2(part.x,part.y-.361)+look.xy*.166;
          float edge=smoothstep(.177,.276,abs(part.x)+.18*abs(part.y-.48));
          float liquor=varnish*(1.-smoothstep(.14,.36,diffuseColor.b));
          float fall=clamp(.135+part.y*.967+oblique.x*.73,.094,.974);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.97,.655,.38)*fall,liquor);
          diffuseColor.rgb+=liquor*vec3(.132,.036,.003)*edge;
          float front=step(0.,part.z);
          vec2 face=vec2(mix(-part.x,part.x,front),part.y-mix(.334,.386,front));
          vec3 printInk=texture2D(gilt,.5+face/.485).rgb;
          float recto=smoothstep(.113,.145,part.z);
          float verso=1.-smoothstep(-.15,-.118,part.z);
          float enamel=printInk.g*recto;
          float gold=printInk.r*recto+printInk.b*verso;
          float frost=varnish-liquor;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.175,.127,.089),frost);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.008,.009),enamel);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.612,.217),gold);
        `:`
          float varnish=(1.-smoothstep(.531,.578,part.y))*smoothstep(.007,.054,part.y);
          float bevel=smoothstep(.021,.042,abs(part.x));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.81,.90,.98),varnish*(1.-.77*bevel));
        `))
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor, `+(flask?'.112':'.248-.099*bevel')+`,varnish);
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        `+(flask?`
          roughnessFactor=mix(roughnessFactor,.287,gold);
          metalnessFactor=mix(metalnessFactor,.26,enamel);
          metalnessFactor=mix(metalnessFactor,.731,gold);
        `:'')
      )
      .replace('#include <normal_fragment_maps>',`
        vec3 plane=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,plane,.673*varnish));
      `)
      .replace('#include <opaque_fragment>',(flask?`
        float bar=oblique.x+.21*oblique.y;
        float glazing=(1.-smoothstep(.056,.076,abs(bar+.133)))*
          (1.-smoothstep(.189,.203,abs(oblique.y-.059)))*
          smoothstep(.009,.018,abs(bar+.113))*smoothstep(.008,.017,abs(oblique.y-.11));
        float sheen=exp(-35.*abs(bar-.171));
        float glow=1.-smoothstep(.006,.244,abs(oblique.y+.147));
        outgoingLight+=varnish*(vec3(.21,.398,.47)*glazing*(.143+.126*edge)*(1.-smoothstep(.071,.29,abs(oblique.y-.06)))
          +vec3(.65,.34,.13)*sheen*.28+vec3(.36,.081,.004)*glow*liquor*.462);
        float shine=exp(-45.*abs(oblique.x+.54*part.y-.213));
        outgoingLight+=gold*vec3(.723,.432,.14)*(.213+.63*shine);
      `:`
        float strop=part.y+look.y*.278+.11*look.x-.324;
        outgoingLight+=varnish*vec3(.256,.381,.45)*(.19+.61*bevel)*exp(-169.*strop*strop);
      `)+'\n#include <opaque_fragment>')
  }
}

// Bind ink to the scanned paper in its original object coordinates. The
// resulting letters follow the curled edge, lighting and viewing angle.
function imprint(m,key,heading,project) {
  m.print=heading
  m.customProgramCacheKey=()=>key
  m.onBeforeCompile=s=>{
    s.uniforms.letterhead={value:heading}
    s.vertexShader='varying vec3 part;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npart=position;')
    s.fragmentShader='uniform sampler2D letterhead; varying vec3 part;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        ${project}
        vec4 ink=texture2D(letterhead,paper);
        stamp*=ink.a*(1.-smoothstep(.494,.50,max(abs(paper.x-.5),abs(paper.y-.5))));
        diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb*(.917+.14*diffuseColor.g),stamp);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 baseNormal=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,baseNormal,stamp*.849));
      `)
  }
}

// Correct the misspelt heading baked into the 93c9c445 paper scan with
// letterpress ink on its curled surface. Never relabel an unrelated retake.
export function titleDeed(file) {
  file.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('tripo_node_93c9c445'))return
    const m=o.material
    const heading=painted(1536,384,(c,w,h)=>{
      c.fillStyle='#211712'
      c.fillRect(12,57,w-24,270)
      c.strokeStyle='#211712'
      c.lineWidth=10
      c.strokeRect(5,27,w-10,330)
      c.fillStyle='#ebd5a4'
      c.font='bold 169px serif'
      c.textAlign='center'
      c.textBaseline='middle'
      c.fillText('CONTRACT',w/2,h/2+10)
      c.font='bold 84px serif'
      for(const side of [-1,1])c.fillText('✦',w/2+side*599,h/2)
    })
    imprint(m,'pledge-43',heading,`
      vec2 p=part.xz-vec2(.047,-.299);
      vec2 paper=vec2(p.x+.13*p.y,.131*p.x-p.y)/vec2(.411,.124)+.5;
      float stamp=step(.142,part.y)*step(part.y,.186);`)
  })
}

// The gallery directory had an unreadable generated heading and rows.
export function directory(file) {
  file.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('tripo_node_fbd1784a'))return
    const ink=painted(800,1024,(c,w,h)=>{
      const sepia='#3c2316',red='#842617'
      const stock=c.createLinearGradient(0,0,w*.92,h)
      stock.addColorStop(0,'#ba873f')
      stock.addColorStop(.29,'#f6de9d')
      stock.addColorStop(.71,'#dfbb76')
      stock.addColorStop(1,'#ce9952')
      c.fillStyle=stock
      c.fillRect(0,0,w,h)
      c.fillStyle=c.strokeStyle=sepia
      c.lineWidth=6
      c.strokeRect(14,13,w-28,h-26)
      c.fillRect(24,24,w-48,151)
      c.fillStyle='#ead291'
      c.textAlign='center'
      c.font='bold 93px serif'
      c.fillText('DIRECTORY',w/2,117)
      c.font='bold 31px serif'
      c.fillText('P A W N    ·    C E N T R A L',w/2,158)
      const lines=[
        ['Night desk','09 · 15'],['Precinct','32 · 98'],['Det. Han','32 · 14'],
        ['Station','17 · 27'],['Pier 9','78 · 79'],['Freight','78 · 62'],
        ['Vito’s office','22 · 10'],['Back room','22 · 19']
      ]
      lines.forEach(([name,number],i)=>{
        const y=264+96*i
        c.fillStyle=i===6?red:sepia
        c.textAlign='left'
        c.font='italic bold 55px serif'
        c.fillText(name,60,y)
        c.textAlign='right'
        c.font='bold 52px monospace'
        c.fillText(number,w-60,y)
        c.fillRect(46,y+21,w-92,2)
        if(i===6) {
          c.strokeStyle=red
          c.lineWidth=5
          c.beginPath()
          c.ellipse(630,y-16,138,45,-.086,0,Math.PI*2)
          c.stroke()
        }
      })
    })
    imprint(o.material,'directory-43',ink,`
      vec2 paper=(part.xz-vec2(.349,-.012))*vec2(1.,-1.)/vec2(.22,.279)+.5;
      float stamp=step(.084,part.y)*step(part.y,.108);`)
  })
}

export function finishLot(model) {
  if (!model.userData.calibrated) return
  const slot=model.name
  const lens=slot==='camera'
  const optics=lens?engraving():null
  const scale=lens?dials():null
  model.traverse(o=>{
    if (!o.isMesh) return
    const m=o.material
    if (!m?.isMeshStandardMaterial) return
    if(slot==='watch') signWatch(m)
    if(slot==='perfume'||slot==='dagger') glaze(m,slot==='perfume')
    if (lens) {
      m.dials=scale
      m.engraving=optics
      m.customProgramCacheKey=()=> 'rangefinder43'
      m.onBeforeCompile = s=>{
        s.uniforms.dialInk={value:scale}
        s.uniforms.barrelInk={value:optics}
        s.vertexShader='varying vec3 part,spindle;\n'+s.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\npart=position;spindle=normalMatrix*vec3(part.xy-vec2(.081,.257),0.);')
        s.fragmentShader='uniform sampler2D barrelInk,dialInk; varying vec3 part,spindle;\n'+s.fragmentShader
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            vec2 axis=part.xy-vec2(.081,.257);
            float rad=length(axis);
            float barrel=smoothstep(.204,.238,part.z);
            float optic=(1.-smoothstep(.098,.107,rad))*smoothstep(.164,.217,part.z);
            float rim=barrel*smoothstep(.114,.126,rad)*(1.-smoothstep(.162,.17,rad));
            float ink=texture2D(barrelInk,axis/.379+.5).a*barrel*smoothstep(.104,.114,rad);
            // Index the silver collar by angle and axial distance. Treat
            // the lettering as dark engraved metal under the real lights.
            float arc=atan(axis.x,axis.y+.00001)*325.9493+1024.;
            float side=step(1553.,arc);
            float along=(part.z-.024)*1638.4;
            float letters=1.-smoothstep(95.,130.,abs(arc-1042.));
            float aperture=1.-smoothstep(144.,167.,abs(arc-1353.));
            float distanceBand=1.-smoothstep(190.,204.,abs(arc-1810.));
            float collar=(letters+aperture+distanceBand)*smoothstep(.185,.196,rad)*
              (1.-smoothstep(.211,.221,rad))*smoothstep(32.,64.,along)*(1.-smoothstep(133.,158.,along));
            vec2 paper=vec2(arc-1224.-563.*side,191.-along-190.*side);
            float etch=texture2D(barrelInk,vec2(.5)+paper*(1.26/1536.)).a*collar;
            vec3 satin=vec3(.458,.455,.45)*(1. + .067*diffuseColor.g);
            diffuseColor.rgb=mix(diffuseColor.rgb,satin,collar);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.005,.007,.01),etch);
            float dialId=step(-.24,part.x)+step(.151,part.x);
            vec2 flange=part.xz-(dialId<.5?vec2(-.339,-.133):
              dialId<1.5?vec2(-.135,-.103):vec2(.365,-.121));
            float diameter=dialId<.5?.151:dialId<1.5?.149:.135;
            float radius=length(flange)/diameter;
            vec2 coord=vec2(flange.x,-flange.y)/diameter+.5;
            float cover=(1.-smoothstep(.462,.501,radius))*smoothstep(.556,.575,part.y);
            float type=texture2D(dialInk,vec2((coord.x+dialId)/3.,coord.y)).a*cover;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.021,.023,.026),cover*.959);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.842,.715),type);
            float leather=(1.-smoothstep(.361,.388,part.y))*smoothstep(.043,.067,part.y)*
              (1.-smoothstep(.043,.075,part.z))*(1.-smoothstep(.048,.114,max(diffuseColor.r,diffuseColor.g)));
            vec3 enamel=vec3(.0079,.0081,.0083)+diffuseColor.rgb*.23;
            diffuseColor.rgb=mix(diffuseColor.rgb,enamel,.87*rim);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.716,.571,.318),ink*.92);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004,.017,.025)+diffuseColor.rgb*.386,optic);
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=mix(max(roughnessFactor,.241),.738,leather);
            roughnessFactor=mix(roughnessFactor,.117,optic);
            roughnessFactor=mix(roughnessFactor,.368,cover);
            roughnessFactor=mix(roughnessFactor,.327+.008*sin(along*.88),collar)+.172*etch;
          `).replace('#include <metalnessmap_fragment>',`
            #include <metalnessmap_fragment>
            metalnessFactor*=1.-.91*leather;
            metalnessFactor=mix(metalnessFactor,.31,optic);
            metalnessFactor=mix(metalnessFactor,.509,cover);
            metalnessFactor=mix(metalnessFactor,.881,collar)*(1.-.91*etch);
          `).replace('#include <normal_fragment_maps>',`
            vec3 plane=normal;
            #include <normal_fragment_maps>
            normal=normalize(mix(plane,normal,.716-.237*leather-.32*optic-.485*cover-.314*collar));
            // Leave the back, case and dials bit-identical to the
            // previous finish. Normalising an already unit-length
            // vector again can change a bright specular by one level.
            if(collar>0.) normal=normalize(mix(normal,spindle*inversesqrt(max(dot(spindle,spindle),1e-8)),.948*collar));
          `).replace('#include <opaque_fragment>',`
            vec3 eye=normalize(vViewPosition);
            vec2 q=axis*8. + .42*eye.xy;
            float rectangle=(1.-smoothstep(.02,.09,abs(q.x+.39)))*
              (1.-smoothstep(.146,.201,abs(q.y-.182)));
            float ghost=exp(-12.*dot(q-vec2(.33,-.39),q-vec2(.33,-.39)));
            vec3 light=vec3(.034,.168,.21)*rectangle+vec3(.132,.045,.025)*ghost;
            outgoingLight+=optic*light+ink*vec3(.136,.112,.082);
            #include <opaque_fragment>
          `)
      }
    }
    m.needsUpdate=true
  })
}

// Letterpress artwork on the paper lifted from hd_hand_closeup. No bank,
// state, denomination or security design reproduces real currency.
export function arrangeSlips(bundle) {
  // The teller sees the pile from above for the entire continuous move.
  // Draw the uppermost original sheet first so the depth buffer rejects
  // occluded ink. Keep all fifteen irregular edges, tuck the slips together.
  const matrix=new T.Matrix4(), layers=[]
  for(let i=0;i<bundle.count;i++) {
    bundle.getMatrixAt(i,matrix)
    matrix.elements[13]*=.63
    layers.push(matrix.clone())
  }
  layers.reverse().forEach((sheet,i)=>bundle.setMatrixAt(i,sheet))
  bundle.instanceMatrix.needsUpdate=true
  bundle.computeBoundingBox()
  bundle.computeBoundingSphere()
  return layers
}

export function letterpress(bundle) {
  const layers=arrangeSlips(bundle)
  const m=bundle.material
  const print=painted(2048,1024,printScrip)
  m.letterpress=print
  m.customProgramCacheKey=()=> 'noir-note-43'
  m.onBeforeCompile = s=>{
    // Anchor the print on the wrap to the top sheet, independent of the
    // splay and rotation of the other fourteen slips. Keep the original
    // positions and the free corners of each instance.
    s.uniforms.voucher={value:print}
    s.uniforms.wrapFrame={value:layers[0].clone().invert()}
    s.vertexShader='uniform mat4 wrapFrame; varying vec2 note; varying float top;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 aligned=(wrapFrame*instanceMatrix*vec4(position,1.)).xz;
        note=mix(aligned,position.xz,smoothstep(.069,.116,abs(aligned.y)));
        top=1.-step(.5,float(gl_InstanceID));
      `)
    s.fragmentShader='uniform sampler2D voucher; varying vec2 note; varying float top;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 sheet=vec2(-note.y,-note.x)*vec2(1.89,3.33)+.5;
        // Follow the cut of the long edge. The scan narrows at the far
        // corner, enough to crop a numeral on a rectangular projection.
        float shortEdge=.025+.036*smoothstep(.05,.82,sheet.y);
        sheet=vec2((sheet.x-shortEdge)/(.975-shortEdge),
                   (sheet.y-.056+.015*sheet.x)/(.928+.008*sheet.x));
        vec3 ink=texture2D(voucher,sheet).rgb;
        float ribbon=1.-smoothstep(.091,.098,abs(sheet.x-.5));
        vec3 folded=mix(ink,vec3(.684,.526,.291),.35-.27*ribbon);
        diffuseColor.rgb=mix(folded*(.47+.16*ribbon),ink,top)*(.83+.21*diffuseColor.g);
      `)
  }
}

import * as T from 'three'

// The c1034588 scan turns its chest about 20 degrees away from its head.
// Work in the tailor's frame and move the actual vertices before skinning.
// Keep a copy of the scan coordinates for the coat seams, chin and eyelids.
const step = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
const square = n => n*n

function sculpt(geometry) {
  const p = geometry.attributes.position
  geometry.setAttribute('pattern', p.clone())
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const skull=step(y,.499,.539)
    const u=(x+.039)*.941+(z-.024)*.338
    const v=(z-.024)*.941-(x+.039)*.338
    const band=step(y,.135,.273)
    const outer=step(Math.abs(u),.108,.157)
    const arm=band*outer
    const shoulder=step(y,.321,.454)*(1-step(y,.465,.515))
    const elbow=1-step(y,.236,.437)
    const bellows=.0053*arm*elbow*Math.sin(131*y+13*u+10*v)
    const width=1+band*(.32+.076*shoulder)+arm*(.162*elbow+bellows*7)
    const across=u*width
    const slope=1-step(Math.abs(across),.061,.229)
    const height=y+band*(.051+shoulder*(.027+.044*slope)-.049*(1-step(y,.32,.46)))
    const front=step(v,.004,.07)
    const seam=Math.abs(across)-.126-.36*(height-.46)
    const roll=Math.exp(-square((seam-.011)/.012))-.63*Math.exp(-square((seam-.026)/.008))
    const chest=v+.024+band*(.027+.013*roll*front+.171*arm*elbow)+bellows
    // Narrow the juvenile skull along its temples and tuck the ears
    // into the real crown. Retain the bridge, chin and whisker pads.
    const c=x+.033, a=Math.abs(c)
    const fore=step(z,.078,.18)
    const jaw=(1-step(y,.571,.627))*fore
    const socket=(1-step(Math.hypot(a-.098,y-.707),.033,.084))*fore
    const muzzle=(1-step(a,.061,.099))*(1-step(y,.65,.692))*step(z,.173,.248)
    const tip=(1-step(Math.hypot(c-.01,y-.652),.007,.031))*muzzle
    const crown=step(y,.764,.862)
    const brow=step(y,.692,.752)*(1-step(y,.745,.812))
    const beard=Math.exp(-square((y-.554)/.029)-square(c/.077))*fore
    const bridge=Math.exp(-square((y-.671)/.056)-square(c/.029))*fore
    const hs=.403-.046*jaw-.158*crown
    const eyeX=(a-.098)*Math.sign(c)
    const hx=(c-.261*socket*eyeX)*hs+.006*muzzle
    const hy=.567+.746*(y-.514)-.092*crown-.007*jaw-.004*beard-
      .477*socket*(y-.709)+.157*socket*(a-.098)-.0072*muzzle
    // Hide the coarse scans of whiskers under their roots. The thinner
    // fibres are combed from the detached whisker island in this GLB.
    const bristles=step(a,.07,.116)*step(z+.513*a,.263,.286)*(1-step(y,.656,.69))
    const lip=Math.exp(-square((y-.599)/.011)-square((c-.009)/.060))*fore
    const tuft=Math.exp(-square((y-.625)/.023)-square((a-.041)/.034))*muzzle
    const hz=.06+(z-.06)*(.743-.385*crown)+.035*muzzle+.013*tip+.016*tuft-.004*lip+
      .014*jaw+.014*beard+.021*brow*fore+.009*bridge-.017*socket-.09*bristles
    p.setXYZ(i,mix(across-.032,hx-.032,skull),mix(height,hy,skull),mix(chest,hz,skull))
  }
  p.needsUpdate=true
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

const tailoring = `
  varying vec3 cut;
  varying vec3 uncut;
  uniform vec2 delivery;
`
const expression = `
  #include <begin_vertex>
  cut=position;
  uncut=pattern;
  vec2 socketPoint=vec2(abs(position.x+.032)-.042,position.y-.711);
  float blink=(1.-smoothstep(.015,.036,length(socketPoint)))*smoothstep(.127,.172,position.z);
  transformed.y+=blink*(socketPoint.x*.112-(.064+.88*delivery.y)*socketPoint.y);
  float loosen=(1.-smoothstep(.609,.633,position.y))*smoothstep(.55,.582,position.y)*
    (1.-smoothstep(.018,.067,abs(position.x+.023)))*smoothstep(.114,.181,position.z);
  transformed.y-=.009*loosen*delivery.x;
  transformed.z-=.005*loosen*delivery.x;
`

const cloth = `
  float weave(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.109,.139,.141));
    a+=dot(a,a.zxy+33.33);
    return fract(a.x*(a.z+a.y));
  }
  float stroke(float p,float r) {
    float aa=clamp(fwidth(p)*.55,.00022,.0024);
    return 1.-smoothstep(r-aa,r+aa,abs(p));
  }
  // The three pieces have different grain directions. Anchor the stripe
  // in suit space, filter to the pixel footprint as the camera retreats.
  float wool(float p) {
    float period=.0101;
    float footprint=fwidth(p)/period;
    float edge=abs(fract(p/period)-.5);
    float thread=1.-smoothstep(.0,.059+.39*footprint,edge);
    return mix(thread*.061/(.059+.39*footprint),.059,smoothstep(.39,1.,footprint));
  }
  vec3 tux(vec3 lit,vec3 norm,vec3 ray) {
    float u=cut.x+.032;
    float a=abs(u);
    float y=cut.y;
    float v=.565-y+.0027*sin(67.*a)+.0021*cos(31.*u+51.*cut.z);
    float grain=weave(floor(vec2(cut.x,cut.y+.31*cut.z)*1990.))-.5;
    float fore=smoothstep(.031,.104,cut.z);
    float sleeve=smoothstep(.142,.212,a);
    float key=max(.0,dot(norm,normalize(vec3(-.894,.34,.42))));
    float edge=pow(1.-clamp(dot(norm,ray),.0,1.),3.);
    float pad=smoothstep(.029,.103,v);
    float side=1.-smoothstep(-.172,.182,u);
    float softness=sin(32.*a+1.24*cos(33.*v));
    float ripple=sin(197.*v+32.*u+.9*sin(39.*u)+6.*cut.z);
    float elbow=smoothstep(.086,.197,v)*sleeve;
    float wrinkle=pow(max(0.,ripple),5.);
    float volume=(1.+.211*grain+.07*softness)*(1.-.679*wrinkle*elbow);
    float shoulder=1.-smoothstep(.011,.077,v);
    float s=a-.052*(1.-smoothstep(.0,.158,v))*(1.-fore)+.0019*sin(87.*v+12.*u)+.0042*cos(34.*v+3.*u);
    // Roll the peak lapel over the welt of the breast pocket. The lining
    // falls into shadow where the jacket stands away from the waistcoat.
    float outside=.138-.339*v+.005*sin(41.*v+.48);
    float notch=v-.042+.334*(s-.086);
    float dart=smoothstep(-.001,.001,notch);
    outside-=.022*(1.-dart);
    float inner=.066-.12*v-.007*cos(23.*v);
    float away=s-outside;
    float line=s-inner;
    float lapel=smoothstep(-.002,.001,line)*(1.-smoothstep(-.0005,.0015,away));
    float neck=1.-smoothstep(-.003,.002,line);
    float yoke=1.-smoothstep(-.001,.001,notch);
    float crest=1.-smoothstep(.013,.035,abs(line-.008));
    float roll=1.-smoothstep(.0,.049,abs(away+.013));
    float open=.064-.375*v+.0046*sin(41.*v+19.*u)-.0031*cos(58.*v);
    float pit=a-.184+.049*v+.006*sin(39.*v);
    float pinch=exp(-abs(pit)*76.);
    float seams=exp(-abs(pit-.016)*187.);
    float pin=wool(a+.083*v+.068*cut.z+.0068*sin(38.*cut.z+14.*v)+.004*wrinkle*elbow);
    float lapelPin=wool(mix(a+.342*v+.008*sin(21.*v),v-.449*a,yoke));
    pin=mix(pin,lapelPin,lapel*fore);
    pin=mix(pin,wool(a*.91+.008*cut.z+.023*v),neck*fore);
    vec3 tint=mix(vec3(.985,.984,.953),vec3(.968,1.,.997),side);
    float soft=.0061+.011*side+.024*key+.002*shoulder;
    vec3 cloth=tint*(soft+pin*(.021+key*.047)+.018*key*edge);
    cloth*=volume;
    cloth+=.135*min(lit,vec3(.074));
    cloth+=vec3(.11,.037,.035)*edge*smoothstep(.111,.23,-u);
    float fold=(.67*pinch+.58*seams)*pad;
    cloth*=1.-fold;
    cloth*=1.-.389*stroke(pit-.023,.0011)*sleeve;
    cloth+=vec3(.029,.028,.03)*elbow*stroke(ripple+.485,.129);
    cloth*=.903+.1*sin(76.*u+121.*cut.z)+.11*softness;
    float notchLine=stroke(notch,.0013)*smoothstep(.069,.109,a);
    float foldLight= .63+.198*roll+.367*crest+.24*side+.36*shoulder;
    cloth*=1.+fore*lapel*(foldLight-1.);
    cloth*=1.-.61*fore*lapel*notchLine;
    float rollShadow=exp(-abs(away)*147.)*smoothstep(-.0009,.001,away);
    float waist=1.-smoothstep(.018,.083,abs(u+.009));
    float vestShade=.339+side*.17+.196*waist+.073*sin(u*146.)-.223*exp(-abs(v-.182+.137*a)*93.);
    cloth*=1.-fore*(.83*rollShadow+.67*stroke(away-.0004,.0009));
    cloth+=vec3(.027,.026,.024)*stroke(away+.0016,.00091)*fore;
    cloth+=.011*stroke(line-.001,.0011)*fore;
    cloth*=mix(1.,vestShade,fore*neck);
    cloth*=1.-fore*.729*exp(-abs(line+.002)*175.);
    float buttonX=u-.004;
    vec2 b=vec2(buttonX,mod(v-.157,.047)-.0235);
    float r=length(b);
    float button=fore*(1.-smoothstep(.0069,.0085,r))*smoothstep(.151,.17,v);
    float spot=stroke(length(b-vec2(-.0029,-.0032)),.00089);
    float shell=stroke(r-.0057,.00067)*(.53+.38*cos(461.*b.x));
    vec3 horn=vec3(.0047,.0046,.004)+vec3(.052,.05,.044)*(shell+spot*3.+.146*grain);
    cloth*=1.-.91*stroke(buttonX,.0012)*fore*smoothstep(.16,.19,v);
    cloth=mix(cloth,horn,button);

    // Two silk points, a sloping seam and a satin roll at the pocket.
    float dx=u-.149;
    float pocket=v-.117+dx*.405;
    float inset=1.-smoothstep(.022,.026,abs(dx));
    float silk=max(.024-abs(dx+.006)*.637,.016-abs(dx-.01)*.68);
    float drape=dx+.37*pocket+.005*sin(91.*pocket);
    float pleat=pow(.5+.5*sin(462.*drape),4.);
    float tip=inset*smoothstep(-silk-.001,-silk+.001,pocket)*(1.-smoothstep(.0,.001,pocket));
    vec3 hank=vec3(.103,.042,.045)*(.106+.507*pleat+.621*stroke(pocket+silk,.0007)+.043*grain);
    cloth=mix(cloth,hank,fore*tip*step(.0,silk));
    cloth*=1.-.844*inset*stroke(pocket+.001,.0024)*fore;
    cloth+=vec3(.025,.019,.018)*inset*stroke(pocket-.003,.001)*fore;

    // Stiff collar points wrap the silk knot. Model the little dimple
    // directly below the knot with a pair of asymmetrical light lobes.
    float collarEdge=.043-1.42*max(.0,.041-a)-1.71*max(.0,a-.041);
    float collarCut=v-collarEdge;
    float collar=1.-smoothstep(-.001,.001,collarCut);
    float valley=.001+.467*a;
    float neckBand=1.-smoothstep(-.012,.007,v-valley);
    float triangle=1.-smoothstep(-.00071,.00071,a-open);
    float cottonMask=max(triangle,collar*(1.-smoothstep(.061,.066,a)));
    float light=1.-smoothstep(-.042,.043,u);
    vec3 cotton=vec3(.772,.677,.539)*(.164+.813*light)*(.937+.113*grain);
    float indent=abs(u+.002)-.016-.225*(v-.044);
    cotton*=1.-.72*exp(-abs(indent)*188.);
    cotton*=1.-.83*exp(-abs(collarCut-.002)*197.)*smoothstep(.002,.011,a);
    cotton*=.525+.475*collar;
    cotton*=1.-.48*smoothstep(-.054,.06,u)*exp(-abs(u-.047)*84.);
    float knot=1.-smoothstep(.042,.046,v);
    float q=u-.003+.013*v;
    float border=mix(.011+.019*smoothstep(.042,.091,v),.021-.012*smoothstep(.018,.047,v),knot);
    float tie=(1.-smoothstep(border-.0008,border+.001,abs(q)))*(1.-collar);
    float dimple=1.-smoothstep(.001,.005+.004*sin(87.*(v-.041)),abs(q+.004+.0015*sin(v*27.)));
    float sheen=max(0.,1.-abs(q+.01+.007*cos(v*51.))*78.);
    float returnLight=1.-smoothstep(.0,.008,abs(q-.008+.004*cos(52.*v)));
    float centre=1.-smoothstep(.068,.113,v);
    float lobe=(.117*sheen+.061*returnLight)*centre+.015*light;
    float satin=.014+lobe+.011*grain-.008*step(.0,q);
    satin+=.059*exp(-length(vec2((v-.078)*127.,(q+.002)*86.)));
    satin*=1.-.963*dimple*centre*(1.-knot);
    satin=mix(satin,.011+.081*exp(-abs(q+.008+.002*cos(v*166.))*125.)+.019*light,knot);
    satin*=1.-.916*stroke(v-.044,.0019);
    satin*=1.-.75*neckBand;
    vec3 knotCloth=vec3(1.,.837,.771)*satin;
    float depth=1.-smoothstep(.0,.043,abs(v+.011));
    vec3 shirt=mix(cotton,knotCloth,tie);
    shirt*=1.-.917*depth;
    shirt*=.94+.13*grain+.068*softness+.078*sin(248.*q+13.*cut.z);
    shirt*=1.-.76*smoothstep(.031,.069,a)*smoothstep(.0,.051,v);
    float front=fore*(1.-smoothstep(.074,.101,a));
    cloth*=1.-front*.673*exp(-abs(a-open)*185.);
    cloth=mix(cloth,shirt,cottonMask*front);
    return mix(lit,cloth,smoothstep(.207,.275,y));
  }
`


// Facial markings use the muzzle, brow and bridge on the existing
// sculpture. Vary the direction and length of the undercoat in each area.
const guard = `
  vec3 tabby(vec3 lit,vec3 norm,vec3 ray,vec3 pigment) {
    float x=cut.x+.032;
    float a=abs(x), y=cut.y;
    float fore=smoothstep(.053,.171,uncut.z);
    float rim=pow(1.-clamp(dot(norm,ray),.0,1.),2.);
    float left=1.-smoothstep(-.081,.022,x);
    float side=max(.0,dot(norm,normalize(vec3(-.819,.29,.412))));
    float canopy=1.-smoothstep(.647,.714,y-.071*x);
    float soft=.068+.932*canopy;
    float u=x-.008;
    float ax=abs(u);
    float beard=(1.-smoothstep(.594,.63,y))*fore*(1.-smoothstep(.026,.062,a));
    float tuft=abs(u)+.071;
    float dir=atan(y-.638,tuft)+cut.z*.166;
    // Irregular guard hairs fall away from the nose.
    vec2 field=vec2(239.*dir,128.*length(vec2(tuft,y-.636)));
    vec2 comb=mix(field,vec2(887.*(u+.43*u*sin(y*37.)),y*181.),beard);
    float group=weave(floor(.32*comb));
    float grit=weave(floor(comb+group*.98));
    float fibre=pow(1.-abs(fract(comb.x+1.87*group)-.5),2.);
    float fuzz= .19+.621*grit+.49*group+.57*fibre;
    float track=sin(219.*y+126.*a+2.1*grit+sin(a*66.+y*62.)*2.);
    float stripe=smoothstep(.21,.93,track)*smoothstep(.046,.09,a);
    float key=(.261+left*.62+side*.589);
    float value=.026*key*(1.-.71*stripe);
    vec3 albedo=vec3(.814,.934,1.)*value;
    vec3 hair=albedo*fuzz;
    hair+=min(lit,vec3(.15,.15,.18))*.083;
    hair+=.011*vec3(.76,.97,1.21)*rim;
    hair*=soft;
    hair+=vec3(.0061,.004,.0034);
    hair+=vec3(.047,.045,.043)*fuzz*left*fore*(1.-smoothstep(.661,.703,y))*(1.-.81*stripe);
    // Red rim from the PAWN tube on the tips above the raised collar.
    float spill=smoothstep(.052,.09,-x);
    hair+=vec3(.48,.123,.101)*spill*(.06+rim)*(.37+.43*fuzz)*soft;
    hair+=vec3(.118,.117,.147)*spill*(.16+side)*fuzz*soft;
    float padX=ax-.026;
    float padY=y-.642;
    float pad=1.-smoothstep(.19,1.37,length(vec2(padX*38.,(padY-.069*padX)*44.)));
    float cheek=fore*pad*(1.-smoothstep(.657,.677,y));
    vec3 white=vec3(.994,.883,.689)*(.104+.38*left+.226*side);
    hair+=white*cheek*fuzz*1.13;
    float ridge=(1.-smoothstep(.006,.03,ax))*fore;
    hair+=ridge*vec3(.081,.071,.059)*fuzz*(1.-smoothstep(.669,.698,y));
    float combed=sin(1391.*u+1.74*grit+843.*u*sin((y-.583)*37.)*.32);
    float beardLight=(1.-smoothstep(.019,.043,a))*beard;
    hair+=vec3(.231,.215,.168)*beardLight*(.51+left)*(.008+fuzz*.49+.36*combed);
    // Follicles on the two pads and the notch between them.
    vec2 dots=vec2(ax*191.,(y-.141*ax)*225.);
    dots.x+=.5*mod(floor(dots.y),2.);
    float pore=1.-smoothstep(.046,.332,length(fract(dots)-.5));
    hair*=1.-.68*pore*cheek;
    float cupid=stroke(u-.001,.00156+.143*max(.0,y-.646))*step(.628,y)*step(y,.658)*fore;
    hair*=1.-.93*cupid;
    float ridgeY=y-.659;
    float noseWidth=.015+.004*smoothstep(-.006,.003,ridgeY)-.705*max(.0,-ridgeY);
    float top=.008-ax*.132+.001*smoothstep(.004,.011,ax)-.006*smoothstep(.015,.022,ax);
    float nose=(1.-smoothstep(top-.002,top+.001,ridgeY))*
      (1.-smoothstep(noseWidth-.001,noseWidth+.001,ax))*smoothstep(-.015,-.012,ridgeY)*fore;
    float slitY=(ridgeY-.46*ax+.006);
    float nostril=1.-smoothstep(.32,1.,length(vec2((ax-.010)*166.,slitY*307.)));
    vec3 leather=vec3(.077,.038,.025)*(.61+.93*left)*(.78+.54*grit);
    leather+=vec3(.046,.043,.036)*smoothstep(.001,.006,ridgeY)*(1.-smoothstep(.007,.016,ax));
    leather*=1.-.591*stroke(u,.0011)*(1.-smoothstep(-.005,.004,ridgeY));
    leather+=vec3(.092,.079,.061)*stroke(slitY-.003,.0008)*smoothstep(.004,.008,ax);
    leather*=1.-.98*nostril;
    hair*=1.-.858*(1.-smoothstep(.71,1.3,length(vec2(u*55.,ridgeY*103.))))*fore;
    hair=mix(hair,leather,nose);
    float lipY=y-.623-.0012*cos(min(3.14,ax*126.));
    float gap=.0016+.0037*delivery.x;
    float span=.027+.003*delivery.x;
    float lip=length(vec2(u/span,lipY/gap));
    float mouth=(1.-smoothstep(.81,1.27,lip))*fore;
    vec3 inside=vec3(.0033,.002,.002);
    float enamel=(1.-smoothstep(.014,.018,ax))*smoothstep(.07,.74,-lipY/gap);
    inside+=vec3(.093,.079,.071)*enamel*delivery.x*(.7+.296*grit);
    float fang=1.-smoothstep(.21,1.,length(vec2((ax-.016)*383.,(lipY-.003)*195.)));
    inside+=vec3(.164,.147,.121)*fang*delivery.x;
    hair=mix(hair,inside,mouth);
    float upperLip=stroke(y-.625-.008*exp(-ax*122.),.0019+.067*ax);
    hair*=1.-.84*upperLip*fore*(1.-smoothstep(.022,.041,ax));
    hair*=1.-.63*stroke(lipY,.0019)*fore*(1.-smoothstep(.014,.032,ax));
    hair*=1.-.52*smoothstep(.0,.067,x)*smoothstep(.61,.673,y);
    hair*=1.-.58*(1.-smoothstep(.012,.022,abs(y-.621)))*(1.-smoothstep(.018,.033,ax))*fore;
    // The eye lids, including their opening, move with the gaze bone.
    vec2 eye=vec2(a-.042,y-.711);
    eye.y-=.31*eye.x;
    float shadow=1.-smoothstep(.3,1.37,length(eye*vec2(33.,53.)));
    hair*=1.-.47*shadow*fore;
    hair+=vec3(.0086,.0051,.0043)*shadow*fore;
    float opening=.0106*(1.-.93*delivery.y);
    float mask=(1.-smoothstep(.74,1.,length(eye/vec2(.0168,opening))))*fore;
    float r=length(eye)/.012;
    float pupil=1.-smoothstep(.34,.53,r);
    float irisLines=cos(52.*atan(eye.y,eye.x)+grit*.63);
    float corona=pow(.5+.5*irisLines,2.);
    vec3 iris=vec3(.087,.049,.021)*(.76+.23*corona)*(.83-.47*smoothstep(-.011,.006,eye.y));
    iris*=1.-.83*smoothstep(.79,1.22,r);
    iris*=1.-.94*pupil;
    vec2 sparkle=vec2(eye.x*sign(x)+.0043,eye.y-.002);
    iris+=vec3(.248,.206,.15)*(1.-smoothstep(.00026,.00183,length(sparkle)));
    iris+=vec3(.076,.089,.107)*(1.-smoothstep(.00038,.00207,length(sparkle+vec2(.004,.001))));
    hair=mix(hair,iris,mask);
    float rimLight=exp(-abs(eye.y+.011)*640.)*(1.-smoothstep(.008,.019,abs(eye.x)));
    hair+=.018*rimLight*fore;
    float stripeMask=1.-smoothstep(.001,.009,abs(eye.y+.046-.36*eye.x+.009*grit));
    hair*=1.-stripeMask*fore*.426;
    hair*=1.-.52*(1.-smoothstep(.011,.045,y-.567))*smoothstep(.005,.07,a);
    return hair;
  }
`

export function tailorVito(mesh,delivery) {
  sculpt(mesh.geometry)
  const m=mesh.material
  m.customProgramCacheKey=()=>'tailoredTabby'
  m.onBeforeCompile=shader=>{
    shader.uniforms.delivery={value:delivery}
    shader.vertexShader = tailoring + 'attribute vec3 pattern;\n' +
      shader.vertexShader.replace('#include <begin_vertex>',expression)
    shader.fragmentShader = tailoring + cloth + guard + shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewRay=normalize(vViewPosition);
      float whisker=smoothstep(.513,.528,uncut.y);
      vec3 felt=tux(outgoingLight,normal,viewRay);
      vec3 furLight=tabby(outgoingLight,normal,viewRay,diffuseColor.rgb);
      outgoingLight=mix(felt,furLight,whisker);
      #include <opaque_fragment>
    `)
  }
  m.needsUpdate=true
}

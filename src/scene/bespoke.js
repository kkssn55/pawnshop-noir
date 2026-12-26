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
    const crease=112*y+21*u+10*v+1.1*Math.cos(33*y+7*u)
    const bellows=arm*elbow*(.0071*Math.sin(crease)-.0031*Math.cos(2.1*crease))
    const width=1+band*(.335+.092*shoulder)+arm*(.158*elbow+bellows*6.3)
    const across=u*width
    const slope=1-step(Math.abs(across),.061,.229)
    const height=y+band*(.052+shoulder*(.016+.055*slope+.013*(1-step(Math.abs(across),.185,.231)))-.049*(1-step(y,.32,.46)))
    const front=step(v,.004,.07)
    const seam=Math.abs(across+.005)-.126-.36*(height-.46)
    const roll=Math.exp(-square((seam-.011)/.012))-.63*Math.exp(-square((seam-.026)/.008))
    const sternum=Math.exp(-square(across/.093)-square((height-.468)/.131))
    const placket=1-step(Math.abs(across),.025,.171)
    const lining=Math.exp(-square((Math.abs(across)-.044-.13*(height-.445))/.01))
    const lapel=.014*roll+.026*sternum-.009*lining+.005*placket*Math.sin(145*u+41*y)
    const chest=v+.024+band*(.025+lapel*front+.176*arm*elbow)+bellows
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
    const hs=.415+.011*jaw-.145*crown
    const eyeX=(a-.098)*Math.sign(c)
    const hx=(c-.222*socket*eyeX)*hs+.005*muzzle
    const hy=.571+.724*(y-.514)-.089*crown-.003*jaw+.003*beard-
      .477*socket*(y-.709)+.157*socket*(a-.098)-.0072*muzzle
    // Hide the coarse scans of whiskers under their roots. The thinner
    // fibres are combed from the detached whisker island in this GLB.
    const bristles=step(a,.07,.116)*step(z+.513*a,.263,.286)*(1-step(y,.656,.69))
    const lip=Math.exp(-square((y-.599)/.011)-square((c-.009)/.060))*fore
    const tuft=Math.exp(-square((y-.625)/.023)-square((a-.041)/.034))*muzzle
    const hz=.06+(z-.06)*(.743-.385*crown)+.031*muzzle+.013*tip+.016*tuft-.004*lip+
      .008*jaw+.012*beard+.025*brow*fore+.012*bridge-.019*socket-.09*bristles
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
  uniform vec2 glance;
`
const expression = `
  #include <begin_vertex>
  cut=position;
  uncut=pattern;
  vec2 socketPoint=vec2(abs(position.x+.032)-.042,position.y-.711);
  float blink=(1.-smoothstep(.015,.036,length(socketPoint)))*smoothstep(.098,.143,position.z);
  transformed.y+=blink*(socketPoint.x*.064-(.091+.83*delivery.y)*socketPoint.y);
  float loosen=(1.-smoothstep(.609,.633,position.y))*smoothstep(.55,.582,position.y)*
    (1.-smoothstep(.018,.067,abs(position.x+.023)))*smoothstep(.114,.181,position.z);
  transformed.y-=.007*loosen*delivery.x;
  transformed.z-=.005*loosen*delivery.x;
`

export const cloth = `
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
    float u=cut.x+.047;
    float a=abs(u);
    float y=cut.y;
    float v=.573-y+.0023*sin(53.*a)+.0023*cos(31.*u+51.*cut.z);
    float grain=weave(floor(vec2(cut.x,cut.y+.31*cut.z)*1436.))-.5;
    float fore=smoothstep(.031,.104,cut.z);
    float sleeve=smoothstep(.142,.212,a);
    float key=max(.0,dot(norm,normalize(vec3(-.894,.34,.42))));
    float edge=pow(1.-clamp(dot(norm,ray),.0,1.),3.);
    float pad=smoothstep(.029,.103,v);
    float side=1.-smoothstep(-.172,.182,u);
    float softness=sin(31.*a+.73*cos(31.*v)+16.*cut.z);
    float ripple=sin(143.*v+47.*u+1.3*sin(39.*u+27.*v)+32.*cut.z);
    float elbow=smoothstep(.086,.197,v)*sleeve;
    float wrinkle=pow(max(0.,ripple),5.);
    float volume=(1.+.293*grain+.182*softness)*(1.-.772*wrinkle*elbow);
    float shoulder=1.-smoothstep(.011,.077,v);
    float s=a-.041*(1.-smoothstep(.0,.118,v))*(1.-fore)+.0016*sin(77.*v+12.*u)+.0027*cos(31.*v+3.*u);
    // Roll the peak lapel over the welt of the breast pocket. The lining
    // falls into shadow where the jacket stands away from the waistcoat.
    float outside=.148-.389*v+.006*sin(27.*v+.48);
    float notch=v-.057+.517*(s-.081);
    float dart=smoothstep(-.001,.001,notch);
    outside-=.022*(1.-dart);
    float inner=.071-.117*v-.007*cos(23.*v);
    float away=s-outside;
    float line=s-inner;
    float lapel=smoothstep(-.002,.001,line)*(1.-smoothstep(-.0005,.0015,away));
    float neck=1.-smoothstep(-.003,.002,line);
    float yoke=1.-smoothstep(-.001,.001,notch);
    float crest=1.-smoothstep(.013,.035,abs(line-.008));
    float roll=1.-smoothstep(.0,.049,abs(away+.013));
    float open=.068-.397*v+.0023*sin(39.*v+12.*u)-.0027*cos(58.*v);
    float pit=a-.184+.049*v+.006*sin(39.*v);
    float pinch=exp(-abs(pit)*76.);
    float seams=exp(-abs(pit-.016)*187.);
    float pin=wool(a+.094*v+.17*cut.z+.0096*sin(39.*cut.z+13.*v)+.002*wrinkle*elbow);
    float lapelPin=wool(mix(a+.296*v+.006*sin(19.*v)+.139*cut.z,v-.463*a,yoke));
    pin=mix(pin,lapelPin,lapel*fore);
    pin=mix(pin,wool(a*.91+.008*cut.z+.023*v),neck*fore);
    vec3 tint=mix(vec3(.985,.984,.953),vec3(.968,1.,.997),side);
    float sheenKey=exp(-abs(.12-a+.091*cut.z)*23.);
    float soft=.0098+.012*side+.016*key+.005*shoulder+.011*sheenKey*side;
    vec3 cloth=tint*(soft+pin*(.027+key*.048)+.014*key*edge);
    cloth*=volume;
    cloth+=.135*min(lit,vec3(.074));
    cloth+=vec3(.117,.035,.023)*edge*smoothstep(.121,.225,-u);
    cloth+=vec3(.057,.017,.011)*shoulder*side*pow(1.-fore,2.);
    float fold=(.67*pinch+.58*seams)*pad;
    cloth*=1.-fold;
    cloth*=1.-.389*stroke(pit-.023,.0011)*sleeve;
    cloth+=vec3(.013,.013,.015)*elbow*stroke(ripple+.485,.117);
    cloth*=.903+.1*sin(76.*u+121.*cut.z)+.11*softness;
    float notchLine=stroke(notch,.0019)*smoothstep(.069,.109,a);
    float foldLight= .53+.284*roll+.367*crest+.37*side+.146*shoulder;
    cloth*=1.+fore*lapel*(foldLight-1.);
    cloth*=1.-.61*fore*lapel*notchLine;
    float rollShadow=exp(-abs(away)*147.)*smoothstep(-.0009,.001,away);
    float waist=1.-smoothstep(.018,.083,abs(u+.009));
    float vestShade=.522+side*.212+.196*waist+.056*sin(u*146.)-.321*exp(-abs(v-.212+.337*a)*127.);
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
    float dx=u-.157;
    float pocket=v-.126+dx*.405;
    float inset=1.-smoothstep(.022,.026,abs(dx));
    float silk=max(.024-abs(dx+.006)*.637,.014-abs(dx-.01)*.72);
    float drape=dx+.37*pocket+.005*sin(91.*pocket);
    float pleat=pow(.5+.5*sin(462.*drape),4.);
    float tip=inset*smoothstep(-silk-.001,-silk+.001,pocket)*(1.-smoothstep(.0,.001,pocket));
    vec3 hank=vec3(.167,.094,.084)*(.106+.507*pleat+.621*stroke(pocket+silk,.0007)+.043*grain);
    cloth=mix(cloth,hank,fore*tip*step(.0,silk));
    cloth*=1.-.844*inset*stroke(pocket+.001,.0024)*fore;
    cloth+=vec3(.025,.019,.018)*inset*stroke(pocket-.003,.001)*fore;

    // Stiff collar points wrap the silk knot. Model the little dimple
    // directly below the knot with a pair of asymmetrical light lobes.
    float collarEdge=.061-1.27*max(.0,.039-a)-1.93*max(.0,a-.039);
    float collarCut=v-collarEdge;
    float collar=1.-smoothstep(-.001,.001,collarCut);
    float valley=.009+.217*a;
    float neckBand=1.-smoothstep(-.012,.007,v-valley);
    float triangle=1.-smoothstep(-.00071,.00071,a-open);
    float cottonMask=max(triangle,collar*(1.-smoothstep(.059,.063,a)));
    float light=1.-smoothstep(-.042,.043,u);
    vec3 cotton=vec3(.796,.685,.539)*(.231+.823*light)*(.989+.111*grain);
    float indent=abs(u+.002)-.017-.173*(v-.055);
    cotton*=1.-.72*exp(-abs(indent)*188.);
    cotton*=1.-.79*exp(-abs(collarCut-.002)*162.)*smoothstep(.002,.011,a);
    cotton*=1.-.72*smoothstep(.0,.006,collarCut)*exp(-abs(collarCut-.008)*78.);
    cotton*=1.-.42*exp(-abs(a-.038-.18*(v-.076))*247.)*smoothstep(.04,.078,v);
    cotton*=.597+.403*collar;
    cotton*=1.-.48*smoothstep(-.054,.06,u)*exp(-abs(u-.047)*84.);
    float knot=1.-smoothstep(.054,.058,v);
    float q=u-.003+.013*v;
    float border=mix(.011+.018*smoothstep(.057,.098,v),.029-.018*smoothstep(.022,.059,v),knot);
    float tie=(1.-smoothstep(border-.0008,border+.001,abs(q)))*(1.-collar);
    float dimple=1.-smoothstep(.0013,.006+.0031*sin(96.*(v-.06)),abs(q+.003+.0016*sin(v*37.)));
    float sheen=max(0.,1.-abs(q+.011+.006*cos(v*57.))*96.);
    float returnLight=1.-smoothstep(.0,.008,abs(q-.008+.004*cos(52.*v)));
    float centre=1.-smoothstep(.081,.101,v);
    float lobe=(.092*sheen+.061*returnLight)*centre+.014*light;
    float satin=.013+lobe+.009*grain-.006*step(.0,q);
    satin+=.054*exp(-length(vec2((v-.096)*113.,(q+.002)*64.)));
    satin+=.043*exp(-length(vec2((v-.13)*55.,(q+.013)*83.)));
    satin*=1.-.881*dimple*centre*(1.-knot);
    satin*=1.-.48*smoothstep(.0,.019,q);
    satin=mix(satin,.013+.079*exp(-abs(q+.009+.0013*cos(v*431.))*152.)+.018*light,knot);
    satin*=1.-.821*stroke(v-.056,.0013);
    satin*=1.-.75*neckBand;
    vec3 knotCloth=vec3(1.,.837,.771)*satin;
    float depth=1.-smoothstep(.0,.022,abs(v));
    vec3 shirt=mix(cotton,knotCloth,tie);
    shirt*=1.-.867*depth;
    shirt*=1.-.53*exp(-abs(v-.011+.47*a)*143.);
    shirt+=vec3(.24,.207,.168)*stroke(collarCut+.0004,.00113)*smoothstep(.0,.013,a)*(1.-smoothstep(.031,.042,a));
    shirt*=.94+.13*grain+.068*softness+.078*sin(248.*q+13.*cut.z);
    shirt*=1.-.76*smoothstep(.031,.069,a)*smoothstep(.0,.051,v);
    float front=fore*(1.-smoothstep(.074,.101,a));
    cloth*=1.-front*.673*exp(-abs(a-open)*185.);
    cloth=mix(cloth,shirt,cottonMask*front);
    float neckShadow=exp(-max(.0,v-.013+.53*a)*113.);
    cloth*=1.-.81*neckShadow*fore;
    cloth*=1.-.593*smoothstep(.0,.139,u)*shoulder*fore;
    return mix(lit,cloth,smoothstep(.207,.275,y));
  }
`


// Facial markings use the muzzle, brow and bridge on the existing
// sculpture. Vary the direction and length of the undercoat in each area.
export const guard = `
  // Two lengths of hairs share a comb direction. Let the finer one
  // fade into the wool when its width falls below a pixel.
  float nap(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(weave(i),weave(i+vec2(1.,0.)),f.x),
               mix(weave(i+vec2(0.,1.)),weave(i+1.),f.x),f.y);
  }
  vec3 tabby(vec3 lit,vec3 norm,vec3 ray) {
    float x=cut.x+.032;
    float a=abs(x), y=cut.y;
    float fore=smoothstep(.053,.171,uncut.z);
    float rim=pow(1.-clamp(dot(norm,ray),.0,1.),2.);
    float left=1.-smoothstep(-.076,.025,x);
    float side=max(.0,dot(norm,normalize(vec3(-.812,.43,.381))));
    float u=x-.008;
    float ax=abs(u);
    float beard=(1.-smoothstep(.603,.624,y))*fore*(1.-smoothstep(.025,.059,a));
    float padX=ax-.022, padY=y-.641+.14*ax;
    float pad=1.-smoothstep(.52,1.28,length(vec2(padX*37.,padY*54.)));
    float cheek=fore*pad*(1.-smoothstep(.652,.674,y));
    float ridge=(1.-smoothstep(.004,.026,ax))*fore;
    float whorl=atan(y-.639,ax+.057);
    float rake=y-.64-.114*sin(.12+whorl)+.013*cut.z;
    float jaw=mix(224.*whorl,1213.*(u+.14*u*sin(y*54.))-.39*sin(y*292.),beard);
    float grain=mix(.136*length(vec2(whorl,.38+ax*13.)),y,beard);
    vec2 hairs=vec2(jaw,grain*97.);
    // On the nose bridge the fur grows upward, changing to horizontal
    // on the whisker pads and a splayed fan under the lower lip.
    hairs=mix(hairs,vec2((x-.17*y)*1196.,y*271.),ridge*smoothstep(.661,.693,y));
    float group=nap(hairs*vec2(.18,.49));
    float grit=weave(floor(hairs*vec2(1.44,1.26)+group*2.));
    float fine=nap(hairs*vec2(1.65,.79)+vec2(4.*group,0.));
    float aa=1.-smoothstep(1.45,4.,fwidth(hairs.x));
    float fuzz=.41+.806*group+(.38*grit+.52*fine-.23)*aa;
    float track=cos(216.*rake-138.*a+1.93*group+3.1*sin(a*52.+y*43.));
    float stripe=smoothstep(.09,.974,track)*smoothstep(.022,.061,ax);
    float canopy=1.-smoothstep(.637,.723,y-.071*x);
    float key=.251+.46*left+.619*side+.14*rim;
    float value=.067*key*(1.-.853*stripe);
    vec3 hair=vec3(.866,.901,.941)*value*fuzz;
    hair+=min(lit,vec3(.19,.18,.2))*.074;
    hair*=.17+.83*canopy;
    hair+=vec3(.0071,.0056,.0049);
    float jawShade=1.-smoothstep(.594,.619,y);
    hair*=1.-.65*jawShade;
    // Edge light from the window and red neon behind the left ear.
    float spill=smoothstep(.043,.093,-x);
    float glint=spill*(.194+.98*canopy)*(.27+.63*fuzz)*(1.-.68*stripe);
    hair+=vec3(.267,.059,.053)*glint*(.157+rim);
    hair+=vec3(.167,.161,.184)*glint*(.134+side);
    hair+=vec3(.093,.091,.096)*fuzz*left*fore*(1.-smoothstep(.642,.685,y))*(1.-.86*stripe)*(1.-jawShade);
    float padLight=1.-smoothstep(.618,.641,y);
    hair*=1.-padLight*(1.-smoothstep(.034,.056,ax))*.74;
    vec3 white=vec3(1.,.889,.701)*(.106+.417*left+.279*side);
    hair+=white*cheek*fuzz*(.48+.74*smoothstep(.62,.637,y));
    hair+=ridge*vec3(.096,.086,.078)*(.31+.73*left+.277*side)*fuzz*(1.-smoothstep(.661,.699,y));
    float beardLight=(1.-smoothstep(.023,.046,ax))*beard;
    float combed=nap(vec2(548.*u*(1.+.33*sin(y*58.))+252.*u,77.*y));
    hair+=vec3(.637,.603,.49)*beardLight*(.28+left+.31*side)*
      (.089+fuzz*.41+.86*combed)*smoothstep(.56,.589,y)*(1.-smoothstep(.598,.62,y));
    // Three staggered rows of follicles around each whisker root.
    vec2 dots=vec2(ax*116.,(y-.131*ax)*166.);
    dots.x+=.5*mod(floor(dots.y),2.);
    float pore=1.-smoothstep(.016,.246,length(fract(dots)-.5));
    hair*=1.-.962*pore*cheek*smoothstep(.007,.021,ax);
    float cupid=stroke(u-.001,.00124+.127*max(.0,y-.646))*step(.626,y)*step(y,.658)*fore;
    hair*=1.-.946*cupid;
    float ridgeY=y-.659;
    float noseWidth=.014+.004*smoothstep(-.006,.003,ridgeY)-.705*max(.0,-ridgeY);
    float top=.008-ax*.132+.001*smoothstep(.004,.011,ax)-.006*smoothstep(.015,.022,ax);
    float nose=(1.-smoothstep(top-.002,top+.001,ridgeY))*
      (1.-smoothstep(noseWidth-.001,noseWidth+.001,ax))*smoothstep(-.015,-.012,ridgeY)*fore;
    float slitY=(ridgeY-.46*ax+.006);
    float nostril=1.-smoothstep(.32,1.,length(vec2((ax-.010)*166.,slitY*307.)));
    vec3 leather=vec3(.058,.033,.024)*(.61+.93*left)*(.78+.54*grit);
    leather+=vec3(.052,.046,.038)*smoothstep(.001,.006,ridgeY)*(1.-smoothstep(.007,.016,ax));
    leather*=1.-.591*stroke(u,.0011)*(1.-smoothstep(-.005,.004,ridgeY));
    leather+=vec3(.092,.079,.061)*stroke(slitY-.003,.0008)*smoothstep(.004,.008,ax);
    leather*=1.-.98*nostril;
    hair*=1.-.858*(1.-smoothstep(.71,1.3,length(vec2(u*55.,ridgeY*103.))))*fore;
    hair=mix(hair,leather,nose);
    float lipY=y-.621-.0013*cos(min(3.14,ax*132.))-.0039*smoothstep(.018,.029,ax);
    float gap=.00083+.00337*delivery.x;
    float span=.025+.005*delivery.x;
    float lip=length(vec2(u/span,lipY/gap));
    float mouth=(1.-smoothstep(.761,1.28,lip))*fore;
    vec3 inside=vec3(.006,.003,.002);
    float enamel=(1.-smoothstep(.014,.023,ax))*smoothstep(.17,.72,-lipY/gap);
    inside+=vec3(.205,.163,.127)*enamel*delivery.x*(.7+.27*grit);
    float fang=1.-smoothstep(.19,1.,length(vec2((ax-.017)*434.,(lipY-.003)*193.)));
    inside+=vec3(.119,.091,.072)*fang*delivery.x;
    float upperLip=stroke(y-.624-.006*exp(-ax*144.)-.002*smoothstep(.019,.027,ax),.00121+.019*ax);
    float lowerLip=stroke(lipY+gap+.0018,.0016)*(1.-smoothstep(.009,.022,ax));
    hair*=1.-.893*upperLip*fore*(1.-smoothstep(.022,.042,ax));
    hair=mix(hair,inside,mouth);
    hair+=vec3(.183,.157,.131)*lowerLip*fore*(.26+.567*left+.23*grit);
    hair*=1.-.493*smoothstep(.0,.067,x)*smoothstep(.61,.673,y);
    // Shape the lids independently from the iris. The upper lid casts
    // a shadow over the catchlight when he looks down at the contract.
    vec2 eye=vec2(a-.041,y-.709);
    float k=eye.y-.201*eye.x;
    float shadow=1.-smoothstep(.36,1.26,length(vec2(eye.x*33.,k*58.)));
    hair*=1.-.845*shadow*fore;
    hair+=vec3(.0033,.0022,.0021)*shadow*fore;
    float opening=.00666*(1.-.92*delivery.y);
    float lid=k-.00027;
    float l=length(vec2(eye.x/.0163,lid/opening))+.154*abs(eye.x*lid)*8100.;
    float mask=(1.-smoothstep(.79,1.032,l))*fore;
    vec2 gaze=eye+vec2(.0025-sign(x)*glance.x,.00067-glance.y);
    float r=length(gaze)/.0114;
    float pupil=1.-smoothstep(.439,.598,r);
    float irisLines=cos(54.*atan(gaze.y,gaze.x)+grit*.63);
    float corona=pow(.5+.5*irisLines,2.);
    vec3 iris=vec3(.086,.052,.023)*(.94+.348*corona);
    iris*=1.-.79*smoothstep(.77,1.24,r);
    iris*=1.-.951*pupil;
    vec2 sparkle=vec2(gaze.x*sign(x)+.00344,gaze.y-.00148);
    iris+=vec3(.279,.231,.193)*(1.-smoothstep(.00022,.00176,length(sparkle)));
    iris+=vec3(.084,.081,.077)*(1.-smoothstep(.00038,.00212,length(sparkle+vec2(.004,.001))));
    iris*=.604-.467*smoothstep(-.005,.006,lid);
    hair=mix(hair,iris,mask);
    float rimLight=exp(-abs(k+.011-.39*abs(eye.x))*567.)*(1.-smoothstep(.006,.017,abs(eye.x)));
    hair+=.012*rimLight*fore;
    float stripeMask=1.-smoothstep(.001,.009,abs(k+.028-.44*eye.x+.004*group));
    hair*=1.-stripeMask*fore*.57;
    hair*=1.-.49*(1.-smoothstep(.011,.045,y-.567))*smoothstep(.006,.05,a);
    return hair;
  }
`

export function tailorVito(mesh,delivery) {
  sculpt(mesh.geometry)
  delivery.glance=new T.Vector2()
  const m=mesh.material
  m.customProgramCacheKey=()=>'tailoredTabby'
  m.onBeforeCompile=shader=>{
    shader.uniforms.delivery={value:delivery}
    shader.uniforms.glance={value:delivery.glance}
    shader.vertexShader = tailoring + 'attribute vec3 pattern;\n' +
      shader.vertexShader.replace('#include <begin_vertex>',expression)
    shader.fragmentShader = tailoring + cloth + guard + shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewRay=normalize(vViewPosition);
      float whisker=smoothstep(.513,.528,uncut.y);
      vec3 felt=tux(outgoingLight,normal,viewRay);
      vec3 furLight=tabby(outgoingLight,normal,viewRay);
      outgoingLight=mix(felt,furLight,whisker);
      #include <opaque_fragment>
    `)
  }
  m.needsUpdate=true
}

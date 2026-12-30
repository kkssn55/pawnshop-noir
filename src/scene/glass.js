// Rain and luminous tubing belong to the Tripo window's local coordinates.
// The two layers of drops travel at different speeds. Each bead refracts
// the panes behind it and picks up a tiny white catchlight on its lower lip.
export const windowLight = `
  float shopSeed(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1173,.1351,.0837));
    q+=dot(q,q.yzx+28.69);
    return fract((q.x+q.y)*q.z);
  }
  vec4 beadsOnGlass(vec2 location,float clock) {
    float column=floor(location.x);
    float k=shopSeed(vec2(column,13.7));
    float wind=.5+.5*sin(k*6.28+.031*location.y);
    location.y+=k*18.+clock*(.13+3.2*k*k*k);
    vec2 cell=floor(location);
    float f=shopSeed(cell);
    float width=.041+.124*f*f;
    vec2 pos=fract(location)-vec2(.21+.558*shopSeed(cell+vec2(.1,8.)),.32+.36*wind);
    pos.x+=.012*sin(11.*pos.y+f);
    vec2 v=pos*vec2(1.,.56)/width;
    float d=length(v);
    float wet=1.-smoothstep(.64,1.16,d);
    float shadow=smoothstep(.0,.8,v.y)*wet;
    float glint=(1.-smoothstep(.06,.72,length(v-vec2(-.21,-.467))))*f;
    float trail=(1.-smoothstep(.0,.023,abs(pos.x)))*smoothstep(.0,.166,pos.y);
    return vec4(v*wet,glint+trail*.107,shadow)*smoothstep(.194,.351,f);
  }

  // The inscription and the rough glass share the door transform, even
  // while the leaf is turning through the warm pool of the shop lamp.
  vec3 frosted(vec2 p,vec3 V,float clock) {
    vec4 drop=beadsOnGlass(p*vec2(86.,62.),clock*.29);
    vec2 frame=p-vec2(.0,.703);
    vec2 corner=abs(frame)*vec2(6.6,5.23);
    float wear=shopSeed(floor(p*807.));
    float paneNoise=.56+.24*sin(419.*p.x+.226*wear)+.26*wear;
    float rib=.35+.59*smoothstep(.15,.94,sin(p.x*311.+.44*sin(507.*p.y)));
    float furrow=shopSeed(vec2(floor(p.x*129.),1.));
    float pool=exp(-12.*length(frame-vec2(.056+.074*V.x,.087+.032*V.y)));
    float police=exp(-18.*length(frame-vec2(-.097,.067)+V.xy*.044));
    float rail=(1.-smoothstep(.005,.021,abs(p.y-.628)));
    vec3 mist=(vec3(.006,.024,.032)+vec3(.02,.052,.064)*rib+
      vec3(.772,.317,.093)*pool+vec3(.032,.145,.153)*police)*
      paneNoise*(.83+.25*furrow)*(1.-.53*rail);
    mist*=1.-.58*smoothstep(.68,.98,max(corner.x,corner.y));
    vec2 address=(frame+.0009*drop.xy)*vec2(-3.84,8.12)+.5;
    float leaf=texture2D(gilding,address).a;
    float edge=abs(max(corner.x,corner.y)-.913);
    float brass=1.-smoothstep(.002,.019,edge);
    vec3 etch=vec3(.816,.524,.208)*(.61+.47*wear)*(.61+.64*pool);
    mist=mix(mist,etch,max(leaf,.61*brass));
    return mist*(1.-.41*drop.w)+vec3(.2,.27,.286)*drop.z;
  }

  vec3 contractPane(vec2 position,vec3 backing,float clock) {
    vec2 p=position;
    vec4 drops=beadsOnGlass(p*vec2(69.,64.),clock*.243)+
      beadsOnGlass(p*vec2(139.,162.),clock*.036)*.72;
    float wavering=sin(145.*p.y+3.*sin(44.*p.x))*.013;
    float rib=p.x*84.+wavering+.15*sin(p.y*19.+3.*sin(176.*p.x));
    float thread=fract(rib);
    float curtain=shopSeed(vec2(floor(rib),1.));
    float line=(1.-smoothstep(.001,.068,abs(thread-.5)))*step(.35,curtain);
    line*=.47+.42*sin(p.y*(31.+83.*curtain)+floor(rib)*57.+.287*clock);
    float haze=.5+.5*sin(21.*p.y+3.16*cos(14.*p.x));
    p+=.0049*drops.xy;
    p.x+=.00081*line;
    // Occluded windows across the lane seen through rain-streaked glass.
    vec2 panes=p*vec2(10.87,5.12)+vec2(.392,.187);
    vec2 cell=floor(panes);
    float lit=shopSeed(cell+vec2(.19,.74));
    vec2 section=abs(fract(panes)-.5);
    float rim=1.-smoothstep(.178,.312,max(section.x,section.y));
    float rail=smoothstep(.0,.041,min(section.x,section.y));
    float bars=1.-smoothstep(.36,.48,max(section.x,section.y));
    float heat=smoothstep(.516,.938,lit)*(.46+.54*haze);
    vec3 glass=vec3(.041,.046,.048)*(.815+.688*haze+.119*rail+.147*bars);
    glass+=vec3(.59,.43,.215)*rim*heat*(.56+.44*rail);
    glass+=min(backing,vec3(.18))*.063;
    glass+=vec3(.012,.022,.03)*smoothstep(.045,.353,-p.x);
    glass*=.57+.43*smoothstep(.241,.557,p.y);
    float mullion=min(abs(p.x+.221),abs(p.x-.238));
    glass=mix(glass,vec3(.013,.009,.011)+.026*min(vec3(.28),backing),1.-smoothstep(.014,.02,mullion));
    glass+=vec3(.074,.049,.045)*(1.-smoothstep(.0,.0025,abs(mullion-.014)));
    if(lettering>3.5){
      vec2 signUV=(position+.00092*drops.xy-vec2(.017,.514))*vec2(-2.97,8.17)+.5;
      signUV.y-=(signUV.x-.5)*.13;
      vec2 uv=signUV+.004*sin(31.*signUV.yx)+.0024*cos(71.*signUV);
      vec3 tube=texture2D(scriptTube,uv).rgb;
      vec3 soft=textureLod(scriptTube,uv,4.).rgb;
      float edge=length(max(abs(signUV-.5)-vec2(.283,.124),.0));
      float nimbus=exp(-6.3*edge);
      float pane=1.-smoothstep(.002,.013,abs(p.x+.084));
      glass=mix(glass,vec3(.004,.002,.002),.86*pane);
      glass+=vec3(.142,.003,.008)*nimbus;
      glass+=vec3(.548,.095,.067)*soft*nimbus;
      glass+=vec3(1.592,.795,.507)*tube*exp(-length(max(abs(signUV-.5)-.5,.0))*24.);
      glass*=1.-.56*drops.w;
      glass+=vec3(.71,.813,.964)*drops.z*(.82+.29*nimbus);
      return glass+.218*line+vec3(.7,.207,.076)*length(drops.xy)*.063*nimbus;
    }
    vec2 a=(position+.00057*drops.xy-vec2(.019,.524))*vec2(-3.03,8.017)+.5;
    a.y-=(a.x-.5)*.114;
    vec2 radius=abs(a-.5);
    float signedRim=max(radius.x,radius.y);
    vec2 box=max(radius-.5,.0);
    vec2 bent=a+.0011*sin(27.*a.yx)+.0025*sin(17.*a);
    vec3 glyph=texture2D(pawn,bent).rgb;
    vec3 spread=textureLod(pawn,a,4.).rgb;
    vec3 neon=vec3(.151,.044,.039)+vec3(1.64,1.054,.713)*glyph;
    neon+=vec3(.061,.036,.036)*shopSeed(floor(a*vec2(239.,94.)));
    neon+=vec3(.311,.096,.068)*spread;
    neon*=.69+.31*smoothstep(.0,.06,.5-signedRim);
    neon*=1.-.58*smoothstep(.47,.5,signedRim);
    float gap=length(box);
    float lamp=exp(-gap*5.74);
    glass+=vec3(.162,.041,.021)*lamp;
    float cable=min(abs(a.x-.081),abs(a.x-.926));
    glass*=1.-.67*step(1.,a.y)*(1.-smoothstep(.001,.007,cable));
    glass*=1.-.76*(1.-smoothstep(.002,.019,gap));
    glass=mix(glass,neon,1.-smoothstep(.0,.007,gap));
    float pane=smoothstep(.002,.032,gap);
    glass+=vec3(.821,.874,1.04)*drops.z*(.073+.39*pane);
    glass*=1.-.372*drops.w;
    glass+=.169*line*(.23+.77*pane);
    glass+=vec3(.159,.041,.028)*exp(-28.*abs(p.x-.174));
    glass+=vec3(.037,.019,.024)*exp(-19.*abs(p.x-.274));
    return glass;
  }
`

// This is the existing walnut counter. The fissures are in metres so they
// move with the leather under the ledger, independently of screen size.
export const counterLight = `
  float patina(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.149,.093,.132));
    q+=dot(q,q.yzx+37.);
    return fract(q.x*q.z+q.y*q.z);
  }
  float score(vec2 p) {
    vec2 cell=floor(p);
    vec2 q=fract(p)-.5;
    float seed=patina(cell);
    float phi=2.7*seed;
    vec2 axis=vec2(cos(phi),sin(phi));
    float along=dot(q,axis);
    float crosscut=dot(q,vec2(-axis.y,axis.x));
    crosscut+=.01*sin(along*13.+1.17*seed)+seed*.094;
    float shade=.5+.5*sin(along*41.3+seed);
    return (1.-smoothstep(.0,.024,abs(crosscut)))*
      (1.-smoothstep(.12,.48,abs(along)))*(.35+.75*shade);
  }
  vec3 oxhide(vec2 q,vec3 light) {
    vec2 panel=q*vec2(1.,1.14);
    float wear=score(panel*6.47)+score(panel*3.16+2.)+.63*score(panel*9.16+3.);
    float grain=patina(floor(q*963.));
    float pore=patina(floor(q*vec2(160.,316.)));
    float dry=.49+.32*grain+.191*pore+.13*sin(q.x*29.+.71*sin(q.y*93.));
    vec3 color=light*vec3(.654,.774,.786)+vec3(.077,.051,.029)*dry;
    color+=vec3(.309,.194,.112)*wear;
    float grainLine=.5+.5*sin(q.y*89.+.5*sin(q.x*25.)+.38*grain);
    color+=vec3(.044,.027,.012)*grainLine*grain;
    float shine=exp(-pow(abs((q.x+.47+.03*pore)*3.1),2.));
    color+=vec3(.376,.052,.039)*shine*(.39+.71*grain+.52*wear);
    return color;
  }
`

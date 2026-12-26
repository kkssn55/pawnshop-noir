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

  vec3 contractPane(vec2 position,vec3 backing,float clock) {
    vec2 p=position;
    vec4 drops=beadsOnGlass(p*vec2(56.,52.),clock*.236)+
      beadsOnGlass(p*vec2(119.,132.),clock*.036)*.65;
    float wavering=sin(145.*p.y+3.*sin(44.*p.x))*.013;
    float rib=p.x*54.+wavering+.039*sin(p.y*56.);
    float thread=fract(rib);
    float curtain=shopSeed(vec2(floor(rib),1.));
    float line=(1.-smoothstep(.001,.057,abs(thread-.5)))*step(.56,curtain);
    line*=.47+.42*sin(p.y*(31.+83.*curtain)+floor(rib)*57.+.287*clock);
    float haze=.5+.5*sin(21.*p.y+3.16*cos(14.*p.x));
    p+=.0049*drops.xy;
    p.x+=.00081*line;
    // Occluded windows across the lane seen through rain-streaked glass.
    vec2 panes=p*vec2(10.87,5.12)+vec2(.311,.337);
    vec2 cell=floor(panes);
    float lit=shopSeed(cell+vec2(.19,.74));
    vec2 section=abs(fract(panes)-.5);
    float rim=1.-smoothstep(.178,.312,max(section.x,section.y));
    float rail=smoothstep(.0,.041,min(section.x,section.y));
    float bars=1.-smoothstep(.36,.48,max(section.x,section.y));
    float heat=smoothstep(.516,.938,lit)*(.46+.54*haze);
    vec3 glass=vec3(.032,.041,.052)*(.844+.731*haze+.119*rail+.147*bars);
    glass+=vec3(.59,.43,.215)*rim*heat*(.56+.44*rail);
    glass+=min(backing,vec3(.18))*.063;
    glass+=vec3(.032,.042,.063)*smoothstep(.045,.353,-p.x);
    glass*=.57+.43*smoothstep(.241,.557,p.y);
    float mullion=min(abs(p.x+.242),abs(p.x-.287));
    glass=mix(glass,vec3(.013,.009,.011)+.026*min(vec3(.28),backing),1.-smoothstep(.014,.02,mullion));
    glass+=vec3(.074,.049,.045)*(1.-smoothstep(.0,.0025,abs(mullion-.014)));
    vec2 a=(position-vec2(.019,.524))*vec2(-3.041,8.16)+.5;
    a.y-=(a.x-.5)*.089;
    vec2 radius=abs(a-.5);
    float signedRim=max(radius.x,radius.y);
    vec2 box=max(radius-.5,.0);
    vec3 glyph=texture2D(pawn,a).rgb;
    vec3 spread=textureLod(pawn,a,4.).rgb;
    vec3 neon=vec3(.168,.041,.026)+vec3(1.46,.935,.639)*glyph;
    neon+=vec3(.311,.096,.068)*spread;
    neon*=.69+.31*smoothstep(.0,.06,.5-signedRim);
    neon*=1.-.58*smoothstep(.47,.5,signedRim);
    float gap=length(box);
    float lamp=exp(-gap*6.);
    glass+=vec3(.156,.034,.011)*lamp;
    float cable=min(abs(a.x-.081),abs(a.x-.926));
    glass*=1.-.67*step(1.,a.y)*(1.-smoothstep(.001,.007,cable));
    glass*=1.-.76*(1.-smoothstep(.002,.019,gap));
    glass=mix(glass,neon,1.-smoothstep(.0,.007,gap));
    float pane=smoothstep(.002,.032,gap);
    glass+=vec3(.871,.884,1.04)*drops.z*(.037+.419*pane);
    glass*=1.-.372*drops.w;
    glass+=.143*line*pane;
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
    vec3 color=light*vec3(.796,.81,.917)+vec3(.069,.039,.023)*dry;
    color+=vec3(.197,.123,.069)*wear;
    float shine=exp(-pow(abs((q.x+.47+.03*pore)*3.1),2.));
    color+=vec3(.147,.027,.024)*shine*(.34+.77*grain+.51*wear);
    return color;
  }
`

// Shade the delivered atlas in the original pose. The suit's stripe must
// wrap around a bent elbow, the eyes must follow the skull, and neither
// texture can slip when a close lens crosses the face.
const varyings=`
  varying vec4 printCoord;
`

const textile=`
float noiseFibre(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.109,.139,.141));
  a+=dot(a,a.zxy+33.33);
  return fract(a.x*(a.z+a.y));
}
float weaveLine(float x) {
  float p=x*154.;
  float footprint=clamp(fwidth(p),.02,1.);
  float thread=1.-smoothstep(.009,.041+.36*footprint,abs(fract(p)-.5));
  return mix(thread*.07/(.082+.42*footprint),.058,smoothstep(.46,.93,footprint));
}
vec3 flannel(vec3 base,vec3 lit,vec3 ray,vec3 n) {
  vec3 p=printCoord.xyz;
  float u=p.x-.013;
  float side=abs(u);
  float edge=pow(1.-clamp(dot(n,ray),.0,1.),2.71);
  float key=max(.0,dot(n,normalize(vec3(-.807,.412,.588))));
  float mass=dot(base,vec3(.277,.614,.109));
  float t=side+.114*p.y+.073*p.z+.002*sin(19.*u+33.*p.y);
  float sleeve=smoothstep(.092,.163,side);
  float arm=p.y-.116*p.z+.0067*sin(17.*p.x)+.002*cos(91.*p.y+33.*p.z);
  float line=mix(weaveLine(t),weaveLine(arm),sleeve);
  float angle=1.-.65*smoothstep(-.071,.091,u);
  float fibre=noiseFibre(floor((p.xy+.12*p.z)*1883.));
  float glint=pow(max(0.,dot(reflect(-ray,n),normalize(vec3(-.576,.49,.627)))),44.);
  float strip=1.-smoothstep(.028,.109,mass);
  float shirt=smoothstep(.107,.593,mass);
  float suit=(1.-smoothstep(.289,.346,abs(p.x)))*strip;
  float silk=1.-smoothstep(.013,.031,side);
  silk*=smoothstep(.064,.109,p.z+(house?.0:.034));
  float bodice=1.-smoothstep(.28,.318,side);
  float weave=.749+.261*fibre+.151*cos(83.*u+31.*p.y);
  vec3 dye=house?vec3(.92,.89,.91):vec3(.667,.839,1.);
  vec3 wool=(.32*min(lit,vec3(.39))+.24*base)*dye+(.005+.009*key)*dye;
  wool+=vec3(.024,.019,.014)*key*edge*angle;
  wool+=vec3(.219,.067,.028)*edge*angle*.23;
  wool+=vec3(.011,.021,.037)*edge;
  vec3 chalk=house ? vec3(.103,.074,.041):vec3(.068,.073,.081);
  wool+=chalk*line*(.43+key*1.04)*(.63+.37*angle);
  vec3 enamel=house ? vec3(.022,.114,.066):vec3(.151,.013,.018);
  float hue=house ? base.g-base.r : base.r-base.g;
  float knot=smoothstep(.009,.049,hue)*silk*(1.-smoothstep(.156,.281,mass));
  vec3 jacket=mix(.36*lit+.11*base,wool*weave,suit);
  jacket=mix(jacket,base*(.23+.39*key+.13*angle)+.104*lit,shirt*bodice);
  vec3 satin=enamel*(.38+.511*key+.091*sin(543.*u))+.36*lit;
  jacket=mix(jacket,satin+.063*glint,knot);
  float gold=smoothstep(.077,.208,base.r-base.b)*(1.-shirt)*smoothstep(.045,.091,base.g)*(1.-smoothstep(.54,.612,p.y));
  jacket+=gold*vec3(.532,.266,.047)*(.241+.39*key+2.71*glint);
  float shade=1.-smoothstep(.041,.114,side);
  jacket*=1.-.631*shade*smoothstep(house?.702:.67,house?.776:.734,p.y);
  return jacket;
}
`

export function stylePortrait(body,owner) {
  const m=body.material
  m.customProgramCacheKey=()=>owner?'watchmaker':'collector'
  m.onBeforeCompile=shader=>{
    const uniforms=varyings+'const bool house='+(owner?'true':'false')+';\n'
    shader.vertexShader=uniforms+'attribute vec4 pattern;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nprintCoord=pattern;')
    shader.fragmentShader=uniforms+textile+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=normalize(vViewPosition);
      float coat=1.-smoothstep(.02,.64,printCoord.w);
      if(coat>0.) outgoingLight=mix(outgoingLight,flannel(diffuseColor.rgb,outgoingLight,ray,normal),coat);
      if (!house && printCoord.w>.001) {
        // Keep the supplied irises, muzzle and ear markings in their
        // original UVs. Grazing light catches the pile below the brim.
        vec3 p=printCoord.xyz;
        float underHat=1.-smoothstep(.836,.932,p.y);
        float eye=smoothstep(.057,.184,diffuseColor.g-diffuseColor.b)
          *smoothstep(.817,.839,p.y)*(1.-smoothstep(.881,.913,p.y));
        vec2 direction=vec2(p.x+p.z*.31,p.y-.227*abs(p.x-.015)-.25*p.z);
        float fleck=noiseFibre(floor(direction*vec2(920.,4951.)));
        float fine=noiseFibre(floor(direction*vec2(1696.,7394.)));
        float comb=(.61*fleck+.39*fine-.5)*(1.-smoothstep(.00071,.0021,length(fwidth(p))));
        float edge=pow(1.-max(0.,dot(normal,ray)),2.);
        vec3 fur=outgoingLight*mix(.224,.841,underHat)*(1.+comb*.58);
        fur+=mix(vec3(.021,.131,.186),vec3(.286,.123,.027),smoothstep(-.72,.78,normal.x))
          *edge*(.49+comb*.43);
        float glint=pow(max(0.,dot(reflect(-ray,normal),normalize(vec3(.49,.247,.91)))),128.);
        // A cool catchlight and the warm counter return ride the
        // irises of the scanned collector. No replacement eye surfaces.
        vec2 centre=p.x<.02?vec2(-.016,.8327):vec2(.0655,.8406);
        vec2 iris=p.xy-centre;
        float lid=(1.-smoothstep(.013,.019,length(iris*vec2(.87,1.43))))*smoothstep(.092,.104,p.z);
        float azimuth=atan(iris.y,iris.x);
        float hairline=.16*cos(azimuth*43.)+.12*sin(azimuth*26.)+.09*sin(azimuth*78.);
        float amber=.91+hairline*(1.-smoothstep(.0003,.0014,length(fwidth(p))));
        amber*=1.-.58*smoothstep(.005,.018,length(iris*vec2(.91,1.65)));
        vec2 light=iris+vec2(.0031,-.0013)+vec2(ray.x*.0016,ray.y*.0012);
        float f=max(.00016,.61*length(fwidth(p)));
        float window=1.-smoothstep(.0011-f,.0011+f,length(light*vec2(1.33,.86)));
        float spark=1.-smoothstep(.00061-f,.00061+f,length(light-vec2(.0021,-.0011)));
        vec3 glow=(window*vec3(.72,1.68,2.01)+spark*vec3(.733,.49,.24))*lid;
        vec3 look=outgoingLight*vec3(.53,.655,.717)*amber+vec3(.21,.33,.44)*glint;
        float shade=.52+.48*(1.-smoothstep(.791,.873,p.y));
        float whiskerMask=smoothstep(.104,.123,p.z)*smoothstep(.026,.065,abs(p.x-.017));
        fur*=mix(vec3(.871,.896,.966),vec3(1.29,1.23,1.04),whiskerMask)*shade;
        outgoingLight=mix(outgoingLight,glow+mix(fur,look,eye),printCoord.w);
      }
      #include <opaque_fragment>`)
  }
  m.needsUpdate=true
}

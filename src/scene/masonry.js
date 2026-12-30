// Use a single alignment in shop metres across the Tripo panels. The wall
// and floor also appear indoors. Only the street-facing parts are wet.
export function streetCoordinates(shader) {
  shader.vertexShader='varying vec3 wall;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nwall=(modelMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader=grain+shader.fragmentShader
}

const grain = `
  varying vec3 wall;
  float stoneHash(vec2 p) {
    vec3 r=fract(p.xyx*vec3(.1031,.1030,.0973));
    r+=dot(r,r.yzx+33.33);
    return fract((r.x+r.y)*r.z);
  }
  float stoneNoise(vec2 p) {
    vec2 i=floor(p);
    vec2 u=fract(p);
    u*=u*(3.-2.*u);
    return mix(mix(stoneHash(i),stoneHash(i+vec2(1.,0.)),u.x),
               mix(stoneHash(i+vec2(0.,1.)),stoneHash(i+1.),u.x),u.y);
  }
`

export const masonry = `
  // Course heights are in metres, including across adjoining wall
  // scans. Small variation in the bond, worn corners and broken wet
  // highlights follow the actual surface as the eye passes the jamb.
  vec2 stone=vec2(wall.x+wall.z,wall.y);
  float rubble=stoneNoise(stone*43.);
  float weather=stoneNoise(stone*vec2(4.8,2.7));
  float pitting=stoneNoise(stone*142.);
  float ripple=(rubble-.5)*.004+(pitting-.5)*.0024;
  float course=(stone.y+.973+ripple)*7.76;
  float row=floor(course);
  float courseSeed=stoneHash(vec2(row,12.57));
  vec2 bond=vec2((stone.x+ripple)*2.91+.5*mod(row,2.)+.13*courseSeed,course);
  float kiln=stoneHash(floor(bond));
  vec2 tile=fract(bond);
  // Distances in millimetres. A narrow highlight breaks at rough patches.
  vec2 lip=abs(tile-.5)*vec2(343.64,128.87)-vec2(155.,47.);
  float depth=11.7-length(max(lip,0.))-min(max(lip.x,lip.y),0.)+
    3.4*(rubble-.52)+2.2*(pitting-.4)-smoothstep(.48,.89,kiln)*1.5;
  float shoulder=smoothstep(-.8,5.9,depth);
  float shine=smoothstep(.52,.68,tile.y)*shoulder*(1.-smoothstep(3.2,11.8,depth));
  float dark=smoothstep(.5,.84,1.-tile.y)*shoulder*(1.-smoothstep(4.,16.,depth));
  float mineral=.54+.50*rubble+.34*pitting;
  float soak=.53+.47*weather;
  float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float grain=dot(diffuseColor.rgb,vec3(.51,.91,.55));
  float wash=exp(-pow(abs(wall.y-1.06)*1.08,2.));
  // Umber fired into slate, cooled by the street and lit by the glass.
  vec3 clay=mix(vec3(.045,.083,.109),vec3(.174,.083,.059),kiln*kiln);
  vec3 slate=mix(vec3(.014,.03,.041),clay*(.56+.52*kiln),shoulder);
  vec3 masonry=outgoingLight*(slate*1.27+vec3(.052,.066,.075));
  masonry+=slate*(.044+.219*wash)*(.71+.54*grain);
  masonry*=mineral*(.61+.71*weather)*(1.-.59*dark);
  vec3 reflection=vec3(.049,.148,.193)+vec3(.21,.028,.009)*exp(-abs(wall.x+.74)*.94);
  float bead=smoothstep(.42,.9,pitting*.47+rubble*.3+weather*.36);
  outgoingLight=masonry+reflection*soak*(.37+wash)*(
    shine*(.18+.91*bead)+shoulder*(.008+rim*rim*.25+.138*bead*bead));
  outgoingLight*=.44+.56*smoothstep(-1.16,-.29,wall.y);
`

export const pavement = `
  // The pavement is a separate part of the street scan. Reflect the
  // sign in the water between stones in the same metric coordinates.
  vec2 plane=wall.xz;
  float rain=stoneNoise(plane*vec2(26.,159.));
  float dirt=stoneNoise(plane*vec2(9.,14.));
  float pooled=stoneNoise(plane*3.2);
  vec2 p=plane*vec2(2.53,5.48)+.018*rain+.038*(dirt-.5);
  p.x+=.5*mod(floor(p.y),2.);
  float tint=stoneHash(floor(p));
  vec2 gap=abs(fract(p)-.5);
  float edge=smoothstep(.018,.073,max(gap.x*.94,gap.y)-.402+.061*(rain-.4));
  float pool=smoothstep(.23,.71,pooled*.62+dirt*.21+rain*.32);
  float grain=dot(diffuseColor.rgb,vec3(1.61,1.04,.83));
  float shake=rain*.71+dirt*.32+grain*.15;
  vec3 ray=wall-cameraPosition;
  vec3 reflected=wall+max(0.,(-4.22-wall.z)/max(.001,ray.z))*vec3(ray.x,-ray.y,ray.z);
  vec2 lamp=(reflected.xy-vec2(-.982,.87))*(vec2(.61,1.53));
  lamp+=vec2((dirt-.5)*.36,(shake-.5)*.79);
  float strip=length(max(vec2(0.),abs(lamp)-vec2(.37,.23)));
  vec3 light=vec3(.025,.089,.124)*exp(-abs(plane.x-.014)*.44);
  light+=vec3(.39,.026,.013)*exp(-strip*2.5);
  light+=vec3(.083,.24,.28)*exp(-abs(plane.x-1.39)*1.6);
  float sill=1.-smoothstep(-4.41,-3.76,plane.y);
  outgoingLight=mix(outgoingLight,
    vec3(.011,.018,.023)*(.7+.42*grain+tint*.68)+light*pool*shake*(.29+.75*tint),
    sill)*(1.-edge*.59*sill);
`

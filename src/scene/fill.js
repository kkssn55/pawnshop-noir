// The slowest GPUs pay the cost of six point lights, a spotlight shadow
// and environment filtering on every pixel. In this profile the fill lights
// are interpolated across the actual mesh. The two close lamps, normal map
// and metal/roughness response are still evaluated per pixel.
const fills = `
  varying vec3 roomFill;
  struct PointLight {
    vec3 position;
    vec3 color;
    float distance;
    float decay;
  };
  uniform PointLight pointLights[NUM_POINT_LIGHTS];
`
const diffuse = `
  roomFill=vec3(.023,.036,.046);
  for(int i=2;i<NUM_POINT_LIGHTS;i++){
    vec3 l=pointLights[i].position-mvPosition.xyz;
    float d=max(dot(l,l),.067);
    float f=max(0.,1.-d/(pointLights[i].distance*pointLights[i].distance));
    float angle=max(0.,dot(normalize(transformedNormal),l)*inversesqrt(d));
    roomFill += (.36*angle*f/d)*pointLights[i].color;
  }
`
// Material hooks append their own Fresnel variables to <opaque_fragment>.
// Only outgoingLight is part of the shared Three.js shader contract.
const highlight = `
  vec3 outgoingLight;
  {
  vec3 lightSum = roomFill;
  vec3 specularSum = vec3(.017,.016,.015);
  vec3 viewRay=normalize(vViewPosition);
  float gloss = 1.-clamp(roughnessFactor,.08,.94);
  float exponent = 5.+102.*gloss*gloss;
  for(int i=0;i<3;i++){
    vec3 l;
    vec3 tint;
    float radius;
    if(i==2){
      l=spotLights[0].position+vViewPosition;
      float cone=dot(normalize(l),spotLights[0].direction);
      tint=spotLights[0].color*smoothstep(spotLights[0].coneCos,spotLights[0].penumbraCos,cone);
      radius=spotLights[0].distance;
    }else{
      l=pointLights[i].position+vViewPosition;
      tint=pointLights[i].color;
      radius=pointLights[i].distance;
    }
    float d=max(dot(l,l),.035);
    l*=inversesqrt(d);
    float reach=1.-min(1.,d/(radius*radius));
    vec3 radiance=tint*(.376*reach/d);
    float angle=max(0.,dot(l,normal));
    lightSum+=angle*radiance;
    float shine=pow(max(0.,dot(normal,normalize(l+viewRay))),exponent);
    specularSum+=radiance*((exponent+2.)*.129*shine*angle);
  }
  float edge = 1.-max(0.,dot(normal,viewRay));
  specularSum+=lightSum*(.12+edge*edge*.42);
  vec3 spec=mix(vec3(.041),diffuseColor.rgb,metalnessFactor);
  outgoingLight = lightSum*diffuseColor.rgb*(1.-.72*metalnessFactor)+specularSum*spec+totalEmissiveRadiance;
  }
`

const adapted = new WeakMap()
function lighting(original) {
  if (adapted.has(original)) return adapted.get(original)
  const material = original.clone()
  material.customProgramCacheKey = () => 'fill_' + original.customProgramCacheKey()
  material.onBeforeCompile = (shader,r) => {
    original.onBeforeCompile(shader,r)
    // Preserve the atlas treatment (glass, receipt, ruby and coat) and
    // every skinned position. Only replace the light accumulation.
    shader.vertexShader = fills + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\n'+diffuse)
    shader.fragmentShader = 'varying vec3 roomFill;\n' + shader.fragmentShader.replace(
      /#include <lights_physical_fragment>[\s\S]*?vec3 outgoingLight = [^;]*;/,highlight)
  }
  adapted.set(original,material)
  original.addEventListener('dispose',()=>{
    material.dispose()
    adapted.delete(original)
  })
  return material
}

export function vertexFill(scene) {
  const originals = new Map()
  scene.traverse(n=>{
    if (!n.isMesh || !n.material?.isMeshStandardMaterial || n.material.isMeshPhysicalMaterial) return
    originals.set(n,n.material)
    n.material = lighting(n.material)
  })
  return () => {
    for (const [n,m] of originals) n.material = m
    originals.clear()
  }
}

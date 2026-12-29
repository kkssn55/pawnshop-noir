import { ShaderChunk } from 'three'

// r180's standard BRDF multiplies both lobes by saturate(N.L). A lamp
// beyond its cutoff, or behind the surface, contributes exactly zero.
// Extended materials with a separate clear coat normal have their own rules.
const lights = ShaderChunk.lights_fragment_begin.replaceAll(
  'RE_Direct( directLight,',
  'if (directLight.visible && dot(geometryNormal, directLight.direction)>0.) RE_Direct( directLight,'
)
const combined = ShaderChunk.metalnessmap_fragment.replace(
  'texture2D( metalnessMap, vMetalnessMapUv )', 'texelRoughness'
)
const ready = new WeakSet()

export function studioLight(material) {
  if (!material?.isMeshStandardMaterial || material.isMeshPhysicalMaterial || ready.has(material)) return
  ready.add(material)
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  const packed = !!material.roughnessMap && material.roughnessMap === material.metalnessMap
  material.customProgramCacheKey = () => key + (packed ? '/studio:gb' : '/studio')
  material.onBeforeCompile = function (shader,renderer) {
    previous.call(this,shader,renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lights)
    // glTF stores roughness and metalness in G and B of the same map.
    // A single filtered sample is sufficient only for identical transforms.
    if (packed && shader.fragmentShader.includes('#include <roughnessmap_fragment>')) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', combined)
    }
  }
}

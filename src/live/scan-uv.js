import { ShaderChunk } from 'three'

// r180 uses separate varyings for independent transforms. Tripo supplies
// one fixed UV island layout for all its PBR textures. Only eliminate
// the duplicate interpolation when the same coordinates are sampled.
export function sharedPortraitLayout(m) {
  if (!m.map || !m.normalMap || !m.roughnessMap || m.roughnessMap!==m.metalnessMap) return false
  const sheets=[m.map,m.normalMap,m.roughnessMap]
  for(const t of sheets)if(t.matrixAutoUpdate)t.updateMatrix()
  return sheets.every(t=>t.channel===m.map.channel && t.matrix.equals(m.map.matrix))
}
function singleUV({uv_vertex,uv_pars_vertex,uv_pars_fragment}) {
  const alias = /\bv(Normal|Metalness|Roughness)MapUv\b/
  return {
    write:uv_vertex.split('\n').filter(x=>!alias.test(x)).join('\n'),
    slot:uv_pars_vertex.split('\n').filter(x=>!alias.test(x)).join('\n'),
    read:uv_pars_fragment.replace(/varying vec2 (v(?:Normal|Metalness|Roughness)MapUv);/g,'#define $1 vMapUv')
  }
}
const uv=singleUV(ShaderChunk)
export function portraitUV(shader) {
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',uv.write)
    .replace('#include <uv_pars_vertex>',uv.slot)
  shader.fragmentShader=shader.fragmentShader.replace('#include <uv_pars_fragment>',uv.read)
}

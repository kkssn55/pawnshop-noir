import * as T from 'three'
import { inflateSync } from 'three/addons/libs/fflate.module.js'
import layout from './lighting.json'
import packed from './lighting.bin'

// One LDR copy of the original PMREM. Sampling this bypasses the cascade
// of render targets and blur passes on the first live frame. Retain an
// explicit RGBA upload for WebKit, even for the environment map.
export function counterLightMap() {
  const texture = new T.DataTexture(inflateSync(packed),layout.width,layout.height,T.RGBAFormat)
  texture.colorSpace = T.SRGBColorSpace
  texture.mapping = T.CubeUVReflectionMapping
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// The room is stationary between visits. The separate foreground keeps
// all of the actual guest poses, object transforms and 3D ink. At the
// same vertical FOV, only the horizontal projection needs adjusting.
export const counterAspect = layout.aspect

export function weatherAt(visit, aspect) {
  const shape = layout.weather[visit]
  const scale = counterAspect / aspect
  const at = ({x,y}) => ({x:(x-.5)*scale+.5,y})
  return {
    panes:shape.panes.map(p=>({...at(p),w:p.w*scale,h:p.h})),
    neon:at(shape.neon), ember:at(shape.ember), lamp:at(shape.lamp)
  }
}

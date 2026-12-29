import { OrthographicCamera } from 'three'
import { fitBuffer } from '../device.js'

// With the cast on the room plate, only glass over the appraisal mat
// needs WebGL. Cover a complete revolution, not the current silhouette.
// A moving shadow, a pinch or a reaction must never resize on every frame.
export function matArea(w,h,radius,zoom,tool,review,closeUp,turnRadius=radius) {
  const unit = h/10
  const wide = tool || review || zoom > 1.08 || closeUp
  // Leave the full shadow (2.25 units either side) and the 0.068
  // vertical shift at 1.08x. Only the neutral turn uses the smaller area.
  const standard = Math.max(2.45,turnRadius*1.08+.13)
  const half = wide ? Math.max(5.45,radius*1.61+.8) : standard
  const x = review ? w/2+review.x*unit : .518*w
  const y = wide ? .5*h : .5952*h
  const cx = closeUp ? x + (x-.5*w+.252*w*.18*.63)*.18+.252*w*.18*.63 : x
  const side = Math.ceil(unit*half)*2
  const width = Math.min(side,w), height = Math.min(side,h)
  const bounded = (p,n) => Math.min(n,Math.max(0,Math.round(p)))
  const left = bounded(cx-width/2,w-width)
  const top = bounded(y-height/2,h-height)
  return {left,top,width,height}
}

export class EvidenceWindow {
  constructor(renderer) {
    this.renderer = renderer
    this.lens = new OrthographicCamera()
  }

  clear() {
    this.box = null
    delete this.renderer.domElement.dataset.mat
  }

  frame(view,review,test,closeUp) {
    const { canvasWidth:w, canvasHeight:h, fullRatio, camera } = view
    // Without a handoff picture the shadow starts 1.29 units to the left.
    const placing = view.lift>0 && view.lift<1
    const radius = placing ? Math.max(3.25,view.itemRadius) : view.turnRadius
    const {left,top,width,height} = matArea(w,h,view.itemRadius,view.zoom,!!test,review,closeUp,radius)
    const box = this.box
    if (!box || box.left!==left || box.top!==top || box.width!==width || box.height!==height) {
      const { style,dataset } = this.renderer.domElement
      for (const [edge,value] of Object.entries({left:left/w,top:top/h,width:width/w,height:height/h}))
        style.setProperty('--mat-'+edge,100*value+'%')
      dataset.mat = ''
      if (!box || box.width!==width || box.height!==height)
        fitBuffer(this.renderer,width,height,fullRatio)
      this.box = {left,top,width,height}
    }
    // The original projection remains authoritative for evidence, the
    // moving UV spot, instruments and DOM hit targets. Crop only the draw.
    const lens = this.lens
    lens.copy(camera,false)
    lens.setViewOffset(w,h,left,top,width,height)
    return lens
  }
}

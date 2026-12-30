import archive from './present.json' with { type:'json' }

// The orthographic handoff changes only position and scale. Show one
// supersampled frame of the actual GLB at its authored lamp pose. Live
// projection and picking run underneath, including the very first tap.
const prints = typeof PAWNSHOP_PRINTS === 'object' ? PAWNSHOP_PRINTS : Object.keys(archive.prints)
export class Presentation {
  constructor(lot) {
    const spec = archive.prints[lot.model]
    if (!prints.includes(lot.model) || !spec?.pose.every((v,i)=>v===lot.pose[i])) return
    this.pose = spec.pose
    this.radius = spec.radius
    const img = this.image = new Image()
    img.alt = ''
    img.draggable = false
    img.decoding = 'async'
    img.src = './assets/present/'+lot.model+'.webp?v=4.2.3'
  }

  place(view,review,light,test,dragging) {
    const { focus, camera, subject, zoom, pivot, renderer, canvasHeight:h, canvasWidth:w } = view
    const canvas = renderer.domElement
    const img = this.image
    const r = pivot.rotation
    const show = img && img.complete && img.naturalWidth===archive.size &&
      subject?.userData.calibrated && focus.visible && !test && !light && !review?.clue &&
      !dragging && (review || zoom===1 && !view.inMotion) &&
      r.x===this.pose[0] && r.y===this.pose[1] && r.z===this.pose[2]
    if (!show) {
      if (this.layer) this.hide(canvas)
      return false
    }
    if (!this.layer) {
      this.layer = document.createElement('div')
      this.layer.className = 'presentation'
      this.layer.setAttribute('aria-hidden','true')
      this.layer.append(img)
      canvas.before(this.layer)
      canvas.dataset.present = subject.name
    }
    const centre = focus.position.clone().project(camera)
    const size = archive.span * focus.scale.x * camera.zoom * h/10
    const x = w*(1+centre.x)/2-size/2
    const y = h*(1-centre.y)/2-size/2
    const style = this.layer.style
    style.transform = 'translate3d('+x+'px,'+y+'px,0) scale('+(size/archive.size)+')'
    this.layer.classList.toggle('on-desk',view.shadow.visible)
    return true
  }

  hide(canvas) {
    this.layer?.remove()
    this.layer = null
    delete canvas.dataset.present
  }
}

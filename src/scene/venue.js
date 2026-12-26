import * as T from 'three'
import { Pawnshop } from './set.js'

// The scenery and the animated visitor use exactly the same perspective.
// Freeze only the scenery between lighting/camera changes. A second pass
// with a depth-only copy of the real countertop hides the visitor's legs.
// The foreground inspection camera (including its touch rays) stays intact.
export class Venue {
  constructor(counter, canvas) {
    this.canvas = canvas
    this.counter = counter
    // A fitting session may supply its own local GLBs. Read the set and
    // cast through the same loader so a rehearsal never needs a server.
    const startup = counter.startup
    this.set = new Pawnshop(counter.renderer, counter.env, counter.load, startup)
    this.camera = new T.PerspectiveCamera()
    this.cache = new Map()
    const enter = ok => {
      if (ok && !this.set.mask.parent) {
        this.set.mask.visible = false
        counter.room.add(this.set.mask)
      }
      return ok
    }
    this.ready = this.set.ready.then(ok => {
      // Late furnishings must not replace an exposure during appraisal.
      // On a software GPU even a second readback of the same room can
      // keep pointer events queued for seconds. Refresh on the next visit.
      const fixed = startup && counter.subject && (!counter.receiving || (counter.economy && this.last != null))
      if (this.set.mask?.parent && !fixed) {
        this.invalidate()
        counter.invalidate()
      }
      return enter(ok)
    })
    // A slow peripheral prop shouldn't replace an already loaded Tripo
    // counter. The telephone is the only optional scan in its depth mask.
    if (startup?.priority || startup?.light) {
      // Use the matching Tripo exposure as soon as the active lot arrives.
      this.entrance = false
    } else {
      this.entrance = Promise.race([this.ready, new Promise(resolve => setTimeout(() => {
        try { resolve(enter(!!this.set.library.telephone && this.set.open())) }
        catch { resolve(false) }
      }, startup ? 2500 : 7000))])
    }
  }

  invalidate() {
    for (const canvas of this.cache.values()) canvas.width = canvas.height = 0
    this.cache.clear()
    this.last = null
  }

  visit(index) {
    if (this.index === index) return
    this.index = index
    this.invalidate()
  }

  hide() {
    this.canvas.hidden = true
    this.last = null
  }

  copy(to) {
    const src = this.counter.renderer.domElement
    if (to.width !== src.width) to.width = src.width
    if (to.height !== src.height) to.height = src.height
    to.getContext('2d', { alpha: false }).drawImage(src,0,0)
  }

  background(uv) {
    if (uv === this.last) return
    const { set, counter, canvas } = this
    let cached = this.cache.get(uv)
    // A second synchronous readback of the entire room can block pointer
    // input for seconds on software WebGL. Shade only the photograph of
    // the set. The guest, lot, ink and raycasts still use their 3D pass.
    const reuse = !cached && uv && counter.economy && counter.startup && !counter.scale && this.weather?.lamp && this.cache.has(false)
    if (reuse) cached = this.cache.get(false)
    if (!cached) {
      const ratio = Math.min(counter.fullRatio, Math.sqrt((counter.economy ? 650000 : 1400000)/(counter.renderer.domElement.clientWidth*counter.renderer.domElement.clientHeight)))
      if (counter.renderer.getPixelRatio() !== ratio) counter.setResolution(ratio)
      set.counter(counter.w/10, uv, this.index)
      this.weather = set.weather()
      this.camera.copy(set.camera)
      cached = document.createElement('canvas')
      this.copy(cached)
      this.cache.set(uv, cached)
    }
    canvas.width = cached.width
    canvas.height = cached.height
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.drawImage(cached,0,0)
    if (reuse) {
      const { width, height } = canvas
      const x = this.weather.lamp.x*width, y = this.weather.lamp.y*height
      const shade = ctx.createRadialGradient(x,y,.065*height,x,y,.55*height)
      shade.addColorStop(0,'#302455')
      shade.addColorStop(.42,'#7979db')
      shade.addColorStop(1,'#c1ccff')
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = shade
      ctx.fillRect(0,0,width,height)
      ctx.globalCompositeOperation = 'source-over'
    }
    canvas.hidden = false
    this.last = uv
  }

  block(uv, push) {
    const { counter, camera } = this
    if (this.set.mask) this.set.mask.visible = !counter.quick
    if (counter.quick) {
      // The desktop and portrait room plates are rendered from this same
      // camera. Only a depth occluder is needed to seat a live visitor.
      if (!this.edge) {
        this.edge = new T.Mesh(new T.BoxGeometry(9,1.25,3),
          new T.MeshBasicMaterial({ colorWrite:false }))
        this.edge.position.set(0,-.625,.48)
        this.edge.renderOrder = -5
        counter.room.add(this.edge)
      }
      this.canvas.hidden = true
      this.weather = null
      this.set.frameCounter(counter.w/10,0)
      this.camera.copy(this.set.camera)
    } else this.background(uv >= .5)
    if (this.edge) this.edge.visible = counter.quick
    const factor = counter.compact ? .413 : .293
    counter.company.scale.setScalar(factor)
    counter.company.position.set(0, counter.compact ? -.414 : .032, -1.46+2.58*factor)
    if (camera.zoom !== 1+push || counter.quick) {
      camera.zoom = 1+push
      camera.updateProjectionMatrix()
      this.canvas.style.transform = push ? 'scale(' + (1+push) + ')' : ''
    }
    return camera
  }
}

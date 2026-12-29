import { retakeRevision } from '../retakes.js'
import * as T from 'three'
import { Pawnshop } from './set.js'
import { counterAspect, weatherAt } from './exposure.js'
import entrance from '../arrivals/shop.webp'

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
    // The desktop opening plate is already embedded for late arrivals.
    // On software GL it also avoids compiling the room's entire lighting
    // pass before the first line of dialogue. Keep the real camera, depth
    // mask, weather, actor and lot. A fit or a hardware GPU uses the set.
    if (startup && counter.economy && !counter.touch && !startup.light) {
      this.opening = new Image()
      this.opening.src = entrance
    }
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
    this.framing = null
    this.last = null
  }

  visit(index) {
    if (this.index === index) return
    this.index = index
    this.invalidate()
    this.plates = null
    if (this.counter.startup && (this.set.fixedView || this.counter.economy) &&
        index < 3 && !this.counter.startup.light) {
      const plates = this.plates = [new Image(),new Image()]
      for (const [i,img] of plates.entries()) {
        img.decoding = 'async'
        img.fetchPriority = 'low'
        img.onload = () => {
          if (this.plates === plates && Number(this.counter.uv>=.5) === i) this.counter.invalidate()
        }
        img.src = './assets/plates/'+index+(i?'-uv':'')+'.webp?v='+(retakeRevision || '4.2.1')
      }
    }
  }

  hide() {
    this.canvas.hidden = true
    this.invalidate()
  }

  copy(to) {
    const src = this.counter.renderer.domElement
    if (to.width !== src.width) to.width = src.width
    if (to.height !== src.height) to.height = src.height
    to.getContext('2d', { alpha: false }).drawImage(src,0,0)
  }

  plateBackground(uv) {
    const {counter,canvas} = this
    const aspect = counter.w/10
    const plate = (!counter.quick || this.set.fixedView) && this.plates?.[Number(uv)]
    const ready = plate?.naturalHeight && !counter.compact && !counter.still &&
      aspect <= plate.naturalWidth/plate.naturalHeight
    // The embedded arrival is always underneath, including on file:
    // when a separate image failed or a narrow split view is in use.
    if (canvas.hidden !== !ready) canvas.hidden = !ready
    if (!ready) {
      this.last = null
      this.weather = null
      return
    }
    if (this.last === uv) return
    // Setting either attribute, even to its current value, discards the
    // backing store. Both light plates cover the entire crop and are opaque.
    const width = Math.round(plate.naturalHeight * aspect)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== plate.naturalHeight) canvas.height = plate.naturalHeight
    canvas.getContext('2d',{alpha:false}).drawImage(plate,Math.round((width-plate.naturalWidth)/2),0)
    this.weather = weatherAt(this.index,aspect)
    this.last = uv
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
      const aspect = counter.w / 10
      const plate = this.opening
      cached = document.createElement('canvas')
      if (!uv && this.index === 0 && !counter.compact && plate?.naturalHeight &&
          aspect <= plate.naturalWidth / plate.naturalHeight) {
        set.alignCounter(aspect, false, 0)
        // The lens has a fixed vertical FOV. Crop the wide plate at its
        // optical centre so the counter edge, rain and lamp still line up.
        cached.height = plate.naturalHeight
        cached.width = Math.round(cached.height * aspect)
        const left = Math.round((cached.width - plate.naturalWidth) / 2)
        cached.getContext('2d', { alpha:false }).drawImage(plate, left, 0)
      } else {
        const ratio = Math.min(counter.fullRatio, Math.sqrt((counter.economy ? 650000 : 1400000)/(counter.renderer.domElement.clientWidth*counter.renderer.domElement.clientHeight)))
        if (counter.renderer.getPixelRatio() !== ratio) counter.setResolution(ratio)
        set.counter(aspect, uv, this.index)
        this.copy(cached)
      }
      this.weather = set.weather()
      this.camera.copy(set.camera)
      this.cache.set(uv, cached)
    }
    if (canvas.width !== cached.width) canvas.width = cached.width
    if (canvas.height !== cached.height) canvas.height = cached.height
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
    if (!counter.quick) this.framing = null
    if (counter.quick) {
      // The desktop and portrait room plates are rendered from this same
      // camera. Only a depth occluder is needed to seat a live visitor.
      if (!this.edge) {
        this.edge = new T.Mesh(new T.BoxGeometry(9,1.25,3),
          new T.MeshBasicMaterial({ colorWrite:false }))
        // Match the rear lip of hd_counter at z = -.894, measured
        // against all three 720p exposures. Using the cabinet's centre
        // for this box cut the jacket 10–11 pixels above the wood.
        this.edge.position.set(0,-.625,1.5-.894)
        this.edge.renderOrder = -5
        counter.room.add(this.edge)
      }
      this.plateBackground(uv >= .5)
      const index = this.last == null ? 0 : this.index
      if (this.framing !== index) {
        this.set.frameCounter(counter.w/10,index)
        camera.copy(this.set.camera)
        this.framing = index
      }
    } else if (this.plates?.[Number(uv>=.5)]?.naturalHeight && !counter.compact && counter.w/10 <= counterAspect) {
      // Software GL also benefits from avoiding a second full shop readback.
      // Keep the actual geometry for the counter's occlusion mask.
      if (this.last !== (uv >= .5)) {
        this.plateBackground(uv >= .5)
        this.set.alignCounter(counter.w/10,uv >= .5,this.index)
        camera.copy(this.set.camera)
      }
    } else this.background(uv >= .5)
    if (this.edge) this.edge.visible = counter.quick
    const factor = counter.compact ? .413 : .293
    counter.company.scale.setScalar(factor)
    counter.company.position.set(0, counter.compact ? -.414 : .032, -1.46+2.58*factor)
    if (camera.zoom !== 1+push) {
      camera.zoom = 1+push
      camera.updateProjectionMatrix()
    }
    if (this.push !== push) {
      this.canvas.style.transform = push ? 'scale(' + (1+push) + ')' : ''
      this.push = push
    }
    return camera
  }
}

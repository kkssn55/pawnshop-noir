import * as T from 'three'
import { motionDetail, warmMotion } from './motion.js'
import { Pawnshop } from './set.js'
import { disposeObject } from './craft.js'
import { dressVito } from './wardrobe.js'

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
    // On a phone the first two transfers belong to this visit. The film
    // index buffer and the lobby actor have no role in examining a lot.
    if (startup && !startup.light) {
      Promise.resolve(startup.priority).then(warmMotion)
    }
    this.camera = new T.PerspectiveCamera()
    this.cache = new Map()
    this.sequence = 0
    this.lean = this.target = 0
    const enter = ok => {
      if (ok && !this.set.mask.parent) {
        this.set.mask.visible = false
        counter.room.add(this.set.mask)
      }
      return ok
    }
    this.ready = this.set.ready.then(ok => {
      if (this.set.mask?.parent) {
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
    delete this.counter.renderer.domElement.dataset.lobby
    for (const canvas of this.cache.values()) canvas.width = canvas.height = 0
    this.cache.clear()
    this.titleDrawn = this.last = null
  }

  visit(index) {
    if (this.index === index) return
    this.index = index
    this.invalidate()
  }

  lobby() {
    const session = ++this.sequence
    this.titleDrawn = null
    this.last = null
    if (this.star) disposeObject(this.star)
    this.star = null
    this.lean = this.target = 0
    this.opened = performance.now()
    this.canvas.hidden = true
    // The opening is Vito's calling card. Never substitute a different
    // visitor when loading is slow, or borrow the first customer's rig.
    if (this.counter.startup?.light) return
    const pending = this.counter.startup?.priority
      ? this.ready.then(ok => ok && session === this.sequence ? this.counter.load('vito') : null)
      : this.counter.load('vito')
    Promise.all([this.ready, pending]).then(([ok, star]) => {
      if (!star) return
      if (!ok || this.sequence !== session) return disposeObject(star)
      dressVito(star, this.set.library.coat_rack)
      this.star = star
    })
  }

  leaveLobby() {
    this.sequence++
    delete this.counter.renderer.domElement.dataset.lobby
    if (this.star) disposeObject(this.star)
    this.star = null
    this.canvas.hidden = true
    this.last = null
    if (this.set.available) this.set.reset()
  }

  copy(to) {
    const src = this.counter.renderer.domElement
    if (to.width !== src.width) to.width = src.width
    if (to.height !== src.height) to.height = src.height
    to.getContext('2d', { alpha: false }).drawImage(src,0,0)
  }

  title(now, reduce) {
    const { counter, star, set } = this
    // Leave the instant Start path free of a synchronous first readback
    // on drivers that rasterize every triangle on the CPU.
    if ((reduce || counter.economy) && now - this.opened < 4400) return
    if (!star || this.titleDrawn && (reduce || counter.economy || now - this.titleDrawn < 1000/25)) return
    if (this.titleDrawn && now - this.titleDrawn > 165) this.slow++
    if (this.slow >= 4) counter.economy = true
    if (!this.titleDrawn) {
      this.slow = 0
      this.first = now
      set.reset()
      set.lighting()
      this.lead = new T.Group()
      this.lead.add(star)
      set.props.add(this.lead)
      set.nodes.coat_rack.visible = false
      set.nodes.armchair.visible = false
      set.nodes.neon_sign.position.x = counter.compact ? -.64 : -.41
    }
    const t = reduce ? 0 : (now - this.first)/1000
    const tall = counter.compact
    const aspect = counter.w/10
    this.lean += ((reduce ? 0 : this.target) - this.lean)*.11
    const drift = Math.sin(t*.316) + 1.75*this.lean
    const cx = tall ? .054 : Math.max(.44, aspect*.389)
    this.lead.position.set(cx,-.026+.006*Math.sin(t*1.91),-1.47)
    this.lead.rotation.y = (tall ? -.22 : -.49) + Math.sin(t*.73)*.056
    this.lead.scale.setScalar(tall ? .259 : .322)
    const fov = tall ? 49.6 : 33.5
    const focus = tall
      ? set.aim([.3+drift*.075,.77,1.38],[.011,.087,-1.33],fov,aspect)
      : set.aim([.49+drift*.102,.86,1.81],[Math.min(.02, cx-.73),.598,-1.28],fov,aspect,-.013)
    const ratio = Math.min(counter.fullRatio, Math.sqrt(1550000/(counter.renderer.domElement.clientWidth*counter.renderer.domElement.clientHeight)))
    if (counter.renderer.getPixelRatio() !== ratio) counter.setResolution(ratio)
    const still = reduce || counter.economy
    const live = counter.renderer.domElement
    const restore = !still && counter.touch && motionDetail(set.scene)
    try {
      set.expose({ focus:focus-.085, iris:.024, time:t, dust:.43, lift:.96 })
    } finally { if (restore) restore() }
    if (still) {
      this.copy(this.canvas)
      this.canvas.hidden = false
      delete live.dataset.lobby
    } else {
      // Present the moving camera directly. Avoid a full-frame readback
      // and a second browser upload on every tick of the opening.
      this.canvas.hidden = true
      live.dataset.lobby = ''
    }
    this.titleDrawn = now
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

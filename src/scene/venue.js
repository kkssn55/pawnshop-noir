import { retakeRevision } from '../retakes.js'
import * as T from 'three'
import { Pawnshop } from './set.js'
import { shadeCounter } from './matte.js'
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
    // Preserve the embedded opening for the optional live comparison.
    if (startup && counter.economy && !counter.touch && !startup.light && !startup.prerender) {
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
    this.flat = false
    delete this.canvas.dataset.flat
  }

  visit(index) {
    if (this.index === index) return
    this.index = index
    this.invalidate()
    this.plates = null
    if (this.counter.startup && (this.set.fixedView || this.counter.economy) &&
        index < 3 && !this.counter.startup.light) {
      // The HD studio supplies its own matching room, including the phone.
      const hd = this.counter.photo && !this.counter.startup.mobile && !retakeRevision &&
        this.counter.canvasHeight*this.counter.fullRatio > 750
      const folder = hd ? 'plates-hd' : 'plates'
      const plates = this.plates = [new Image(),new Image()]
      for (const [i,img] of plates.entries()) {
        img.decoding = 'async'
        img.fetchPriority = 'low'
        img.onload = () => {
          if (this.plates !== plates) return
          if (this.counter.photo) this.counter.exhibit = null
          else if (Number(this.counter.uv>=.5) === i) this.counter.invalidate()
        }
        img.src = './assets/'+folder+'/'+index+(i?'-uv':'')+'.webp?v='+(retakeRevision || '4.2.3')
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

  // Compose the two most frequent views behind the arrival still. If
  // an optional picture has not arrived, draw it on demand as before.
  prepareBackdrop(uv) {
    const {counter,plates,cache} = this
    const shot = plates?.[+uv], photo = counter.photo
    if (cache.has(uv) || !shot?.naturalHeight || !photo?.cover?.naturalWidth ||
        counter.compact || counter.w/10>shot.naturalWidth/shot.naturalHeight) return
    photo.select(uv,null,null)
    const pic = document.createElement('canvas')
    pic.width = Math.round(shot.naturalHeight*counter.w/10)
    pic.height = shot.naturalHeight
    const ctx = pic.getContext('2d',{alpha:false})
    if (!ctx) return
    this.paintPlate(ctx,shot,uv,true,null)
    cache.set(uv,pic)
  }

  paintPlate(ctx,plate,uv,flat,review) {
    const {counter} = this
    const {width,height} = ctx.canvas
    const weather = weatherAt(this.index,counter.w/10)
    ctx.drawImage(plate,Math.round((width-plate.naturalWidth)/2),0)
    if (counter.photo) {
      const paint = counter.photo.exposure(width,height)
      if (flat) counter.startup.rain?.paint(ctx,width,height,.68,weather)
      paint(ctx,width,height)
      if (flat) shadeCounter(ctx,uv,review)
      else weather.mask = paint
    }
    return weather
  }

  plateBackground(uv,review) {
    const {counter,canvas} = this
    const aspect = counter.w/10
    const plate = (!counter.quick || this.set.fixedView) && this.plates?.[Number(uv)]
    const photo = counter.photo
    const take = photo?.select(uv,review ? null : counter.reaction,review)
    const ready = !!(plate?.naturalHeight && !counter.compact && (!counter.still || photo?.sheet?.naturalWidth) &&
      aspect <= plate.naturalWidth/plate.naturalHeight)
    // The embedded arrival is always underneath, including on file:
    // when a separate image failed or a narrow split view is in use.
    if (canvas.hidden !== !ready) canvas.hidden = !ready
    if (photo) {
      const info = counter.renderer.domElement.dataset
      const type = ready ? 'prerender' : 'portrait'
      if (info.backdrop !== type) info.backdrop = type
    }
    if (!ready) {
      this.flat = false
      this.last = null
      this.weather = null
      return
    }
    const flat = !!(photo && (review || counter.lift > 0))
    if (this.last === uv && this.take === take && flat === this.flat) return
    if (photo && flat && !review && !counter.reaction) photo.prepare(uv)
    // A reaction changes only the customer's silhouette. Clip to its
    // entire range, including the hat, shoulders and falling sweat.
    const expression = this.last===uv && this.take>=0 && flat && this.flat && !review
    this.flat = flat
    canvas.toggleAttribute('data-flat',flat)
    this.take = take
    // Setting either attribute, even to its current value, discards the
    // backing store. Both light plates cover the entire crop and are opaque.
    const width = Math.round(plate.naturalHeight * aspect)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== plate.naturalHeight) canvas.height = plate.naturalHeight
    const ctx = canvas.getContext('2d',{alpha:false})
    const cached = flat && !review && !counter.reaction && this.cache.get(uv)
    if (expression) {
      const area = photo.bounds(width,canvas.height)
      ctx.save()
      ctx.beginPath()
      ctx.rect(Math.floor(area.left)-2,Math.floor(area.top)-2,Math.ceil(area.width)+5,Math.ceil(area.height)+5)
      ctx.clip()
    }
    try {
      if (cached) {
        ctx.drawImage(cached,0,0)
        this.weather = null
      } else this.weather = this.paintPlate(ctx,plate,uv,flat,review)
    } finally {
      if (expression) ctx.restore()
    }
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

  block(uv, push, review) {
    const { counter, camera } = this
    if (this.set.mask) this.set.mask.visible = !counter.quick
    if (!counter.quick) this.framing = null
    if (counter.photo) {
      this.plateBackground(uv>=.5,review)
      this.zoom(push)
      return null
    }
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
    this.zoom(push)
    return camera
  }

  zoom(push) {
    if (this.push !== push) {
      this.canvas.style.transform = push ? 'scale(' + (1+push) + ')' : ''
      this.push = push
    }
  }
}

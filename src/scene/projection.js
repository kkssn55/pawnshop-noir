import { cast, Reels } from './shots.js'

// One WebGL context for the entire game, including letterboxed interludes.
// No second copies of the Tripo maps, and no per-frame canvas readback.
export class Projection {
  constructor(counter, id) {
    this.counter = counter
    this.renderer = counter.renderer
    this.canvas = this.renderer.domElement
    this.ready = cast(counter, id).then(models => {
      if (this.closed || !models) return false
      this.shots = new Reels(counter.venue.set,id,models,counter.economy)
      return true
    })
  }

  attach(before) {
    if (!this.canvas.isConnected || this.home || !this.shots) return
    this.home = this.canvas.nextSibling
    this.counter.projecting = true
    // Discard both the receipt and its depth buffer while still hidden.
    // Even a same-size landscape canvas may contain an earlier tabletop.
    this.renderer.setRenderTarget(null)
    this.renderer.clear(true,true,true)
    before.before(this.canvas)
    this.quality = this.counter.economy ? 512 : this.counter.touch ? 1152 : 1536
    if (this.counter.touch) this.shots.reduceDetail()
    this.time = this.at = -1
    this.count = 0
    this.orbit = {x:0,y:0,zoom:1}
    this.listeners = new AbortController()
    const on = (name,method) => this.canvas.addEventListener(name,method,{signal:this.listeners.signal})
    const point = e => this.counter.venue.point(e)
    const touches = new Map()
    const pinch = () => {
      const [a,b] = touches.values()
      return Math.max(1, Math.hypot(b.x-a.x,b.y-a.y))
    }
    on('pointerdown',e => {
      if (e.button !== 0 || touches.size >= (this.orbit.inspect ? 2 : 1)) return
      touches.set(e.pointerId,point(e))
      this.pointer = true
      this.canvas.setPointerCapture(e.pointerId)
    })
    on('pointermove',e => {
      const from = touches.get(e.pointerId)
      if (!from) return
      const p=point(e), start=touches.size===2 ? pinch() : 0
      touches.set(e.pointerId,p)
      if (start) return this.magnify(this.orbit.zoom*pinch()/start)
      const distance=this.canvas.clientHeight*.38
      const bound = value => Math.max(-1,Math.min(1,value))
      this.orbit.x=bound(this.orbit.x+(p.x-from.x)/distance)
      this.orbit.y=bound(this.orbit.y+(p.y-from.y)/distance)
      this.moved = performance.now()
    })
    on('lostpointercapture',e => {
      touches.delete(e.pointerId)
      this.pointer = touches.size > 0
    })
    on('wheel',e => {
      if (!this.orbit.inspect) return
      e.preventDefault()
      this.magnify(this.orbit.zoom * Math.exp(-.0016*e.deltaY))
    })
    this.renderer.shadowMap.autoUpdate = !this.counter.economy
    this.renderer.shadowMap.needsUpdate = !this.counter.economy
  }

  inspect(held) {
    if (!this.orbit) return
    this.orbit.inspect = held
    if (!held) this.orbit.zoom = 1
    this.moved = performance.now()
  }

  magnify(value) {
    if (!this.orbit?.inspect) return
    this.orbit.zoom = Math.min(2.5,Math.max(1,value))
    this.moved = performance.now()
    this.onZoom?.(this.orbit.zoom)
  }

  // Render and read in the same user gesture. The normal WebGL buffer is
  // discarded after presenting. Avoid preserveDrawingBuffer on mobile.
  photo(time) {
    if (!this.home || !this.orbit.inspect || this.closed) return
    this.draw(time,false,true,true,true)
    return this.canvas.toDataURL('image/jpeg',.965)
  }

  draw(time, reduce, force = false, held = false, photo = false) {
    if (!this.home) return
    const now = performance.now()
    const r = this.renderer
    const gl = r.getContext()
    if (gl.isContextLost()) throw Error('WebGL context unavailable')
    // Never queue up dozens of expensive frames behind an older handset.
    // The soundtrack, controls and accessible captions run independently.
    const still = photo || held && !this.pointer && now-(this.moved || 0)>260
    const fill = this.canvas.parentElement?.id==='wire'
    const width = fill ? Math.max(this.canvas.clientWidth,this.canvas.clientHeight*16/9) : this.canvas.clientWidth
    const wide = photo ? 1280 : Math.min(still ? 1280 : fill && this.counter.economy ? 992 : this.quality,width*devicePixelRatio)
    const size = Math.max(1,Math.round(wide/16))
    const changed = this.at<this.moved || still !== this.still || this.canvas.width!==16*size
    if (!force && !changed && Math.abs(time-this.time) < 1/30) return
    if (this.fence) {
      if (!force && gl.clientWaitSync(this.fence,0,0) === gl.TIMEOUT_EXPIRED) return
      gl.deleteSync(this.fence)
      this.fence = null
      if (!force) {
        const dt = now-this.at
        if (this.counter.economy) {
          // Let the compositor present, process taps and advance the
          // soundtrack. There is no fixed wait after a slow frame.
          return
        }
        if (this.count>2 && !this.still && !held) {
          this.slow = dt>66 ? (this.slow || 0)+1 : 0
          if (this.slow >= 3) {
            this.shots.reduceDetail()
            this.quality = Math.max(704,Math.floor(this.quality*.77))
            this.slow = 0
          }
        }
      }
    }
    // Resizing clears the back buffer. Throttle before touching its size
    // so that pausing on a single media timestamp cannot leave it blank.
    if (this.counter.economy && !force && now-this.at < 100) return
    // Stop on the original scan. Scrubbing or orbiting reuses the
    // motion topology until the player lets the camera come to rest.
    if (still !== this.still) {
      if (still) {
        this.quick = !!this.shots.restore
        this.shots.fullDetail()
      } else if (this.quick) this.shots.reduceDetail()
      this.still = still
    }
    if (this.canvas.width !== 16*size || this.canvas.height !== 9*size) {
      r.setDrawingBufferSize(16*size,9*size,1)
      r.setViewport(0,0,16*size,9*size)
    }
    if (!held && !this.pointer && this.at > 0) {
      const damping = Math.exp(-Math.min(now-this.at,300)/380)
      this.orbit.x *= damping
      this.orbit.y *= damping
    }
    this.shots.draw(time,reduce && !held,this.orbit)
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    this.at = now
    this.time = time
    this.count++
    return true
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.listeners?.abort()
    const gl = this.renderer.getContext()
    if (this.fence) gl.deleteSync(this.fence)
    this.shots?.close()
    if (!this.home) return
    this.renderer.shadowMap.autoUpdate = true
    this.home.before(this.canvas)
    this.counter.projecting = false
    this.counter.resize()
    this.home = null
  }
}

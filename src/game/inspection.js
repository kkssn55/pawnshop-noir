import { clamp } from '../scene/craft.js'

const HALF_PI = Math.PI / 2
const HOLD = 230
// Input can queue behind a shader upload. Measure a hold from the events
// themselves so that a delayed handler cannot turn a drag into a UV sweep.
const inputTime = e => Number.isFinite(e.timeStamp) ? e.timeStamp : performance.now()
const midpoint = points => {
  const [a,b] = points.values()
  return {x:(a.x+b.x)/2, y:(a.y+b.y)/2}
}
const distance = points => {
  const [a, b] = points.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export class Inspection {
  constructor(surface, counter, active, discover, point) {
    this.surface = surface
    this.counter = counter
    this.active = active
    this.discover = discover
    this.point = point
    this.pointers = new Map()
    this.spot = surface.querySelector('#beam')
    this.reset([0, 0, 0])
    // Discovery runs on pointerup. A synthetic click at the same touch
    // coordinate would otherwise activate the newly opened evidence sheet.
    surface.addEventListener('touchstart', e => {
      if (!e.target.closest('[data-action=site]')) e.preventDefault()
    }, { passive: false })
    surface.addEventListener('pointerdown', e => this.down(e))
    surface.addEventListener('pointermove', e => this.move(e))
    surface.addEventListener('pointerup', e => this.up(e))
    surface.addEventListener('pointercancel', e => this.up(e))
    surface.addEventListener('lostpointercapture', e => this.pointers.delete(e.pointerId))
    surface.addEventListener('wheel', e => {
      if (!this.active()) return
      e.preventDefault()
      this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.048 : 0.0014)), this.macro ? this.point(e) : null)
    }, { passive: false })
  }

  reset(pose) {
    this.macro = false
    this.counter.macro = 0
    this.counter.panX = this.counter.panY = 0
    this.angles = [...pose]
    this.target = [...pose]
    this.magnification = 1
    this.pointers.clear()
    this.hasMoved = false
    this.settle = 0
    this.lastTap = null
    this.centerLamp()
  }

  centerLamp() {
    this.stillFor = null
    this.aim = null
    this.counter.beam = null
    if (this.spot) this.spot.hidden = true
  }

  // Quick drags rotate as usual. On a touch screen the player can tap
  // to light a spot, or hold for a moment and slowly sweep the lamp.
  illuminate(on) {
    if (!this.spot) return
    if (!on) {
      if (!this.spot.hidden) this.centerLamp()
      return
    }
    const w=this.counter.canvasWidth, h=this.counter.canvasHeight
    const {focus,camera}=this.counter
    const center = this.aim ? null : focus.position.clone().project(camera)
    const x = Math.round(this.aim?.x ?? (1+center.x)*w/2)
    const y = Math.round(this.aim?.y ?? (1-center.y)*h/2)
    const radius = clamp(Math.min(w,h)*.162,68,134)
    const last = this.counter.beam
    if (last && Math.abs(x-last.x)<3 && Math.abs(y-last.y)<3 && w===last.w && h===last.h) return
    this.stillFor = null
    // A mouse can trace the ink without a button down. Only a new
    // projected spot earns the same staging grace as a turn or pinch.
    this.counter.lastGesture=performance.now()
    this.counter.beam={x,y,w,h,radius}
    this.spot.hidden=false
    this.spot.style.cssText=`width:${2*radius}px;height:${2*radius}px;transform:translate3d(${x-radius}px,${y-radius}px,0)`
  }

  // Swap lenses, not poses. Preserve the player's wheel/pinch setting
  // and leave the object turned to the very same scratch on return.
  setMacro(on) {
    if (on === this.macro) return
    if (on) {
      this.savedZoom = this.magnification
      this.counter.panX = this.counter.panY = 0
    }
    this.magnification = on ? 1 : this.savedZoom
    this.macro = on
    this.stillFor = null
  }

  // Move the optical centre in fractions of the viewport. The object stays
  // on its own pivot, and the same projection drives ink and pointer tests.
  pan(dx, dy) {
    if (!this.macro) return
    const c = this.counter
    c.panX = clamp(c.panX + dx / c.canvasWidth, -.29, .29)
    c.panY = clamp(c.panY + dy / c.canvasHeight, -.36, .36)
    this.stillFor = null
    this.aim = null
  }

  zoomBy(multiplier, anchor = null) {
    if (multiplier !== 1) this.stillFor = null
    const c = this.counter
    const previous = this.magnification
    this.magnification = clamp(previous * multiplier, 0.76, c.compact ? 1.34 : 1.61)
    if (this.macro && anchor) {
      const delta = 1 - this.magnification / previous
      this.pan(delta*(anchor.x - (.5+c.panX)*c.canvasWidth),
        delta*(anchor.y - (.5+c.panY)*c.canvasHeight))
    }
  }

  rotate(yaw, pitch) {
    this.target[0] = clamp(this.target[0] + pitch, -HALF_PI, HALF_PI)
    this.target[1] += yaw
    this.target[2] *= 0.72
  }

  face(normal) {
    this.stillFor = null
    this.aim=null
    const [x, y, z] = normal
    this.target = [Math.asin(clamp(y, -1, 1)), Math.hypot(x, z) < 1e-6 ? 0 : Math.atan2(-x, z), 0]
    // Take the shorter way around, even after multiple complete turns.
    this.target[1] += Math.round((this.angles[1] - this.target[1]) / (2 * Math.PI)) * 2 * Math.PI
  }

  flip() {
    this.face([0, 0, Math.cos(this.target[1]) > 0 && Math.abs(this.target[0]) < 1.4 ? -1 : 1])
  }

  down(e) {
    if (!this.active() || e.button !== 0) return
    this.stillFor = null
    if (this.pointers.size === 0) this.hasMoved = false
    const { x, y } = this.point(e)
    if (this.counter.beam) this.aim = {x,y}
    // A resize or orientation change clears the active pointers. Keep
    // this gesture's origin until then, so high-rate touchmove does not
    // flush layout after every marker, patience or lamp update.
    const start = inputTime(e)
    const received = performance.now()
    this.pointers.set(e.pointerId, {
      x, y, startX:x, startY:y, start, pan:this.macro && e.shiftKey,
      queuedUntil: received - start > HOLD ? received : null,
      left:e.clientX - x, top:e.clientY - y
    })
    this.surface.setPointerCapture(e.pointerId)
    if (this.pointers.size === 2) {
      this.hasMoved = true
      this.pinch = distance(this.pointers)
      this.anchor = midpoint(this.pointers)
      if (this.macro) for (const p of this.pointers.values()) p.paired = true
    }
  }

  move(e) {
    const point = this.pointers.get(e.pointerId)
    if (!this.active()) return
    if (!point) {
      if (!this.pointers.size && this.counter.beam && e.pointerType==='mouse') this.aim = this.point(e)
      return
    }
    const x = e.clientX - point.left, y = e.clientY - point.top
    const dx = x - point.x
    const dy = y - point.y
    point.x = x
    point.y = y
    if (this.pointers.size === 2) {
      const next = distance(this.pointers)
      const center = midpoint(this.pointers)
      if (this.pinch > 1 && next > 1) this.zoomBy(next / this.pinch, this.anchor)
      this.pan(center.x-this.anchor.x, center.y-this.anchor.y)
      this.pinch = next
      this.anchor = center
    } else if (this.pointers.size === 1) {
      if (point.paired) return
      if (point.pan) {
        this.hasMoved = true
        this.pan(dx,dy)
        return
      }
      if (!this.hasMoved && Math.hypot(point.x - point.startX, point.y - point.startY) > 5) {
        this.hasMoved = true
        // If both events queued together, their original spacing is real.
        // A fresh move immediately after a blocked touchstart is different.
        // The player has only just seen the press acknowledged, so don't
        // spend the entire hold interval waiting for that first frame.
        const time = inputTime(e)
        const start = point.queuedUntil != null && time >= point.queuedUntil ? point.queuedUntil : point.start
        point.sweep = this.counter.beam && time - start > HOLD
      }
      if (!this.hasMoved) return
      if (point.sweep) { this.aim={x,y}; return }
      this.aim=null
      const step = Math.PI / clamp(this.counter.canvasWidth * 0.24, 150, 360)
      this.rotate(dx * step, dy * step)
      this.angles = [...this.target]
    }
  }

  up(e) {
    if (!this.pointers.delete(e.pointerId) || !this.active() || this.hasMoved || e.type !== 'pointerup') return
    // Pick the nearest glint when two padded touch targets overlap.
    let clicked, distance = Infinity
    for (const node of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (!node.matches('.marker')) continue
      const rect = node.getBoundingClientRect()
      const gap = Math.hypot(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2)
      if (gap < distance) {
        distance = gap
        clicked = node
      }
    }
    if (clicked) {
      this.discover(Number(clicked.dataset.index))
      this.lastTap = null
      return
    }
    const now = performance.now()
    if (this.lastTap && now - this.lastTap.time < 350 &&
        Math.hypot(this.lastTap.x - e.clientX, this.lastTap.y - e.clientY) < 29) {
      this.flip()
      this.lastTap = null
    } else {
      this.lastTap = { time: now, x: e.clientX, y: e.clientY }
    }
  }

  // Pointer events can arrive between two animation callbacks. A staging
  // task must also respect the first down, wheel tick and lens change.
  get occupied() {
    const {beam}=this.counter
    if (beam && this.aim && (Math.abs(Math.round(this.aim.x)-beam.x)>=3 ||
        Math.abs(Math.round(this.aim.y)-beam.y)>=3)) return true
    return !!this.pointers.size || this.counter.inMotion ||
      this.counter.macro !== Number(this.macro) || this.counter.zoom !== this.magnification ||
      this.angles.some((a,i)=>a !== this.target[i])
  }

  // A held finger can move a lamp without turning the object.
  get manipulating() {
    if (!this.hasMoved || !this.pointers.size) return false
    return this.pointers.size > 1 || !this.pointers.values().next().value.sweep
  }

  // The gesture and its last sharp frame belong to the player. Give
  // them a moment to read a mark before an idle pose moves the guest.
  get canInterrupt() {
    // A pinch and the following turn are one inspection. On slow GPUs,
    // leave room to lift the second finger and grab the case again.
    const pause=this.counter.director?.protect?3:1.5
    return !this.pointers.size && !this.counter.settled?.pending && this.stillFor !== null && this.stillFor >= pause
  }

  update(dt, reduced) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 14)
    let turning = false
    const lens = Number(this.macro)
    let adjusting = this.counter.zoom !== this.magnification || this.counter.macro !== lens
    this.counter.macro += (lens - this.counter.macro) * k
    if (Math.abs(lens - this.counter.macro) < .001) this.counter.macro = lens
    for (let i = 0; i < 3; i++) {
      if (this.angles[i] !== this.target[i]) adjusting = true
      this.angles[i] += (this.target[i] - this.angles[i]) * k
      if (Math.abs(this.target[i] - this.angles[i]) < 0.0005) this.angles[i] = this.target[i]
      else turning = true
    }
    this.counter.pivot.rotation.set(...this.angles)
    this.zoomBy(1)
    this.counter.zoom += (this.magnification - this.counter.zoom) * k
    if (Math.abs(this.magnification-this.counter.zoom)<.0005) this.counter.zoom = this.magnification
    if (adjusting || turning || this.manipulating || this.magnification !== this.counter.zoom) this.settle = .12
    else this.settle = Math.max(0,(this.settle || 0)-dt)
    const wasMoving = this.counter.inMotion
    this.counter.inMotion = this.settle > 0
    // Start the reading window on the callback after the sharp draw.
    // A progressive exposure can take many frames after the finger lifts.
    if (this.pointers.size || adjusting || wasMoving || this.counter.inMotion ||
        this.counter.settled?.pending) this.stillFor = null
    else this.stillFor = this.stillFor === null ? 0 : this.stillFor + dt
  }
}

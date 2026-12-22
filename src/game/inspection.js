import { clamp } from '../scene/craft.js'

const HALF_PI = Math.PI / 2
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
      this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.048 : 0.0014)))
    }, { passive: false })
  }

  reset(pose) {
    this.angles = [...pose]
    this.target = [...pose]
    this.magnification = 1
    this.pointers.clear()
    this.hasMoved = false
    this.lastTap = null
  }

  zoomBy(multiplier) {
    const max = this.counter.compact ? 1.34 : 1.61
    this.magnification = clamp(this.magnification * multiplier, 0.76, max)
  }

  rotate(yaw, pitch) {
    this.target[0] = clamp(this.target[0] + pitch, -HALF_PI, HALF_PI)
    this.target[1] += yaw
    this.target[2] *= 0.72
  }

  face(normal) {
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
    if (this.pointers.size === 0) this.hasMoved = false
    const { x, y } = this.point(e)
    this.pointers.set(e.pointerId, { x, y, startX: x, startY: y })
    this.surface.setPointerCapture(e.pointerId)
    if (this.pointers.size === 2) {
      this.hasMoved = true
      this.pinch = distance(this.pointers)
    }
  }

  move(e) {
    const point = this.pointers.get(e.pointerId)
    if (!point || !this.active()) return
    const { x, y } = this.point(e)
    const dx = x - point.x
    const dy = y - point.y
    point.x = x
    point.y = y
    if (this.pointers.size === 2) {
      const next = distance(this.pointers)
      if (this.pinch > 1 && next > 1) this.zoomBy(next / this.pinch)
      this.pinch = next
    } else if (this.pointers.size === 1) {
      if (Math.hypot(point.x - point.startX, point.y - point.startY) > 5) this.hasMoved = true
      if (!this.hasMoved) return
      const step = Math.PI / clamp(this.surface.clientWidth * 0.24, 150, 360)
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

  update(dt, reduced) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 14)
    for (let i = 0; i < 3; i++) {
      this.angles[i] += (this.target[i] - this.angles[i]) * k
      if (Math.abs(this.target[i] - this.angles[i]) < 0.0005) this.angles[i] = this.target[i]
    }
    this.counter.pivot.rotation.set(...this.angles)
    this.zoomBy(1)
    this.counter.zoom += (this.magnification - this.counter.zoom) * k
  }
}

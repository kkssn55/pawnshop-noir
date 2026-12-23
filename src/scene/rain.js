import { seeded } from './craft.js'
import { keep } from './pictures.js'

// Short glints on the other side of the glass. The masonry and the shelves
// mask the rain because this canvas is behind every foreground mesh.
export class Rain {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    const rng = seeded(743)
    this.drops = Array.from({ length: 350 }, () => ({
      x: 0.151 + rng() * 0.678, y: rng(), speed: 0.1 + rng() * 1.1,
      length: 0.004 + rng() * 0.03, fade: 0.043 + rng() * 0.26
    }))
    this.resize()
    keep(canvas, () => { this.lastDraw = null })
  }

  resize() {
    this.canvas.width = this.canvas.clientWidth
    this.canvas.height = this.canvas.clientHeight
    this.lastDraw = null
  }

  draw(seconds) {
    if (this.lastDraw === seconds) return
    this.lastDraw = seconds
    const { width, height } = this.canvas
    const ctx = this.ctx
    ctx.clearRect(0, 0, width, height)
    const compact = width <= height * 1.1
    const h = height * (compact ? 0.422 : 0.579)
    const w = compact ? Math.max(width, h * 2.598) : width
    const offset = (width - w) * 0.54
    ctx.lineWidth = 0.92
    for (const drop of this.drops) {
      const f = (drop.y + seconds * drop.speed * 0.74) % 1
      const x = offset + w * (drop.x - 0.007 * f)
      const y = h * (0.24 + 0.727 * f)
      ctx.strokeStyle = Math.abs(drop.x - 0.656) < 0.048 ? '#ff9969' : '#adfaff'
      ctx.globalAlpha = drop.fade * Math.min(1, 7 * f, 9 * (1 - f))
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - 0.53, y + drop.length * h)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
}

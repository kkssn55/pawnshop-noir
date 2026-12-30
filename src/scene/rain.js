import { seeded } from './craft.js'

// Keep the weather canvas on the same CSS pixel grid as the counter.
// WebKit composites every transparent pixel, even during a turn where
// neither the glass nor the cigar moves. Leave room for the widest curl
// of smoke, the stroke and the glow at its foot.
export function weatherBounds(width, height, weather) {
  if (!weather || !width || !height) return [0, 0, width, height]
  const { ember, panes } = weather
  let left = ember.x * width - height * .1
  let right = ember.x * width + height * .1
  let top = (ember.y - .29) * height
  let bottom = (ember.y + .03) * height
  for (const p of panes) {
    left = Math.min(left, p.x * width)
    right = Math.max(right, (p.x + p.w) * width)
    top = Math.min(top, p.y * height)
    bottom = Math.max(bottom, (p.y + p.h) * height)
  }
  const x = Math.max(0, Math.floor(left) - 3)
  const y = Math.max(0, Math.floor(top) - 3)
  const w = Math.min(width, Math.ceil(right) + 3) - x
  const h = Math.min(height, Math.ceil(bottom) + 3) - y
  return w > 0 && h > 0 ? [x, y, w, h] : [0, 0, width, height]
}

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
    // Batch drops of the same tint and approximate transparency. A busy
    // shop has two panes, but at most 32 strokes instead of 700 per beat.
    this.bands = Array.from({length:8},(_,i)=>this.drops.filter(
      d=>Math.min(7,Math.floor((d.fade-.043)*8/.26))===i))
    this.resize()
  }

  resize() {
    const board = this.canvas.parentElement
    this.width = board.clientWidth
    this.height = board.clientHeight
    this.lastDraw = null
  }

  fit(bounds) {
    const [x, y, w, h] = bounds
    const c = this.canvas
    if (c.width !== w) c.width = w
    if (c.height !== h) c.height = h
    c.style.left = x + 'px'
    c.style.top = y + 'px'
    c.style.width = w + 'px'
    c.style.height = h + 'px'
    this.ctx.setTransform(1, 0, 0, 1, -x, -y)
  }

  draw(seconds, weather) {
    if (this.lastDraw != null && this.weather === weather &&
        seconds >= this.lastDraw && seconds-this.lastDraw < (weather?.mask ? 1/16 : 1/32)) return
    if (this.lastDraw == null || this.weather !== weather) {
      this.fit(weatherBounds(this.width, this.height, weather))
    }
    this.weather = weather
    this.lastDraw = seconds
    const { width, height } = this
    const ctx = this.ctx
    ctx.clearRect(0, 0, width, height)
    this.paint(ctx,width,height,seconds,weather)
  }

  paint(ctx,width,height,seconds,weather) {
    if (weather) {
      for (const [i,pane] of weather.panes.entries()) {
        const w=pane.w*width, h=pane.h*height
        ctx.save()
        ctx.translate(pane.x*width,pane.y*height)
        ctx.beginPath()
        ctx.rect(0,0,w,h)
        ctx.clip()
        ctx.lineWidth = .9
        const neon = (weather.neon.x-pane.x)*width
        for (const [j,band] of this.bands.entries()) {
          const blue = new Path2D(), red = new Path2D()
          for (const d of band) {
            const f = (d.y+seconds*d.speed*.83)%1
            const x = (d.x-.151)/.678*w-f*9
            const y = f*h
            const path = Math.abs(x-neon)<height*.093 ? red : blue
            path.moveTo(x,y)
            path.lineTo(x-.65,y+d.length*h)
          }
          ctx.globalAlpha = (.043+(j+.5)*.26/8)*(i ? .37 : .88)
          ctx.strokeStyle = '#a5eaff'
          ctx.stroke(blue)
          ctx.strokeStyle = '#ffa477'
          ctx.stroke(red)
        }
        ctx.restore()
      }
      if (weather.mask) {
        // The visitor is already on the counter. Keep rain behind the
        // silhouette, using the very same pose without reading back pixels.
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        weather.mask(ctx,width,height)
        ctx.restore()
      }
      // Cigar smoke is the only moving foreground part of the counter.
      // Anchor it to the actual glass tray after every camera change.
      ctx.save()
      ctx.translate(weather.ember.x*width,weather.ember.y*height)
      ctx.globalCompositeOperation='lighter'
      ctx.strokeStyle='#a6c9e5'
      const t=seconds*.96
      for (let k=0;k<10;k++) {
        ctx.beginPath()
        for (let j=0;j<27;j++) {
          const f=j/27
          const x=(Math.sin(10*f-t-.034*k)*.028+Math.sin(16*f+t*2)*.013+(.5-k/10)*.087)*f
          ctx.lineTo(x*height,-f*.267*height)
        }
        ctx.globalAlpha=.016
        ctx.lineWidth=.0054*height
        ctx.stroke()
      }
      const ember=ctx.createRadialGradient(0,0,0,0,0,height*.018)
      ember.addColorStop(0,'#ffc881')
      ember.addColorStop(.22,'#fb3d12')
      ember.addColorStop(1,'#ae230000')
      ctx.fillStyle=ember
      ctx.globalAlpha=.48+.15*Math.sin(t*4.41)
      ctx.fillRect(-.02*height,-.02*height,.04*height,.04*height)
      ctx.restore()
      return
    }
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

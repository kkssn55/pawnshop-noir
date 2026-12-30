// A single soft lighting mask for the mobile counter. The CSS equivalents
// remain on the live set and during dialogue. Flattening these gradients
// once avoids blending two full-display transparent layers over every turn.
const masks = new Map()

export function shadeCounter(ctx, uv, review) {
  const key = +uv + 2 * Number(!!review)
  let image = masks.get(key)
  if (!image) {
    image = document.createElement('canvas')
    const width = image.width = 480, height = image.height = 240
    const c = image.getContext('2d')
    const fill = (g,stops) => {
      for (const [at,colour] of stops) g.addColorStop(at,colour)
      c.fillStyle = g
      c.fillRect(-3,-3,6,6)
    }
    const glow = (x,y,w,h,stops) => {
      c.save()
      c.translate(x*width,y*height)
      c.scale(w*width,h*height)
      fill(c.createRadialGradient(0,0,0,0,0,1),stops)
      c.restore()
    }
    const band = (x,y,stops) => {
      c.save()
      c.scale(width,height)
      fill(c.createLinearGradient(0,0,x,y),stops)
      c.restore()
    }
    const clear = '#05080b00'
    band(0,1,[[0,'#030608e6'],[.08,'#06080b69'],[.19,clear],[.63,clear],[.76,'#09090a3d'],[1,'#050608bd']])
    glow(.5,.45,Math.SQRT1_2,.55*Math.SQRT2,[[.4,clear],[.68,'#0406071c'],[1,'#030608ba']])
    if (uv) {
      const edge = d => [[0,'#180e3848'],[d/2,'#180e3816'],[d,'#180e3800'],[1-d,'#180e3800'],[1-d/2,'#180e3816'],[1,'#180e3848']]
      band(1,0,edge(.085))
      band(0,1,edge(.17))
    }
    if (review) c.globalAlpha=.34
    glow(.93,.85,.34,.31,[[0,'#010407c4'],[1,clear]])
    glow(.06,.92,.46,.29,[[0,'#040709f7'],[.53,'#040807b8'],[1,clear]])
    masks.set(key,image)
  }
  ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height)
}

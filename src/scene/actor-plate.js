import { retakeRevision } from '../retakes.js'
import takes from './actors.json' with { type:'json' }
import { Presentation } from './presentation.js'

// These cutouts are exported from the same calibrated GLBs that remain
// available in the collection. Never play a previous actor over a recast.
const available = typeof PAWNSHOP_ACTORS === 'object' ? PAWNSHOP_ACTORS : Object.keys(takes.cast)
const reactions = Object.keys(takes.poses)
// Mirror Counter.resize at the actual capture aspect. Dividing by the
// rounded limit shifts whiskers even at the master resolution.
const fit = aspect => Math.min(1.08,Math.max(.79,aspect/1.65))
const master = fit(takes.width/takes.height)
export function hasPlate(name) {
  return available.includes(name) && !(retakeRevision && name === 'vito')
}

function read(name, priority, ready) {
  const image = new Image()
  image.decoding = 'async'
  image.fetchPriority = priority
  if (ready) image.onload = ready
  image.src = './assets/actors/'+name+'.webp?v=4.2.3'
  return image
}

// The two idle lights share one file. A reaction sheet is optional
// and never part of the entrance barrier. Its cells contain actual poses
// of the head, eyes, shoulders and sweat, including the matching UV light.
export class ActorPlate {
  constructor(lot, light) {
    this.name = lot.character
    if (!light) {
      this.cover = read(this.name,'high',()=>this.refresh?.())
      this.presentation = new Presentation(lot)
    }
    this.strips = new Map()
  }

  prepare(uv,kind = 'wait') {
    if (!this.cover || !reactions.includes(kind)) return
    const key = kind+(uv?'-uv':'')
    let image = this.strips.get(key)
    if (image) this.strips.delete(key)
    else {
      // Each 12-pose sheet is now native size. Keep at most the current
      // and next sheet (two lamp states or two negotiation outcomes).
      if (this.strips.size >= 2) this.strips.delete(this.strips.keys().next().value)
      image = read(this.name+'-'+key,'low')
      image.decode?.().catch(()=>{}) // A missing reaction keeps the idle portrait.
    }
    this.strips.set(key,image)
    return image
  }

  select(uv, act, review) {
    const strip = act && this.prepare(uv,act.kind)
    let row = -1, step = 0
    if (act && strip?.naturalHeight && reactions.includes(act.kind)) {
      const times = takes.poses[act.kind]
      const age = act.time / act.duration
      if (age >= times[0]/2 && age < (1+times[times.length-1])/2) {
        row = reactions.indexOf(act.kind)
        while (step+1<times.length && age>(times[step]+times[step+1])/2) ++step
        if (act.reduced) step = times.length-1
      }
    }
    this.sheet = row<0 ? this.cover : strip
    this.u = row<0 ? +uv : step%takes.columns
    this.v = row<0 ? 0 : Math.floor(step/takes.columns)
    this.columns = row<0 ? 2 : takes.columns
    this.rows = row<0 ? 1 : takes.poses[act.kind].length/takes.columns
    this.review = !!review
    return this.review ? -1 : (row+1)*100 + step
  }

  // A different window width moves the seat across the set. Pin the lower
  // seam to the wood, with the same leftward offset for the evidence table.
  bounds(width,height) {
    const {rect:[x,y,w,h]} = takes.cast[this.name]
    const aspect = width/height
    const factor = fit(aspect)/master
    const scale = factor*height/takes.height
    const centre = (.248-(this.review ? .06 : 0))*width
    const left = centre+(x-.248*takes.width)*scale
    const top = (y+h)*height/takes.height-h*scale
    return {left,top,width:w*scale,height:h*scale}
  }

  exposure(width,height) {
    const {left,top,width:w,height:h} = this.bounds(width,height)
    const img = this.sheet
    const sw = img.naturalWidth/this.columns, sh = img.naturalHeight/this.rows
    const sx = this.u*sw, sy = this.v*sh
    return (ctx,W,H) => ctx.drawImage(img,sx,sy,sw,sh,
      left*W/width,top*H/height,w*W/width,h*H/height)
  }
}

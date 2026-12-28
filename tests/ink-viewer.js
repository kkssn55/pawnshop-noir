import { Vector3 } from 'three'
import { Counter } from '../src/scene/room.js'
import { pools } from '../src/game/catalog.js'
import { prepareOrbit } from '../src/scene/orbit.js'

const canvas = document.querySelector('#scene')
const gl = canvas.getContext('webgl2', {alpha:true,antialias:!location.search.includes('flat')})
const panel = () => document.createElement('canvas')
const view = new Counter(canvas,panel(),undefined,panel(),{ priority:Promise.resolve(), progress() {} })
// Exercise the slow-frame path independently of the driver name.
view.economy = true
view.renderer.info.autoReset = false
const frame = () => new Promise(done=>requestAnimationFrame(()=>done(performance.now())))
const render = () => {
  view.renderer.info.reset()
  const marks = view.render(0,null,false)
  const tile = view.inkLayer
  const cached = tile?.valid ? [tile.target.width,tile.target.height] : null
  return {cached,marks,triangles:view.renderer.info.render.triangles}
}

window.seat = async i => {
  const lot = pools.flat()[i]
  prepareOrbit(lot.character)
  prepareOrbit(lot.model)
  await view.showCase(Math.floor(i/3),lot)
  if (!view.performer?.userData.calibrated || !view.subject?.userData.calibrated)
    throw Error('Missing calibrated model '+lot.model)
  if (view.inkLayer?.target) throw Error('Previous lot still held in GPU memory')
  await Promise.all(view.venue.plates.map(plate=>plate.decode()))
  view.enter = view.lift = view.uv = 1
  render()
  return {name:lot.model,samples:view.samples,size:[canvas.width,canvas.height],
    lights:lot.clues.map((v,k)=>v.uv?k:-1).filter(v=>v!==-1)}
}

let centre
function aim(distance) {
  const w=view.canvasWidth, h=view.canvasHeight
  const radius=Math.max(68,Math.min(134,Math.min(w,h)*.162))
  view.beam={x:centre.x*w+radius*distance,y:centre.y*h,w,h,radius}
}

window.align = ([index,yaw,zoom]) => {
  const mark = view.marks[index]
  const [x,y,z] = mark.normal
  view.zoom = zoom
  view.pivot.rotation.set(Math.asin(Math.max(-1,Math.min(1,y))),Math.atan2(-x,z)+yaw,0)
  view.beam = null
  view.lastFrame = null
  if (render().cached) throw Error('Initial pose must use native rendering')
  const v = mark.ink.getWorldPosition(new Vector3()).project(view.camera)
  centre={x:(v.x+1)*.5,y:(1-v.y)*.5}
  return mark.id
}

// Read only in the colour test, outside the performance run.
function read() {
  const rgba = new Uint8Array(canvas.width*canvas.height*4)
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
  return rgba
}

window.compareInk = () => {
  const photos=[]
  for (const offset of [.75,.61,.05,1.41]) {
    aim(offset)
    const shot=render()
    photos.push({offset,...shot,rgba:read()})
  }
  for (const shot of photos) {
    aim(shot.offset)
    view.lastFrame=null
    const direct=render()
    if (direct.cached || !direct.marks) throw Error('Missing reference draw')
    shot.reference=direct.triangles
    shot.sameMarks=JSON.stringify(direct.marks)===JSON.stringify(shot.marks)
    const pixels=read()
    let peak=0, large=0, absolute=0
    for (let i=0;i<pixels.length;i++) {
      const d=Math.abs(pixels[i]-shot.rgba[i])
      absolute+=d
      if (d>8) large++
      if (d>peak) peak=d
    }
    delete shot.rgba
    delete shot.marks
    Object.assign(shot,{peak,large,absolute,glError:gl.getError()})
  }
  return photos
}

window.exercise = async ([cached,n]) => {
  view.lastFrame = null
  aim(1.32)
  render()
  await frame()
  const samples=[], start=await frame()
  for(let i=0;i<n;i++){
    aim(.85-.35*Math.cos((i+.2)*Math.PI/8))
    if (!cached) view.lastFrame = null
    const sample=render()
    const at=await frame()
    samples.push({ms:Math.round(at-start),...sample})
  }
  const total=Math.round(await frame()-start)
  return {cached,n,samples,total,glError:gl.getError()}
}

window.recover = () => {
  // A low-memory restart and a camera resize must not reuse an old tile.
  view.startup.light = true
  aim(.68)
  if (render().cached) throw Error('Memory recovery must use direct drawing')
  view.resize()
  if (view.inkLayer?.target) throw Error('Texture retained through resize')
  view.startup.light = false
  return gl.getError()
}

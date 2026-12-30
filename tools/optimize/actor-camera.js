import { Counter } from '../../src/scene/room.js'

const canvas = () => document.createElement('canvas')
const scene = document.querySelector('#scene')
const view = new Counter(scene,canvas(),undefined,canvas(),{priority:Promise.resolve(),progress(){}})
view.touch = view.economy = view.softwareAA = false

window.shootActor = async ({index, width, height, poses, columns}) => {
  await view.venue.ready
  if (!view.venue.set.library.coat_rack) throw Error('Vito needs the fitted hat')
  await view.showCase(index)
  if (!view.performer?.userData.calibrated) throw Error('Uncalibrated actor')
  await Promise.all(view.venue.plates.map(image=>image.decode()))
  view.fullRatio = 1
  view.setResolution(1)
  if (scene.width !== width || scene.height !== height) throw Error('Use a 1x capture viewport')
  view.lift = 0
  const sets = []
  const strip = canvas()
  strip.width = width / 2 + 140
  strip.height = Math.round(height * .68)
  const ctx = strip.getContext('2d',{willReadFrequently:true})
  let l=width,t=height,r=0,b=0
  for (const uv of [0,1]) {
    view.uv = uv
    view.render(0,null,false)
    const exposure = (kind, moment=0) => {
      view.acting(kind,moment,false)
      view.renderer.clear()
      view.drawVisitor(false)
      ctx.clearRect(0,0,strip.width,strip.height)
      ctx.drawImage(scene,0,0)
      const pixels = ctx.getImageData(0,0,strip.width,strip.height).data
      let left=width,right=0,top=height,bottom=0
      for (let i=3;i<pixels.length;i+=4) {
        if (!pixels[i]) continue
        const x = (i>>2)%strip.width
        const y = Math.floor((i>>2)/strip.width)
        left=Math.min(left,x)
        right=Math.max(right,x)
        top=Math.min(top,y)
        bottom=Math.max(bottom,y)
      }
      if (right-left<.2*height || !left || !top || right>=strip.width-1 || bottom>=strip.height-1)
        throw Error('Check framing of '+view.performer.name+' '+kind+' '+[left,top,right,bottom])
      l=Math.min(l,left)
      t=Math.min(t,top)
      r=Math.max(r,right)
      b=Math.max(b,bottom)
      const tile = canvas()
      tile.width=right-left+1
      tile.height=bottom-top+1
      tile.getContext('2d').drawImage(strip,-left,-top)
      return {tile,left,top}
    }
    const still=exposure()
    const frames=Object.entries(poses).map(([key,times]) => times.map(time=>exposure(key,time)))
    sets.push({still,frames})
  }
  // Every pose has the same optical centre and clear gutters. A resize,
  // lighting switch or change of expression cannot make the suit jump.
  const even = v=>Math.ceil((v+12)/6)*6
  const rect = [l-5,t-5,even(r-l),even(b-t)]
  // Do not shrink the face between a still and an expression. A brow,
  // whisker or pinstripe should stay on the same pixel grid throughout.
  const pack = (rows, quality) => {
    const w=rect[2], h=rect[3]
    const atlas = canvas()
    atlas.width=w*rows[0].length
    atlas.height=h*rows.length
    const paint=atlas.getContext('2d')
    rows.forEach((row,y)=>row.forEach(({tile,left,top},x)=>{
      paint.drawImage(tile,x*w+left-rect[0],y*h+top-rect[1])
      tile.width=tile.height=0
    }))
    const result = atlas.toDataURL('image/webp',quality)
    atlas.width=atlas.height=0
    return result
  }
  const plates = { '':pack([sets.map(s=>s.still)],1) }
  for (const [light,set] of sets.entries()) {
    for (const [index,name] of Object.keys(poses).entries()) {
      const frames = set.frames[index]
      if (frames.length%columns) throw Error('Incomplete sheet: '+name)
      const rows = []
      for (let i=0;i<frames.length;i+=columns) rows.push(frames.slice(i,i+columns))
      plates['-'+name+(light?'-uv':'')] = pack(rows,.98)
    }
  }
  return {name:view.performer.name,rect,plates}
}

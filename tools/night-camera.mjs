// Render the fallback plates straight from the new Tripo camera marks.
// Run 'node tools/night-camera.mjs' with Playwright installed. Only set
// CAPTURE=assets if replacing the checked-in WebPs is intended.
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { harness, diagnostics } from '../tests/setup.mjs'
import { bundle } from './build.mjs'

const frames = {luca:4.75,mara:4.8,phone:3.2,duel:4.4,silenced:4.2,arrested:2.43}
const out=process.env.CAPTURE||'test-results/night-camera'
const width=Number(process.env.WIDTH||1440)
const {browser,base,close}=await harness()
try {
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({viewport:{width,height:width*9/16}})
  const {errors}=diagnostics(page)
  await page.route('**/marks',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(base+'marks')
  const {outputFiles}=await bundle({write:false,logLevel:'error',stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import { Pawnshop } from './src/scene/set.js'
    import { loadModel } from './src/scene/models.js'
    import { reflectionMap } from './src/scene/craft.js'
    import { Reels,cast } from './src/scene/shots.js'
    import { seatCord } from './tools/telephone.js'
    import { dressVito } from './src/scene/wardrobe.js'
    const renderer = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    renderer.autoClear=false
    renderer.setSize(innerWidth,innerHeight)
    document.body.appendChild(renderer.domElement)
    const set=new Pawnshop(renderer,reflectionMap())
    const ready=set.prepareSalon()
    const actors={}
    window.render=async ({id,time,economy})=>{
      if (!await ready) throw Error('Tripo room unavailable')
      const person=id==='silenced' || id==='duel' ? 'vito' : ['luca','mara'].includes(id) ? id:null
      const performer=person && (actors[person]??=await loadModel(person))
      if (person==='vito') dressVito(performer,set.library.coat_rack)
      const models=await cast({venue:{set},performer},id)
      if (!models) throw Error('Missing '+id)
      const reels=new Reels(set,id,models,economy)
      if (id==='phone') seatCord(set.nodes.telephone)
      reels.draw(time)
      const result=renderer.domElement.toDataURL('image/webp',.89)
      reels.close()
      return result
    }`}})
  await page.addScriptTag({content:outputFiles[0].text})
  for(const [id,time] of Object.entries(frames)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue
    const data=await page.evaluate(args=>window.render(args),{id,time,economy:!!process.env.ECONOMY})
    assert.match(data,/^data:image\/webp;base64,/)
    assert.deepEqual(errors,[])
    const image=Buffer.from(data.split(',')[1],'base64')
    await writeFile(out+'/night-'+id+'.webp',image)
    console.log(id,image.length)
  }
} finally {
  await close()
}

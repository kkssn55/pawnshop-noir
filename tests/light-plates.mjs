// Exercise all three shops at two aspect ratios. A lighting change must
// completely replace the previous picture without resetting the canvas.
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { harness, diagnostics } from './setup.mjs'
import { bundle } from '../tools/build.mjs'

const { browser, base, engine, close } = await harness()
const out = process.env.CAPTURE || 'test-results/plates-'+engine
try {
  const page = await browser.newPage()
  const { errors } = diagnostics(page)
  await page.route('**/plates-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(base+'plates-test')
  const { outputFiles } = await bundle({
    write:false, logLevel:'error', stdin:{ resolveDir:process.cwd(), contents:`
      import { Venue } from './src/scene/venue.js'
      const canvas = () => document.createElement('canvas')
      const image = async path => {
        const photo = new Image()
        photo.src = './assets/plates/'+path+'.webp'
        await photo.decode()
        return photo
      }
      const check = (a,b) => {
        if (a.width !== b.width || a.height !== b.height) throw Error('wrong crop')
        const pixels = c => new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)
        const x = pixels(a), y = pixels(b)
        for (let i=0;i<x.length;i++) if (x[i] !== y[i]) throw Error('plate mismatch '+i)
      }
      window.compare = async () => {
        const rows = []
        const room = Object.create(Venue.prototype)
        room.counter = {}
        room.canvas = canvas()
        let changes = 0
        const resets = new MutationObserver(()=>{})
        resets.observe(room.canvas,{attributes:true,attributeFilter:['width','height']})
        for (const aspect of [844/390,1280/720]) {
          room.counter.w = aspect*10
          for (room.index=0;room.index<3;room.index++) {
            room.plates = await Promise.all([image(room.index),image(room.index+'-uv')])
            room.cache = new Map()
            for (const [i,img] of room.plates.entries()) {
              const fresh = canvas()
              fresh.height = img.naturalHeight
              fresh.width = Math.round(fresh.height*aspect)
              fresh.getContext('2d',{alpha:false}).drawImage(img,Math.round((fresh.width-img.naturalWidth)/2),0)
              room.cache.set(!!i, fresh)
            }
            room.last = null
            room.plateBackground(false)
            check(room.canvas,room.cache.get(false))
            changes += resets.takeRecords().length
            for (const method of ['plateBackground','background']) {
              for (const uv of [true,false,true,false]) {
                room[method](uv)
                check(room.canvas,room.cache.get(uv))
                rows.push({index:room.index,method,uv,width:room.canvas.width,resets:resets.takeRecords().length})
              }
            }
          }
        }
        resets.disconnect()
        return {changes,rows}
      }
    ` }
  })
  await page.addScriptTag({content:outputFiles[0].text})
  const { changes, rows } = await page.evaluate(()=>window.compare())
  assert.equal(changes,3) // initial width and height, then the new viewport width
  assert.equal(rows.length,48)
  assert.equal(rows.reduce((n,r)=>n+r.resets,0),0)
  assert.deepEqual(errors,[])
  await mkdir(out,{recursive:true})
  await writeFile(out+'/result.json',JSON.stringify({engine,changes,rows,errors},null,2))
  console.log(engine,rows.length,'matching frames, zero buffer resets during light changes')
} finally { await close() }

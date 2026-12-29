// Pre-filter the counter reflection and photograph the static Tripo scenery
// through the same lens as a live session. No actor, clue or lot is baked in.
// Run from the project root after changing the set, its lighting or Three.js.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { deflateRawSync } from 'node:zlib'
import { bundle } from '../build.mjs'
import { harness, diagnostics } from '../../tests/setup.mjs'

const {base,browser,close} = await harness('chromium')
const hd = process.argv.includes('--hd')
const folder = process.env.CAPTURE || (hd ? 'assets/plates-hd' : 'assets/plates')
const data = process.env.DATA || 'src/scene'
// Safari's landscape toolbars can shrink an 852px screen to 310px tall.
const frame = hd ? {width:4096,height:1280} : {width:2304,height:720}
const aspect = frame.width/frame.height
try {
  const {outputFiles} = await bundle({
    stdin:{ resolveDir:process.cwd(), contents:`
      import * as T from 'three'
      import { reflectionMap } from './src/scene/craft.js'
      import { Pawnshop } from './src/scene/set.js'
      const renderer = new T.WebGLRenderer({antialias:true,alpha:true})
      renderer.autoClear = false
      renderer.setSize(${frame.width},${frame.height})
      const env = reflectionMap()
      window.filterSky = () => {
        const gen = new T.PMREMGenerator(renderer)
        // The broad strip lights are already several texels wide on a
        // 128px cube face. Use a half-size copy for the reflection only.
        const sky = document.createElement('canvas')
        sky.width = 512
        sky.height = 256
        sky.getContext('2d').drawImage(env.image,0,0,512,256)
        const reflection = new T.CanvasTexture(sky)
        reflection.colorSpace = env.colorSpace
        reflection.flipY = env.flipY
        const target = gen.fromEquirectangular(reflection)
        reflection.dispose()
        const {width,height} = target
        const raw = new Uint16Array(width*height*4)
        renderer.readRenderTargetPixels(target,0,0,width,height,raw)
        target.dispose()
        gen.dispose()
        // The painted lights are all LDR. Store sRGB8 so samples are
        // converted back to linear by the GPU before texture filtering.
        const bytes = new Uint8Array(raw.length)
        const lut = new Uint8Array(65536)
        for (let i=0;i<65536;i++) {
          const x = T.DataUtils.fromHalfFloat(i)
          const u = x <= .0031308 ? 12.92*x : 1.055*Math.pow(x,1/2.4)-.055
          lut[i] = Math.max(0,Math.min(255,Math.round(255*u)))
        }
        for(let i=0;i<raw.length;i++) bytes[i] = (i&3)===3 ? 255 : lut[raw[i]]
        let encoded = ''
        for(let i=0;i<bytes.length;i+=16384) encoded+=String.fromCharCode(...bytes.subarray(i,i+16384))
        return {width,height,pixels:btoa(encoded)}
      }
      let shop
      window.expose = async (index,uv) => {
        shop ??= new Pawnshop(renderer,env)
        if(!await shop.ready) throw Error('Tripo scenery unavailable')
        shop.counter(${aspect},uv,index)
        return {pixels:renderer.domElement.toDataURL('image/webp',.91), weather:shop.weather()}
      }
    `},write:false,logLevel:'error'
  })
  const page = await browser.newPage()
  const {errors} = diagnostics(page)
  await page.route('**/calibrate',route=>route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><body></body>'}))
  await page.goto(base+'calibrate')
  await page.addScriptTag({content:outputFiles[0].text})
  const {width,height,pixels} = await page.evaluate(()=>filterSky())
  const raw = Buffer.from(pixels,'base64')
  assert.ok(raw.length===width*height*4 && raw.some((x,i)=>i%4!==3 && x>160))
  const packed = deflateRawSync(raw,{level:9})
  console.log('Environment',width,height,packed.length)
  if (!hd) await writeFile(data+'/lighting.bin',packed)
  await mkdir(folder,{recursive:true})
  const weather=[]
  for(let i=0;i<3;i++) for (const uv of [false,true]) {
    const shot=await page.evaluate(([i,uv])=>expose(i,uv),[i,uv])
    assert.deepEqual(errors,[])
    assert.ok(shot.pixels.startsWith('data:image/webp;base64,'))
    const buffer=Buffer.from(shot.pixels.split(',')[1],'base64')
    assert.ok(buffer.length>13000)
    const name=i+(uv?'-uv':'')+'.webp'
    console.log(name,buffer.length)
    await writeFile(folder+'/'+name,buffer)
    if(!uv) weather.push(shot.weather)
  }
  const layout={width,height,aspect,weather}
  if (!hd) await writeFile(data+'/lighting.json',JSON.stringify(layout,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2)+'\n')
} finally {await close()}

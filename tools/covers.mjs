// Capture title plates offline. The player never needs a second Vito rig
// or the entire set just to show the Start button.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { harness, diagnostics } from '../tests/setup.mjs'
import { bundle } from './build.mjs'

const folder = process.env.CAPTURE || 'assets'
const { browser,base,close } = await harness()
try {
  await mkdir(folder,{recursive:true})
  const { outputFiles } = await bundle({ write:false, logLevel:'error', stdin:{
    resolveDir:process.cwd(), contents:`
      import * as T from 'three'
      import { Pawnshop } from './src/scene/set.js'
      import { loadModel } from './src/scene/models.js'
      import { reflectionMap } from './src/scene/craft.js'
      import { dressVito } from './src/scene/wardrobe.js'

      window.covers = async () => {
        const renderer = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
        renderer.autoClear = false
        renderer.setSize(innerWidth,innerHeight)
        const set = new Pawnshop(renderer,reflectionMap())
        const [ok,star] = await Promise.all([set.ready,loadModel('vito')])
        if (!ok || !star) throw Error('Missing shop or Vito')
        dressVito(star,set.library.coat_rack)
        set.reset()
        set.lighting()
        const lead = new T.Group()
        lead.add(star)
        set.props.add(lead)
        const aspect = innerWidth/innerHeight
        const tall = aspect <= 1.1
        set.nodes.coat_rack.visible = set.nodes.armchair.visible = false
        set.nodes.neon_sign.position.x = tall ? -.64 : -.41
        const cx = tall ? .054 : Math.max(.44, aspect*.389)
        lead.position.set(cx,-.026,-1.47)
        lead.rotation.y = tall ? -.22 : -.49
        lead.scale.setScalar(tall ? .259 : .322)
        const focus = tall
          ? set.aim([.3,.77,1.38],[.011,.087,-1.33],49.6,aspect)
          : set.aim([.49,.86,1.81],[Math.min(.02,cx-.73),.598,-1.28],33.5,aspect,-.013)
        set.expose({focus:focus-.085, iris:.024, time:0, dust:.43, lift:.96})
        const result = { [tall?'lobby-tall':'lobby']:renderer.domElement.toDataURL('image/webp',.93) }
        if (!tall) {
          set.counter(aspect,false,0)
          result.counter = renderer.domElement.toDataURL('image/webp',.86)
        }
        return result
      }`
  }})
  for (const [width,height] of [[1600,900],[768,1664]]) {
    const page = await browser.newPage({viewport:{width,height}})
    const { errors } = diagnostics(page)
    await page.route('**/covers',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
    await page.goto(base+'covers')
    await page.addScriptTag({content:outputFiles[0].text})
    const images = await page.evaluate(()=>window.covers())
    if (errors.length) throw Error(errors.join('\n'))
    for (const [key,bytes] of Object.entries(images)) {
      if (!bytes.startsWith('data:image/webp;base64,')) throw Error('WebP encoder unavailable')
      await writeFile(join(folder,key+'.webp'),Buffer.from(bytes.split(',')[1],'base64'))
    }
    await page.close()
  }
} finally { await close() }

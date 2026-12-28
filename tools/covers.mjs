// Photograph Luca with the game's fitted face and wet window. Title and
// orientation artwork cost no extra GLB reads or runtime WebGL passes.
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

      window.covers = async () => {
        const renderer = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
        renderer.autoClear = false
        renderer.setSize(innerWidth,innerHeight)
        const set = new Pawnshop(renderer,reflectionMap())
        const [ok,star] = await Promise.all([set.ready,loadModel('luca')])
        if (!ok || !star?.userData.calibrated) throw Error('Missing shop or fitted Luca')
        set.reset()
        set.lighting()
        const lead = new T.Group()
        lead.add(star)
        set.props.add(lead)
        const aspect = innerWidth/innerHeight
        const tall = aspect <= 1.1
        set.nodes.desk_lamp.visible = set.nodes.coat_rack.visible = set.nodes.armchair.visible = false
        // Leave space between the neon ring, lettering and brim.
        set.nodes.neon_sign.position.x = tall ? -.675 : -.19
        set.nodes.neon_sign.position.y = tall ? .743 : .941
        set.nodes.neon_sign.scale.setScalar(tall ? .504 : .552)
        const cx = tall ? -.052 : aspect*.389 + .073
        lead.position.set(cx,-.026,-1.47)
        lead.rotation.y = tall ? -.363 : -.501
        lead.scale.setScalar(tall ? .257 : .336)
        star.getObjectByName('Head').rotation.set(tall ? -.155 : -.144, tall ? .368 : .342, -.037)

        // Use the close-up's amber and cyan cross-light under the brim.
        set.key.position.set(cx+.75,.921,-.41)
        set.key.intensity = 2.24
        set.pool.position.set(cx-.67,.76,-.3)
        set.pool.color.set(0x96d4ff)
        set.pool.intensity = 2.02
        set.rim.position.set(cx-.79,1.515,-2.22)
        set.rim.color.set(0x62d8e9)
        set.rim.intensity = 7.3
        set.red.color.set(0xff351d)
        set.red.position.set(cx+.61,.78,-2.12)
        set.red.intensity = 2.33
        set.top.intensity = 2.6
        set.scene.environmentIntensity = .26
        const focus = tall
          ? set.aim([.3,.77,1.38],[.011,.087,-1.33],49.6,aspect)
          : set.aim([.49,.86,1.81],[.02,.674,-1.28],33.5,aspect,-.013)
        set.expose({focus:focus-.22,iris:.024,time:0,dust:.43,lift:1.04})
        const result = { [tall?'lobby-tall':'lobby']:renderer.domElement.toDataURL('image/webp',.91) }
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

// Inspect every installed scan. Do not rely on filenames or loading flags:
// the projected model must add visible non-transparent pixels to the stage.
import assert from 'node:assert/strict'
import { mkdir,writeFile,readFile } from 'node:fs/promises'
import { devices } from 'playwright'
import { exhibits as standard } from '../src/game/exhibits.js'
import { harness, diagnostics, skipCut } from './setup.mjs'

const exhibits = [...standard]
if (process.env.HD_RETAKES) {
  const before = exhibits.findIndex(entry=>entry.slot==='hd_hand_closeup')
  exhibits.splice(before,0,{slot:'cash_bundle'},{slot:'hd_receipt_paw'})
}
const mobile = !!process.env.IPHONE
const { browser,engine,base,close } = await harness(mobile ? 'webkit' : undefined)
const capture = process.env.CAPTURE || 'test-results/vault-' + engine
await mkdir(capture,{recursive:true})
const report = []
const masters=process.env.MASTERS && JSON.parse(await readFile(new URL('../docs/masters.json',import.meta.url),'utf-8'))
const viewport = mobile ? {width:844,height:390} : {width:1280,height:720}
const page = await browser.newPage({
  ...(mobile ? devices['iPhone 15'] : {}), viewport,locale:mobile ? 'ko-KR' : 'en-US'
})
const {errors,warnings} = diagnostics(page)
const action = name => page.locator('[data-action="'+name+'"]').first()[mobile ? 'tap' : 'click']()
const shot = label => page.screenshot({ path:capture+'/'+label+'.jpg',quality:91,scale:'css' })
page.setDefaultTimeout(240000)
try {
  await page.goto(base+'?trace=live&lots=watch,jewel_box,chalice')
  await page.waitForFunction(()=>window.pawnshop?.counter.ready && !pawnshop.hud.busy)
  await page.waitForSelector('#orientation',{state:'hidden'})
  await action('vault')
  for (const [i,{slot}] of exhibits.entries()) {
    if (i) await action('later')
    await page.waitForSelector('.turntable[data-slot="'+slot+'"] #scene[data-exhibit="'+slot+'"]')
    const check = await page.evaluate(() => {
      const model = document.querySelector('.turntable')
      const a = model.getBoundingClientRect()
      const caption = document.querySelector('.vault-caption').getBoundingClientRect()
      const current=pawnshop.vault.current
      const canvas=pawnshop.vault.canvas
      let triangles=0,sourceTriangles=0
      const maps=new Set(),markings=new Set()
      current.traverse(n=>{
        if(!n.isMesh)return
        const g=n.geometry
        const count=(g.index?.count??g.attributes.position.count)/3
        triangles+=count
        sourceTriangles+=g.userData.sourceTriangles??count
        for(const m of [n.material].flat()){
          for(const name of ['die','print','dials','engraving']) if(m[name]?.isTexture) markings.add(name)
          for(const name of ['map','normalMap','roughnessMap','metalnessMap']){
            const img=m[name]?.image
            if(img)maps.add(name+' '+img.width+'x'+img.height)
          }
        }
      })
      return {triangles,sourceTriangles,maps:[...maps],markings:[...markings],raster:[canvas.width,canvas.height],
        expected:[canvas.clientWidth,canvas.clientHeight].map(size=>Math.floor(size*devicePixelRatio)),
        top:a.y,bottom:a.bottom,caption:caption.y,width:a.width,height:a.height,
        selected:document.querySelector('[data-action=exhibit][aria-pressed=true]')?.textContent,
        number:document.querySelector('.vault-caption b').textContent }
    })
    assert.ok(check.height >= 128 && check.bottom<=check.caption+1 && check.selected && check.number.endsWith(slot+'.glb'), JSON.stringify(check))
    const pixels = await page.locator('.turntable').screenshot({scale:'css'})
    const variation = await page.evaluate(async data => {
      const img=new Image()
      img.src='data:image/png;base64,'+data
      await img.decode()
      const cvs=document.createElement('canvas')
      cvs.width=120
      cvs.height=90
      const ctx=cvs.getContext('2d')
      ctx.drawImage(img,0,0,cvs.width,cvs.height)
      const rgba=ctx.getImageData(24,14,72,62).data
      let min=255,max=0
      for(let i=0;i<rgba.length;i+=4) {
        min=Math.min(min,rgba[i])
        max=Math.max(max,rgba[i])
      }
      return max-min
    },pixels.toString('base64'))
    assert.ok(variation > 17,slot+' missing or black '+variation)
    if (process.env.ALL_SHOTS || ['luca','jewel_box','vito','cash_bundle','hd_receipt_paw','hd_telephone','hd_safe','scale','hd_loupe_tools','hd_ledger','hd_neon_sign','hd_shelf_goods_a','hd_rain_props'].includes(slot)) await shot(slot)
    if (i < 4) {
      await action('portrait')
      await page.waitForSelector('.turntable[data-view=portrait] #scene[data-exhibit="'+slot+'"]')
      assert.equal(await page.locator('.vault-portrait').textContent(), mobile ? '전신 보기' : 'Full figure')
      await shot('portrait-'+slot)
      if (masters && (slot==='luca' || slot==='mara')) {
        const proof=await page.evaluate(()=>{
          const v=pawnshop.vault,r=v.renderer,gl=r.getContext()
          const actor=v.current.children[0].children[0]
          if (!actor.isBatchedMesh) throw Error('missing full-detail visibility packets')
          const {width,height}=v.canvas
          function render() {
            v.paint()
            const pixels=new Uint8Array(width*height*4)
            gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
            return pixels
          }
          const pixels=render()
          const {onBeforeRender,_multiDrawCount:n,_multiDrawStarts:starts,_multiDrawCounts:counts}=actor
          const source=actor.geometry.index.count
          const visible=counts.subarray(0,n).reduce((a,b)=>a+b,0)
          let difference=0
          try {
            actor.onBeforeRender=function(...args){
              onBeforeRender.apply(this,args)
              actor._multiDrawCount=1
              actor._multiDrawStarts=new Int32Array([0])
              actor._multiDrawCounts=new Int32Array([source])
            }
            const full=render()
            for (let i=0;i<full.length;i+=4) {
              if(pixels[i]!==full[i]||pixels[i+1]!==full[i+1]||pixels[i+2]!==full[i+2]) difference++
            }
          } finally {
            Object.assign(actor,{onBeforeRender,_multiDrawCount:n,_multiDrawStarts:starts,_multiDrawCounts:counts})
          }
          return {source:source/3,submitted:visible/3,width,height,difference}
        })
        check.portrait=proof
        assert.equal(proof.difference,0,slot+' gallery lost visible pixels')
        assert.ok(proof.submitted>0 && proof.submitted<proof.source)
      }
      await action('portrait')
      await page.waitForSelector('.turntable[data-view=full]')
    } else assert.ok(await page.locator('.vault-portrait').isHidden())
    report.push({slot,variation,...check})
    if(masters) {
      assert.deepEqual(check.raster,check.expected,slot+' is not native-resolution')
      const original=masters[slot+'.glb'].geometry.triangles
      assert.equal(check.sourceTriangles,original,slot+' is not the full master')
      // Only these two original scans have their below-neck edges split
      // for the sleeve deformation in bindPortrait(). New takes bypass it.
      // With 0/1/2/3 vertices below y=.726, a triangle produces 1/1/2/4
      // triangles. Keep the two counts separate in the gallery report.
      const posed=slot==='vito' && original===4812 ? 14642 :
        slot==='boss' && original===4338 ? 12696 : original
      assert.equal(check.triangles,posed,slot+' changed geometry after the rig')
      const ink={hd_telephone:['die'],hd_safe:['die'],hd_contract_set:['print'],hd_telephone_book:['print'],camera:['dials','engraving']}
      if(ink[slot] && !process.env.HD_RETAKES) assert.deepEqual(check.markings,ink[slot],slot+' finish')
    }
    if (i%10===0) console.log(engine,slot,i+1)
    if (process.env.ROTATE_ONLY || (i === 3 && process.env.CAST_ONLY)) break
  }
  if (process.env.CAST_ONLY) await action('exhibit')
  else if (!process.env.ROTATE_ONLY) await action('later')
  await page.waitForSelector('#scene[data-exhibit=luca]')
  await action('larger')
  const box = await page.locator('.turntable').boundingBox()
  await page.mouse.move(box.x+box.width*.54,box.y+box.height*.44)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*.28,box.y+box.height*.56,{steps:4})
  await page.mouse.up()
  await shot('orbit')
  await action('recenter')
  if (mobile) {
    const turn = async size => {
      await page.setViewportSize(size)
      await page.waitForFunction(({width}) => {
        const c = document.querySelector('.turntable #scene')
        return innerWidth===width && Math.abs(c.width/c.height - c.clientWidth/c.clientHeight)<.014
          && (width>600)===(c.width>c.height)
      },size,{timeout:5000})
    }
    await page.setViewportSize({width:390,height:844})
    await page.waitForSelector('#orientation:visible')
    await shot('portrait-gate')
    await turn({width:812,height:375})
    await shot('landscape')
    await turn(viewport)
    await shot('restored')
  }
  await action('close')
  await action('start')
  await skipCut(page, mobile)
  await page.waitForSelector('#game[data-phase=intro][aria-busy=false] #play #scene[data-actor=luca][data-item=watch]')
  await page.waitForFunction(()=>!pawnshop.counter.director.move)
  await action('approach')
  await skipCut(page, mobile)
  await page.waitForFunction(()=>!pawnshop.counter.director.move)
  await action('present')
  await page.waitForSelector('#game[data-phase=inspect]')
  await shot('back')
  assert.deepEqual(errors,[])
  console.log(engine,'PASS',report.length)
} catch(error) {
  await shot('failure').catch(()=>{})
  console.log(errors.slice(0,3))
  throw error
} finally {
  await writeFile(capture+'/report.json',JSON.stringify({report,errors,warnings:[...warnings]},null,2))
  await close()
}

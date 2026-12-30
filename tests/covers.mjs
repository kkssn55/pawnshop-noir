// The physical screen and the viewport can disagree while rotating or in
// split view. Count real downloads, including speculative parser requests.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { diagnostics,harness } from './setup.mjs'

const { base,browser,engine,close } = await harness()
const out = process.env.CAPTURE || 'test-results/covers-'+engine
const results = []
await mkdir(out,{recursive:true})
try {
  for (const [width,height,w=width,h=height] of [
    [1280,720],[960,720],[920,825],[844,390],[932,318],[390,844],
    [652,394,393,852],[844,390,390,844],[390,844,844,390],[660,600,900,500]
  ]) {
    const mobile = width < 1200
    const portrait = height >= width
    const tall = width * 10 <= height * 11
    const page = await browser.newPage({
      viewport:{width,height},screen:{width:w,height:h},locale:width===932?'fr-FR':'ko-KR',
      hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:'reduce'
    })
    const {errors} = diagnostics(page)
    const names = []
    page.on('response', res => {
      const {pathname,search} = new URL(res.url())
      if (/\/lobby(-tall)?\.webp$/.test(pathname)) names.push([pathname.split('/').at(-1)+search,res.status()])
    })
    await page.goto(base)
    await page.waitForSelector(portrait ? '#orientation':'[data-action=start]')
    const meta = await page.evaluate(async () => {
      await document.fonts.ready
      const button = document.querySelector('[data-action=start]')?.getBoundingClientRect()
      const guide = document.querySelector('#orientation')
      const style = getComputedStyle(guide.hidden ? document.getElementById('opening') : guide)
      return {width:innerWidth,height:innerHeight,lang:document.documentElement.lang,
        opening:style.backgroundPosition,background:style.backgroundImage,
        inside:button ? button.top>0 && button.bottom<innerHeight && button.left>0 && button.right<innerWidth : null}
    })
    const label = w===width && h===height ? width : width+'-screen-'+w
    const photo = await page.screenshot({path:out+'/'+label+'.jpg',quality:96,scale:'css'})
    results.push({width,height,screen:[w,h],meta,names,errors})
    const file = tall ? 'lobby-tall.webp' : 'lobby.webp'
    assert.equal(meta.lang,width===932?'en':'ko')
    assert.equal(meta.width,width)
    assert.ok(meta.background.includes(file))
    if (!tall && width/height<1.6) assert.match(meta.opening,/62%/)
    assert.ok(portrait || meta.inside)
    assert.ok(photo.byteLength > 8000)
    assert.equal(names.length,1,JSON.stringify(names))
    assert.equal(names[0][0].split('?')[0],file)
    assert.equal(names[0][1],200)
    assert.deepEqual(errors,[])
    console.log(engine,label,file)
    await page.close()
  }
} finally {
  await writeFile(out+'/shots.json',JSON.stringify(results,null,2))
  await close()
}

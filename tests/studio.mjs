// Exercise the independent, single-file artist proof. A renamed Luca is
// intentionally substituted for Vito to verify a generic replacement rig.
import assert from 'node:assert/strict'
import { mkdir, readFile, stat } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { harness, diagnostics } from './setup.mjs'

const {engine,browser,base,close}=await harness()
const input=process.argv[2] || 'test-results/dailies/studio.html'
const out=process.env.CAPTURE || 'test-results/studio-'+engine
const urls=[]
await mkdir(out,{recursive:true})
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},locale:'ko-KR',acceptDownloads:true})
  const {errors}=diagnostics(page)
  page.setDefaultTimeout(45000)
  page.on('request',r=>{ if (r.url().startsWith('http')) urls.push(r.url()) })
  if (engine==='webkit') await page.goto(pathToFileURL(input).href)
  else {
    await page.route('**/studio.html',route=>route.fulfill({contentType:'text/html',path:input}))
    await page.goto(base+'studio.html')
  }
  const click = selector=>page.locator(selector).click()
  const shot = name=>page.screenshot({path:out+'/'+name+'.jpg',quality:90})
  const canvas=page.locator('#render canvas')
  const wait = id=>page.waitForSelector('canvas[data-rendered="'+id+'"]')
  const hash = () => canvas.evaluate(node=>{
    const text=node.toDataURL('image/jpeg',.91)
    let n=0
    for (let i=0;i<text.length;i+=17) n=(n*31+text.charCodeAt(i))>>>0
    return n
  })
  try {
    assert.equal(await page.locator('[data-model]').count(),32)
    for(const label of ['original','render']){
      const [file]=await Promise.all([page.waitForEvent('download'),click('#'+label+' a')])
      assert.equal(file.suggestedFilename(),'pawnshop-hook-2.28-'+label+'.jpg')
      const dest=out+'/'+file.suggestedFilename()
      await file.saveAs(dest)
      const content=await readFile(dest)
      assert.ok(content.length>25000)
      assert.equal(content.readUInt16BE(),0xffd8)
      const src=await page.locator('#'+label+' img').getAttribute('src')
      assert.ok(content.equals(Buffer.from(src.split(',')[1],'base64')))
    }
    await click('#live')
    await wait('hook-0')
    assert.ok(await page.locator('#render a').isHidden())
    assert.deepEqual(errors,[])
    assert.equal(await canvas.evaluate(c=>c.width),1280)
    const original=await hash()
    const position=await canvas.getAttribute('data-camera')
    await shot('live')
    await click('#animate')
    await page.waitForSelector('#stage[data-mode=solo] canvas[data-seconds]')
    await page.waitForFunction(()=>+document.querySelector('canvas').dataset.seconds>.5 && [512,640].includes(document.querySelector('canvas').width))
    const pause=await page.locator('#animate').boundingBox()
    assert.ok(pause.y>0 && pause.y+pause.height<=720, 'pause stays in the viewport')
    // Act on the visible frame. Waiting extra GPU frames to scroll an
    // already visible button can overshoot the end on software WebGL.
    await page.mouse.click(pause.x+pause.width/2,pause.y+pause.height/2)
    assert.equal(await page.locator('#animate').getAttribute('aria-pressed'),'false')
    await page.locator('#shuttle').fill('6.43')
    await page.waitForFunction(()=>{
      const c=document.querySelector('canvas')
      return c.dataset.seconds==='6.43' && c.width===1280
    })
    assert.match(await page.locator('#dialogue').innerText(),/세상/)
    await shot('shuttle')
    await click('.modes [data-value=pair]')
    await page.waitForSelector('canvas[data-seconds="2.28"]')
    assert.equal(await hash(),original)
    const r=await canvas.boundingBox()
    await page.mouse.move(r.x+r.width*.48,r.y+r.height*.36)
    await page.mouse.down()
    await page.mouse.move(r.x+r.width*.67,r.y+r.height*.39,{steps:3})
    await page.mouse.up()
    // A quick drag can start and end between animation frames. Wait
    // for a new pose, as the previous full-size frame can still be visible.
    await page.waitForFunction(start=>{
      const c=document.querySelector('canvas')
      return c.dataset.camera!==start && c.width===1280
    },position)
    const turned=await hash()
    assert.notEqual(turned,original)
    const after=await canvas.getAttribute('data-camera')
    await page.mouse.wheel(0,-130)
    await page.waitForFunction(start=>document.querySelector('canvas').dataset.camera!==start,after)
    assert.notEqual(await hash(),turned)
    await click('#reset-view')
    await page.waitForFunction(start=>{
      const c=document.querySelector('canvas')
      return c.width===1280 && c.dataset.rendered==='hook-0' && c.dataset.camera===start
    },position)
    assert.equal(await hash(),original)
    const files=page.locator('#files')
    await files.setInputFiles({name:'unknown.glb',mimeType:'model/gltf-binary',buffer:Buffer.alloc(16)})
    await page.getByText(/장면에 없는 파일명/).waitFor()
    await files.setInputFiles({name:'vito.glb',mimeType:'model/gltf-binary',buffer:Buffer.alloc(16)})
    await page.getByText(/독립형 GLB/).waitFor()
    await files.setInputFiles({name:'vito.glb',mimeType:'model/gltf-binary',buffer:await readFile('assets/models/luca.glb')})
    await page.getByText(/교체됨 · vito/).waitFor()
    await page.waitForFunction(()=>document.querySelector('#undo:not([disabled])'))
    await page.waitForSelector('canvas[data-models=custom]')
    await shot('replacement')
    const replacement=await hash()
    assert.notEqual(replacement,original)
    assert.match(await page.innerText('#sizes'),/197,342 → 193,656/)
    await click('#fitting')
    await page.waitForSelector('canvas[data-models=shipped]')
    assert.equal(await hash(),original)
    await click('#fitting')
    await page.waitForSelector('canvas[data-models=custom]')
    assert.equal(await hash(),replacement)
    await click('#undo')
    await page.waitForFunction(()=>!document.querySelector('#live').disabled)
    await page.waitForSelector('canvas[data-models=shipped]')
    assert.ok(await page.locator('#sizes').isHidden())
    await shot('restored')
    assert.equal(await hash(),original)
    for (const id of ['teaser','clean','marked']) {
      await click('nav [data-value='+id+']')
      await wait(id+'-0')
      await click('#strip [data-value="1"]')
      await wait(id+'-1')
      await shot(id)
    }
    await click('.modes [data-value=wipe]')
    await page.locator('#stage input').press('End')
    assert.equal(await page.locator('#stage input').inputValue(),'99')
    await click('#lang')
    await click('.modes [data-value=solo]')
    await page.setViewportSize({width:390,height:844})
    await shot('portrait')
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    const [download]=await Promise.all([page.waitForEvent('download'),click('#save')])
    assert.ok(download.suggestedFilename().startsWith('pawnshop-marked-'))
    await download.saveAs(out+'/frame.jpg')
    assert.ok((await stat(out+'/frame.jpg')).size>25000)
    assert.deepEqual(urls,engine==='webkit'?[]:[base+'studio.html'])
    assert.deepEqual(errors,[])
    console.log(engine,'PASS live 3D, orbit, substitutions, restore, rooms, export, no asset requests')
  } catch(err) {
    await shot('failure').catch(()=>{})
    console.log(errors.map(e=>e.slice(-750)),await page.locator('output').textContent({timeout:1000}).catch(()=>null))
    throw err
  }
} finally {await close()}

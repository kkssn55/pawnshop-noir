// A GLB round trip through the same camera, raycast, loader and ink code
// as the released game. Use the artist's downloaded copy for the second run.
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { harness, diagnostics } from './setup.mjs'

const {engine,base,browser,close} = await harness()
const input=resolve(process.argv[2]||'test-results/dailies/counter.html')
const out=process.env.CAPTURE||'test-results/fitting-'+engine
await mkdir(out,{recursive:true})
const mobile=engine==='webkit'
const viewport=mobile?{width:390,height:844}:{width:1280,height:720}
const page=await browser.newPage({viewport,locale:'fr-FR',hasTouch:mobile,acceptDownloads:true})
page.setDefaultTimeout(60000)
const {errors,warnings}=diagnostics(page)
const network=[]
page.on('request',r=>{if(/^https?:/.test(r.url()) && !r.url().includes('/counter.html'))network.push(r.url())})
const click=selector=>page.locator(selector)[mobile?'tap':'click']()
const note=()=>page.locator('#status').innerText()
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:93,fullPage:true})
const ready=async(selector='')=>{
  await page.waitForSelector('#plate[aria-busy=false]'+selector,{timeout:70000})
  assert.deepEqual(errors,[])
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
}
function parse(raw){
  const end=20+raw.readUInt32LE(12)
  assert.equal(raw.readUInt32LE(8),raw.byteLength)
  return {doc:JSON.parse(raw.subarray(20,end)),rest:raw.subarray(end)}
}
async function save(id){
  const [file]=await Promise.all([page.waitForEvent('download'),click('#'+id)])
  const path=out+'/'+file.suggestedFilename()
  await file.saveAs(path)
  return path
}
const pinPosition=()=>page.evaluate(()=>{
  const screen=document.getElementById('scene').getBoundingClientRect()
  const pin=document.getElementById('pin').getBoundingClientRect()
  return [pin.x+pin.width/2-screen.x,pin.y+pin.height/2-screen.y]
})
async function aim(name) {
  const selector='[data-socket="'+name+'"]'
  await click(selector)
  await page.waitForSelector('#pin:not([hidden])')
  assert.equal(await page.locator('#anchor').textContent(), name)
}
async function tapSurface(count) {
  const point=await page.evaluate(()=>{
    const screen=document.getElementById('scene').getBoundingClientRect()
    const pin=document.getElementById('pin').getBoundingClientRect()
    return {x:pin.x+pin.width/2-screen.x+3,y:pin.y+pin.height/2-screen.y-3}
  })
  console.log(engine,'placing anchor',count,point)
  await click('#place')
  await page.locator('#scene')[mobile?'tap':'click']({position:point})
  await ready('[data-count="'+count+'"]')
  assert.match(await note(),/Attached|고정/)
  console.log(await note())
}
try{
  const url=mobile?pathToFileURL(input).href:base+'counter.html'
  if(!mobile)await page.route('**/counter.html',r=>r.fulfill({contentType:'text/html',path:input}))
  await page.goto(url+'#watch-'+(mobile?'ko':'en'))
  await ready('[data-slot=watch]')
  assert.equal(await page.getAttribute('html','lang'),mobile?'ko':'en')
  assert.equal(await page.locator('#choices button').count(),7)
  await shot('watch')
  console.log(engine,'counter ready')
  await aim('clue_seconds')
  await tapSurface(1)
  const seconds=await pinPosition()
  await aim('site_magnet')
  await tapSurface(2)
  const magnet=await pinPosition()
  await shot('magnet')
  console.log(engine,'saving')
  const path=await save('download')
  const saved=parse(await readFile(path))
  const source=parse(await readFile('assets/models/watch.glb'))
  assert.ok(saved.rest.equals(source.rest))
  assert.deepEqual(saved.doc.nodes.slice(-2).map(n=>n.name),['clue_seconds','site_magnet'])
  await click('#compare')
  await ready('[data-mode=shipped]')
  await click('#compare')
  await ready('[data-mode=edits]')
  await click('#undo')
  await ready('[data-count="1"]')
  await page.setInputFiles('#input',path)
  await ready('[data-count="0"]')
  assert.match(await note(),/watch\.glb/)
  await aim('clue_seconds')
  assert.deepEqual(await pinPosition(),seconds)
  await aim('site_magnet')
  assert.deepEqual(await pinPosition(),magnet)
  console.log(engine,'downloaded GLB matches both pin centres')
  await click('#lang')
  await click('#rest')
  await click('#uv')
  await click('#zoomIn')
  await click('#act')
  await shot('uv')
  const photo=await readFile(await save('photo'))
  assert.equal(photo.readUInt16BE(),0xffd8)
  assert.ok(photo.length>12000)
  await page.setInputFiles('#input',{name:'watch.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('invalid')})
  await page.waitForSelector('output.error')
  assert.ok((await note()).includes('watch.glb'))
  await page.setInputFiles('#input',{name:'vito.glb',mimeType:'model/gltf-binary',buffer:await readFile('assets/models/luca.glb')})
  await ready('[data-slot=chalice]')
  assert.match(await note(),/vito\.glb/)
  await shot('replacement')
  console.log(engine,'turning the scale')
  await page.selectOption('#slot','scale')
  await ready('[data-slot=scale]')
  await click('[data-pile=all]')
  await click('#act')
  await shot('scale')
  await click('#reset')
  await ready()
  await page.waitForSelector('#reset:disabled')
  assert.deepEqual(network,[])
  assert.deepEqual(errors,[])
  console.log(engine,viewport,'GLB round trip and surface anchors, marks, swaps, scale, export, no network PASS',warnings.size,'warnings')
} catch(error) {
  await shot('failure').catch(()=>{})
  console.log(errors,await note().catch(()=>''),await page.locator('#plate').evaluate(x=>x.outerHTML.slice(0,300)).catch(()=>null))
  throw error
} finally {
  await close()
}

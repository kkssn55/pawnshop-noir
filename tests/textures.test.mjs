import test from 'node:test'
import assert from 'node:assert/strict'
import { DataTexture } from 'three'
import { hasScanColors, mobileSide } from '../src/scene/apple-textures.js'

const pixel = (...rgb) => new DataTexture(new Uint8Array([...rgb, 255]), 1, 1)

test('a black normal, colour or packed metal map invalidates a calibrated scan even with opaque alpha', () => {
  const scan = {
    map: pixel(192, 145, 88),
    normalMap: pixel(128, 128, 255),
    metalnessMap: pixel(0, 77, 130)
  }
  assert.ok(hasScanColors(scan))
  for (const slot of Object.keys(scan)) {
    assert.equal(hasScanColors({ ...scan, [slot]: pixel(0, 0, 0) }), false)
    assert.equal(hasScanColors({ ...scan, [slot]: null }), false)
  }
})

test('no actor, lot or hero map is downsized on touch or on a gallery visit',async()=>{
  const {readFile} = await import('node:fs/promises')
  const files = Object.keys(JSON.parse(await readFile('docs/masters.json')))
  for (const file of [...files,'cash_bundle.glb','hd_receipt_paw.glb']) {
    for (const light of [true,false]) for(const gallery of [true,false])
      assert.equal(mobileSide(file.slice(0,-4),light,gallery),Infinity)
  }
})

test('the optional block encoder emits complete native mip levels including 1x1',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {instance:{exports:p}}=await WebAssembly.instantiate(await readFile('src/live/blocks.bin'))
  assert.equal(typeof p.pack,'function')
  assert.equal(typeof p.next,'function')
  const heap=Number(p.__heap_base)
  const source=new Uint8Array(p.memory.buffer,heap,8*8*4)
  for(let i=0;i<source.length;i++)source[i]=i
  const dest=new Uint8Array(p.memory.buffer,heap+256,128)
  for(const width of [8,4,2,1]){
    const bytes=16*Math.ceil(width/4)**2
    for(const astc of [0,1]){
      dest.fill(0)
      p.pack(heap+256,heap,width,width,astc)
      assert.ok(dest.subarray(0,bytes).some(v=>v))
      assert.ok(dest.subarray(bytes).every(v=>v===0))
    }
    if(width>1)p.next(heap,width,0)
  }
})

test('WebKit returns the first verified RGBA image when a block job cannot encode its dimensions',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {selectFormat,blockLoader}=await import('../src/live/texture.js?rgba')
  const priorWorker=globalThis.Worker,priorMedia=globalThis.matchMedia
  let borrowed=0
  globalThis.Worker=class { constructor(){borrowed++;throw Error('should not launch')} }
  globalThis.matchMedia=()=>({matches:true})
  try {
    const renderer={extensions:{has:key=>key==='WEBGL_compressed_texture_astc'},
      getContext:()=>({getExtension:()=>null})}
    assert.ok(selectFormat(renderer,await readFile('src/live/blocks.bin')))
    const parser={json:{nodes:[{name:'tripo_node_demo'}],materials:[{}]}}
    const sizes=[[384,384],[768,768],[256,256],[1024,512],[8192,8192]]
    let calls=0
    const examples=sizes.map(([w,h])=>new DataTexture(new Uint8Array([77,41,49,255]),w,h))
    const loader=blockLoader(parser,0,true,async k=>{calls++;return examples[k]})
    const received=await Promise.all(examples.map((_,i)=>new Promise((ok,fail)=>loader.load(i,ok,null,fail))))
    for(const [i,texture] of received.entries())assert.equal(texture,examples[i])
    assert.equal(calls,sizes.length)
    assert.equal(borrowed,0)
  } finally {
    if(priorWorker)globalThis.Worker=priorWorker
    else delete globalThis.Worker
    if(priorMedia)globalThis.matchMedia=priorMedia
    else delete globalThis.matchMedia
  }
})

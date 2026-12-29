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

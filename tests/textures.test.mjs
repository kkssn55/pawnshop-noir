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

test('solid tiles and single-channel exceptions match the original BC7 and ASTC mip chains',async()=>{
  const {createHash}=await import('node:crypto')
  const {readFile}=await import('node:fs/promises')
  // Full fit (fa9521e) on an opaque data map and on an sRGB map.
  const reference=['e4c194a1e8865fca45e1f692a00263de3dea09cc6e158f598d006388ca3a2a72',
    '2dfbda25bfa9cc94707d2355e6c8f135743a399ce721eb4c3353ca6082c5bf62']
  const {instance:{exports:p}}=await WebAssembly.instantiate(await readFile('src/live/blocks.bin'))
  const dest=Number(p.__heap_base)+4*64*64
  const heap=new Uint8Array(p.memory.buffer)
  const start=Number(p.__heap_base)
  for(const gamma of [0,1]){
    const h=createHash('sha256')
    for (const change of [0,1]) {
      // 256 different constant fills. One channel changes by one in every
      // other run. Spread the exceptional texel through all possible lanes.
      for(let y=0;y<64;y++)for(let x=0;x<64;x++){
        const block=(y>>2)*16+(x>>2)
        const modify=change && ((y&3)*4+(x&3))===(block&15)
        const c=[block,(block*117+70)&255,(block*37+7)&255,255]
        if(modify)c[(block>>4)%3]^=1
        heap.set(c,start+(y*64+x)*4)
      }
      for(let n=64;n>=1;n>>=1){
        for (const astc of [0,1]){
          p.pack(dest,start,n,n,astc)
          h.update(heap.subarray(dest,dest+Math.max(16,n*n)))
        }
        if(n>1)p.next(start,n,gamma)
      }
    }
    assert.equal(h.digest('hex'),reference[gamma])
  }
})

// The vector path projects four pixels at a time. Include colour ramps,
// isolated highlights and cold metal where a change in floating-point
// operation order can move a sample across a weight boundary.
test('texture blocks preserve the original mixed-colour stream in every lane',async()=>{
  const {createHash}=await import('node:crypto')
  const {readFile}=await import('node:fs/promises')
  const {instance:{exports:p}}=await WebAssembly.instantiate(await readFile('src/live/blocks.bin'))
  const start=Number(p.__heap_base)
  p.memory.grow(6)
  const data=new Uint8Array(p.memory.buffer)
  const edge=256,target=start+edge*edge*4
  const input=new Uint8Array(edge*edge*4)
  for(let y=0;y<edge;y++)for(let x=0;x<edge;x++) {
    // High-contrast 4x4 blocks, then a near-flat region with one strong edge.
    const i=(y*edge+x)*4
    input[i]=(x*197+y*31+x*y)%256
    input[i+1]=(x*x+y*129)%256
    input[i+2]=y<128?(x^y):(x%11?127+(y&1):0)
    input[i+3]=255
  }
  const sums=[]
  for(const gamma of [0,1]){
    const hash=createHash('sha256')
    let src=input
    data.set(input,start)
    for(let width=edge; width; width>>=1){
      for(const astc of [0,1]){
        p.pack(target,start,width,width,astc)
        hash.update(data.subarray(target,target+Math.max(16,width*width)))
      }
      if(width===1)break
      p.next(start,width,gamma)
      // A scalar oracle checks each output pixel, including the short 4
      // and 2-pixel tails. The source of the next mip is this result.
      const n=width>>1
      const expected=new Uint8Array(n*n*4)
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let k=0;k<4;k++){
        const a=(y*2*width+x*2)*4+k,b=a+width*4
        const u=src[a],v=src[a+4],r=src[b],s=src[b+4]
        expected[4*(y*n+x)+k]=Math.round(gamma?
          Math.sqrt((u*u+v*v+r*r+s*s)*.25):(u+v+r+s)*.25)
      }
      assert.deepEqual(data.subarray(start,start+expected.length),expected)
      src=expected
    }
    sums.push(hash.digest('hex'))
  }
  // Both BC7 and ASTC, at every mip level of each map. Recorded from
  // the scalar projection path in 327a73a, before changing the encoder.
  assert.deepEqual(sums,[
    '851c24d7ebf96f3f33aa4e5d98a1b88cbe323b6d0f861f7b99657d2668d38c6b',
    'b66d9a9ce8659da43ed6e8984583d215be8bd19e77841a0cbe502b61765c4f4d'
  ])
})

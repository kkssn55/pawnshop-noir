// Compare two versions of the same full-resolution GPU block encoder.
// Use the same RGBA bytes and the same gamma setting for every mip.
// Both encoders run in this process. Compare the actual encoded bytes.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const [role,order,...files]=process.argv.slice(2)
const input=readFileSync(0)
const width=Math.sqrt(input.length/4)
assert.ok(width>=512&&width<=4096&&Number.isInteger(width)&&(width&(width-1))===0)
const programs=await Promise.all(files.map(async file=>{
  const {instance:{exports:m}}=await WebAssembly.instantiate(readFileSync(file))
  const src=Number(m.__heap_base),dst=src+input.length
  m.memory.grow(Math.ceil((dst+width*width-m.memory.buffer.byteLength)/65536))
  const heap=new Uint8Array(m.memory.buffer)
  return (astc)=>{
    heap.set(input,src)
    let bytes=0,ms=0
    const maps=[]
    for(let n=width;n>=1;n>>=1) {
      const start=performance.now()
      m.pack(dst,src,n,n,astc)
      if(n>1)m.next(src,n,Number(role==='colour'))
      ms+=performance.now()-start
      const size=Math.max(16,n*n)
      maps.push(Buffer.from(heap.slice(dst,dst+size).buffer))
      bytes+=size
    }
    return {maps,ms,bytes}
  }
}))
assert.equal(programs.length,2)
const out=[]
for(let astc=0;astc<=1;astc++){
  const run=[]
  for (const i of (Number(order)^astc?[1,0]:[0,1]))run[i]=programs[i](astc)
  const [old,next]=run
  const hash=createHash('sha256')
  next.maps.forEach((bytes,i)=>{
    assert.ok(bytes.equals(old.maps[i]),files[1]+' different at '+(width>>i)+', '+(astc?'ASTC':'BC7'))
    hash.update(bytes)
  })
  out.push(next.maps.length,next.bytes,hash.digest('hex'),+old.ms.toFixed(3),+next.ms.toFixed(3))
}
process.stdout.write(JSON.stringify(out))

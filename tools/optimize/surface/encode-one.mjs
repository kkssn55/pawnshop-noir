// Feed the same opaque RGBA8 buffer to the two shipped level-zero encoders.
import {readFileSync} from 'node:fs'
const {instance:{exports:m}}=await WebAssembly.instantiate(readFileSync(new URL('../../../src/live/blocks.bin',import.meta.url)))
const input=readFileSync(0)
const n=Math.sqrt(input.length/4)
const start=Number(m.__heap_base),dest=start+input.length
if (n<512||n>4096||!Number.isInteger(n)||(n&(n-1))) throw Error('unsupported')
m.memory.grow(Math.ceil((dest+n*n-m.memory.buffer.byteLength)/65536))
const mem=new Uint8Array(m.memory.buffer)
mem.set(input,start)
for (let mode of [0,1]){
 m.pack(dest,start,n,n,mode)
 process.stdout.write(Buffer.from(mem.subarray(dest,dest+n*n)))
}

// Drive the actual worker against deterministic streams. Network transfer
// and WebKit decompression are also checked by tests/delivery.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const script=await readFile(new URL('../assets/model-worker.js',import.meta.url),'utf8')
const file=new Uint8Array(300432)
const words=new DataView(file.buffer)
words.setUint32(0,0x46546c67,true)
words.setUint32(4,2,true)
words.setUint32(8,file.length,true)
for(let i=12;i<file.length;i++)file[i]=(i*123+17)&255

async function inspect(open,{pipe=true}={}) {
  let time=0
  const progress=[],requests=[],final=[]
  const self={
    postMessage(data){
      if(data?.progress)progress.push(data.progress)
      else final.push(data)
    }
  }
  runInNewContext(script,{self,fetch:(url,init)=>{
    requests.push([url,init])
    return open(requests.length)
  },performance:{now:()=>time+=600},TransformStream:pipe?TransformStream:undefined,Response})
  await self.onmessage({data:{slots:['luca'],revision:'4.3.0',directory:'models',stream:true}})
  assert.equal(final.length,1)
  return {requests,progress,data:final[0]}
}

function stream(headers,bytes=file) {
  return new Response(new ReadableStream({
    start(controller){
      for(const chunk of [bytes.subarray(0,7),bytes.subarray(7,93431),bytes.subarray(93431)])
        controller.enqueue(chunk)
      controller.close()
    }
  }),{headers})
}

test('unsized and decoded chunks renew progress without treating compressed lengths as offsets',async()=>{
  for(const headers of [{},{'Content-Encoding':'gzip','Content-Length':'712'}]) {
    const {data,progress,requests}=await inspect(()=>stream(headers))
    assert.deepEqual(progress,[7,93431,file.length])
    assert.equal(requests.length,1)
    assert.deepEqual(new Uint8Array(data),file)
    const truncated=await inspect(()=>stream({...headers,ETag:'"source"','Accept-Ranges':'bytes'},file.subarray(0,-1)))
    assert.equal(truncated.data,null)
    assert.equal(truncated.requests.length,1)
  }
})

test('unavailable stream transforms fall back to a whole file',async()=>{
  const {data,progress}=await inspect(()=>stream({}),{pipe:false})
  assert.deepEqual(progress,[])
  assert.deepEqual(new Uint8Array(data),file)
})

test('a transient error retries the canonical slot once, respecting Retry-After',async()=>{
  for(const fail of [()=>{throw TypeError('lost connection')},()=>new Response(null,{status:503})]){
    const result=await inspect(n=>n===1?fail():stream({}))
    assert.equal(result.requests.length,2)
    assert.equal(result.requests[0][0],result.requests[1][0])
    assert.deepEqual(new Uint8Array(result.data),file)
  }
  const repeat=await inspect(()=>new Response(null,{status:502}))
  assert.equal(repeat.requests.length,2)
  assert.equal(repeat.data,null)
  for(const [status,headers]of [[404,{}],[429,{}],[503,{'Retry-After':'180'}]]) {
    const miss=await inspect(()=>new Response(null,{status,headers}))
    assert.equal(miss.requests.length,1)
    assert.equal(miss.data,null)
  }
})

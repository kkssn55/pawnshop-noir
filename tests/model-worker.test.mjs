import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = await readFile('assets/model-worker.js','utf8')
async function load(reply) {
  const urls = [], results = []
  const self = { postMessage: data => results.push(data) }
  const bytes = new ArrayBuffer(20)
  new DataView(bytes).setUint32(0,0x46546c67,true)
  const fetch = async url => {
    urls.push(url)
    if (url.endsWith('luca.glb')) return reply()
    return new Response(bytes)
  }
  runInNewContext(source,{self,fetch})
  await self.onmessage({data:['luca','cat_1']})
  assert.equal(results.length,1)
  return {urls,buffer:results[0]}
}

test('a torn down document or failed network does not start another transfer in the worker', async () => {
  for (const error of [new DOMException('Document replaced','AbortError'),new TypeError('Load failed')]) {
    const {urls,buffer}=await load(()=>{throw error})
    assert.deepEqual(urls,['./models/luca.glb'])
    assert.equal(buffer,null)
  }
})

test('missing and damaged scans still use the v1 name on a live connection', async () => {
  for (const reply of [()=>new Response(null,{status:204}),()=>new Response(null,{status:404}),()=>new Response('bad model')]) {
    const {urls,buffer}=await load(reply)
    assert.deepEqual(urls,['./models/luca.glb','./models/cat_1.glb'])
    assert.equal(buffer.byteLength,20)
  }
})

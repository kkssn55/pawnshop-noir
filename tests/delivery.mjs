// Serve a real scan over a paced loopback connection. Exercise the exact
// worker, event handling and GLB header checks without involving the GPU.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { harness, diagnostics } from './setup.mjs'

const { CAPTURE='test-results/delivery', SLOW_LINK } = process.env
const scan=await readFile('assets/models/luca.glb')
const gzip=gzipSync(scan,{level:1})
const hash=createHash('sha256').update(scan).digest('hex')
const worker=await readFile('assets/model-worker.js')
const client=await readFile('src/scene/delivery.js')
const tag='"test-luca"'
const paced=mode=>['steady','chunked','gzip'].includes(mode)
const requests=[]
const server=createServer(async (req,res)=>{
  const url=new URL(req.url,'http://localhost')
  res.setHeader('Cache-Control','no-store')
  if (url.pathname==='/') {
    res.setHeader('Content-Type','text/html')
    return res.end('<!doctype html><link rel="icon" href="data:,">')
  }
  res.setHeader('Content-Type','application/javascript')
  if (url.pathname==='/assets/model-worker.js') return res.end(worker)
  if (url.pathname==='/delivery.js') return res.end(client)
  if (url.pathname!=='/assets/models/luca.glb') return res.writeHead(404).end()

  const mode=url.searchParams.get('v')
  const {range}=req.headers
  requests.push({mode,range,validator:req.headers['if-range']})
  res.setHeader('Content-Type','model/gltf-binary')
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('ETag',tag)
  if (range) {
    if (mode==='new-version') {
      res.setHeader('ETag','"new-luca"')
      return res.end(scan)
    }
    const start=Number(range.match(/\d+/)?.[0])
    if (mode==='wrong-tag') res.setHeader('ETag','"wrong-luca"')
    const spelled=mode==='wrong-start'?0:start
    res.writeHead(206,{'Content-Range':'bytes '+spelled+'-'+(scan.length-1)+'/'+scan.length,
      'Content-Length':scan.length-start})
    return res.end(scan.subarray(start))
  }
  if (mode==='invalid') return res.end(scan.subarray(0,scan.length-128))
  const body=mode==='gzip'?gzip:scan
  if(mode==='gzip')res.setHeader('Content-Encoding','gzip')
  if(mode!=='chunked')res.setHeader('Content-Length',body.length)
  if (['resume','wrong-tag','wrong-start','new-version'].includes(mode)) {
    res.write(scan.subarray(0,2245888))
    await delay(420)
    res.destroy()
    return
  }
  if (mode==='halt') {
    res.write(scan.subarray(0,65536))
    return
  }
  if (paced(mode)) {
    // The long run crosses the actual 210 s gate. The short run scales
    // the gate down, keeping several real half-second progress ticks.
    const packets=SLOW_LINK?280:20
    const duration=SLOW_LINK?224000:3550
    const start=performance.now()
    let i=0
    for(let n=1;n<=packets&&!res.destroyed;n++) {
      await delay(Math.max(0,start+duration*n/packets-performance.now()))
      const next=Math.floor(body.length*n/packets)
      res.write(body.subarray(i,next))
      i=next
    }
    return res.end()
  }
  res.end(scan)
}).listen(0,'127.0.0.1')
await once(server,'listening')
const host=await harness()
try {
  const page=await host.browser.newPage()
  const diag=diagnostics(page)
  await page.goto('http://127.0.0.1:'+server.address().port+'/')
  const results=[]
  for (const mode of ['instant','steady','chunked','gzip','halt','invalid','resume','wrong-start','wrong-tag','new-version']) {
    const errorsBefore=diag.errors.length
    const limit=paced(mode)?(SLOW_LINK?210000:1800):mode==='halt'?1120:32000
    const result=await page.evaluate(async({mode,limit})=>{
      const {receive,observeDelivery}=await import('/delivery.js')
      const w=new Worker('/assets/model-worker.js')
      const counts=[]
      let recycled=false
      const t=performance.now()
      const stop=observeDelivery((key,count,partial)=>{
        counts.push({key,count,partial,elapsed:Math.round(performance.now()-t)})
      })
      const data=await receive(w,{directory:'models',slots:['luca'],revision:mode,measure:true},
        limit,worker=>{recycled=true;worker.terminate()})
      stop()
      const ms=Math.round(performance.now()-t)
      const value=data?.glb??data
      if (!value) return {ms,counts,recycled}
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',value))
      const sha=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')
      return {ms,counts,recycled,bytes:value.byteLength,sha,timing:data?.timing}
    },{mode,limit})
    const attempts=requests.filter(r=>r.mode===mode)
    const interruptions=diag.errors.slice(errorsBefore)
    results.push({mode,limit,encoded:mode==='gzip'?gzip.length:scan.length,...result,attempts,interruptions})
    console.log(mode,result.ms,'ms',result.bytes||0,'bytes',result.counts.length,'updates',attempts.length,'requests')
    if (['halt','invalid','wrong-tag','wrong-start'].includes(mode)) assert.equal(result.bytes,undefined)
    else {
      assert.equal(result.sha,hash)
      assert.equal(result.bytes,scan.length)
      assert.equal(result.counts.at(-1).count,scan.length)
      assert.equal(result.counts.at(-1).partial,false)
      assert.equal(result.counts.filter(x=>!x.partial).length,1)
    }
    assert.equal(result.recycled,mode!=='halt')
    assert.equal(attempts.length,['resume','wrong-tag','wrong-start','new-version'].includes(mode)?2:1)
    // WebKit writes a transport diagnostic for each forced res.destroy().
    // It is part of the outage record, not an error-free playthrough.
    if (attempts.length===2 && host.engine==='webkit') {
      assert.ok(interruptions.length<=1)
      if (interruptions.length) assert.match(interruptions[0],
        /^Failed to load resource: Connection terminated unexpectedly$/)
    } else assert.deepEqual(interruptions,[])
    if(attempts.length===2) {
      assert.equal(attempts[1].validator,tag)
      // The OS may drop an unread tail when the server resets the socket.
      // Resume from the prefix actually received, never from bytes queued
      // on the server. The digest above verifies the join byte for byte.
      const match=/^bytes=([1-9]\d*)-$/.exec(attempts[1].range)
      assert.ok(match && Number(match[1])<=2245888)
    }
    if (paced(mode)) {
      assert.ok(result.ms>limit)
      assert.ok(result.counts.filter(v=>v.partial).length>=3)
    }
  }
  await mkdir(CAPTURE,{recursive:true})
  await writeFile(CAPTURE+'/delivery.json',JSON.stringify({
    source:hash,engine:host.engine,results,errors:diag.errors,warnings:[...diag.warnings]
  },null,2))
  assert.equal(diag.errors.length,results.reduce((n,r)=>n+r.interruptions.length,0))
} finally {
  server.closeAllConnections()
  server.close()
  await host.close()
}

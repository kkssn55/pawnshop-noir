import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { serve } from '../tools/serve.mjs'

test('local model server revalidates slots and will not splice bytes from two equal-sized versions',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'noir-range-'))
  const server=serve(dir).listen(0,'127.0.0.1')
  t.after(async()=>{
    server.close()
    await rm(dir,{recursive:true,force:true})
  })
  await once(server,'listening')
  const file=join(dir,'luca.glb')
  await writeFile(file,'0123456789')
  const url='http://127.0.0.1:'+server.address().port+'/assets/models/luca.glb?v=43'
  const initial=await fetch(url,{method:'HEAD'})
  assert.equal(initial.headers.get('accept-ranges'),'bytes')
  const tag=initial.headers.get('etag')
  assert.match(tag,/^"[a-f0-9]{64}"$/)
  const cached=await fetch(url,{headers:{'If-None-Match':tag}})
  assert.equal(cached.status,304)
  assert.equal(await cached.text(),'')
  const headers={Range:'bytes=4-','If-Range':tag}
  const segment=await fetch(url,{headers})
  assert.equal(segment.status,206)
  assert.equal(segment.headers.get('etag'),tag)
  assert.equal(segment.headers.get('content-range'),'bytes 4-9/10')
  assert.equal(await segment.text(),'456789')
  const suffix=await fetch(url,{headers:{Range:'bytes=-3'}})
  assert.equal(await suffix.text(),'789')
  assert.equal((await fetch(url,{headers:{Range:'bytes=10-'}})).status,416)
  await writeFile(file+'.new','abcdefghij')
  await rename(file+'.new',file)
  const replaced=await fetch(url,{headers})
  assert.equal(replaced.status,200)
  assert.notEqual(replaced.headers.get('etag'),tag)
  assert.equal(await replaced.text(),'abcdefghij')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { observeDelivery, receive } from '../src/scene/delivery.js'

const request={directory:'models',slots:['luca','cat_1'],revision:'test'}
function run(t,bad=false) {
  t.mock.timers.enable({apis:['setTimeout']})
  const recycled=[], notices=[]
  let killed=0
  const worker={
    terminate(){killed++},
    postMessage(msg) {
      assert.deepEqual(msg,{...request,stream:true})
      if(bad)throw Error('closed')
    }
  }
  const stop=observeDelivery((...args)=>notices.push(args))
  t.after(stop)
  const pending=receive(worker,request,1000,w=>recycled.push(w))
  return {worker,recycled,notices,pending,stop,killed:()=>killed,
    send:data=>worker.onmessage({data}),tick:d=>t.mock.timers.tick(d)}
}

test('a growing byte count keeps a request alive and only the complete model releases its worker',async t=>{
  const a=run(t)
  for(let n=1;n<=6;n++){
    a.tick(910)
    a.send({progress:n*10})
    assert.equal(a.recycled.length,0)
    assert.equal(a.killed(),0)
  }
  const complete={glb:new ArrayBuffer(77),timing:{transferSize:95}}
  a.send(complete)
  a.tick(2000)
  assert.equal(await a.pending,complete)
  assert.deepEqual(a.notices.at(-1),['models/luca',77,false])
  assert.deepEqual(a.recycled,[a.worker])
  assert.equal(a.killed(),0)
  assert.equal(a.worker.onmessage,null)
  assert.equal(a.worker.onerror,null)
})

test('duplicate or older counts do not extend the idle deadline or animate a closed title',async t=>{
  const a=run(t)
  a.send({progress:21})
  a.stop()
  a.tick(790)
  a.send({progress:79})
  a.tick(490)
  a.send({progress:60})
  a.send({progress:79})
  assert.equal(a.killed(),0)
  a.tick(510)
  assert.equal(a.killed(),1)
  assert.equal(await a.pending,null)
  assert.deepEqual(a.notices,[['models/luca',21,true]])
  assert.deepEqual(a.recycled,[])
})

for(const event of ['postMessage','onerror','onmessageerror']) {
  test(event+' failure terminates the worker once without announcing a model',async t=>{
    const a=run(t,event==='postMessage')
    if(event!=='postMessage')a.worker[event]({preventDefault(){}})
    assert.equal(await a.pending,null)
    a.tick(9000)
    assert.equal(a.killed(),1)
    assert.equal(a.worker.onmessageerror,null)
    assert.deepEqual(a.notices,[])
    assert.deepEqual(a.recycled,[])
  })
}

test('EOF confirms a chunked body whose final partial count already reached its length',async t=>{
  const a=run(t)
  a.send({progress:15})
  a.send({progress:38})
  a.send(new ArrayBuffer(38))
  assert.equal((await a.pending).byteLength,38)
  assert.deepEqual(a.notices.slice(-2),[['models/luca',38,true],['models/luca',38,false]])
  assert.equal(a.recycled.length,1)
})

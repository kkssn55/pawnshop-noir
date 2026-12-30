import test from 'node:test'
import assert from 'node:assert/strict'
import { checkRetakes, shots } from './retake-playback.mjs'

const version = 'hd-0123456789abcdef0123'
const run = shots.map(shot=>({shot,file:shot+'.mp4',version,width:1280,height:720,
  frames:24,first:0,last:.96}))

test('an unskipped night can revisit the phone without counting a tenth target',()=>{
  assert.equal(shots.length,9)
  assert.equal(checkRetakes([...run,run.find(r=>r.shot==='telephone')]),version)
})

test('a missing or frozen clip cannot be certified by its poster',()=>{
  const others = run.filter(row=>row.shot!=='ticket')
  const ticket = run.find(row=>row.shot==='ticket')
  assert.throws(()=>checkRetakes(others),/No moving picture for ticket/)
  assert.throws(()=>checkRetakes([...others,{...ticket,last:0}]),/No moving picture for ticket/)
})

test('a stale source or lower resolution fails even on a later appearance',()=>{
  const actor = run.find(row=>row.shot==='vito')
  const extra = row=>checkRetakes([...run,{...actor,...row}])
  assert.throws(()=>extra({version:null}),/Previous release/)
  assert.throws(()=>extra({version:'hd-aaaaaaaaaaaaaaaaaaaa'}),/Mixed retake versions/)
  assert.throws(()=>extra({file:'luca.mp4'}),/luca\.mp4/)
  assert.throws(()=>extra({height:360}),/vito/)
})

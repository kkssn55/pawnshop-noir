import test from 'node:test'
import assert from 'node:assert/strict'
import { Session, DEBT, GOODWILL_TIME, INSPECTION_TIME } from '../src/game/session.js'
import { Balance, TIP_SECONDS } from '../src/game/balance.js'
import { RouteBook } from '../src/game/routes.js'
import { epilogue } from '../src/game/cases.js'
import { pools } from '../src/game/catalog.js'

function deal(s,id,inspect = true, call = true) {
  s.start()
  s.approach(0)
  s.present()
  s.arrive()
  if(inspect) {
    const lead=s.uvTarget
    assert.ok(lead?.uv)
    assert.ok(!s.discover(lead.id, false, 1, 1.3))
    assert.ok(!s.discover(lead.id, true, .1, 1.3))
    assert.equal(s.truthCount,s.index)
    assert.ok(s.discover(lead.id,true,1,1.3))
    assert.equal(s.truthCount,s.index+1)
    if (call) {
      const index=s.file.claims.findIndex(q=>q.accepts.includes(lead.id))
      const price=s.price
      assert.ok(s.callOut(index,lead.id).correct)
      assert.ok(s.price<price)
    }
  }
  s.offer()
  s.argue(s.challenge.best)
  s.proceed()
  assert.ok(s.settle(id), id)
}
const encode=s=>JSON.parse(JSON.stringify(s))

test('the last image preserves the cost of each choice in both languages',()=>{
  for (const lang of ['ko','en']) {
    const read=(ending,scaleResult,id)=>epilogue({ ending, scaleResult, history:[{choice:{id}}] })[lang]
    const variants=[
      read('clean','won'), read('clean','timeout'), read('clean','left'),
      read('hook','won','contract'), read('hook','left','contract'), read('hook','left','blind'),
      read('marked','caught'), read('marked','left'), read('marked','won'),
      read('ledger','won')
    ]
    assert.ok(variants.every(text => text.length >= 35))
    assert.equal(new Set(variants).size,variants.length)
    assert.match(read('ledger','won'),lang==='ko' ? /비토가 17번 금고의 유리를 쐈다/ : /Vito shot/)
    assert.doesNotMatch(read('hook','left','blind'),/계약서|contract/i)
  }
})

test('all 27 draws have a three-mark route with real UV, testimony and a won scale', () => {
  for(const a of pools[0]) for(const b of pools[1]) for(const c of pools[2]) {
    const s=new Session([a,b,c])
    deal(s,'cut')
    s.next()
    assert.equal(s.limit,INSPECTION_TIME+GOODWILL_TIME)
    deal(s,'tip')
    s.next()
    assert.ok(s.witness)
    deal(s,'expose')
    assert.equal(s.discoveries,3)
    assert.equal(s.linkedCase,true)
    assert.equal(s.cluesComplete,false)
    s.next()
    s.secret()
    s.leaveSecret('won')
    assert.equal(s.ending,'ledger')
  }
})

test('the shortcut needs all three rebuttals, the tip and pressure, plus victory',()=>{
  for(const [firstProof,mara,vito,result] of [
    [false,'tip','expose','won'], [true,'refuse','expose','won'],
    [true,'tip','confront','won'], [true,'tip','expose','timeout']
  ]){
    const s=new Session()
    deal(s,firstProof ? 'cut' : 'buy',true,firstProof)
    s.next()
    deal(s,mara)
    s.next()
    deal(s,vito)
    s.next()
    s.secret()
    s.leaveSecret(result)
    assert.equal(s.ending,'clean')
  }
})

test('protecting Mara costs the full bounty and can leave a fair but overpriced deal short of the debt', () => {
  for (const [second,cash,ending] of [['tip',-35,'marked'],['refuse',65,'clean']]) {
    const s=new Session()
    deal(s,'buy')
    s.next()
    deal(s,second)
    assert.equal(s.history[1].income, second === 'tip' ? 0 : 100)
    s.next()
    assert.equal(s.witness, second === 'tip')
    deal(s,'confront')
    s.next()
    assert.equal(s.cash,cash)
    assert.equal(s.scaleStakes,ending)
    s.secret()
    s.leaveSecret('won')
    assert.equal(s.ending,ending)
  }
})

test('a receipt or handoff can be reloaded repeatedly without recharging the debt or inventing a run',()=>{
  for(const [one,two,three,result,ending] of [
    ['cut','tip','expose','won','ledger'],
    ['cut','refuse','confront','brief','clean'],
    ['buy','buy','contract','brief','hook'],
    ['buy','buy','blind','brief','marked'],
    ['cut','tip','expose','caught','marked']
  ]){
    const s=new Session()
    const book=new RouteBook()
    deal(s,one)
    s.next()
    deal(s,two)
    s.next()
    deal(s,three)
    const balance=s.cash-DEBT
    const receipt=encode(s)
    s.next()
    assert.deepEqual(encode(s),receipt)
    const r=new Session()
    assert.ok(r.restore(receipt))
    assert.equal(r.phase,'opening')
    assert.equal(r.cash,balance)
    r.start()
    assert.equal(r.phase,'handoff')
    assert.ok(r.secret())
    assert.equal(book.record(r),false)
    const t=new Session()
    assert.ok(t.restore(encode(r)))
    assert.equal(t.cash,balance)
    t.start()
    t.secret()
    assert.ok(t.leaveSecret(result))
    assert.equal(t.ending,ending)
    assert.equal(t.cash,balance)
    assert.ok(book.record(t))
    assert.equal(book.record(t),false)
    assert.equal(book.count,1)
  }
})

test('corrupt drawer checkpoints cannot manufacture a payment, proof or a missing visitor',()=>{
  const s=new Session()
  deal(s,'cut')
  s.next()
  deal(s,'tip')
  s.next()
  deal(s,'expose')
  for(const edit of [
    data=>data.cash+=DEBT,
    data=>data.history[2].called=[[1,'imaginary']],
    data=>data.history[2].called=[null],
    data=>data.history.pop(),
    data=>delete data.drawer,
    data=>data.index=1,
    data=>data.history[2].income=null
  ]){
    const data=encode(s)
    edit(data)
    assert.equal(new Session().restore(data),false)
  }
})

test('Mara adds one opening per turn, separate from the shop watch and practice mode',()=>{
  const make=tipped=>new Balance(()=>0,tipped)
  const a=make(false),b=make(true)
  a.turn()
  b.turn()
  assert.equal(b.lookLeft-a.lookLeft,TIP_SECONDS)
  assert.equal(make(true).grace,TIP_SECONDS)
  assert.equal(make(false).grace,0)
  assert.equal(b.remaining,a.remaining)
  assert.equal(b.gold,a.gold)
})

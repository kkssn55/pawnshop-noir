// Isolated media transport check, separate from the WebGL walkthrough.
// Requires the locally installed 94-line pack. No audio leaves localhost.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {diagnostics,harness} from './setup.mjs'

const bad=Number(process.env.FAIL_OPEN??-1)
const {browser,engine,base,close}=await harness()
try {
  const page=await browser.newPage({reducedMotion:'no-preference'})
  const checks=diagnostics(page)
  const {outputFiles:[script]}=await build({
    stdin:{contents:`import {Dialogue} from './src/voice/player.js';window.Dialogue=Dialogue`,resolveDir:process.cwd()},
    write:false,bundle:true,platform:'browser',format:'iife'
  })
  await page.route(base+'phrase-test',r=>r.fulfill({contentType:'text/html',body:`<!DOCTYPE html>
    <meta charset="UTF-8">
    <section id="game" data-phase="intro"><div id="board"></div><div id="scrim"></div>
    <div id="cutscene" hidden></div><audio id="voice" preload="none"></audio>
    <div id="voice-sub" hidden><b></b><span></span></div><button id="test">Run</button>
    <script src="./assets/voice.js"></script></section>`}))
  await page.goto(base+'phrase-test')
  await page.addScriptTag({content:script.text})
  await page.evaluate(bad=>{
    const game=document.querySelector('#game')
    const sound={duck(){},play(){},pause(){}}
    const dialogue=new window.Dialogue({game,advancePrompt(seconds){this.at=seconds},pick:x=>x,translate:x=>x.ko},sound)
    const a=dialogue.player
    window.d=dialogue
    // Exercise the same WebKit error as a failed private WAV, without
    // changing the MP3, media clock, entry rail or any game state.
    const original=URL.createObjectURL.bind(URL), retire=URL.revokeObjectURL.bind(URL)
    const live=new Set()
    window.receipts={broken:0,reopened:0,failed:[],pending:0}
    URL.createObjectURL=blob=>{
      if(blob.type!=='audio/wav')return original(blob)
      if(dialogue.segment?.i===bad) {
        if(dialogue.segment.retried)receipts.reopened++
        else if(!receipts.broken){
          receipts.broken++
          blob=new Blob(['missing track'],{type:'audio/wav'})
        }
      }
      const url=original(blob)
      live.add(url)
      receipts.pending=live.size
      return url
    }
    URL.revokeObjectURL=url=>{
      live.delete(url)
      receipts.pending=live.size
      retire(url)
    }
    a.addEventListener('error',()=>receipts.failed.push(a.error?.code),true)
    window.fragments=[]
    window.captions=[]
    dialogue.cut.director={protect:true,begin(){},at(){},seek(){},leave(){}}
    if(!dialogue.available) throw Error('Install the approved cinematic voice pack first')
    document.querySelector('#test').onclick=()=>{
      sound.ctx??=new AudioContext()
      sound.ctx.resume()
      dialogue.scene({phase:'opening'})
    }
    for(const ev of ['playing','ended','error','pause'])a.addEventListener(ev,()=>{
      if(a.dataset.take && dialogue.segment && a.readyState)
        fragments.push({ev,i:d.segment.i,from:d.segment.from,to:d.segment.to,at:a.currentTime,
          bounded:a.currentSrc.startsWith('blob:'),length:a.duration})
    })
    const read=()=>{
      const i=d.cut.part?.i
      if(i!=null && captions.at(-1)!==i)captions.push(i)
      requestAnimationFrame(read)
    }
    read()
  },bad)
  const inspect=()=>page.evaluate(()=>({fragments,captions,receipts,paused:d.player.paused,url:!!(d.url||d.previousURL),voice:!!d.current,closed:d.hud.at===Infinity}))
  await page.click('#test')
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)))
  assert.deepEqual(checks.errors,[])
  await page.waitForFunction(()=>d.segment?.i===0&&!d.player.paused&&d.player.currentTime>.12)
  // Simulate a driver blocking long past the end of the first fragment.
  await page.evaluate(()=>{
    const until=performance.now()+4330
    while(performance.now()<until) { /* no media event can be handled */ }
  })
  await page.waitForFunction(()=>!d.cut.active)
  const data=await inspect()
  const segments=data.fragments.filter(x=>x.ev==='playing')
  console.log(engine,'phrases',segments.map(x=>x.i),'beats',data.captions)
  assert.deepEqual([...new Set(segments.map(x=>x.i))],[0,1,2,3,4,5,6])
  assert.deepEqual(data.captions,[0,1,2,3,4,5,6])
  assert.ok(data.closed&&data.paused&&!data.url&&!data.voice)
  console.log(engine,'WAV handles',data.receipts)
  assert.equal(data.receipts.pending,0)
  if(bad>=0){
    assert.equal(data.receipts.broken,1)
    assert.equal(data.receipts.reopened,1)
    assert.deepEqual(data.receipts.failed,[4])
    assert.equal(segments.filter(s=>s.i===bad).length,1)
  }else assert.deepEqual(data.receipts.failed,[])
  for(const s of data.fragments) {
    assert.notEqual(s.ev,'error')
    assert.ok(s.bounded && s.at<=s.to+.006 && Math.abs(s.length-s.to)<.055,JSON.stringify(s))
  }
  await page.click('#test')
  await page.waitForFunction(()=>!d.player.paused&&d.player.currentTime>.1)
  await page.click('[data-action=pause-cut]')
  await page.waitForTimeout(260)
  assert.ok(await page.evaluate(()=>d.player.paused))
  await page.click('[data-action=next-beat]')
  await page.waitForFunction(()=>d.segment.i===1 && d.player.currentTime>d.segment.from+.08)
  await page.click('[data-action=skip-cut]')
  // Cancelling before the decode promise resolves must not revive the voice.
  await page.evaluate(()=>{d.scene({phase:'opening'});d.stop()})
  await page.waitForTimeout(400)
  const done=await inspect()
  assert.ok(done.closed && done.paused && !done.url && !done.voice)
  assert.equal(done.receipts.pending,0)
  assert.deepEqual(checks.errors,[])
  console.log('Bounded phrase playback, advance, pause, cancellation and skip passed')
}finally {await close()}

// Authoring only. Render the two Chapter Zero endings which do not yet
// have a supplied movie. No part of this renderer ships in the player.
// Run from the repo root. Outputs stay in test-results unless CAPTURE is set.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { encode } from './ending-video.mjs'
import { harness, diagnostics } from '../tests/setup.mjs'
import { bundle } from './build.mjs'

const folder=process.env.CAPTURE||'test-results/ending-masters'
const width=1280, height=720, fps=24, seconds=8
const {browser,base,close}=await harness()
try {
  await mkdir(folder,{recursive:true})
  const page=await browser.newPage({viewport:{width,height}})
  const {errors}=diagnostics(page)
  await page.route('**/capture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(base+'capture')
  const {outputFiles}=await bundle({write:false,logLevel:'error',stdin:{
    resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import { Pawnshop } from './src/scene/set.js'
    import { loadModel } from './src/scene/models.js'
    import { reflectionMap } from './src/scene/craft.js'
    import { Reels,cast } from './src/scene/shots.js'
    import { dressVito } from './src/scene/wardrobe.js'
    import { Sound } from './src/sound.js'

    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    renderer.autoClear=false
    renderer.setSize(innerWidth,innerHeight)
    const set=new Pawnshop(renderer,reflectionMap())
    let reels, performer
    window.startShot=async id=>{
      if (!await set.ready) throw Error('The shop set is missing')
      reels?.close()
      if (id==='silenced') {
        performer=await loadModel('vito')
        dressVito(performer,set.library.coat_rack)
      }
      const models=await cast({venue:{set},performer},id)
      if (!models) throw Error('Missing cast for '+id)
      reels=new Reels(set,id,models,false)
    }
    const plate=document.createElement('canvas')
    plate.width=innerWidth
    plate.height=innerHeight
    const ctx=plate.getContext('2d',{alpha:false})
    window.frame=t=>{
      const blind=reels.id==='silenced' && t>5.62
      if (!blind || t<6.4) {
        reels.draw(t)
        ctx.drawImage(renderer.domElement,0,0)
      }
      // The shutter falls out of its track. The final sound is off-screen.
      if (blind) {
        const y=innerHeight*Math.min(1,(t-5.62)/.69)**1.52
        const bar=innerHeight/20
        for (let p=y-bar;p>=-bar;p-=bar) {
          const profile=ctx.createLinearGradient(0,p,0,p+bar)
          profile.addColorStop(0,'#020303')
          profile.addColorStop(.04,'#272821')
          profile.addColorStop(.13,'#131614')
          profile.addColorStop(.91,'#050807')
          profile.addColorStop(1,'#000')
          ctx.fillStyle=profile
          ctx.fillRect(0,p,innerWidth,bar+1)
        }
      }
      const fade=Math.min(1,Math.max(0,(t-(blind?6.26:7.34))/(blind?.44:.60)))
      if (fade>0) {
        ctx.fillStyle='rgba(0,0,0,'+fade+')'
        ctx.fillRect(0,0,innerWidth,innerHeight)
      }
      return plate.toDataURL('image/jpeg',.968)
    }
    // Use the game's existing SFX, baked into a single AAC track. A video
    // mute, pause, seek or skip also controls the knock, siren and shot.
    window.mix=async (id,duration)=>{
      const ctx=new OfflineAudioContext(1,duration*48000,48000)
      const sound=new Sound(false)
      sound.ctx=ctx
      sound.main=ctx.createGain()
      sound.main.gain.value=.75
      sound.main.connect(ctx.destination)
      sound.main.gain.setValueAtTime(.75,duration-.3)
      sound.main.gain.linearRampToValueAtTime(0,duration)
      sound.noise=ctx.createBuffer(1,ctx.length,48000)
      let seed=7113
      const data=sound.noise.getChannelData(0)
      for (let i=0;i<data.length;i++) {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        data[i]=seed/2147483648-1
      }
      const rain=ctx.createBufferSource()
      rain.buffer=sound.noise
      const filter=ctx.createBiquadFilter()
      filter.frequency.value=1650
      const gain=ctx.createGain()
      gain.gain.value=.058
      rain.connect(filter).connect(gain).connect(sound.main)
      rain.start()
      const cue=(effect,at)=>{
        const voice=Object.create(sound)
        for (const method of ['tone','hit']) voice[method]=(...args)=>{
          args[method==='tone'?2:1]+=at
          sound[method](...args)
        }
        voice.play(effect)
      }
      if (id==='silenced') {
        cue('clank',.19)
        for(let i=0;i<9;i++)sound.hit(824-i*33,5.64+Math.sqrt(i/8)*.63,.1,.28+i*.024)
        sound.tone(143,52,6.31,.132,.31)
        cue('shot',6.42)
      } else {
        cue('knock',.14)
        cue('clank',1.18)
        cue('siren',2.78)
        cue('wood',6.67)
      }
      const samples=(await ctx.startRendering()).getChannelData(0)
      const pcm=new Int16Array(samples.length)
      for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(32766*Math.tanh(samples[i]*1.48))
      const bytes=new Uint8Array(pcm.buffer)
      let binary=''
      for (let i=0;i<bytes.length;i+=2048) binary+=String.fromCharCode(...bytes.subarray(i,i+2048))
      return btoa(binary)
    }`}})
  await page.addScriptTag({content:outputFiles[0].text})
  for (const id of ['arrested','silenced']) {
    const frames=join(folder,id)
    await mkdir(frames,{recursive:true})
    await page.evaluate(id=>window.startShot(id),id)
    const pcm=await page.evaluate(([id,duration])=>window.mix(id,duration),[id,seconds])
    await writeFile(join(frames,'audio.s16'),Buffer.from(pcm,'base64'))
    for (let i=0;i<seconds*fps;i++) {
      const file=join(frames,String(i).padStart(3,'0')+'.jpg')
      const shot=await page.evaluate(t=>window.frame(t),i/fps)
      await writeFile(file,Buffer.from(shot.split(',')[1],'base64'))
      if (!(i%fps)) console.log(id,i,Date.now())
    }
    assert.deepEqual(errors,[])
    encode(id,folder)
  }
} finally { await close() }

// Remaster the optional video from the same 24 fps camera and sound cues as
// the interactive set. The runtime needs only the finished local MP4.
// First: BROWSER=webkit RUNS=ledger SEQUENCE=1 WIDTH=1280 node tests/dailies.mjs
// Then: node tools/ledger.mjs  (requires ffmpeg and a Chromium browser)
import { readFile, writeFile, copyFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { bundle } from './build.mjs'
import { harness } from '../tests/setup.mjs'

const dir = process.env.CAPTURE || 'test-results/dailies'
const picture = join(dir, 'ledger')
const clock = JSON.parse(await readFile(join(picture, 'camera.json'), 'utf8'))
assert.equal(clock.length,360)
assert.ok(clock.every(({frame},i)=>frame===i))

const {browser, close} = await harness('chromium')
try {
  const source=await bundle({write:false,entryPoints:['src/sound.js'],globalName:'SFX'})
  const page=await browser.newPage()
  await page.addScriptTag({content:source.outputFiles[0].text})
  const samples=await page.evaluate(async()=>{
    const rate=48000
    const audio=new window.SFX.Sound(false)
    const ctx=audio.ctx=new OfflineAudioContext(2,rate*15,rate)
    const out=ctx.createGain()
    audio.main=ctx.createGain()
    audio.main.gain.value=.51
    audio.main.connect(out)
    out.connect(ctx.destination)
    out.gain.setValueAtTime(.0001,0)
    out.gain.linearRampToValueAtTime(1,.25)
    out.gain.setValueAtTime(1,14.37)
    out.gain.linearRampToValueAtTime(.0001,15)
    // The window rain and one-shot Foley use the in-game noise source.
    const noise=audio.noise=ctx.createBuffer(1,rate*3,rate)
    const data=noise.getChannelData(0)
    let seed=17
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      data[i]=seed/2147483648-1
    }
    const src=ctx.createBufferSource(), rain=ctx.createGain(), filter=ctx.createBiquadFilter()
    src.buffer=noise
    src.loop=true
    filter.type='lowpass'
    filter.frequency.setValueAtTime(1380,0)
    filter.frequency.setValueAtTime(1380,10.4)
    filter.frequency.linearRampToValueAtTime(2920,12.9)
    rain.gain.setValueAtTime(.065,0)
    rain.gain.setValueAtTime(.065,10.4)
    rain.gain.linearRampToValueAtTime(.088,12.9)
    src.connect(filter).connect(rain).connect(out)
    src.start()
    const events=[
      [.39,'stamp',.62],[2.12,'cloth',.72],[3.48,'wood',.34],
      [5.18,'uv',.25],[6.28,'clue',.31],[7.01,'clue',.32],[7.74,'clue',.35],
      [9.97,'knock',.42],[11.19,'bell',.45],[12.57,'coins',.34]
    ]
    for(const [t,id,level] of events) {
      ctx.suspend(t).then(()=>{
        audio.main=ctx.createGain()
        audio.main.gain.value=level
        audio.main.connect(out)
        audio.play(id)
        ctx.resume()
      })
    }
    const buffer=await ctx.startRendering()
    const raw=new Int16Array(buffer.length)
    const wave=buffer.getChannelData(0)
    let peak=0
    for(const x of wave) peak=Math.max(peak,Math.abs(x))
    if(!peak || !Number.isFinite(peak)) throw new Error('Invalid cue level')
    for(let i=0;i<raw.length;i++) raw[i]=wave[i]*27000/peak
    let text=''
    const bytes=new Uint8Array(raw.buffer)
    for(let i=0;i<bytes.length;i+=16384) text+=String.fromCharCode(...bytes.subarray(i,i+16384))
    return btoa(text)
  })
  await writeFile(join(dir,'ledger.pcm'),Buffer.from(samples,'base64'))
} finally { await close() }

const target=process.env.TARGET || 'assets/video'
const render=spawnSync('ffmpeg',[
  '-y','-v','error','-framerate','24','-i',join(picture,'%04d.jpg'),
  '-f','s16le','-ar','48000','-ac','1','-i',join(dir,'ledger.pcm'),
  '-filter_threads','1','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,hqdn3d=1.6:1.2:3.5:3.0',
  '-c:v','libx264','-crf','22','-maxrate','1550k','-bufsize','2150k','-preset','medium','-pix_fmt','yuv420p',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-profile:v','high',
  '-level:v','3.1','-g','48','-threads','2','-c:a','aac','-b:a','96k','-movflags','+faststart',
  join(target,'ending-ledger.mp4')
],{stdio:'inherit'})
assert.equal(render.status,0)
await copyFile(join(dir,'ledger-1.jpg'),join(target,'ending-ledger-poster.jpg'))

// Offline photography only. The browser game never recompiles the heavy
// set, post-process or skinning shaders for a close-up. No recorded audio.
import { mkdir,writeFile,stat,readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { harness, diagnostics } from '../tests/setup.mjs'
import { bundle } from './build.mjs'
import footage from '../src/direction/footage.json' with {type:'json'}

const directory=process.env.CAPTURE||'test-results/direction'
const width=Number(process.env.WIDTH||1280)
const fps=24
// Optional identity manifest created by tools/retakes.py. An outdated
// fallback or a failed transfer must never be mistaken for a successful cut.
const retakes=process.env.RETAKES && JSON.parse(await readFile(process.env.RETAKES,'utf8'))
const frames=process.env.STILLS?.split(',').map(Number)
const names=process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(footage)
assert.ok(Number.isInteger(width/16) && width>0,'WIDTH must be a positive multiple of 16')
assert.ok(!frames || frames.every(p=>Number.isFinite(p) && p>=0 && p<=1),'Use STILLS fractions between 0 and 1')
assert.ok(names.every(name=>Object.hasOwn(footage,name)),'Unknown shot in ONLY')
const {browser,base,close}=await harness()
try {
  const page=await browser.newPage({viewport:{width,height:width*9/16}})
  const {errors}=diagnostics(page)
  await page.route('**/rushes',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(base+'rushes')
  const {outputFiles}=await bundle({entryPoints:['tools/negative.js'],write:false,logLevel:'error'})
  await page.addScriptTag({content:outputFiles[0].text})
  for(const name of names){
    const total=footage[name]*fps
    assert.ok(Number.isInteger(total) && total>0)
    const out=directory+'/'+name
    await mkdir(out,{recursive:true})
    const start=Date.now()
    for(const i of frames ? frames.map(p=>Math.round(p*(total-1))) : Array.from({length:total},(_,i)=>i)) {
      const path=out+'/'+String(i).padStart(4,'0')+'.jpg'
      if (process.env.RESUME && (await stat(path).catch(()=>null))?.size>2000) continue
      const image=await page.evaluate(options=>window.expose(options),{name,t:i/fps,duration:footage[name],retakes})
      assert.deepEqual(errors,[])
      assert.match(image,/^data:image\/jpeg;base64,/)
      const bytes=Buffer.from(image.split(',')[1],'base64')
      assert.ok(bytes.length>width*5,'Black frame '+name+' '+i)
      await writeFile(path,bytes)
      if (!frames && i%24===0) console.log(name,i,total,Date.now()-start)
    }
    if (retakes) {
      const record=await page.evaluate(id=>window.takeReadings[id],name)
      if (record) await writeFile(out+'/coverage.json',JSON.stringify(record,null,2)+'\n')
    }
    console.log(name,frames?.length||total,'frames',Date.now()-start,'ms')
    if (!frames) {
      const encode=args=>execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y',...args])
      // The Three.js canvas produces full-range JPEGs. Convert levels
      // and matrix together so Safari sees the same black point as a still.
      const grade='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,'+
        'format=yuv420p,setsar=1,setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709:range=limited'
      encode(['-framerate',String(fps),'-i',out+'/%04d.jpg','-frames:v',String(total),'-an','-vf',grade,
        '-vcodec','libx264','-preset','slow','-crf','21','-threads','3','-g','24','-pix_fmt','yuv420p',
        '-maxrate','1450k','-bufsize','1800k','-movflags','+faststart',directory+'/'+name+'.mp4'])
      encode(['-i',out+'/0000.jpg','-vf','scale=896:504','-quality','80',directory+'/'+name+'.webp'])
    }
  }
} finally{ await close() }

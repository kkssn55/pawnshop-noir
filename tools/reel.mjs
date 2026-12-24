// Optional review exports. Both use actual WebGL frames from tests/dailies,
// never a live playthrough speed estimate. The only soundtrack is the
// corresponding 15 seconds of the supplied film, kept in media time.
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { harness, diagnostics } from '../tests/setup.mjs'
import movies from '../src/movies.json' with { type: 'json' }
import cues from '../src/subtitles.json' with { type: 'json' }

const frames = resolve(process.env.CAPTURE || 'test-results/sequence')
const output = resolve(process.argv[2] || 'test-results/proof')
const work = join(output,'slates')
const titles = {
  hook:['보스의 거래','ON THE HOOK'],
  clean:['빚 청산','CLEAN EXIT'],
  marked:['붉은 낙인','MARKED'],
  teaser:['사기꾼의 저울','SCALES OF THE SWINDLER']
}
const ids=Object.keys(titles)
const run = (...args)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y',
  '-filter_complex_threads','2',...args],{stdio:'inherit'})
const media=id=>join('assets','video',movies[id]+'.mp4')
const source=id=>join(frames,id,'%04d.jpg')
const list=id=>join(work,id+'.ffconcat')

for(const id of ids) {
  const rows=JSON.parse(await readFile(join(frames,id,'camera.json'),'utf8'))
  if (rows.length!==360 || rows.some((row,i)=>row.frame!==i || !row.meshes)) {
    throw Error('Incomplete WebGL sequence for '+id)
  }
}
await mkdir(work,{recursive:true})

// Redraw only the title, caption and frame around the two 16:9 images.
// Both sets of stills below keep their exact aspect ratio.
async function renderCards() {
  const {browser,base,close}=await harness('chromium')
  try{
   const page=await browser.newPage({viewport:{width:1080,height:1920},locale:'ko-KR'})
   const {errors}=diagnostics(page)
   await page.route('**/proofs',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang=ko><meta charset=utf-8><link rel=stylesheet href="style.css"><canvas width="1080" height="1920"></canvas><img src="assets/emblem.svg" width=96 height=96>'}))
   await page.goto(base+'proofs')
   await page.evaluate(async()=>{
     const c=document.querySelector('canvas')
     const ctx=c.getContext('2d',{alpha:false})
     const emblem=document.querySelector('img')
     await emblem.decode()
     const gold='#e8c180',red='#f36f51',warm='#ffeac8',ivory='#fff3dc',teal='#77d8c7',dim='#a7b4b3'
     await Promise.all(['600 36px NotoSerif','600 36px Cinzel','500 36px NotoUI','600 45px NotoSerif'].map(font=>document.fonts.load(font,'사기꾼의 저울 123 Pawnshop Noir')))
     const text=(copy,x,y,size,color,font='NotoUI',align='left',spacing=0,limit=990)=>{
      ctx.fillStyle=color
      ctx.textAlign=align
      ctx.letterSpacing=spacing+'px'
      ctx.font=(font==='NotoUI'?'500 ':'600 ')+size+'px '+font+', "Noto Serif CJK KR", serif'
      ctx.fillText(copy,x,y,limit)
     }
     const line=(x,y,w,h,fill)=>{
       ctx.fillStyle=fill
       ctx.fillRect(x,y,w,h)
     }
     const dot=(x,y,h,color)=>{
       ctx.save()
       ctx.translate(x,y)
       ctx.rotate(Math.PI*.25)
       line(-h*.5,-h*.5,h,h,color)
       ctx.restore()
     }
     const slate=({n,title,caption})=>{
      line(0,0,c.width,c.height,'#070e11')
      const glow=ctx.createLinearGradient(0,0,c.width,730)
      glow.addColorStop(0,'#52271551')
      glow.addColorStop(.6,'#02171614')
      glow.addColorStop(1,'#12524f32')
      line(0,0,c.width,c.height,glow)
      const bottom=ctx.createLinearGradient(540,1490,540,1920)
      bottom.addColorStop(0,'#09111300')
      bottom.addColorStop(1,'#0b0b0bea')
      line(0,1490,1080,430,bottom)
      ctx.drawImage(emblem,41,26,77,77)
      text('PAWNSHOP',138,81,47,ivory,'Cinzel','left',2)
      text('NOIR',462,81,47,red,'Cinzel','left',4)
      text('CHAPTER ZERO',1035,75,29,gold,'Cinzel','right',4)
      line(40,119,1000,2,'#bb94604f')
      function plate(t,alt,secondary,glow){
        dot(48,t-46,13,glow)
        text(alt,74,t-35,30,glow,'NotoUI','left',.6)
        text(secondary,1034,t-36,26,dim,'Cinzel','right',3)
        line(26,t-2,1028,580,'#9e896442')
        line(28,t,1024,576,'#000')
      }
      plate(208,'원본 영상','REFERENCE',gold)
      plate(884,'게임 속 3D','TRIPO   /   THREE.JS',teal)
      const chapter=(n+1).toString().padStart(2,'0')
      text(chapter,50,1538,43,gold,'Cinzel')
      line(130,1506,2,35,'#b39360')
      text(title[0],161,1539,38,warm,'NotoSerif')
      text(title[1],1034,1538,26,gold,'Cinzel','right',2,480)
      if(caption){
        text(caption.ko,540,1661,54,ivory,'NotoSerif','center',.7,960)
        text(caption.en,540,1730,33,'#ccdad5','NotoUI','center',.4,962)
      }else{
        dot(540,1673,18,gold)
        line(389,1672,120,2,'#b3936089')
        line(571,1672,120,2,'#b3936089')
      }
      for(let i=0;i<4;i++){
        line(48+i*250,1811,234,4,i===n?gold:'#5a5850')
      }
      text('TRIPOTHON',50,1870,26,gold,'Cinzel','left',4)
      text('3D FRAME STUDY',1034,1870,25,dim,'Cinzel','right',4)
      return c.toDataURL()
     }
     window.slate=slate
   })
   for (const [n,[id,title]] of Object.entries(titles).entries()) {
     for(const [i,caption] of [null,...cues[id]].entries()){
       const png=await page.evaluate(data=>window.slate(data),{n,title,caption})
       await writeFile(join(work,id+'-'+i+'.png'),Buffer.from(png.split(',')[1],'base64'))
     }
     const list=['ffconcat version 1.0']
     for(let i=0;i<360;i++){
       const c=cues[id].findIndex(({in:a,out:b})=>a<=i/24 && i/24<b)+1
       list.push('file '+id+'-'+c+'.png','option framerate 24','duration 0.041666667')
     }
     await writeFile(join(work,id+'.ffconcat'),list.join('\n')+'\n')
   }
   if(errors.length)throw Error(errors.join('\n'))
  }finally{await close()}
}

function clock(seconds) {
  const ms=Math.round(seconds*1000)
  return [0,Math.trunc(ms/60000),Math.trunc(ms/1000)%60].map(v=>String(v).padStart(2,'0')).join(':')+
    ','+String(ms%1000).padStart(3,'0')
}

async function subtitles(language) {
  const path=join(work,language+'.srt')
  const lines=ids.flatMap((id,i)=>cues[id].map(cue=>[
    clock(15*i+cue.in)+' --> '+clock(15*i+cue.out),cue[language]
  ]))
  await writeFile(path, lines.map(([time,text],i)=>[i+1,time,text,''].join('\n')).join('\n')+'\n')
  return path
}

// Four source tracks, exactly 15 seconds at their authored 48 kHz.
const audio=ids.map((id,i)=>'['+(i+1)+':a]atrim=end_sample=720000,asetpts=PTS-STARTPTS[a'+i+'];')
  .join('')+'[a0][a1][a2][a3]concat=n=4:v=0:a=1[mix]'
const metadata=['-metadata','comment=WebGL frames sampled at 24 fps for comparison. Original supplied soundtracks.']
async function finish(tag) {
  const file=list(tag)
  const name=join(output,tag+'.mp4')
  await writeFile(file,['ffconcat version 1.0',...ids.map(id=>'file '+tag+'-'+id+'.mp4'),''].join('\n'))
  const wide=tag==='3D'
  const subs=wide ? ['-i',await subtitles('ko'),'-i',await subtitles('en')] : []
  const tracks=wide ? ['-map','5:s','-map','6:s','-c:s','mov_text',
    '-metadata:s:s:0','language=kor','-metadata:s:s:1','language=eng'] : []
  run('-f','concat','-safe','0','-i',file,...ids.flatMap(id=>['-i',media(id)]),...subs,
    '-filter_complex',audio,'-map','0:v','-map','[mix]',...tracks,
    '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',...metadata,
    '-metadata','title=Pawnshop Noir · '+(wide ? 'Tripo 3D' : 'Film and Tripo 3D')+' · Frame Study',name)
  const result=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',name]))
  const [v,a]=result.streams
  if(v.nb_frames!=='1440' || v.r_frame_rate!=='24/1' || +v.duration!==60 ||
      Math.abs(+a.duration-60)>.022 || v.height!==(wide ? 720 : 1920)) throw Error('Unexpected export '+name)
  console.log(name,v.width+'×'+v.height,v.nb_frames+' frames')
}

await renderCards()
const codec=['-frames:v','360','-r','24','-an','-c:v','libx264','-crf','16',
  '-threads','3','-pix_fmt','yuv420p','-movflags','+faststart']
for (const id of ids) {
  console.log('Rendering '+id)
  const input=['-framerate','24','-threads','2','-i',source(id)]
  run(...input,'-vf','scale=1280:720:flags=lanczos:in_range=full:out_range=tv',
    ...codec,join(work,'3D-'+id+'.mp4'))
  run('-f','concat','-safe','0','-i',list(id),'-threads','2','-i',media(id),...input,
    '-filter_complex',
    '[0:v]setpts=N/(24*TB),format=yuv420p[plate];'+
    '[1:v]setpts=N/(24*TB),scale=1024:576:flags=lanczos[film];'+
    '[2:v]setpts=N/(24*TB),scale=1024:576:flags=lanczos:in_range=full:out_range=tv[web];'+
    '[plate][film]overlay=28:208[a];[a][web]overlay=28:884[cut]','-map','[cut]',
    ...codec,join(work,'Film-and-3D-'+id+'.mp4'))
}
await finish('3D')
await finish('Film-and-3D')

// Build an offline Tripo guide using only renders of the supplied GLBs.
// Run tools/references.mjs in its default, DRESSING and FITTED modes first.
import { readFile, writeFile, mkdir, copyFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { categories, exhibits } from '../src/game/exhibits.js'

const out = process.argv[2] || 'dist/Tripo'
const studio = process.argv[3]
const counter = process.argv[4]
const read = path => readFile(path,'utf8')
const data = async path => JSON.parse(await read(path))
const board = await data('tools/storyboard.json')
const cuts = {}
for (const [id,shots] of Object.entries(board)) {
  shots.forEach(([time,...slots],index)=>{
    for(const slot of slots) {
      if(!exhibits.some(c=>c.slot===slot))throw Error('Unknown Tripo slot '+slot)
      cuts[slot] ??= []
      cuts[slot].push({id,index,time})
    }
  })
}
const guide = await read('docs/Tripo-Guide.md')
const cinematography = await read('docs/Cinematic-Assets.md')
const manifests = {
  ...await data('docs/model-manifest.json'),
  ...await data('docs/dressing-manifest.json'),
  ...await data('docs/salon-manifest.json')
}
const prompts = {}
const casting = await read('docs/Tripo-Casting.md')
const castNegative = casting.match(/```text\n(.+)\n```/)?.[1]
const [negative] = [...guide.matchAll(/```text\n([^\n]+)\n```/g)].map(match=>match[1])
for (const [,id,note,prompt] of guide.matchAll(/^### \d+ .+? `(\w+)\.glb`\n\n(.+)\n\n```text\n(.+)$/gm)) {
  prompts[id] = { note,prompt,negative }
}
for (const [,key,prompt] of casting.matchAll(/^### \d+ · .+ · (boss|vito)\.glb\n\n.+\n\n> (.+)$/gm)) {
  prompts[key].casting = { prompt, negative:castNegative }
}
if (!prompts.boss.casting || !prompts.vito.casting || !castNegative) throw Error('Missing cat casting prompts')
const [vito,luca,mara,boss,common,exclude] = [...cinematography.matchAll(/^> (.+)$/gm)].map(m=>m[1])
for (const [key,text] of Object.entries({vito,luca,mara,boss})) prompts[key].portrait = text
for (const [,id,description] of cinematography.matchAll(/^\| (hd_\w+) \| (.+?) \|$/gm)) {
  const overhead = ['hd_loupe_tools','hd_floor','hd_rug'].includes(id)
  const tail = overhead ? common.replace('slight three-quarter angle','directly overhead') : common
  prompts[id] = {prompt:description+' '+tail,negative:exclude}
}
const angles=['front','quarter','side','back','lid','base']
const cards = []
let images=0,closeups=0
for (const {name,slot,group} of exhibits) {
  const file=slot+'.glb'
  const info=manifests[file]
  const folder=join(out,'references',slot)
  const files=await readdir(folder)
  const views=angles.filter(a=>files.includes(a+'.png'))
  if (!prompts[slot]?.prompt || views.length<4 || !info || (group===0 && !prompts[slot].portrait)) {
    throw Error('Missing art reference for '+file)
  }
  const fitted=group===0 ? ['front','quarter','side','back'] : []
  for (const view of [...views,...fitted.map(a=>'fitted/'+a)]) {
    if ((await stat(join(folder,view+'.png'))).size<2500) throw Error(slot+' '+view)
  }
  images+=views.length
  closeups+=fitted.length
  cards.push({slot,ko:name[0],en:name[1],group,views,fitted,cuts:cuts[slot] || [],...prompts[slot],
    triangles:info.triangles,bytes:info.web.bytes,textures:info.mapWidths})
}
if (images!==224 || cards.length!==51 || closeups!==16) throw Error('Expected 51 Tripo models with 224 views and 16 fitted close-ups.')
const pack=JSON.stringify({categories,images,closeups,cards,studio:!!studio,counter:!!counter},null,2)
if(studio) await copyFile(studio,join(out,'studio.html'))
if(counter) await copyFile(counter,join(out,'counter.html'))
const html=await read('tools/lookbook.html')
await mkdir(join(out,'docs'),{recursive:true})
for(const file of ['Tripo-Guide.md','Tripo-Casting.md','Cinematic-Assets.md','model-manifest.json','dressing-manifest.json','salon-manifest.json']){
  const src=join('docs',file)
  if(file.endsWith('.md')){
    const link='https://github.com/kkssn55/pawnshop-noir/blob/feat/chapter-zero/'
    await writeFile(join(out,src),(await read(src)).replaceAll('](../',']('+link))
  }else await copyFile(src,join(out,src))
}
await writeFile(join(out,'prompts.json'),pack+'\n')
await writeFile(join(out,'index.html'),html.replace('/* cards */',()=>pack.replaceAll('<','\\u003c')))
console.log(cards.length,'slots,',images,'stills,',closeups,'fitted portraits in',out)

// Embed the original film frames and the matching test renders in one
// portable proof. No network, video decoder or GPU is needed to review it.
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { embed } from './review.mjs'

const source = process.env.CAPTURE || 'test-results/dailies'
const studio = process.argv.includes('--studio')
const output = process.argv.slice(2).find(arg=>arg!=='--studio') || join(source,studio?'studio.html':'comparison.html')
const json = async file => JSON.parse(await readFile(file,'utf8'))
const {width,height,results,errors} = await json(join(source,'results.json'))
const films = await json('src/movies.json')
const lines = await json('src/subtitles.json')
const board = await json('tools/storyboard.json')
if (results.length !== Object.values(board).flat().length || errors.length) throw Error('Run node tests/dailies.mjs on all three sequences first.')
const views = {}
for (const {id,time} of results) {
  const poses = views[id] ??= []
  const original = execFileSync('ffmpeg', [
    '-loglevel','error','-ss',String(time),'-i','assets/video/'+films[id]+'.mp4',
    '-frames:v','1','-c:v','mjpeg','-q:v','2','-f','image2pipe','pipe:1'
  ])
  const render = await readFile(join(source,id+'-'+poses.length+'.jpg'))
  const cue = lines[id].find(c=>c.in<=time && c.out>=time)
  poses.push({time, original:original.toString('base64'),render:render.toString('base64'),cue})
}
const template = await readFile('tools/compare.html','utf8')
const data = JSON.stringify({views,width,height,lines}).replaceAll('<','\\u003c')
let html = template.replace('/* captures */',()=>data)
if (studio) {
  const scans = [...Object.keys(await json('src/dressing.json')),...Object.keys(await json('src/salon.json')),'vito','boss','scale']
  const packed = await embed('tools/screening.js',scans)
  const meter = await readFile('tools/shot-meter.html','utf8')
  html = html.replace('<!-- workbench -->','<section id="studio"></section>')
    .replace('<!-- meter -->',()=>meter)
    .replace('<!-- studio -->',()=>packed)
}
await writeFile(output,html)
console.log(output)

// Build a private, network-free desktop intake page from an existing web ZIP.
// The voices, release archive and resulting directory never belong in Git.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, resolve, join } from 'node:path'
import { build } from 'esbuild'
import { strToU8, strFromU8, zipSync, unzipSync } from '../../node_modules/three/examples/jsm/libs/fflate.module.js'
import { bundle, plateDefines } from '../build.mjs'
import config from '../retake-slots.json' with { type:'json' }
import pkg from '../../package.json' with { type:'json' }

const [, , base, output] = process.argv
if (!base || !output) throw Error('Usage: node tools/studio/build.mjs WEB.zip NEW_OUTPUT_DIRECTORY')
const text = file=>readFile(file,'utf8')
const modules = resolve('tools/optimize/node_modules')
const source = name=>join('tools/studio',name)
const put = (name, data)=>writeFile(join(output,name),data,{flag:'wx'})
const models = Object.values(config.models)
const subjects = new Set(models.map(([slot])=>slot))
const shots = new Set(models.flatMap(m=>m[3]))

async function stockIds() {
  const ids = new Set()
  for (const file of await readdir('assets/models')) {
    if (!file.endsWith('.glb')) continue
    const data = await readFile('assets/models/'+file)
    const gltf = JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
    for (const n of gltf.nodes) {
      if (n.mesh !== undefined && n.name?.startsWith('tripo_node_')) ids.add(n.name.slice(11,19))
    }
  }
  return [...ids].sort()
}

async function worker() {
  // Embed both official WASM binaries. Nothing is fetched from a CDN or
  // from the local machine when the worker is started from a blob URL.
  const draco = async (kind, wasm)=>{
    const file = join(modules,'draco3dgltf','draco_')
    const glue = await text(file+kind+'_gltf_nodejs.js')
    const bytes = (await readFile(file+wasm+'.wasm')).toString('base64')
    return glue+'\nconst '+kind+'Wasm=Uint8Array.from(atob("'+bytes+'"),t=>t.charCodeAt(0));\n'
  }
  const compiled = await build({
    entryPoints:[source('encode.js')],charset:'utf8',bundle:true,minify:true,write:false,
    platform:'browser',external:['node:fs','node:path'],nodePaths:[modules]
  })
  const script = await draco('encoder','encoder') + await draco('decoder','decoder_gltf') +
    'const stock=new Set('+JSON.stringify(await stockIds())+');\n'+compiled.outputFiles[0].text
  await put('encoder.js','globalThis.EncodeTripo='+JSON.stringify(script)+'\n')
}

async function core() {
  const files=unzipSync(await readFile(base))
  const version=files['index.html'] && strFromU8(files['index.html']).match(/game\.min\.js\?v=([.\w-]+)"/)?.[1]
  const previousShoot=/^hd-[0-9a-f]{20}$/.test(version) &&
    strFromU8(files['assets/game.min.js'] || new Uint8Array()).includes(version)
  if (!files['assets/game.min.js'] || (version!==pkg.version && !previousShoot) ||
      Object.keys(files).some(k=>k.startsWith('assets/offline/') || k.startsWith('/') || k.split('/').includes('..'))) {
    throw Error('Use the matching web distribution, with index.html at the root')
  }
  for (const k of subjects) delete files['assets/models/'+k+'.glb']
  for (const shot of shots) for (const ext of ['mp4','webp']) delete files['assets/cuts/'+shot+'.'+ext]
  for (const shot of ['phone','duel']) delete files['assets/night-'+shot+'.webp']
  for (const plate of Object.keys(files)) if (plate.startsWith('assets/plates/') ||
      plate.startsWith('assets/plates-hd/') || plate.startsWith('assets/actors/vito')) delete files[plate]
  const compiled = await bundle({
    entryPoints:['src/main.js'], write:false, logLevel:'error',
    define:{...await plateDefines(), PAWNSHOP_HD:JSON.stringify({
      revision:'__HD_VERSION__',
      nodes:Object.fromEntries([...subjects].map(id=>[id,'__PN_NODE_'+id+'__']))
    })}
  })
  let game=compiled.outputFiles[0].text
  for (const id of ['vito','vito-tall']) {
    const image=(await readFile('src/arrivals/'+id+'.webp')).toString('base64')
    if (game.split(image).length!==2) throw Error('Check arrival photo '+id)
    game=game.replace(image,'__PN_'+id+'__')
  }
  if (!game.includes('__HD_VERSION__') || !game.includes('Cash bundle')) throw Error('Missing HD runtime')
  files['assets/game.min.js']=strToU8(game)
  files['assets/model-worker.js']=await readFile('assets/model-worker.js')
  // The base ZIP can predate a cache fix for the Vito still.
  files['style.css']=await readFile('style.css')
  for (const path of ['index.html','style.css']) {
    const sourceVersion=path==='index.html'?version:pkg.version
    files[path]=strToU8(strFromU8(files[path]).replaceAll('?v='+sourceVersion,'?v=__HD_VERSION__'))
  }
  const pack=zipSync(files,{level:5})
  await put('core.js',"globalThis.PawnshopCore='"+Buffer.from(pack).toString('base64')+"'\n")
}

async function studio() {
  const app=await bundle({
    entryPoints:[source('film.js')], write:false, logLevel:'error',
    define:{FILM_WIDTH:'1280'},
    alias:{flate:resolve('node_modules/three/examples/jsm/libs/fflate.module.js')},
    nodePaths:[modules]
  })
  await put('studio.js',app.outputFiles[0].contents)
  let html=await text(source('template.html'))
  const embed={CINZEL:'fonts/Cinzel.woff2',SERIFKR:'fonts/NotoSerifKR.woff2',
    SANSKR:'fonts/NotoSansKR.woff2',BACKGROUND:'counter.webp',EMBLEM:'emblem.svg'}
  for (const [k,file] of Object.entries(embed)) {
    html=html.replace(k,(await readFile('assets/'+file)).toString('base64'))
  }
  await put('index.html',html)
  const licenses=['assets/Three-LICENSE.txt','assets/Draco-LICENSE.txt','assets/fflate-LICENSE.txt',
    'assets/Meshoptimizer-LICENSE.txt','assets/fonts/NotoSansKR-OFL.txt','assets/fonts/NotoSerifKR-OFL.txt',
    'assets/fonts/Cinzel-OFL.txt','tools/optimize/node_modules/@gltf-transform/core/LICENSE.md',
    'tools/optimize/node_modules/@gltf-transform/extensions/LICENSE.md',
    'tools/optimize/node_modules/property-graph/LICENSE','tools/optimize/node_modules/mp4-muxer/LICENSE']
  await put('licenses.txt',(await Promise.all(licenses.map(async f=>f+'\n\n'+await text(f)))).join('\n\n'))
}

await mkdir(dirname(resolve(output)),{recursive:true})
await mkdir(output)
await worker()
await studio()
await core()
console.log('Local retake studio',output,subjects.size,'slots',shots.size,'takes')

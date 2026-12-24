// Make a portable rehearsal counter and GLB anchor editor.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { exhibits } from '../src/game/exhibits.js'
import { embed } from './review.mjs'

const dest = process.argv[2] || 'test-results/dailies/counter.html'
const html = await readFile('tools/fitting.html','utf8')
const content = await embed('tools/fitting.js',exhibits.map(item=>item.slot))
await mkdir(dirname(dest),{recursive:true})
await writeFile(dest,html.replace('<!-- stage -->',()=>content))
console.log(dest)

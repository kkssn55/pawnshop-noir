// The review tools load the same shipped assets and decoders as the game.
// Each HTML remains self-contained under file://, including license text.
import { readFile } from 'node:fs/promises'
import { bundle } from './build.mjs'

export async function embed(entry, slots) {
  const {outputFiles} = await bundle({entryPoints:[entry],write:false,logLevel:'error'})
  const json = async file => JSON.parse(await readFile(file,'utf8'))
  const specs = {...await json('docs/model-manifest.json'),...await json('docs/dressing-manifest.json'),
    ...await json('docs/salon-manifest.json')}
  const packed = []
  for (const slot of slots) {
    const model = await readFile('assets/models/'+slot+'.glb')
    const triangles = specs[slot+'.glb'].triangles
    packed.push(`<script type="application/octet-stream" data-model="${slot}" data-bytes="${model.length}" data-triangles="${triangles}">${model.toString('base64')}</script>`)
  }
  for (const name of ['Three','Draco','Meshoptimizer']) {
    const text = await readFile('assets/'+name+'-LICENSE.txt','utf8')
    packed.push('<script type="text/plain" id="'+name+'-license">'+text+'</script>')
  }
  packed.push('<script>'+outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
  return packed.join('\n')
}

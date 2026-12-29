import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from "node:path"
import { readFile } from "node:fs/promises"
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

export const bundle = (options) => build({
  bundle: true,
  loader: { '.bin': 'binary', '.webp': 'dataurl' },
  plugins: [{
    name: "embedded-draco",
    setup(builder) {
      builder.onResolve({ filter: /^decoder:/ }, args => ({
        path: resolve("node_modules/three/examples/jsm/libs/draco/gltf", args.path.slice(8)),
        namespace: "decoder"
      }))
      builder.onLoad({ filter: /.*/, namespace: "decoder" }, async args => ({
        contents: await readFile(args.path),
        loader: args.path.endsWith(".wasm") ? "binary" : "text"
      }))
    }
  }],
  format: 'iife', // Works on file:// without ES module fetches.
  target: 'es2020',
  charset: 'utf8',
  minify: true,
  legalComments: 'inline',
  banner: { js: '/* Pawnshop Noir | Source: src/ | Includes Three.js, MIT (Three-LICENSE.txt) */' },
  logLevel: 'info',
  ...options
})

// A replaced slot uses its live mesh until its photographs are recaptured.
// Leave the artist workflow and the collection independent of this cache.
async function matching(path,key) {
  const records = JSON.parse(await readFile(path))[key]
  const slots = []
  for (const [slot,{sha256}] of Object.entries(records)) {
    const file = 'assets/models/'+slot+'.glb'
    if (existsSync(file) && createHash('sha256').update(await readFile(file)).digest('hex')===sha256)
      slots.push(slot)
  }
  return JSON.stringify(slots)
}

export async function plateDefines() {
  return {
    PAWNSHOP_ACTORS:await matching('src/scene/actors.json','cast'),
    PAWNSHOP_PRINTS:await matching('src/scene/present.json','prints')
  }
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const manifest = 'docs/retakes-manifest.json'
  let batch = null
  if (existsSync(manifest)) {
    const raw = await readFile(manifest)
    batch = {
      revision:'hd-'+createHash('sha256').update(raw).digest('hex').slice(0,20),
      nodes:Object.fromEntries(Object.entries(JSON.parse(raw)).map(([file,entry])=>[file.slice(0,-4),entry.node]))
    }
  }
  await bundle({
    entryPoints:['src/main.js'], outfile:'assets/game.min.js',
    define:{...await plateDefines(), PAWNSHOP_HD:JSON.stringify(batch)}
  })
}

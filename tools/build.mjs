import { resolve } from "node:path"
import { readFile, writeFile } from "node:fs/promises"
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

export const bundle = ({ deferMotion=false, ...options }) => build({
  bundle: true,
  loader: { '.bin': 'binary', '.webp': 'dataurl' },
  plugins: [{
    name: "embedded-draco",
    setup(builder) {
      // Cutscene/scale simplification does not participate in the first
      // inspection. Authoring tools remain single-file offline bundles.
      if (deferMotion) builder.onLoad({ filter: /[/\\]motion\.bin$/ },
        () => ({ contents: 'export default null' }))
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

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const bytes = await readFile('src/motion.bin')
  await writeFile('assets/motion.js', 'document.currentScript.motionBytes="' + bytes.toString('base64') + '"\n')
  await bundle({ entryPoints: ['src/main.js'], outfile: 'assets/game.min.js', deferMotion:true })
}

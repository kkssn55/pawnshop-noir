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

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  await bundle({ entryPoints: ['src/main.js'], outfile: 'assets/game.min.js' })
}

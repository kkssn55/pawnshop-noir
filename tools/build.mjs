import { resolve } from "node:path"
import { readdir, readFile } from "node:fs/promises"
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

export const bundle = options => build({
  bundle: true,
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
  }, {
    // The pictures that lie on the items, by name. Their files are in src/prints.
    name: 'prints',
    setup(builder) {
      const folder = fileURLToPath(new URL('../src/prints/', import.meta.url))
      builder.onResolve({ filter: /^prints:/ }, () => ({ path: folder, namespace: 'prints' }))
      builder.onLoad({ filter: /.*/, namespace: 'prints' }, async () => {
        const names = (await readdir(folder)).filter(name => name.endsWith('.webp')).sort()
        const pictures = await Promise.all(names.map(async name => [name.slice(0, -5),
          'data:image/webp;base64,' + await readFile(folder + name, 'base64')]))
        return { contents: JSON.stringify(Object.fromEntries(pictures)), loader: 'json' }
      })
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

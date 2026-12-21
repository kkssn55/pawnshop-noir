import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.woff2': 'font/woff2', '.png': 'image/png', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' }

export function serve(modelDirectory) {
  return createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const relative = path === '/' ? 'index.html' : path.slice(1)
      if (!['GET', 'HEAD'].includes(req.method) ||
          !/^(index\.html|style\.css|assets\/[\w./-]+)$/.test(relative) ||
          relative.split('/').some(segment => segment.startsWith('.'))) {
        res.writeHead(404).end()
        return
      }
      const scan = modelDirectory && /^assets\/models\/([a-z0-9_]+\.glb)$/.exec(relative)
      const file = scan ? resolve(modelDirectory, scan[1]) : resolve(root, relative)
      if ((!scan && !file.startsWith(root)) || file.includes(sep + '.')) throw Error()
      const entry = await stat(file).catch(() => null)
      if (!entry?.isFile()) {
        // Missing replacement slots are normal when running procedural models.
        res.writeHead(/^assets\/models\/[a-z0-9_]+\.glb$/.test(relative) ? 204 : 404).end()
        return
      }
      res.writeHead(200, {
        'Content-Type': types[extname(file)] || 'text/plain',
        'Content-Length': entry.size,
        'Cache-Control': 'no-cache'
      })
      if (req.method === 'HEAD') res.end()
      else createReadStream(file).on('error', () => res.destroy()).pipe(res)
    } catch {
      res.writeHead(400).end()
    }
  })
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000)
  serve().listen(port, '0.0.0.0', () => console.log('Pawnshop Noir → http://localhost:' + port))
}

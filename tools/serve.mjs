import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' }

// Give the local server the same conditional range contract as the
// model worker. Replacing a slot with another file of the same length
// must invalidate If-Range. Share a digest across concurrent readers.
async function validator(file) {
  const hash=createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return '"'+hash.digest('hex')+'"'
}

export function serve(modelDirectory, directory = project) {
  const versions=new Map()
  const root = resolve(directory) + sep
  return createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const relative = path === '/' ? 'index.html' : path.slice(1)
      if (!['GET', 'HEAD'].includes(req.method) ||
          !/^(index\.html|manifest\.webmanifest|style\.css|assets\/[\w./-]+)$/.test(relative) ||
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
      const headers = {
        'Content-Type': types[extname(file)] || 'text/plain',
        'Content-Length': entry.size,
        'Cache-Control': 'no-cache'
      }
      const model=extname(file)==='.glb'
      if(model) {
        const id=[entry.dev,entry.ino,entry.size,entry.mtimeMs,entry.ctimeMs].join('/')
        if(versions.get(file)?.id!==id) versions.set(file,{id,value:validator(file)})
        headers.ETag=await versions.get(file).value
        if(req.headers['if-none-match']===headers.ETag) {
          res.writeHead(304,headers).end()
          return
        }
      }
      // Safari probes media files with small byte ranges before streaming.
      let range
      if (model || ['.mp4', '.mp3'].includes(extname(file))) {
        headers['Accept-Ranges'] = 'bytes'
        const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
        const same=!req.headers['if-range'] || req.headers['if-range']===headers.ETag
        if (match && (match[1] || match[2]) && same && req.method === 'GET') {
          const start = match[1] ? Number(match[1]) : Math.max(0, entry.size - Number(match[2]))
          const end = match[1] && match[2] ? Math.min(Number(match[2]), entry.size - 1) : entry.size - 1
          if (start > end) {
            res.writeHead(416, { 'Content-Range': `bytes */${entry.size}` }).end()
            return
          }
          range = { start, end }
          headers['Content-Range'] = `bytes ${start}-${end}/${entry.size}`
          headers['Content-Length'] = end - start + 1
        }
      }
      res.writeHead(range ? 206 : 200, headers)
      if (req.method === 'HEAD') res.end()
      else {
        const stream = createReadStream(file, range)
        stream.on('error', () => res.destroy()).pipe(res)
        res.on('close', () => stream.destroy())
      }
    } catch {
      res.writeHead(400).end()
    }
  })
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000)
  serve().listen(port, '0.0.0.0', () => console.log('Pawnshop Noir → http://localhost:' + port))
}

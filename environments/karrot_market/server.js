const { createServer } = require('http')
const { parse } = require('url')
const next = require('next')
const { createReadStream, existsSync, statSync } = require('fs')
const { join, extname } = require('path')

const dev = process.env.NODE_ENV !== 'production'
const app = next({ dev })
const handle = app.getRequestHandler()

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
}

app.prepare().then(() => {
  createServer((req, res) => {
    const parsedUrl = parse(req.url, true)
    const { pathname } = parsedUrl

    // public/ 디렉토리에서 정적 파일 서빙
    const publicFile = join(process.cwd(), 'public', pathname)
    try {
      if (existsSync(publicFile) && statSync(publicFile).isFile()) {
        const mimeType = MIME_TYPES[extname(publicFile).toLowerCase()] || 'application/octet-stream'
        res.setHeader('Content-Type', mimeType)
        res.setHeader('Cache-Control', 'public, max-age=86400')
        createReadStream(publicFile).pipe(res)
        return
      }
    } catch (_) {}

    handle(req, res, parsedUrl)
  }).listen(3000, (err) => {
    if (err) throw err
    console.log('> Ready on http://localhost:3000')
  })
})

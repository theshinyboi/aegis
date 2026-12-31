import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib'
import { extname, normalize } from 'node:path'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.pack': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json; charset=utf-8'
}

const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.pack', '.glb', '.json'])
const cache = new Map()

async function readOptional(url) {
  try { return await readFile(url) } catch { return null }
}

async function loadFile(relPath, immutable = false, baseDir = '../dist/') {
  const cacheKey = baseDir + relPath
  const fileUrl = new URL(baseDir + relPath, import.meta.url)
  const info = await stat(fileUrl)
  const cached = cache.get(cacheKey)
  if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size) {
    return cached
  }
  const raw = await readFile(fileUrl)
  const ext = extname(relPath).toLowerCase()
  const contentType = MIME[ext] || 'application/octet-stream'
  const compressible = COMPRESSIBLE.has(ext) && raw.length >= 1024
  let br = compressible ? await readOptional(new URL(baseDir + relPath + '.br', import.meta.url)) : null
  let gz = compressible ? await readOptional(new URL(baseDir + relPath + '.gz', import.meta.url)) : null
  if (compressible && !br) {
    br = brotliCompressSync(raw, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } })
  }
  if (compressible && !gz) {
    gz = gzipSync(raw, { level: 6 })
  }
  const etag = '"' + createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"'
  const entry = { mtimeMs: info.mtimeMs, size: info.size, raw, br, gz, etag, contentType, immutable }
  cache.set(cacheKey, entry)
  return entry
}

function resolveRoute(urlPath) {
  if (urlPath === '/' || urlPath === '/index.html') return { rel: 'web/index.html', immutable: false }
  if (urlPath === '/AEGIS.html') return { rel: 'AEGIS.html', immutable: false }
  if (urlPath === '/diagnostics.html') return { rel: 'test/diagnostics.html', immutable: false, baseDir: '../' }
  if (urlPath === '/lab' || urlPath === '/lab/' || urlPath === '/Motion%20Lab.html') {
    return { rel: 'Motion Lab.html', immutable: false }
  }
  if (urlPath.startsWith('/assets/')) {
    const clean = normalize(urlPath.slice(1)).replace(/^(\.\.[/\\])+/, '')
    if (!clean.startsWith('assets/') || clean.includes('..') || clean.endsWith('.br') || clean.endsWith('.gz')) return null
    return { rel: 'web/' + clean, immutable: true }
  }
  if (urlPath.startsWith('/models/glb/') && urlPath.endsWith('.glb')) {
    const clean = normalize(urlPath.slice(1)).replace(/^(\.\.[/\\])+/, '')
    if (!clean.startsWith('models/glb/') || clean.includes('..')) return null
    return { rel: clean, immutable: false, baseDir: '../' }
  }
  if (urlPath === '/models/low_poly-f1.glb') {
    return { rel: 'models/low_poly-f1.glb', immutable: false, baseDir: '../' }
  }
  return null
}

const server = createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0]
  if (urlPath === '/favicon.ico') return res.writeHead(204).end()
  if (urlPath === '/healthz') return res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok')
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()

  const route = resolveRoute(urlPath)
  if (!route) return res.writeHead(404).end()

  try {
    let entry
    try {
      entry = await loadFile(route.rel, route.immutable, route.baseDir)
    } catch {
      if (route.rel === 'web/index.html') {
        entry = await loadFile('AEGIS.html', false)
      } else {
        return res.writeHead(404).end()
      }
    }

    const cacheControl = entry.immutable
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=0, must-revalidate'

    if (req.headers['if-none-match'] === entry.etag) {
      res.writeHead(304, {
        'ETag': entry.etag,
        'Cache-Control': cacheControl,
        'Vary': 'Accept-Encoding'
      })
      return res.end()
    }

    const ae = req.headers['accept-encoding'] || ''
    let body = entry.raw
    let encoding = null
    if (entry.br && /\bbr\b/i.test(ae)) {
      body = entry.br
      encoding = 'br'
    } else if (entry.gz && /\bgzip\b/i.test(ae)) {
      body = entry.gz
      encoding = 'gzip'
    }

    const headers = {
      'Content-Type': entry.contentType,
      'Content-Length': body.length,
      'Cache-Control': cacheControl,
      'ETag': entry.etag,
      'Vary': 'Accept-Encoding'
    }
    if (encoding) headers['Content-Encoding'] = encoding
    res.writeHead(200, headers)
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(503).end('Build the game first with npm run build.')
  }
})

const port = Number(process.env.PORT) || 3000
const host = process.env.HOST || '0.0.0.0'
const webIndex = new URL('../dist/web/index.html', import.meta.url)
const standalone = new URL('../dist/AEGIS.html', import.meta.url)
if (!existsSync(webIndex) && !existsSync(standalone)) {
  console.log('dist/ not found — building AEGIS...')
  await import('./build.mjs')
}
server.listen(port, host, () => console.log(`AEGIS http://${host}:${port}/   Motion Lab /lab`))

'use strict'

const { app, BrowserWindow, ipcMain } = require('electron')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')

const os = require('node:os')

// Unlock dedicated GPU, WebGL2, native GPU memory buffers, zero-copy rasterization,
// and consistent multi-core CPU/GPU frame pacing for desktop executable builds.
const GPU_FLAGS = [
  'ignore-gpu-blocklist',
  'enable-webgl',
  'enable-webgl2',
  'enable-gpu-rasterization',
  'enable-gpu-compositing',
  'enable-native-gpu-memory-buffers',
  'enable-zero-copy',
  'force_high_performance_gpu',
  'disable-background-timer-throttling',
  'disable-renderer-backgrounding',
  'disable-renderer-priority-management'
]
for (const flag of GPU_FLAGS) {
  app.commandLine.appendSwitch(flag)
}
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096')

// Single-instance lock so double-clicking the executable never spawns competing GPU windows
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav'
}

function getAppRoots() {
  const appRoot = path.resolve(app.getAppPath())
  const distDir = path.join(appRoot, 'dist')
  const webDir = path.join(distDir, 'web')
  const publicDir = path.join(appRoot, 'public')
  const unpackedRoot = app.isPackaged && process.resourcesPath
    ? path.resolve(process.resourcesPath, 'app.asar.unpacked')
    : null
  return { appRoot, distDir, webDir, publicDir, unpackedRoot }
}

function isInsideRoot(target, root) {
  if (!root) return false
  const t = process.platform === 'win32' ? target.toLowerCase() : target
  const r = process.platform === 'win32' ? root.toLowerCase() : root
  return t === r || t.startsWith(r + path.sep)
}

function firstExistingFile(paths) {
  for (const p of paths) {
    if (!p || !fs.existsSync(p)) continue
    try {
      if (fs.statSync(p).isFile()) return p
    } catch {}
  }
  return ''
}

function resolveStaticCandidate(reqUrl) {
  const { appRoot, distDir, webDir, publicDir, unpackedRoot } = getAppRoots()
  const rawPath = decodeURIComponent((reqUrl || '/').split('?')[0])
  if (rawPath.includes('\0') || rawPath.split(/[/\\]/).includes('..')) {
    return { candidate: '', allowed: false }
  }
  const rel = path.normalize(rawPath).replace(/^([/\\])+/, '')
  if (!rel || rel === '.' || rel === path.sep) {
    const entry = firstExistingFile([
      path.join(webDir, 'index.html'),
      path.join(distDir, 'index.html'),
      path.join(distDir, 'AEGIS.html')
    ])
    return { candidate: entry, allowed: true }
  }
  const isModelRel = /^models[/\\]/i.test(rel)
  if (isModelRel) {
    const modelBases = [appRoot]
    if (unpackedRoot) modelBases.push(unpackedRoot)
    for (const base of modelBases) {
      const modelsRoot = path.join(base, 'models')
      const full = path.resolve(base, rel)
      if (!isInsideRoot(full, modelsRoot)) return { candidate: '', allowed: false }
      if (fs.existsSync(full)) {
        try {
          if (fs.statSync(full).isFile()) return { candidate: full, allowed: true }
        } catch {}
      }
    }
    return { candidate: '', allowed: true }
  }
  const searchDirs = [webDir, distDir, publicDir]
  for (const base of searchDirs) {
    const full = path.resolve(base, rel)
    if (!isInsideRoot(full, base)) return { candidate: '', allowed: false }
    if (fs.existsSync(full)) {
      try {
        if (fs.statSync(full).isFile()) return { candidate: full, allowed: true }
      } catch {}
    }
  }
  return { candidate: '', allowed: true }
}

function createStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405)
        res.end('Method not allowed')
        return
      }
      const cleanPath = (req.url || '/').split('?')[0]
      if (cleanPath === '/favicon.ico') {
        res.writeHead(204)
        res.end()
        return
      }
      let resolved
      try {
        resolved = resolveStaticCandidate(req.url)
      } catch {
        res.writeHead(400)
        res.end('Bad request')
        return
      }
      if (!resolved.allowed) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }
      const { candidate } = resolved
      if (!candidate) {
        res.writeHead(404)
        res.end('Not found')
        return
      }
      const ext = path.extname(candidate).toLowerCase()
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'credentialless'
      })
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      const stream = fs.createReadStream(candidate)
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500)
        res.end('Read error')
      })
      stream.pipe(res)
    })
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` })
    })
  })
}

function getConfigPath(key) {
  const safe = String(key || 'settings').replace(/[^a-zA-Z0-9._-]/g, '_')
  return path.join(app.getPath('userData'), `${safe}.json`)
}

ipcMain.on('aegis:read-config', (event, key) => {
  try {
    const file = getConfigPath(key)
    event.returnValue = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
  } catch {
    event.returnValue = null
  }
})

ipcMain.on('aegis:write-config', (event, key, value) => {
  try {
    const file = getConfigPath(key)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8')
    event.returnValue = true
  } catch {
    event.returnValue = false
  }
})

ipcMain.handle('aegis:toggle-fullscreen', event => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win) return false
  const next = !win.isFullScreen()
  win.setFullScreen(next)
  return next
})

ipcMain.handle('aegis:get-system-info', () => ({
  platform: process.platform,
  arch: process.arch,
  cpus: os.cpus().length,
  totalMemGb: Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10
}))

ipcMain.on('aegis:quit', () => app.quit())

let staticServer = null
let mainWin = null

async function launch() {
  const { server, url } = await createStaticServer()
  staticServer = server

  const win = new BrowserWindow({
    width: 1920,
    height: 1080,
    minWidth: 1024,
    minHeight: 600,
    title: 'AEGIS',
    backgroundColor: '#050911',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  })
  mainWin = win
  win.on('closed', () => {
    if (mainWin === win) mainWin = null
  })

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })

  await win.loadURL(url)
}

if (gotLock) {
  app.on('second-instance', () => {
    if (!mainWin || mainWin.isDestroyed()) return
    if (mainWin.isMinimized()) mainWin.restore()
    mainWin.focus()
  })
  app.whenReady().then(launch)
}
app.on('before-quit', () => {
  if (staticServer) {
    staticServer.close()
    staticServer = null
  }
})
app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close()
    staticServer = null
  }
  if (process.platform !== 'darwin') app.quit()
})

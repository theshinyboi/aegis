import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire, Module } from 'node:module'
import { tmpdir } from 'node:os'
import { request as httpRequest } from 'node:http'
import { join, resolve } from 'node:path'
import {
  classifyMaterialReflectivity,
  computeRayTraceParams,
  computeRenderTargetSize,
  computeShadowMapSize
} from '../src/engine-platform.js'

test('electron-builder.json excludes redundant web/dist/aistudio artifacts', () => {
  const cfg = JSON.parse(readFileSync('electron-builder.json', 'utf8'))
  assert.ok(cfg.files.includes('!dist/AEGIS.html'))
  assert.ok(cfg.files.includes('!dist/Motion Lab.html'))
  assert.ok(cfg.files.includes('!dist/web/**/*.br'))
  assert.ok(cfg.files.includes('!dist/web/**/*.gz'))
  assert.ok(cfg.files.includes('!public/assets/aistudio/**'))
  assert.ok(!cfg.files.includes('models/*.glb'))
  assert.deepEqual(cfg.asarUnpack, ['models/glb/**/*.glb'])
})

test('desktop/main.cjs includes stream error handling and second-instance focus', () => {
  const src = readFileSync('desktop/main.cjs', 'utf8')
  assert.ok(src.includes("stream.on('error'"))
  assert.ok(src.includes("app.on('second-instance'"))
  execFileSync(process.execPath, ['--check', 'desktop/main.cjs'])
})

test('models/manifest.json tracks every git-tracked model with matching sha256', () => {
  const inv = JSON.parse(readFileSync('models/manifest.json', 'utf8'))
  const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(f => /\.(?:blend|glb)$/i.test(f))
  assert.ok(tracked.length >= 71, `expected >= 71 tracked models, got ${tracked.length}`)
  for (const file of tracked) {
    assert.ok(Object.hasOwn(inv, file), `missing manifest entry for ${file}`)
    const data = readFileSync(file)
    const digest = createHash('sha256').update(data).digest('hex')
    assert.equal(inv[file].sha256, digest, `sha256 mismatch for ${file}`)
  }
})

test('scripts/build.mjs avoids mismatched __TONY_NEW_GLB__ fallback and defines lab GLB macro', () => {
  const src = readFileSync('scripts/build.mjs', 'utf8')
  assert.ok(!src.includes("optionalGlb('models/glb/aegis_tony_claude.glb') || optionalGlb('models/tony_stark_anthony_edward_stark.glb')"))
  assert.ok(src.includes('__RIVALS_ENDGAME_GLB__: \'""\''))
})

test('engine-platform helpers keep matte surfaces non-reflective and enforce software GL caps', () => {
  assert.equal(classifyMaterialReflectivity({ name: 'asphalt_road', roughness: 0.9, metalness: 0 }).reflectivity, 0)
  assert.ok(classifyMaterialReflectivity({ name: 'armor_gold', roughness: 0.16, metalness: 0.92 }).reflectivity > 0.3)
  assert.equal(computeRayTraceParams(3, { isSoftwareGl: true }).enabled, false)
  assert.equal(computeShadowMapSize(5, { isSoftwareGl: true }), 1024)
  const sw = computeRenderTargetSize({ cssWidth: 1920, cssHeight: 1080, resolutionSetting: 2160, isSoftwareGl: true })
  assert.equal(sw.is4K, false)
  assert.ok(sw.width <= 1280 && sw.height <= 720)
})

test('desktop preload and main server/IPC work end-to-end under mocked Electron', async () => {
  const require = createRequire(import.meta.url)
  const origLoad = Module._load
  const tempUserData = mkdtempSync(join(tmpdir(), 'aegis-desktop-test-'))
  const mainPath = resolve('desktop/main.cjs')
  const preloadPath = resolve('desktop/preload.cjs')
  const appListeners = new Map()
  const syncHandlers = new Map()
  const asyncHandlers = new Map()
  const exposed = {}
  let readyCallback = null
  let lastWin = null
  let quitCalled = false

  class MockBrowserWindow {
    constructor(opts) {
      this.opts = opts
      this.fullScreen = false
      this.destroyed = false
      this.minimized = false
      this.loadedUrl = null
      this.webContents = { on() {} }
      lastWin = this
    }
    on() {}
    isFullScreen() { return this.fullScreen }
    setFullScreen(v) { this.fullScreen = !!v }
    isDestroyed() { return this.destroyed }
    isMinimized() { return this.minimized }
    restore() { this.minimized = false }
    focus() {}
    async loadURL(u) { this.loadedUrl = u }
    static fromWebContents() { return lastWin }
  }

  const electronMock = {
    app: {
      commandLine: { appendSwitch() {} },
      requestSingleInstanceLock: () => true,
      getAppPath: () => process.cwd(),
      isPackaged: false,
      getPath: () => tempUserData,
      on: (ev, fn) => { appListeners.set(ev, fn) },
      whenReady: () => ({ then: fn => { readyCallback = fn; return Promise.resolve() } }),
      quit: () => { quitCalled = true }
    },
    BrowserWindow: MockBrowserWindow,
    ipcMain: {
      on: (ch, fn) => { syncHandlers.set(ch, fn) },
      handle: (ch, fn) => { asyncHandlers.set(ch, fn) }
    },
    contextBridge: {
      exposeInMainWorld: (key, api) => { exposed[key] = api }
    },
    ipcRenderer: {
      sendSync: (ch, ...args) => {
        const event = { returnValue: undefined }
        syncHandlers.get(ch)?.(event, ...args)
        return event.returnValue
      },
      invoke: (ch, ...args) => asyncHandlers.get(ch)?.({ sender: lastWin?.webContents }, ...args),
      send: (ch, ...args) => syncHandlers.get(ch)?.({}, ...args)
    }
  }

  delete require.cache[mainPath]
  delete require.cache[preloadPath]
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electronMock
    return origLoad.call(this, request, parent, isMain)
  }

  try {
    require(preloadPath)
    const api = exposed.aegisDesktop
    assert.ok(api, 'preload must expose window.aegisDesktop')
    assert.equal(api.isDesktop, true)
    assert.equal(typeof api.readConfig, 'function')
    assert.equal(typeof api.writeConfig, 'function')
    assert.equal(typeof api.toggleFullscreen, 'function')
    assert.equal(typeof api.getSystemInfo, 'function')
    assert.equal(typeof api.quit, 'function')

    require(mainPath)
    assert.equal(typeof readyCallback, 'function', 'main must register app.whenReady handler')
    await readyCallback()
    assert.ok(lastWin && lastWin.loadedUrl, 'main must create BrowserWindow and load local server URL')

    const baseUrl = lastWin.loadedUrl
    const htmlResp = await fetch(baseUrl)
    assert.equal(htmlResp.status, 200)
    assert.match(htmlResp.headers.get('content-type') || '', /text\/html/)
    assert.equal(htmlResp.headers.get('cross-origin-opener-policy'), 'same-origin')
    assert.equal(htmlResp.headers.get('cross-origin-embedder-policy'), 'credentialless')
    const htmlBody = await htmlResp.text()
    assert.equal(htmlBody, readFileSync('dist/web/index.html', 'utf8'))

    const headResp = await fetch(baseUrl, { method: 'HEAD' })
    assert.equal(headResp.status, 200)
    assert.equal(await headResp.text(), '')

    const favResp = await fetch(new URL('/favicon.ico', baseUrl))
    assert.equal(favResp.status, 204)

    const assetsDir = resolve('dist/web/assets')
    const appJs = readdirSync(assetsDir).find(f => /^app\..+\.js$/.test(f))
    assert.ok(appJs, 'expected built app.*.js asset in dist/web/assets')
    const assetResp = await fetch(new URL(`/assets/${appJs}`, baseUrl))
    assert.equal(assetResp.status, 200)
    assert.match(assetResp.headers.get('content-type') || '', /text\/javascript/)

    const rawStatus = rawPath => new Promise((res, rej) => {
      const u = new URL(baseUrl)
      const r = httpRequest({ host: u.hostname, port: u.port, path: rawPath, method: 'GET' }, resp => { resp.resume(); res(resp.statusCode) })
      r.on('error', rej); r.end()
    })
    assert.equal(await rawStatus('/../../etc/passwd'), 403)
    assert.equal(await rawStatus('/assets/%2e%2e/%2e%2e/package.json'), 403)

    const pkgResp = await fetch(new URL('/package.json', baseUrl))
    assert.equal(pkgResp.status, 404)

    const mainSrcResp = await fetch(new URL('/desktop/main.cjs', baseUrl))
    assert.equal(mainSrcResp.status, 404)

    // IPC config round-trip, fullscreen toggle, system info, and quit handler
    const sampleCfg = { video: { preset: 'high' }, audio: { master: 0.7 } }
    assert.equal(api.writeConfig('aegis.settings.32', sampleCfg), true)
    assert.deepEqual(api.readConfig('aegis.settings.32'), sampleCfg)

    assert.equal(await api.toggleFullscreen(), true)
    assert.equal(lastWin.isFullScreen(), true)
    assert.equal(await api.toggleFullscreen(), false)
    assert.equal(lastWin.isFullScreen(), false)

    const sysInfo = await api.getSystemInfo()
    assert.equal(sysInfo.platform, process.platform)
    assert.equal(sysInfo.arch, process.arch)
    assert.ok(sysInfo.cpus >= 1)
    assert.ok(sysInfo.totalMemGb > 0)

    api.quit()
    assert.equal(quitCalled, true)
  } finally {
    appListeners.get('before-quit')?.()
    Module._load = origLoad
    delete require.cache[mainPath]
    delete require.cache[preloadPath]
    rmSync(tempUserData, { recursive: true, force: true })
  }
})

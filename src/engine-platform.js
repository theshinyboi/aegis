// Platform abstraction decoupling AEGIS engine from browser-only globals so
// the exact same simulation, renderer, and settings run cleanly in:
//   1. Desktop Executable (Electron shell with window.aegisDesktop bridge)
//   2. Standard Web Browser (localStorage + Fullscreen API)
//   3. Headless Node.js unit tests

export const DESKTOP_GPU_FLAGS = Object.freeze([
  'ignore-gpu-blocklist',
  'enable-webgl',
  'enable-webgl2',
  'enable-gpu-rasterization',
  'enable-gpu-compositing',
  'enable-native-gpu-memory-buffers',
  'enable-zero-copy',
  'force_high_performance_gpu',
  'disable-background-timer-throttling',
  'disable-renderer-backgrounding'
])

export const RAY_TRACE_TIERS = Object.freeze({
  0: Object.freeze({ id: 0, label: 'Off', ssrSteps: 0, refineSteps: 0, giRays: 0, giSteps: 0, strength: 0, giStrength: 0, maxDist: 0 }),
  1: Object.freeze({ id: 1, label: 'Medium', ssrSteps: 14, refineSteps: 3, giRays: 4, giSteps: 4, strength: 0.48, giStrength: 0.34, maxDist: 140 }),
  2: Object.freeze({ id: 2, label: 'High', ssrSteps: 26, refineSteps: 4, giRays: 6, giSteps: 5, strength: 0.68, giStrength: 0.52, maxDist: 220 }),
  3: Object.freeze({ id: 3, label: 'Ultra', ssrSteps: 42, refineSteps: 5, giRays: 8, giSteps: 6, strength: 0.85, giStrength: 0.68, maxDist: 340 })
})

const MATTE_NAME_RE = /concrete|brick|masonry|stone|asphalt|road|pavement|sidewalk|curb|plaster|stucco|wood|bark|leaf|leaves|foliage|grass|lawn|dirt|soil|sand|rubble|ruin|roof|gravel|fabric|cloth|matte|terrain|rock|bark|plaza/i
const GLOSS_NAME_RE = /glass|chrome|mirror|visor|enamel|paint|car|steel|alloy|gold|titanium|armor|armour|metal|window|pane/i

/**
 * Pure physically grounded classifier determining whether a material may
 * receive screen-space ray-traced reflections (SSR). Dry concrete, brick,
 * stone, asphalt, wood, foliage, plaster, and Lambert surfaces return 0.
 */
export function classifyMaterialReflectivity(mat) {
  if (!mat) return Object.freeze({ reflectivity: 0, roughness: 1, skip: true })
  const ud = mat.userData || {}
  if (typeof ud.reflectivity === 'number' && Number.isFinite(ud.reflectivity)) {
    const r = Math.max(0, Math.min(1, ud.reflectivity))
    const rough = typeof mat.roughness === 'number' ? mat.roughness : (r > 0.5 ? 0.12 : 0.92)
    return Object.freeze({ reflectivity: r, roughness: rough, skip: !!ud.skipSsr })
  }
  if (ud.isSkybox || ud.isWater || ud.skipSsr) {
    return Object.freeze({ reflectivity: 0, roughness: 1, skip: true })
  }
  // Transparent additive FX, particles, sprites, halos, and line overlays never receive SSR
  if (mat.blending === 2 /* AdditiveBlending */ || (mat.transparent && (mat.opacity ?? 1) < 0.25 && !ud.reflective)) {
    return Object.freeze({ reflectivity: 0, roughness: 1, skip: true })
  }
  if (mat.isShaderMaterial || mat.isRawShaderMaterial || mat.isPointsMaterial || mat.isLineBasicMaterial || mat.isSpriteMaterial) {
    return Object.freeze({ reflectivity: 0, roughness: 1, skip: !ud.reflectMaskMaterial })
  }
  if (mat.isMeshLambertMaterial || mat.isMeshBasicMaterial || mat.isMeshToonMaterial) {
    return Object.freeze({ reflectivity: 0, roughness: 0.96, skip: false })
  }
  const name = String(mat.name || '')
  if (!ud.reflective && MATTE_NAME_RE.test(name) && !GLOSS_NAME_RE.test(name)) {
    return Object.freeze({ reflectivity: 0, roughness: Math.max(0.82, mat.roughness ?? 0.9), skip: false })
  }
  // MeshStandardMaterial / MeshPhysicalMaterial
  const rough = typeof mat.roughness === 'number' ? Math.max(0, Math.min(1, mat.roughness)) : 0.55
  const metal = typeof mat.metalness === 'number' ? Math.max(0, Math.min(1, mat.metalness)) : 0
  const clearcoat = typeof mat.clearcoat === 'number' ? Math.max(0, Math.min(1, mat.clearcoat)) : 0
  const clearcoatRough = typeof mat.clearcoatRoughness === 'number' ? mat.clearcoatRoughness : 0.1
  const envScale = typeof mat.envMapIntensity === 'number' ? Math.max(0, Math.min(2, mat.envMapIntensity)) : 1

  const effectiveRough = clearcoat > 0.25 ? Math.min(rough, clearcoatRough + 0.15 * (1 - clearcoat)) : rough
  // Concrete, stone, rough matte paint (rough >= 0.56, low metal, no clearcoat) NEVER reflect
  if (!ud.reflective && effectiveRough >= 0.56 && metal < 0.35 && clearcoat < 0.25) {
    return Object.freeze({ reflectivity: 0, roughness: effectiveRough, skip: false })
  }
  const smoothFactor = Math.max(0, Math.min(1, (0.62 - effectiveRough) / 0.54))
  const metalBoost = metal * 0.45
  const coatBoost = clearcoat * (1 - clearcoatRough) * 0.55
  const rawRefl = (smoothFactor * smoothFactor * 0.72 + metalBoost * smoothFactor + coatBoost) * (0.45 + 0.55 * envScale)
  const reflectivity = Math.max(0, Math.min(1, rawRefl < 0.06 ? 0 : rawRefl))
  return Object.freeze({ reflectivity, roughness: effectiveRough, skip: false })
}

export function detectPlatform(win = globalThis) {
  const bridge = win?.aegisDesktop || null
  const isDesktop = !!(bridge && bridge.isDesktop)
  const hasDom = typeof win?.document !== 'undefined'
  return Object.freeze({
    isDesktop,
    isBrowser: hasDom && !isDesktop,
    isNode: !hasDom && !isDesktop,
    platform: bridge?.platform || (win?.navigator?.platform || 'unknown'),
    api: bridge
  })
}

export function computeRayTraceParams(tier = 0, { isSoftwareGl = false, isDesktop = false } = {}) {
  const requested = Math.max(0, Math.min(3, Number(tier) | 0))
  const effective = isSoftwareGl ? 0 : requested
  const spec = RAY_TRACE_TIERS[effective] || RAY_TRACE_TIERS[0]
  // Desktop discrete GPU gets slightly richer ray reach on High/Ultra tiers
  const reachBoost = isDesktop && effective >= 2 ? 1.25 : 1.0
  return Object.freeze({
    ...spec,
    requested,
    enabled: effective > 0,
    maxDist: Math.round(spec.maxDist * reachBoost)
  })
}

/**
 * Computes the actual backing WebGL drawing-buffer size & pixel ratio from the
 * user's resolution selector. Supports real 4K (3840x2160) internal rendering
 * and supersampling up to 150% while strictly guarding software WebGL.
 */
export function computeRenderTargetSize({
  cssWidth = 1280,
  cssHeight = 720,
  devicePixelRatio = 1,
  resolutionSetting = 100,
  adaptiveScale = 1,
  isSoftwareGl = false,
  isDesktop = false,
  isCoarse = false,
  maxTextureSize = 8192
} = {}) {
  const w = Math.max(1, Math.round(Number(cssWidth) || 1280))
  const h = Math.max(1, Math.round(Number(cssHeight) || 720))
  const aspect = w / h
  const dpr = Math.max(1, Number(devicePixelRatio) || 1)
  const adapt = Math.max(0.5, Math.min(1, Number(adaptiveScale) || 1))
  const rawRes = Number(resolutionSetting) || 100

  if (isSoftwareGl) {
    const capPixels = 1280 * 720
    const swRatio = Math.min(1, Math.sqrt(capPixels / (w * h)))
    const scale = Math.min(1, Math.max(0.5, rawRes > 200 ? 1 : rawRes / 100)) * swRatio * adapt
    return Object.freeze({
      width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)),
      pixelRatio: scale,
      is4K: false
    })
  }

  // Native 4K (3840x2160) mode: render exact 4K target matched to viewport aspect
  if (rawRes >= 2160) {
    const targetW = Math.min(maxTextureSize, aspect >= 1 ? 3840 : Math.round(2160 * aspect))
    const targetH = Math.min(maxTextureSize, aspect >= 1 ? Math.round(3840 / aspect) : 2160)
    const width = Math.max(1, Math.round(targetW * adapt))
    const height = Math.max(1, Math.round(targetH * adapt))
    return Object.freeze({
      width,
      height,
      pixelRatio: width / w,
      is4K: width >= 3600
    })
  }

  const pct = Math.max(50, Math.min(isDesktop ? 200 : 150, rawRes)) / 100
  const superSample = pct > 1.01
  const pixelCap = isCoarse
    ? 1850000
    : isDesktop
      ? (superSample ? 16588800 : 8294400) // Up to 4K native / 5K+ supersampled on desktop
      : (superSample ? 8294400 : 3686400)  // Up to 4K supersampled / 1440p+ native on browser
  const maxDpr = isDesktop ? 3 : superSample ? 2.5 : 2
  const baseDpr = Math.min(dpr, maxDpr, Math.sqrt(pixelCap / Math.max(1, w * h)))
  const rawScale = baseDpr * pct * adapt
  const maxScale = Math.min(maxTextureSize / w, maxTextureSize / h, Math.sqrt(pixelCap / Math.max(1, w * h)))
  const pixelRatio = Math.max(0.4, Math.min(rawScale, maxScale))
  const width = Math.max(1, Math.round(w * pixelRatio))
  const height = Math.max(1, Math.round(h * pixelRatio))
  return Object.freeze({
    width,
    height,
    pixelRatio,
    is4K: width >= 3600 || height >= 2000
  })
}

export function computeShadowMapSize(tier = 2, { isSoftwareGl = false, maxTextureSize = 4096 } = {}) {
  const t = Math.max(0, Math.min(5, Number(tier) | 0))
  if (isSoftwareGl) return t > 0 ? 1024 : 0
  const lookup = [0, 1024, 1536, 2048, 4096, 8192]
  return Math.min(maxTextureSize || 4096, lookup[t] ?? 2048)
}

export function createConfigStore(key = 'aegis.settings.32', win = globalThis) {
  const plat = detectPlatform(win)

  function read() {
    if (plat.isDesktop && typeof plat.api.readConfig === 'function') {
      try {
        const disk = plat.api.readConfig(key)
        if (disk && typeof disk === 'object') return disk
      } catch {}
    }
    try {
      const raw = win?.localStorage?.getItem(key)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }

  function write(value) {
    let saved = false
    if (plat.isDesktop && typeof plat.api.writeConfig === 'function') {
      try {
        saved = !!plat.api.writeConfig(key, value)
      } catch {}
    }
    try {
      win?.localStorage?.setItem(key, JSON.stringify(value))
      saved = true
    } catch {}
    return saved
  }

  return { read, write, isDesktop: plat.isDesktop, platform: plat.platform }
}

export function toggleFullscreenSafe(win = globalThis) {
  const plat = detectPlatform(win)
  if (plat.isDesktop && typeof plat.api.toggleFullscreen === 'function') {
    return plat.api.toggleFullscreen()
  }
  const doc = win?.document
  if (!doc) return false
  if (doc.fullscreenElement) {
    doc.exitFullscreen?.().catch?.(() => {})
    return false
  }
  doc.documentElement?.requestFullscreen?.().catch?.(() => {})
  return true
}

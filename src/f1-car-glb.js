import * as T from 'three'
import { fetchGlbBuffer, parseGlbBuffer } from './glb-cache.js'

const PI = Math.PI

export const F1_GLB_TARGET_LENGTH = 5.15

const F1_GLB_WHEEL_SPECS = [
  { nodeName: 'FR_Tire', front: true },
  { nodeName: 'FL_Tire', front: true },
  { nodeName: 'RR_Tire', front: false },
  { nodeName: 'RL_Tire', front: false }
]

let cachedTemplatePromise = null

function resolveF1GlbUrl() {
  if (typeof __F1_CAR_GLB__ === 'string' && __F1_CAR_GLB__) return __F1_CAR_GLB__
  if (typeof globalThis.__F1_CAR_GLB__ === 'string' && globalThis.__F1_CAR_GLB__) return globalThis.__F1_CAR_GLB__
  return ''
}

/**
 * Maps exported GLB material names from low_poly-f1.glb onto logical livery roles.
 */
export function resolveF1GlbMaterialRole(name = '') {
  const key = String(name).trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (key === 'basecolor' || key === 'base_color') return 'primary'
  if (key === '2ndcolor' || key === '2nd_color' || key === 'secondcolor') return 'accent'
  if (key === '3rdcolor' || key === '3rd_color' || key === 'thirdcolor') return 'tertiary'
  if (key === 'bloody_red' || key === 'bloodyred' || key === 'tirering') return 'tireRing'
  if (key === 'mirror' || key === 'mirrors') return 'mirror'
  if (key === 'dark_black' || key === 'darkblack' || key === 'black') return 'carbon'
  return 'carbon'
}

/**
 * Computes uniform scale and vertical/longitudinal offsets so a raw GLB bounding box
 * matches the circuit's car length (~5.15 m), sits flush at y = 0, and stays centered on Z.
 */
export function computeF1GlbNormalization({ min, max, targetLength = F1_GLB_TARGET_LENGTH }) {
  const rawLen = Math.max(1e-4, max[2] - min[2])
  const scale = targetLength / rawLen
  const centerZ = (min[2] + max[2]) * 0.5
  const centerX = (min[0] + max[0]) * 0.5
  return {
    scale,
    offsetX: -centerX * scale,
    offsetY: -min[1] * scale,
    offsetZ: -centerZ * scale
  }
}

/**
 * Derives a cohesive color palette for a car livery when tertiary or tire-ring colors are omitted.
 */
export function getF1CarPalette({
  primary = 0xc91b22,
  accent = 0xf2c249,
  tertiary = null,
  tireRing = '#e62828',
  glow = 0x66e8ff
} = {}) {
  return {
    primary,
    accent,
    tertiary: tertiary != null ? tertiary : 0xf4f7fc,
    tireRing: typeof tireRing === 'string' || typeof tireRing === 'number' ? tireRing : '#e62828',
    glow
  }
}

/**
 * Lazily fetches and parses models/low_poly-f1.glb once, sharing the cached template scene
 * across all player and AI cars on the grid.
 */
export function loadF1CarGlbTemplate() {
  const url = resolveF1GlbUrl()
  if (!url) return Promise.resolve(null)
  if (!cachedTemplatePromise) {
    cachedTemplatePromise = fetchGlbBuffer(url, 'F1 Car GLB')
      .then(buf => (buf ? parseGlbBuffer(buf) : null))
      .then(gltf => gltf?.scene || null)
      .catch(err => {
        cachedTemplatePromise = null
        throw err
      })
  }
  return cachedTemplatePromise
}

function makeGlbPbrMaterial(role, sourceMat, palette) {
  const mat = sourceMat?.isMeshStandardMaterial
    ? sourceMat.clone()
    : new T.MeshStandardMaterial()
  mat.side = sourceMat?.side ?? T.DoubleSide
  if (role === 'primary') {
    mat.color.setHex(palette.primary)
    mat.metalness = 0.62
    mat.roughness = 0.22
    mat.envMapIntensity = 1.25
  } else if (role === 'accent') {
    mat.color.setHex(palette.accent)
    mat.metalness = 0.68
    mat.roughness = 0.24
    mat.envMapIntensity = 1.2
  } else if (role === 'tertiary') {
    mat.color.setHex(palette.tertiary)
    mat.metalness = 0.52
    mat.roughness = 0.28
    mat.envMapIntensity = 1.15
  } else if (role === 'tireRing') {
    if (typeof palette.tireRing === 'string') mat.color.set(palette.tireRing)
    else mat.color.setHex(palette.tireRing)
    mat.metalness = 0.14
    mat.roughness = 0.44
    mat.envMapIntensity = 0.9
  } else if (role === 'mirror') {
    mat.color.setHex(0xdce6f2)
    mat.metalness = 0.96
    mat.roughness = 0.08
    mat.envMapIntensity = 1.4
  } else {
    mat.color.setHex(0x16191f)
    mat.metalness = 0.28
    mat.roughness = 0.64
    mat.envMapIntensity = 0.85
  }
  return mat
}

/**
 * Clones the loaded low_poly-f1.glb scene for a single car, normalizes scale/grounding,
 * clones & tints its PBR materials, separates all 4 wheels into clean steer/spin pivots,
 * and adds lightweight FIA rain-light & exhaust glow meshes at the rear.
 */
export function mountF1CarGlb(templateScene, options = {}) {
  const palette = getF1CarPalette(options)
  const root = new T.Group()
  root.name = 'F1_GLB_Root'

  const bodyRoot = new T.Group()
  bodyRoot.name = 'F1_GLB_Body'
  root.add(bodyRoot)

  const model = templateScene.clone(true)
  bodyRoot.add(model)

  const primaryMats = []
  const accentMats = []
  const tertiaryMats = []
  const tireRingMats = []
  const clonedBySource = new Map()

  model.traverse(node => {
    if (!node.isMesh) return
    node.castShadow = true
    node.receiveShadow = true
    const src = Array.isArray(node.material) ? node.material[0] : node.material
    if (!src) return
    let mat = clonedBySource.get(src)
    if (!mat) {
      const role = resolveF1GlbMaterialRole(src.name || node.name)
      mat = makeGlbPbrMaterial(role, src, palette)
      clonedBySource.set(src, mat)
      if (role === 'primary') primaryMats.push(mat)
      else if (role === 'accent') accentMats.push(mat)
      else if (role === 'tertiary') tertiaryMats.push(mat)
      else if (role === 'tireRing') tireRingMats.push(mat)
    }
    node.material = mat
  })

  // Normalize raw FBX-scaled GLB (+Z forward, +Y up, tires resting at y = 0, centered on X/Z)
  root.updateMatrixWorld(true)
  const rawBox = new T.Box3().setFromObject(model)
  const norm = computeF1GlbNormalization({
    min: [rawBox.min.x, rawBox.min.y, rawBox.min.z],
    max: [rawBox.max.x, rawBox.max.y, rawBox.max.z],
    targetLength: F1_GLB_TARGET_LENGTH
  })
  model.scale.setScalar(norm.scale)
  model.position.set(norm.offsetX, norm.offsetY, norm.offsetZ)
  root.updateMatrixWorld(true)

  // Wrap each wheel node in clean identity-aligned steer/spin pivots under root
  // (outside bodyRoot so suspension pitch/roll doesn't lift or tilt grounded tires)
  const frontPivots = []
  const wheels = []
  const tireBox = new T.Box3()
  const tireCenter = new T.Vector3()
  for (const spec of F1_GLB_WHEEL_SPECS) {
    const tireNode = model.getObjectByName(spec.nodeName)
    if (!tireNode) continue
    tireBox.setFromObject(tireNode)
    tireBox.getCenter(tireCenter)
    root.worldToLocal(tireCenter)

    const steerPivot = new T.Group()
    steerPivot.position.copy(tireCenter)
    const spinPivot = new T.Group()
    steerPivot.add(spinPivot)
    root.add(steerPivot)
    root.updateMatrixWorld(true)
    spinPivot.attach(tireNode)

    wheels.push(spinPivot)
    if (spec.front) frontPivots.push(steerPivot)
  }

  // Attach rear FIA rain light & exhaust afterburner glow aligned to normalized exhaust/diffuser bounds
  const carBox = new T.Box3().setFromObject(root)
  const exhaustNode = model.getObjectByName('Exhaust') || model.getObjectByName('Exhaust_Dark Black_0')
  let exhaustY = 0.62
  let exhaustTipZ = carBox.min.z + 0.36
  if (exhaustNode) {
    const exBox = new T.Box3().setFromObject(exhaustNode)
    const exCenter = new T.Vector3()
    exBox.getCenter(exCenter)
    root.worldToLocal(exCenter)
    const exMinLocal = new T.Vector3(exCenter.x, exBox.min.y, exBox.min.z)
    root.worldToLocal(exMinLocal)
    exhaustY = exCenter.y
    exhaustTipZ = exMinLocal.z
  }

  const rainLightMat = new T.MeshStandardMaterial({
    color: 0x3a0c0c,
    emissive: 0xff1d14,
    emissiveIntensity: 1.8,
    roughness: 0.2
  })
  const rainLight = new T.Mesh(new T.BoxGeometry(0.11, 0.17, 0.06), rainLightMat)
  rainLight.position.set(0, Math.max(0.24, exhaustY - 0.24), exhaustTipZ + 0.02)
  bodyRoot.add(rainLight)

  const exhaustGlow = new T.Mesh(
    new T.ConeGeometry(0.085, 0.62, 10),
    new T.MeshBasicMaterial({
      color: palette.glow,
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false
    })
  )
  exhaustGlow.rotation.x = -PI / 2
  exhaustGlow.position.set(0, exhaustY, exhaustTipZ - 0.30)
  bodyRoot.add(exhaustGlow)

  function setPalette(primaryHex, accentHex, glowHex, tertiaryHex, tireRingVal) {
    if (primaryHex != null) {
      for (const m of primaryMats) m.color.setHex(primaryHex)
    }
    if (accentHex != null) {
      for (const m of accentMats) m.color.setHex(accentHex)
    }
    if (tertiaryHex != null) {
      for (const m of tertiaryMats) m.color.setHex(tertiaryHex)
    }
    if (tireRingVal != null) {
      for (const m of tireRingMats) {
        if (typeof tireRingVal === 'string') m.color.set(tireRingVal)
        else m.color.setHex(tireRingVal)
      }
    }
    if (glowHex != null) {
      exhaustGlow.material.color.setHex(glowHex)
    }
  }

  return {
    root,
    bodyRoot,
    frontPivots,
    wheels,
    exhaustGlow,
    rainLightMat,
    setPalette
  }
}

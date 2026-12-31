import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const CACHE_NAME = 'aegis-assets-v1'
const bufferCache = new Map()

/**
 * Fetches a lazy GLB binary with persistent CacheStorage and in-memory caching
 * so repeated visits, suit swaps, and hard refreshes avoid re-downloading large model files.
 */
export function fetchGlbBuffer(url, label = 'GLB') {
  if (!url || typeof fetch !== 'function') return Promise.resolve(null)
  const existing = bufferCache.get(url)
  if (existing) return existing

  const task = (async () => {
    let cache = null
    try {
      if (typeof caches !== 'undefined') cache = await caches.open(CACHE_NAME)
    } catch {}
    if (cache) {
      try {
        const hit = await cache.match(url)
        if (hit && hit.ok) {
          return await hit.arrayBuffer()
        }
      } catch {}
    }
    const res = await fetch(url, { credentials: 'same-origin' })
    if (!res.ok) throw new Error(`${label} HTTP ${res.status}`)
    const buf = await res.arrayBuffer()
    if (cache) {
      try {
        await cache.put(url, new Response(buf.slice(0), {
          headers: { 'Content-Type': 'model/gltf-binary' }
        }))
      } catch {}
    }
    return buf
  })().catch(err => {
    bufferCache.delete(url)
    throw err
  })

  bufferCache.set(url, task)
  return task
}

export function preloadGlbBuffers(urls = []) {
  if (typeof fetch !== 'function') return Promise.resolve([])
  return Promise.allSettled(urls.filter(Boolean).map(u => fetchGlbBuffer(u, 'Preload GLB')))
}

/**
 * Registers KHR_materials_pbrSpecularGlossiness support for Three.js r186+,
 * which removed the legacy built-in extension parser. Converts diffuseTexture,
 * diffuseFactor, glossinessFactor, normalTexture, and emissiveTexture into a
 * modern MeshStandardMaterial while preserving SRGB/NoColorSpace rules.
 */
export function registerSpecularGlossinessPlugin(loader, defaults = {}) {
  const {
    metalness = 0.72,
    roughnessScale = 1.0,
    minRoughness = 0.16,
    maxRoughness = 0.88,
    envMapIntensity = 1.2
  } = defaults

  loader.register(parser => ({
    name: 'KHR_materials_pbrSpecularGlossiness',
    getMaterialType() {
      return THREE.MeshStandardMaterial
    },
    extendMaterialParams(materialIndex, materialParams) {
      const materialDef = parser.json.materials?.[materialIndex]
      const ext = materialDef?.extensions?.KHR_materials_pbrSpecularGlossiness
      if (!ext) return Promise.resolve()

      const pending = []
      const df = Array.isArray(ext.diffuseFactor) ? ext.diffuseFactor : [1, 1, 1, 1]
      materialParams.color = new THREE.Color().setRGB(df[0], df[1], df[2], THREE.LinearSRGBColorSpace)
      if (df[3] < 0.999) {
        materialParams.opacity = df[3]
        materialParams.transparent = true
      }

      const gloss = typeof ext.glossinessFactor === 'number' ? ext.glossinessFactor : 0.45
      materialParams.roughness = THREE.MathUtils.clamp((1 - gloss) * roughnessScale, minRoughness, maxRoughness)
      materialParams.metalness = metalness
      materialParams.envMapIntensity = envMapIntensity

      if (ext.diffuseTexture) {
        pending.push(
          parser.assignTexture(materialParams, 'map', ext.diffuseTexture, THREE.SRGBColorSpace)
        )
      }
      if (ext.specularGlossinessTexture) {
        pending.push(
          parser.getDependency('texture', ext.specularGlossinessTexture.index).then(tex => {
            if (!tex) return
            tex.colorSpace = THREE.NoColorSpace
            // Keep roughness scalar balanced rather than inverting RGB specular directly
            if (!materialParams.roughnessMap) {
              materialParams.roughness = THREE.MathUtils.clamp(
                Math.min(materialParams.roughness, 0.42),
                minRoughness,
                maxRoughness
              )
            }
          })
        )
      }
      return Promise.all(pending)
    }
  }))
}

/**
 * Parses an ArrayBuffer GLB via GLTFLoader with optional KHR specular-glossiness
 * extension support.
 */
export function parseGlbBuffer(buf, { specGloss = false, specGlossDefaults = undefined } = {}) {
  const loader = new GLTFLoader()
  if (specGloss) {
    registerSpecularGlossinessPlugin(loader, specGlossDefaults)
  }
  return new Promise((resolve, reject) => {
    loader.parse(buf, '', resolve, reject)
  })
}

/**
 * Splits an indexed BufferGeometry into topologically connected islands
 * (welding coincident vertices at ~5 mm tolerance so UV seams stay united).
 * Returns an array of { geometry, count, center, min, max } sorted by vertex
 * count descending, each preserving position, normal, and uv attributes.
 */
export function splitGeometryByIslands(geometry, weldScale = 200) {
  const posAttr = geometry.attributes.position
  const normAttr = geometry.attributes.normal
  const uvAttr = geometry.attributes.uv
  const idxAttr = geometry.index
  if (!posAttr || !idxAttr) return []

  const vCount = posAttr.count
  const parent = new Int32Array(vCount)
  for (let i = 0; i < vCount; i++) parent[i] = i
  const find = x => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (a, b) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[ra] = rb
  }

  const posMap = new Map()
  for (let i = 0; i < vCount; i++) {
    const key =
      `${Math.round(posAttr.getX(i) * weldScale)},` +
      `${Math.round(posAttr.getY(i) * weldScale)},` +
      `${Math.round(posAttr.getZ(i) * weldScale)}`
    const prev = posMap.get(key)
    if (prev !== undefined) union(i, prev)
    else posMap.set(key, i)
  }

  const iCount = idxAttr.count
  for (let i = 0; i < iCount; i += 3) {
    const a = idxAttr.getX(i)
    const b = idxAttr.getX(i + 1)
    const c = idxAttr.getX(i + 2)
    union(a, b)
    union(b, c)
  }

  const rootToTris = new Map()
  for (let i = 0; i < iCount; i += 3) {
    const r = find(idxAttr.getX(i))
    let arr = rootToTris.get(r)
    if (!arr) {
      arr = []
      rootToTris.set(r, arr)
    }
    arr.push(idxAttr.getX(i), idxAttr.getX(i + 1), idxAttr.getX(i + 2))
  }

  const islands = []
  for (const tris of rootToTris.values()) {
    const remap = new Map()
    const newPos = []
    const newNorm = normAttr ? [] : null
    const newUv = uvAttr ? [] : null
    const newIdx = []
    let minX = Infinity, minY = Infinity, minZ = Infinity
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    let sumX = 0, sumY = 0, sumZ = 0

    for (let i = 0; i < tris.length; i++) {
      const oldI = tris[i]
      let nextI = remap.get(oldI)
      if (nextI === undefined) {
        nextI = remap.size
        remap.set(oldI, nextI)
        const x = posAttr.getX(oldI)
        const y = posAttr.getY(oldI)
        const z = posAttr.getZ(oldI)
        newPos.push(x, y, z)
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (z < minZ) minZ = z
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
        if (z > maxZ) maxZ = z
        sumX += x
        sumY += y
        sumZ += z
        if (newNorm) newNorm.push(normAttr.getX(oldI), normAttr.getY(oldI), normAttr.getZ(oldI))
        if (newUv) newUv.push(uvAttr.getX(oldI), uvAttr.getY(oldI))
      }
      newIdx.push(nextI)
    }

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(newPos, 3))
    if (newNorm) g.setAttribute('normal', new THREE.Float32BufferAttribute(newNorm, 3))
    if (newUv) g.setAttribute('uv', new THREE.Float32BufferAttribute(newUv, 2))
    g.setIndex(newIdx)
    if (!newNorm) g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()

    const count = remap.size
    islands.push({
      geometry: g,
      count,
      center: new THREE.Vector3(sumX / count, sumY / count, sumZ / count),
      min: new THREE.Vector3(minX, minY, minZ),
      max: new THREE.Vector3(maxX, maxY, maxZ)
    })
  }

  islands.sort((a, b) => b.count - a.count)
  return islands
}

/**
 * Helper to bake a mesh's world matrix (relative to a root) directly into a
 * cloned geometry so procedural auto-skinning works cleanly in normalized
 * character coordinates (+Y up, +Z forward, feet at y = 0).
 */
export function bakeMeshGeometry(mesh, relativeMatrix) {
  const g = mesh.geometry.clone()
  g.applyMatrix4(relativeMatrix)
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/**
 * Normalizes and packs up to 4 (boneIndex, weight) pairs into Uint16 + Float32
 * skinIndex/skinWeight attributes.
 */
export function buildSkinAttributes(vertexCount, getWeights) {
  const skinIndices = new Uint16Array(vertexCount * 4)
  const skinWeights = new Float32Array(vertexCount * 4)

  for (let i = 0; i < vertexCount; i++) {
    const raw = getWeights(i)
    let total = 0
    for (let k = 0; k < raw.length && k < 4; k++) {
      const w = Math.max(0, raw[k][1] || 0)
      total += w
    }
    if (total < 1e-6) {
      skinIndices[i * 4] = 0
      skinWeights[i * 4] = 1
      continue
    }
    const inv = 1 / total
    for (let k = 0; k < raw.length && k < 4; k++) {
      skinIndices[i * 4 + k] = raw[k][0]
      skinWeights[i * 4 + k] = Math.max(0, raw[k][1] || 0) * inv
    }
  }

  return {
    skinIndex: new THREE.Uint16BufferAttribute(skinIndices, 4),
    skinWeight: new THREE.Float32BufferAttribute(skinWeights, 4)
  }
}

/**
 * Creates a clean parent-child THREE.Bone hierarchy from declarative specs
 * `[{ id, parent, pos: [x, y, z] }]` and returns `{ bones, byId, skeleton }`.
 */
export function createBoneSkeleton(specs) {
  const bones = []
  const byId = {}
  for (const spec of specs) {
    const b = new THREE.Bone()
    b.name = spec.id
    b.position.set(spec.pos[0], spec.pos[1], spec.pos[2])
    b.userData.restPos = b.position.clone()
    b.userData.restQuat = b.quaternion.clone()
    if (spec.parent && byId[spec.parent]) {
      byId[spec.parent].add(b)
    }
    byId[spec.id] = b
    bones.push(b)
  }
  const skeleton = new THREE.Skeleton(bones)
  return { bones, byId, skeleton }
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)))
  return t * t * (3 - 2 * t)
}

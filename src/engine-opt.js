import * as T from 'three'

// Core Rendering & Memory Optimization Engine:
// 1. Mesh Quantization (Float16 positions, Int8 normalized normals, Uint16 UVs & indices)
// 2. Draw Call Batching (material-keyed static geometry merging + transform baking)
// 3. Light Baking (procedural hemisphere + sun + cavity AO vertex baking, baked lightmap, PointLight culling)
// 4. Frustum Culling (zero-GC 6-plane frustum culling for registered chunks & landmarks)
// 5. Occlusion Culling (conservative software Hi-Z depth grid rasterized from skyscraper occluders)
// 6. Level of Detail (distance-tiered LOD switching with hysteresis + shadow-radius culling)
// 7. Billboard Impostors (1-draw-call GPU-instanced cylindrical camera-facing sprite impostors)
// 8. Object Pooling (zero-GC reusable object pool for projectiles, VFX & particles)

const _projScreenMat = new T.Matrix4()
const _frustum = new T.Frustum()
const _sphere = new T.Sphere()
const _box = new T.Box3()
const _vA = new T.Vector3()
const _vB = new T.Vector3()
const _vC = new T.Vector3()
const _vN = new T.Vector3()
const _vProj = new T.Vector4()
const _invRoot = new T.Matrix4()
const _relMat = new T.Matrix4()
const _normalMat = new T.Matrix3()

// ---------------------------------------------------------------------------
// 1. MESH QUANTIZATION
// ---------------------------------------------------------------------------

export function quantizeGeometry(geo, {
  quantizePosition = false,
  quantizeNormal = true,
  quantizeUv = true,
  compactIndex = true,
  maxHalfFloatExtent = 2
} = {}) {
  if (!geo || !geo.isBufferGeometry || geo.userData?.quantized) {
    return { skipped: true, beforeBytes: 0, afterBytes: 0, savedBytes: 0 }
  }

  const measureBytes = g => {
    let total = 0
    for (const key of Object.keys(g.attributes)) {
      const a = g.attributes[key]
      if (a?.array?.byteLength) total += a.array.byteLength
    }
    if (g.index?.array?.byteLength) total += g.index.array.byteLength
    return total
  }

  const beforeBytes = measureBytes(geo)
  if (!geo.boundingBox) geo.computeBoundingBox()
  if (!geo.boundingSphere) geo.computeBoundingSphere()

  const posAttr = geo.attributes.position
  const vertCount = posAttr ? posAttr.count : 0

  // Compress position Float32 -> Float16 when extent fits safely with sub-mm precision
  if (quantizePosition && posAttr && posAttr.array instanceof Float32Array && T.Float16BufferAttribute && T.DataUtils?.toHalfFloat) {
    const arr = posAttr.array
    let maxAbs = 0
    for (let i = 0; i < arr.length; i++) {
      const a = Math.abs(arr[i])
      if (a > maxAbs) maxAbs = a
    }
    if (Number.isFinite(maxAbs) && maxAbs <= maxHalfFloatExtent) {
      const half = new Uint16Array(arr.length)
      for (let i = 0; i < arr.length; i++) {
        half[i] = T.DataUtils.toHalfFloat(arr[i])
      }
      geo.setAttribute('position', new T.Float16BufferAttribute(half, posAttr.itemSize))
    }
  }

  // Compress normal Float32 -> Int8 normalized (4x smaller, natively decoded by WebGL2)
  const normAttr = geo.attributes.normal
  if (quantizeNormal && normAttr && normAttr.array instanceof Float32Array) {
    const src = normAttr.array
    const dst = new Int8Array(src.length)
    for (let i = 0; i < src.length; i++) {
      const c = Math.max(-1, Math.min(1, src[i]))
      dst[i] = Math.round(c * 127)
    }
    geo.setAttribute('normal', new T.Int8BufferAttribute(dst, normAttr.itemSize, true))
  }

  // Compress uv Float32 -> Uint16 normalized when all UVs lie inside [0, 1]
  const uvAttr = geo.attributes.uv
  if (quantizeUv && uvAttr && uvAttr.array instanceof Float32Array) {
    const src = uvAttr.array
    let inUnit = true
    for (let i = 0; i < src.length; i++) {
      if (src[i] < 0 || src[i] > 1) { inUnit = false; break }
    }
    if (inUnit) {
      const dst = new Uint16Array(src.length)
      for (let i = 0; i < src.length; i++) {
        dst[i] = Math.round(src[i] * 65535)
      }
      geo.setAttribute('uv', new T.Uint16BufferAttribute(dst, uvAttr.itemSize, true))
    }
  }

  // Compact Uint32 index -> Uint16 when vertex count <= 65535
  if (compactIndex && geo.index && geo.index.array instanceof Uint32Array && vertCount <= 65535) {
    const src = geo.index.array
    const dst = new Uint16Array(src.length)
    for (let i = 0; i < src.length; i++) dst[i] = src[i]
    geo.setIndex(new T.BufferAttribute(dst, 1))
  }

  const afterBytes = measureBytes(geo)
  const savedBytes = Math.max(0, beforeBytes - afterBytes)
  const info = {
    beforeBytes,
    afterBytes,
    savedBytes,
    ratio: beforeBytes > 0 ? afterBytes / beforeBytes : 1
  }
  geo.userData = { ...(geo.userData || {}), quantized: info }
  return info
}

// ---------------------------------------------------------------------------
// 2. LIGHT BAKING (VERTEX IRRADIANCE/AO + PROCEDURAL LIGHTMAP + LIGHT CULLING)
// ---------------------------------------------------------------------------

export function bakeVertexLighting(geo, {
  skyColor = 0xc8e4ff,
  groundColor = 0x455368,
  sunDir = [0.55, 0.72, 0.42],
  sunColor = 0xfff0d4,
  sunWeight = 0.24,
  aoStrength = 0.34,
  heightFloor = 0,
  heightSpan = 14
} = {}) {
  if (!geo || !geo.isBufferGeometry || !geo.attributes.position) return false
  if (!geo.attributes.normal) geo.computeVertexNormals()

  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const count = pos.count
  const colors = new Uint8Array(count * 3)

  const sky = new T.Color(skyColor)
  const gnd = new T.Color(groundColor)
  const sun = new T.Color(sunColor)
  const sDir = _vA.set(sunDir[0], sunDir[1], sunDir[2]).normalize()

  const existing = geo.attributes.color
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i)
    const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i)
    const hemiT = Math.max(0, Math.min(1, ny * 0.5 + 0.5))
    const ndl = Math.max(0, nx * sDir.x + ny * sDir.y + nz * sDir.z)
    const heightT = Math.max(0, Math.min(1, (y - heightFloor) / Math.max(1, heightSpan)))
    // Ground-contact & underside cavity ambient occlusion
    const cavityAO = 1 - aoStrength * (1 - heightT * 0.65) * (0.45 + 0.55 * (1 - hemiT))

    let r = (gnd.r + (sky.r - gnd.r) * hemiT + sun.r * ndl * sunWeight) * cavityAO
    let g = (gnd.g + (sky.g - gnd.g) * hemiT + sun.g * ndl * sunWeight) * cavityAO
    let b = (gnd.b + (sky.b - gnd.b) * hemiT + sun.b * ndl * sunWeight) * cavityAO

    if (existing) {
      r *= existing.getX(i)
      g *= existing.getY(i)
      b *= existing.getZ(i)
    }
    const o = i * 3
    colors[o] = Math.max(0, Math.min(255, Math.round(r * 255)))
    colors[o + 1] = Math.max(0, Math.min(255, Math.round(g * 255)))
    colors[o + 2] = Math.max(0, Math.min(255, Math.round(b * 255)))
  }

  geo.setAttribute('color', new T.Uint8BufferAttribute(colors, 3, true))
  geo.userData = { ...(geo.userData || {}), lightBaked: true }
  return true
}

export function createBakedLightmapTexture({
  size = 64,
  skyHex = 0xd8ebff,
  groundHex = 0x5c6a7d,
  aoCorner = 0.32
} = {}) {
  const sky = new T.Color(skyHex)
  const gnd = new T.Color(groundHex)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1)
      const edgeU = Math.min(u, 1 - u) * 2
      const edgeV = Math.min(v, 1 - v) * 2
      const cornerAO = 1 - aoCorner * (1 - Math.min(1, edgeU * 2.2)) * (1 - Math.min(1, edgeV * 2.2))
      const skyMix = 0.25 + 0.75 * v
      const r = (gnd.r + (sky.r - gnd.r) * skyMix) * cornerAO
      const g = (gnd.g + (sky.g - gnd.g) * skyMix) * cornerAO
      const b = (gnd.b + (sky.b - gnd.b) * skyMix) * cornerAO
      const idx = (y * size + x) * 4
      data[idx] = Math.min(255, Math.round(r * 255))
      data[idx + 1] = Math.min(255, Math.round(g * 255))
      data[idx + 2] = Math.min(255, Math.round(b * 255))
      data[idx + 3] = 255
    }
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat)
  tex.channel = 0
  tex.colorSpace = T.SRGBColorSpace
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

function isHierarchyVisible(obj) {
  for (let cur = obj; cur; cur = cur.parent) {
    if (!cur.visible) return false
  }
  return true
}

export function createPointLightCuller(scene, { maxActive = 6, maxDistance = 135 } = {}) {
  const lights = []
  const maxDistSq = maxDistance * maxDistance
  const _plStats = { total: 0, active: 0, culled: 0 }
  let discovered = false

  function scan() {
    lights.length = 0
    if (!scene) return
    scene.traverse(obj => {
      if (!obj.isPointLight) return
      if (obj.userData?.alwaysActive || obj.userData?.noCull) return
      const storedBase = obj.userData._baseIntensity
      const baseIntensity = storedBase !== undefined ? storedBase : obj.intensity
      // Skip dynamic FX lights that start at 0 intensity unless explicitly opted in.
      if (!(baseIntensity > 0) && !obj.userData?.cullable) return
      obj.userData._baseIntensity = baseIntensity
      lights.push({ light: obj, baseIntensity, distSq: Infinity, culled: false })
    })
    discovered = true
  }

  function update(camPos) {
    if (!discovered) scan()
    if (!lights.length || !camPos) {
      _plStats.total = 0; _plStats.active = 0; _plStats.culled = 0
      return _plStats
    }

    for (let i = 0; i < lights.length; i++) {
      const e = lights[i]
      const l = e.light
      if (!e.culled && l.intensity > 0) {
        e.baseIntensity = l.intensity
        l.userData._baseIntensity = l.intensity
      }
      if (!l.parent || l.userData?.disabled || !(e.baseIntensity > 0) || !isHierarchyVisible(l.parent)) {
        e.distSq = Infinity
        continue
      }
      l.getWorldPosition(_vA)
      e.distSq = _vA.distanceToSquared(camPos)
    }
    lights.sort((a, b) => a.distSq - b.distSq)

    let active = 0
    let culled = 0
    for (let i = 0; i < lights.length; i++) {
      const e = lights[i]
      const keep = active < maxActive && e.distSq <= maxDistSq
      if (keep) {
        if (e.culled) {
          e.light.intensity = e.baseIntensity
          e.culled = false
        }
        active++
      } else {
        if (!e.culled) {
          e.light.intensity = 0
          e.culled = true
        }
        culled++
      }
    }
    _plStats.total = lights.length; _plStats.active = active; _plStats.culled = culled
    return _plStats
  }

  return { scan, rescan: scan, update, get count() { return lights.length } }
}

// ---------------------------------------------------------------------------
// 3. DRAW CALL BATCHING (MATERIAL-KEYED STATIC GEOMETRY MERGING)
// ---------------------------------------------------------------------------

function mergeGeometriesList(geometries) {
  let totalVerts = 0
  let totalIndices = 0
  let hasUv = true
  let hasColor = false

  for (const g of geometries) {
    const pos = g.attributes.position
    if (!pos) return null
    totalVerts += pos.count
    totalIndices += g.index ? g.index.count : pos.count
    if (!g.attributes.uv) hasUv = false
    if (g.attributes.color) hasColor = true
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null
  const colors = hasColor ? new Float32Array(totalVerts * 3) : null
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices)

  let vOff = 0
  let iOff = 0
  for (const g of geometries) {
    const pos = g.attributes.position
    const norm = g.attributes.normal
    const uv = g.attributes.uv
    const col = g.attributes.color
    const n = pos.count

    for (let i = 0; i < n; i++) {
      const o3 = (vOff + i) * 3
      positions[o3] = pos.getX(i)
      positions[o3 + 1] = pos.getY(i)
      positions[o3 + 2] = pos.getZ(i)
      if (norm) {
        normals[o3] = norm.getX(i)
        normals[o3 + 1] = norm.getY(i)
        normals[o3 + 2] = norm.getZ(i)
      } else {
        normals[o3 + 1] = 1
      }
      if (uvs && uv) {
        const o2 = (vOff + i) * 2
        uvs[o2] = uv.getX(i)
        uvs[o2 + 1] = uv.getY(i)
      }
      if (colors) {
        if (col) {
          colors[o3] = col.getX(i)
          colors[o3 + 1] = col.getY(i)
          colors[o3 + 2] = col.getZ(i)
        } else {
          colors[o3] = 1; colors[o3 + 1] = 1; colors[o3 + 2] = 1
        }
      }
    }

    if (g.index) {
      const idxArr = g.index.array
      for (let k = 0; k < idxArr.length; k++) {
        indices[iOff++] = vOff + idxArr[k]
      }
    } else {
      for (let k = 0; k < n; k++) {
        indices[iOff++] = vOff + k
      }
    }
    vOff += n
  }

  const merged = new T.BufferGeometry()
  merged.setAttribute('position', new T.BufferAttribute(positions, 3))
  merged.setAttribute('normal', new T.BufferAttribute(normals, 3))
  if (uvs) merged.setAttribute('uv', new T.BufferAttribute(uvs, 2))
  if (colors) merged.setAttribute('color', new T.BufferAttribute(colors, 3))
  merged.setIndex(new T.BufferAttribute(indices, 1))
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function batchStaticGroup(rootGroup, {
  skipObjects = null,
  quantize = true,
  quantizePosition = false,
  bakeLighting = false,
  minBatchSize = 2,
  label = 'BatchedStatic'
} = {}) {
  if (!rootGroup) {
    return { beforeDraws: 0, afterDraws: 0, savedDraws: 0, batchedMeshes: 0, bytesSaved: 0 }
  }

  const skipSet = skipObjects instanceof Set ? skipObjects : new Set(skipObjects || [])
  const isSkipped = obj => {
    for (let cur = obj; cur && cur !== rootGroup; cur = cur.parent) {
      if (skipSet.has(cur) || cur.userData?.noBatch || cur.userData?.dynamic || cur.userData?.destructible) {
        return true
      }
    }
    return false
  }

  rootGroup.updateMatrixWorld(true)
  _invRoot.copy(rootGroup.matrixWorld).invert()

  const buckets = new Map()
  let candidateCount = 0

  rootGroup.traverse(obj => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return
    if (!obj.visible || Array.isArray(obj.material) || !obj.material || !obj.geometry) return
    if (obj.children.length > 0) return
    if (isSkipped(obj)) return
    const mat = obj.material
    if (!(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial || mat.isMeshLambertMaterial || mat.isMeshBasicMaterial)) return
    if (mat.transparent && mat.depthWrite === false) return

    candidateCount++
    const key = `${mat.uuid}|${obj.geometry.attributes.uv ? 1 : 0}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`
    let list = buckets.get(key)
    if (!list) {
      list = { mat, castShadow: obj.castShadow, receiveShadow: obj.receiveShadow, meshes: [] }
      buckets.set(key, list)
    }
    list.meshes.push(obj)
  })

  let savedDraws = 0
  let batchedMeshes = 0
  let bytesSaved = 0

  for (const [, bucket] of buckets) {
    if (bucket.meshes.length < minBatchSize) continue

    const bakedGeos = []
    for (const mesh of bucket.meshes) {
      const g = mesh.geometry.clone()
      if (!g.attributes.normal) g.computeVertexNormals()
      _relMat.multiplyMatrices(_invRoot, mesh.matrixWorld)
      // Transform position & normal into rootGroup local space
      const pos = g.attributes.position
      const norm = g.attributes.normal
      _normalMat.getNormalMatrix(_relMat)
      for (let i = 0; i < pos.count; i++) {
        _vA.fromBufferAttribute(pos, i).applyMatrix4(_relMat)
        pos.setXYZ(i, _vA.x, _vA.y, _vA.z)
        if (norm) {
          _vN.fromBufferAttribute(norm, i).applyMatrix3(_normalMat).normalize()
          norm.setXYZ(i, _vN.x, _vN.y, _vN.z)
        }
      }
      // Handle negative-determinant mirrored meshes by flipping triangle winding
      if (_relMat.determinant() < 0) {
        if (g.index) {
          const idx = g.index.array
          for (let i = 0; i < idx.length; i += 3) {
            const tmp = idx[i + 1]
            idx[i + 1] = idx[i + 2]
            idx[i + 2] = tmp
          }
        } else {
          const uv = g.attributes.uv
          const col = g.attributes.color
          for (let i = 0; i < pos.count; i += 3) {
            const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1)
            pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2))
            pos.setXYZ(i + 2, bx, by, bz)
            if (norm) {
              const nx = norm.getX(i + 1), ny = norm.getY(i + 1), nz = norm.getZ(i + 1)
              norm.setXYZ(i + 1, norm.getX(i + 2), norm.getY(i + 2), norm.getZ(i + 2))
              norm.setXYZ(i + 2, nx, ny, nz)
            }
            if (uv) {
              const ux = uv.getX(i + 1), uy = uv.getY(i + 1)
              uv.setXY(i + 1, uv.getX(i + 2), uv.getY(i + 2))
              uv.setXY(i + 2, ux, uy)
            }
            if (col) {
              const cr = col.getX(i + 1), cg = col.getY(i + 1), cb = col.getZ(i + 1)
              col.setXYZ(i + 1, col.getX(i + 2), col.getY(i + 2), col.getZ(i + 2))
              col.setXYZ(i + 2, cr, cg, cb)
            }
          }
        }
      }
      bakedGeos.push(g)
    }

    const merged = mergeGeometriesList(bakedGeos)
    for (const g of bakedGeos) g.dispose()
    if (!merged) continue

    let material = bucket.mat
    if (bakeLighting && !material.map && !material.vertexColors) {
      bakeVertexLighting(merged, { aoStrength: 0.28, sunWeight: 0.18 })
      material = material.clone()
      material.vertexColors = true
    }

    if (quantize) {
      const q = quantizeGeometry(merged, { quantizePosition, quantizeNormal: true, quantizeUv: true })
      bytesSaved += q.savedBytes
    }

    const batchMesh = new T.Mesh(merged, material)
    batchMesh.name = `${label}_${batchedMeshes}`
    batchMesh.castShadow = bucket.castShadow
    batchMesh.receiveShadow = bucket.receiveShadow
    batchMesh.userData.batchedFrom = bucket.meshes.length
    batchMesh.userData.noBatch = true
    rootGroup.add(batchMesh)

    for (const oldMesh of bucket.meshes) {
      oldMesh.parent?.remove(oldMesh)
    }

    savedDraws += bucket.meshes.length - 1
    batchedMeshes++
  }

  return {
    beforeDraws: candidateCount,
    afterDraws: Math.max(0, candidateCount - savedDraws),
    savedDraws,
    batchedMeshes,
    bytesSaved
  }
}

// ---------------------------------------------------------------------------
// 4. FRUSTUM CULLING
// ---------------------------------------------------------------------------

export function createFrustumCuller() {
  const entries = []

  function register(object, { center = null, radius = null, map = 'all' } = {}) {
    if (!object) return null
    let c = center ? new T.Vector3(center.x, center.y, center.z) : null
    let r = Number.isFinite(radius) ? radius : null
    if (!c || r == null) {
      object.updateMatrixWorld(true)
      _box.setFromObject(object)
      if (!_box.isEmpty()) {
        _box.getBoundingSphere(_sphere)
        c = c || _sphere.center.clone()
        r = r != null ? r : _sphere.radius
      } else {
        c = c || object.position.clone()
        r = r != null ? r : 12
      }
    }
    const entry = { object, center: c, radius: Math.max(1, r), map, visible: true }
    entries.push(entry)
    return entry
  }

  function testSphere(center, radius) {
    _sphere.center.copy(center)
    _sphere.radius = radius
    return _frustum.intersectsSphere(_sphere)
  }

  function updateCamera(camera) {
    camera.updateMatrixWorld()
    _projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    _frustum.setFromProjectionMatrix(_projScreenMat)
  }

  function update(camera, activeMap = 'city') {
    updateCamera(camera)
    let tested = 0, culled = 0, visible = 0
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]
      if (e.map !== 'all' && e.map !== activeMap) continue
      tested++
      const inside = testSphere(e.center, e.radius)
      e.visible = inside
      e.object.visible = inside
      if (inside) visible++
      else culled++
    }
    return { tested, culled, visible }
  }

  return { register, updateCamera, testSphere, update, get entries() { return entries } }
}

// ---------------------------------------------------------------------------
// 5. SOFTWARE HI-Z OCCLUSION CULLING
// ---------------------------------------------------------------------------

export function createOcclusionCuller({ width = 32, height = 18, maxOccluders = 24 } = {}) {
  const depthBuf = new Float32Array(width * height)
  const occluders = []
  const activeOccluders = []
  const corners = Array.from({ length: 8 }, () => new T.Vector3())

  function addOccluder({ minX, minY, minZ, maxX, maxY, maxZ, map = 'city', id = null }) {
    const sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ
    if (sx < 6 || sy < 14 || sz < 6) return null
    // Shrink occluder bounds conservatively to eliminate false-positive culling at corners
    const insetX = sx * 0.12
    const insetY = sy * 0.08
    const insetZ = sz * 0.12
    const occ = {
      id,
      minX: minX + insetX,
      minY,
      minZ: minZ + insetZ,
      maxX: maxX - insetX,
      maxY: maxY - insetY,
      maxZ: maxZ - insetZ,
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      score: sx * sy + sz * sy,
      map,
      distSq: 0
    }
    occluders.push(occ)
    return occ
  }

  function removeOccluder(id) {
    if (id == null) return false
    let removed = false
    for (let i = occluders.length - 1; i >= 0; i--) {
      if (occluders[i].id === id) {
        occluders.splice(i, 1)
        removed = true
      }
    }
    return removed
  }

  function clearDynamic() {
    for (let i = occluders.length - 1; i >= 0; i--) {
      if (occluders[i].id != null) occluders.splice(i, 1)
    }
  }

  function update(camera, activeMap = 'city') {
    depthBuf.fill(1.0)
    if (!occluders.length) return 0

    camera.updateMatrixWorld()
    _projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const camPos = camera.position

    // Pick closest large occluders
    activeOccluders.length = 0
    for (let i = 0; i < occluders.length; i++) {
      const o = occluders[i]
      if (o.map !== 'all' && o.map !== activeMap) continue
      const dx = o.cx - camPos.x, dy = o.cy - camPos.y, dz = o.cz - camPos.z
      const dSq = dx * dx + dy * dy + dz * dz
      if (dSq > 750 * 750 || dSq < 25) continue
      o.distSq = dSq
      activeOccluders.push(o)
    }
    activeOccluders.sort((a, b) => (a.distSq / Math.max(1, a.score)) - (b.distSq / Math.max(1, b.score)))
    const count = Math.min(maxOccluders, activeOccluders.length)
    let rasterized = 0

    for (let i = 0; i < count; i++) {
      const o = activeOccluders[i]
      // Skip if camera is inside the occluder AABB
      if (camPos.x >= o.minX && camPos.x <= o.maxX && camPos.y >= o.minY && camPos.y <= o.maxY && camPos.z >= o.minZ && camPos.z <= o.maxZ) {
        continue
      }
      corners[0].set(o.minX, o.minY, o.minZ)
      corners[1].set(o.maxX, o.minY, o.minZ)
      corners[2].set(o.minX, o.maxY, o.minZ)
      corners[3].set(o.maxX, o.maxY, o.minZ)
      corners[4].set(o.minX, o.minY, o.maxZ)
      corners[5].set(o.maxX, o.minY, o.maxZ)
      corners[6].set(o.minX, o.maxY, o.maxZ)
      corners[7].set(o.maxX, o.maxY, o.maxZ)

      let minNx = Infinity, maxNx = -Infinity
      let minNy = Infinity, maxNy = -Infinity
      let maxNdcZ = -Infinity
      let behindAny = false

      for (let c = 0; c < 8; c++) {
        const pt = corners[c]
        _vProj.set(pt.x, pt.y, pt.z, 1).applyMatrix4(_projScreenMat)
        if (_vProj.w <= 0.1) { behindAny = true; break }
        const invW = 1 / _vProj.w
        const nx = _vProj.x * invW
        const ny = _vProj.y * invW
        const nz = _vProj.z * invW
        if (nx < minNx) minNx = nx
        if (nx > maxNx) maxNx = nx
        if (ny < minNy) minNy = ny
        if (ny > maxNy) maxNy = ny
        if (nz > maxNdcZ) maxNdcZ = nz
      }

      if (behindAny || maxNx < -1 || minNx > 1 || maxNy < -1 || minNy > 1 || maxNdcZ >= 1) continue

      // Conservative inner pixel rect (ceil min, floor max)
      const x0 = Math.max(0, Math.ceil((minNx * 0.5 + 0.5) * width))
      const x1 = Math.min(width - 1, Math.floor((maxNx * 0.5 + 0.5) * width) - 1)
      const y0 = Math.max(0, Math.ceil((minNy * 0.5 + 0.5) * height))
      const y1 = Math.min(height - 1, Math.floor((maxNy * 0.5 + 0.5) * height) - 1)
      if (x0 > x1 || y0 > y1) continue

      rasterized++
      for (let y = y0; y <= y1; y++) {
        const row = y * width
        for (let x = x0; x <= x1; x++) {
          if (maxNdcZ < depthBuf[row + x]) depthBuf[row + x] = maxNdcZ
        }
      }
    }
    return rasterized
  }

  function isSphereOccluded(center, radius, camera) {
    if (!occluders.length) return false
    const dist = center.distanceTo(camera.position)
    if (dist <= radius * 1.6 + 8) return false

    // Project closest point of sphere toward camera for conservative minZ
    _vB.subVectors(camera.position, center).normalize().multiplyScalar(radius)
    _vC.copy(center).add(_vB)
    _vProj.set(_vC.x, _vC.y, _vC.z, 1).applyMatrix4(_projScreenMat)
    if (_vProj.w <= 0.1) return false
    const minNdcZ = _vProj.z / _vProj.w
    if (minNdcZ <= -1 || minNdcZ >= 1) return false

    // Project center and approximate angular screen radius
    _vProj.set(center.x, center.y, center.z, 1).applyMatrix4(_projScreenMat)
    if (_vProj.w <= 0.1) return false
    const cx = _vProj.x / _vProj.w
    const cy = _vProj.y / _vProj.w
    const radNdcX = (radius * camera.projectionMatrix.elements[0]) / _vProj.w
    const radNdcY = (radius * camera.projectionMatrix.elements[5]) / _vProj.w

    const x0 = Math.max(0, Math.floor(((cx - radNdcX) * 0.5 + 0.5) * width))
    const x1 = Math.min(width - 1, Math.floor(((cx + radNdcX) * 0.5 + 0.5) * width))
    const y0 = Math.max(0, Math.floor(((cy - radNdcY) * 0.5 + 0.5) * height))
    const y1 = Math.min(height - 1, Math.floor(((cy + radNdcY) * 0.5 + 0.5) * height))
    if (x0 > x1 || y0 > y1) return false

    const zBias = minNdcZ - 0.0025
    for (let y = y0; y <= y1; y++) {
      const row = y * width
      for (let x = x0; x <= x1; x++) {
        if (depthBuf[row + x] >= zBias) return false
      }
    }
    return true
  }

  return {
    addOccluder,
    removeOccluder,
    clearDynamic,
    update,
    isSphereOccluded,
    get occluderCount() { return occluders.length },
    get depthBuffer() { return depthBuf }
  }
}

// ---------------------------------------------------------------------------
// 6. LEVEL OF DETAIL (LOD + SHADOW-RADIUS CULLING WITH HYSTERESIS)
// ---------------------------------------------------------------------------

export function createLODManager({
  lod1Dist = 360,
  lod2Dist = 950,
  cullDist = 4200,
  shadowDist = 140,
  hysteresis = 18
} = {}) {
  const items = []

  function register({
    target = null,
    lod0 = null,
    lod1 = null,
    lod2 = null,
    center = null,
    radius = 10,
    map = 'all',
    distances = null
  }) {
    const root = target || lod0
    if (!root) return null
    let c = center ? new T.Vector3(center.x, center.y, center.z) : null
    if (!c) {
      root.updateMatrixWorld(true)
      _box.setFromObject(root)
      c = !_box.isEmpty() ? _box.getCenter(new T.Vector3()) : root.position.clone()
    }
    const shadowCasters = []
    root.traverse(o => {
      if (o.isMesh && o.castShadow) shadowCasters.push(o)
    })
    const entry = {
      target: root,
      lod0,
      lod1,
      lod2,
      center: c,
      radius,
      map,
      level: 0,
      shadowsOn: true,
      shadowCasters,
      d1: distances?.lod1 ?? lod1Dist,
      d2: distances?.lod2 ?? lod2Dist,
      dCull: distances?.cull ?? cullDist,
      dShadow: distances?.shadow ?? shadowDist
    }
    items.push(entry)
    return entry
  }

  function chooseLevel(current, dist, d1, d2, dCull) {
    // Hysteresis deadband prevents rapid LOD popping at threshold boundaries
    const h = hysteresis
    if (current === 0) {
      if (dist > dCull) return 3
      if (dist > d2 + h) return 2
      if (dist > d1 + h) return 1
      return 0
    }
    if (current === 1) {
      if (dist > dCull) return 3
      if (dist > d2 + h) return 2
      if (dist < d1 - h) return 0
      return 1
    }
    if (current === 2) {
      if (dist > dCull + h) return 3
      if (dist < d1 - h) return 0
      if (dist < d2 - h) return 1
      return 2
    }
    if (dist < d1 - h) return 0
    if (dist < d2 - h) return 1
    if (dist < dCull - h) return 2
    return 3
  }

  function update(camPos, activeMap = 'city') {
    let swaps = 0, shadowsCulled = 0
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (it.map !== 'all' && it.map !== activeMap) continue
      const dist = Math.max(0, it.center.distanceTo(camPos) - it.radius)
      const next = chooseLevel(it.level, dist, it.d1, it.d2, it.dCull)
      if (next !== it.level) {
        it.level = next
        swaps++
      }
      if (it.target?.userData?.forceHidden) continue
      if (it.lod0 || it.lod1 || it.lod2) {
        const has1 = !!it.lod1
        const has2 = !!it.lod2
        if (it.lod0) it.lod0.visible = it.level === 0 || (it.level === 1 && !has1) || (it.level === 2 && !has1 && !has2)
        if (it.lod1) it.lod1.visible = it.level === 1 || (it.level === 2 && !has2)
        if (it.lod2) it.lod2.visible = it.level === 2
      } else if (it.target && !it.target.userData?._managedByCuller) {
        it.target.visible = it.level < 3
      }

      const wantShadow = dist <= it.dShadow && it.level === 0
      if (wantShadow !== it.shadowsOn) {
        it.shadowsOn = wantShadow
        for (let s = 0; s < it.shadowCasters.length; s++) {
          it.shadowCasters[s].castShadow = wantShadow
        }
      }
      if (!wantShadow) shadowsCulled += it.shadowCasters.length
    }
    return { count: items.length, swaps, shadowsCulled }
  }

  return { register, update, get count() { return items.length } }
}

// ---------------------------------------------------------------------------
// 7. BILLBOARD IMPOSTORS (GPU-INSTANCED CYLINDRICAL SPRITES)
// ---------------------------------------------------------------------------

export function createImpostorTexture(kind = 'pine', size = 64) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1) // 0 bottom, 1 top
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1)
      const dx = Math.abs(u - 0.5) * 2
      const idx = (y * size + x) * 4

      if (kind === 'pine') {
        let r = 0, g = 0, b = 0, a = 0
        // Trunk
        if (v < 0.24 && dx < 0.11) {
          r = 74; g = 55; b = 42; a = 255
        } else if (v >= 0.18 && v <= 0.96) {
          // Layered triangular alpine boughs
          const tier = ((v - 0.18) * 3.4) % 1
          const coneWidth = (1 - (v - 0.18) / 0.82) * (0.62 + 0.38 * (1 - tier))
          if (dx <= coneWidth) {
            const shade = 0.72 + 0.28 * (1 - u)
            const snow = tier > 0.62 || v > 0.80 ? 0.68 : 0.0
            r = Math.round((42 * shade) * (1 - snow) + 220 * snow)
            g = Math.round((88 * shade) * (1 - snow) + 236 * snow)
            b = Math.round((74 * shade) * (1 - snow) + 248 * snow)
            a = 255
          }
        }
        data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = a
      } else {
        // Lit skyline skyscraper impostor
        const inBody = dx < 0.78 && v < 0.94
        const inSpire = dx < 0.08 && v >= 0.94
        if (!inBody && !inSpire) {
          data[idx + 3] = 0
          continue
        }
        if (inSpire) {
          data[idx] = 175; data[idx + 1] = 205; data[idx + 2] = 230; data[idx + 3] = 255
          continue
        }
        const sideShade = u < 0.5 ? 0.88 : 0.66
        const winX = ((x * 3) % 7) < 4
        const winY = ((y * 2) % 5) < 3
        const lit = winX && winY && v > 0.08 && v < 0.89 && (((x * 13 + y * 29) & 7) > 2)
        if (lit) {
          data[idx] = 178; data[idx + 1] = 216; data[idx + 2] = 242; data[idx + 3] = 255
        } else {
          data[idx] = Math.round(52 * sideShade)
          data[idx + 1] = Math.round(68 * sideShade)
          data[idx + 2] = Math.round(90 * sideShade)
          data[idx + 3] = 255
        }
      }
    }
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat)
  tex.colorSpace = T.SRGBColorSpace
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

export function createBillboardImpostorSystem({
  kind = 'pine',
  placements = [],
  width = 5.6,
  height = 10.6,
  fadeStart = 140,
  fadeEnd = 220,
  name = 'BillboardImpostors'
} = {}) {
  const count = placements.length
  if (!count) return null

  const geo = new T.PlaneGeometry(width, height, 1, 1)
  geo.translate(0, height * 0.5, 0)
  quantizeGeometry(geo, { quantizePosition: true, quantizeNormal: true, quantizeUv: true })

  const tex = createImpostorTexture(kind, 64)
  const mat = new T.ShaderMaterial({
    transparent: false,
    alphaTest: 0.45,
    side: T.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uFadeRange: { value: new T.Vector2(fadeStart, fadeEnd) },
      uTint: { value: new T.Color(0xffffff) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vDistAlpha;
      uniform vec2 uFadeRange;
      void main() {
        vUv = uv;
        vec4 worldOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float scaleX = length(vec3(instanceMatrix[0].xyz));
        float scaleY = length(vec3(instanceMatrix[1].xyz));
        // Cylindrical Y-axis billboard facing camera (zero CPU matrix updates per frame)
        vec3 toCam = cameraPosition - worldOrigin.xyz;
        float dist = length(toCam);
        vDistAlpha = smoothstep(uFadeRange.x, uFadeRange.y, dist);
        vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x + 1e-5));
        vec3 worldPos = worldOrigin.xyz + right * (position.x * scaleX) + vec3(0.0, position.y * scaleY, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vDistAlpha;
      void main() {
        if (vDistAlpha < 0.08) discard;
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.48) discard;
        gl_FragColor = vec4(c.rgb * uTint, 1.0);
      }
    `
  })

  const mesh = new T.InstancedMesh(geo, mat, count)
  mesh.name = name
  mesh.castShadow = false
  mesh.receiveShadow = false
  const dummy = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const p = placements[i]
    dummy.position.set(p.x, p.y, p.z)
    dummy.rotation.set(0, 0, 0)
    const sx = p.sx ?? p.scale ?? 1
    const sy = p.sy ?? p.scale ?? 1
    dummy.scale.set(sx, sy, 1)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  return { mesh, material: mat, texture: tex, count }
}

// ---------------------------------------------------------------------------
// 8. OBJECT POOLING
// ---------------------------------------------------------------------------

export function createObjectPool(factory, {
  reset = null,
  initialSize = 0,
  maxSize = 256
} = {}) {
  const free = []
  let created = 0
  let reused = 0
  let active = 0

  function makeOne() {
    created++
    return factory()
  }

  for (let i = 0; i < initialSize; i++) {
    free.push(makeOne())
  }

  function acquire() {
    let item
    if (free.length > 0) {
      item = free.pop()
      reused++
    } else {
      item = makeOne()
    }
    active++
    return item
  }

  function release(item) {
    if (!item) return
    if (reset) reset(item)
    active = Math.max(0, active - 1)
    if (free.length < maxSize) {
      free.push(item)
    }
  }

  function stats() {
    return { created, reused, active, available: free.length }
  }

  return { acquire, release, stats }
}

// ---------------------------------------------------------------------------
// 9. UNIFIED SCENE OPTIMIZER COORDINATOR
// ---------------------------------------------------------------------------

export function createSceneOptimizer(scene, {
  maxActivePointLights = 6,
  pointLightDistance = 135,
  lod1Dist = 360,
  lod2Dist = 950,
  cullDist = 4200,
  shadowDist = 140
} = {}) {
  const frustum = createFrustumCuller()
  const occlusion = createOcclusionCuller({ width: 32, height: 18, maxOccluders: 24 })
  const lod = createLODManager({ lod1Dist, lod2Dist, cullDist, shadowDist })
  const pointLights = createPointLightCuller(scene, { maxActive: maxActivePointLights, maxDistance: pointLightDistance })

  const cullTargets = []
  const stats = {
    frustumCulled: 0,
    occlusionCulled: 0,
    lodSwaps: 0,
    shadowsCulled: 0,
    activePointLights: 0,
    culledPointLights: 0,
    batchedDrawsSaved: 0,
    quantizedBytesSaved: 0,
    rasterizedOccluders: 0,
    impostorCount: 0
  }

  function registerCullTarget(object, { center = null, radius = null, map = 'city', allowOcclusion = true, maxDist = Infinity } = {}) {
    if (!object) return null
    let c = center ? new T.Vector3(center.x, center.y, center.z) : null
    let r = Number.isFinite(radius) ? radius : null
    if (!c || r == null) {
      object.updateMatrixWorld(true)
      _box.setFromObject(object)
      if (!_box.isEmpty()) {
        _box.getBoundingSphere(_sphere)
        c = c || _sphere.center.clone()
        r = r != null ? r : _sphere.radius
      } else {
        c = c || object.position.clone()
        r = r != null ? r : 18
      }
    }
    object.userData = object.userData || {}
    object.userData._managedByCuller = true
    const target = {
      object,
      center: c,
      radius: Math.max(2, r),
      map,
      allowOcclusion,
      maxDist: Number.isFinite(maxDist) ? maxDist : Infinity,
      occluded: false,
      distCulled: false
    }
    cullTargets.push(target)
    return target
  }

  function registerSkyscraperOccluders(lots, map = 'city') {
    if (!Array.isArray(lots)) return 0
    let added = 0
    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i]
      if (!lot) continue
      const baseBox = lot.layers?.[0]?.b
      if (Array.isArray(baseBox) && baseBox.length >= 6) {
        if (occlusion.addOccluder({
          id: lot.id ?? null,
          minX: baseBox[0], minY: baseBox[1], minZ: baseBox[2],
          maxX: baseBox[3], maxY: baseBox[4], maxZ: baseBox[5],
          map
        })) added++
        continue
      }
      const w = lot.w ?? lot.width ?? lot.sx ?? 0
      const d = lot.d ?? lot.depth ?? lot.sz ?? 0
      const h = lot.h ?? lot.height ?? lot.sy ?? (lot.floors ? lot.floors * 4 : 0)
      const cx = lot.x ?? lot.cx ?? 0
      const cz = lot.z ?? lot.cz ?? 0
      const baseY = lot.y ?? 0
      if (w >= 8 && d >= 8 && h >= 22) {
        if (occlusion.addOccluder({
          id: lot.id ?? null,
          minX: cx - w * 0.5, minY: baseY, minZ: cz - d * 0.5,
          maxX: cx + w * 0.5, maxY: baseY + h, maxZ: cz + d * 0.5,
          map
        })) added++
      }
    }
    return added
  }

  function optimizeStaticSubtree(group, opts = {}) {
    const res = batchStaticGroup(group, opts)
    stats.batchedDrawsSaved += res.savedDraws
    stats.quantizedBytesSaved += res.bytesSaved
    return res
  }

  let frameCounter = 0
  let lastMap = ''
  const lastCamPos = new T.Vector3(1e9, 0, 0)
  const lastCamQuat = new T.Quaternion()
  const lastHizPos = new T.Vector3(1e9, 0, 0)
  const lastHizQuat = new T.Quaternion()
  function update(camera, activeMap = 'city') {
    if (!camera) return stats
    frameCounter++

    const mapChanged = activeMap !== lastMap
    const camMoved = mapChanged ||
      camera.position.distanceToSquared(lastCamPos) > 0.36 ||
      Math.abs(camera.quaternion.dot(lastCamQuat)) < 0.9996

    if (camMoved || frameCounter <= 2) {
      lastMap = activeMap
      lastCamPos.copy(camera.position)
      lastCamQuat.copy(camera.quaternion)

      // 1. Update 6-plane frustum
      frustum.updateCamera(camera)

      // 2. Rasterize conservative Hi-Z skyscraper occlusion buffer at most every 3rd frame
      const bigMove = mapChanged ||
        camera.position.distanceToSquared(lastHizPos) > 16.0 ||
        Math.abs(camera.quaternion.dot(lastHizQuat)) < 0.9945
      const updateHiZ = mapChanged || bigMove || frameCounter <= 2 || (frameCounter % 3 === 0)
      if (updateHiZ) {
        lastHizPos.copy(camera.position)
        lastHizQuat.copy(camera.quaternion)
        stats.rasterizedOccluders = occlusion.update(camera, activeMap)
      }

      // 3. Combined Frustum + Distance + Persistent Hi-Z Occlusion culling pass
      let fCulled = 0
      let oCulled = 0
      for (let i = 0; i < cullTargets.length; i++) {
        const t = cullTargets[i]
        if (t.map !== 'all' && t.map !== activeMap) continue
        if (t.object.userData?.forceHidden) continue
        if (t.maxDist < Infinity) {
          const dist = Math.max(0, t.center.distanceTo(camera.position) - t.radius)
          t.distCulled = dist > t.maxDist
          if (t.distCulled) {
            t.object.visible = false
            fCulled++
            continue
          }
        } else {
          t.distCulled = false
        }
        const inFrustum = frustum.testSphere(t.center, t.radius)
        if (!inFrustum) {
          t.object.visible = false
          fCulled++
          continue
        }
        if (updateHiZ) {
          t.occluded = !!(t.allowOcclusion && stats.rasterizedOccluders > 0 && occlusion.isSphereOccluded(t.center, t.radius, camera))
        }
        if (t.occluded) {
          t.object.visible = false
          oCulled++
          continue
        }
        t.object.visible = true
      }
      stats.frustumCulled = fCulled
      stats.occlusionCulled = oCulled
    }

    // 4. LOD switching + shadow-radius culling (every 2nd frame for ultra-low CPU cost)
    if ((frameCounter & 1) === 0 || frameCounter <= 2) {
      const lodRes = lod.update(camera.position, activeMap)
      stats.lodSwaps = lodRes.swaps
      stats.shadowsCulled = lodRes.shadowsCulled
    }

    // 5. Distant PointLight culling (every 4th frame)
    if ((frameCounter & 3) === 0 || frameCounter <= 2) {
      const plRes = pointLights.update(camera.position)
      stats.activePointLights = plRes.active
      stats.culledPointLights = plRes.culled
    }

    return stats
  }

  return {
    frustum,
    occlusion,
    lod,
    pointLights,
    registerCullTarget,
    registerSkyscraperOccluders,
    optimizeStaticSubtree,
    update,
    getStats: () => ({ ...stats }),
    recordQuantizedBytes: n => { stats.quantizedBytesSaved += n || 0 },
    recordImpostors: n => { stats.impostorCount += n || 0 }
  }
}

import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {
  quantizeGeometry,
  bakeVertexLighting,
  createBakedLightmapTexture,
  createPointLightCuller,
  batchStaticGroup,
  createFrustumCuller,
  createOcclusionCuller,
  createLODManager,
  createBillboardImpostorSystem,
  createObjectPool,
  createSceneOptimizer
} from '../src/engine-opt.js'

test('quantizeGeometry compresses position, normal, uv and index while preserving bounds', () => {
  const geo = new T.BoxGeometry(4, 6, 4, 4, 4, 4)
  geo.computeBoundingSphere()
  const origRadius = geo.boundingSphere.radius
  const res = quantizeGeometry(geo)
  assert.ok(res.beforeBytes > res.afterBytes, 'quantized geometry must use fewer bytes')
  assert.ok(res.ratio < 0.65, `expected >35% VRAM reduction, got ratio ${res.ratio.toFixed(2)}`)
  assert.ok(geo.attributes.normal.array instanceof Int8Array, 'normals quantized to Int8')
  assert.equal(geo.attributes.normal.normalized, true)
  assert.ok(geo.attributes.uv.array instanceof Uint16Array, 'UVs quantized to Uint16')
  assert.equal(geo.attributes.uv.normalized, true)
  assert.ok(geo.attributes.position.array instanceof Uint16Array, 'positions quantized to Float16')
  assert.ok(Math.abs(geo.boundingSphere.radius - origRadius) < 0.01)
})

test('batchStaticGroup merges static meshes by material and preserves dynamic/skipped objects', () => {
  const root = new T.Group()
  const matA = new T.MeshStandardMaterial({ color: 0x334455 })
  const matB = new T.MeshStandardMaterial({ color: 0x8899aa })
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.BoxGeometry(2, 2, 2), matA)
    m.position.set(i * 4, 1, 0)
    root.add(m)
  }
  for (let i = 0; i < 4; i++) {
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 3, 6), matB)
    m.position.set(i * 4, 1.5, 6)
    root.add(m)
  }
  const dynamicMesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), matA)
  dynamicMesh.userData.dynamic = true
  root.add(dynamicMesh)

  const res = batchStaticGroup(root, { quantize: true, bakeLighting: true })
  assert.equal(res.beforeDraws, 10)
  assert.equal(res.afterDraws, 2)
  assert.equal(res.savedDraws, 8)
  assert.equal(res.batchedMeshes, 2)
  assert.ok(res.bytesSaved > 0)
  assert.equal(dynamicMesh.parent, root, 'dynamic mesh must not be batched')
})

test('bakeVertexLighting, baked lightmap, and PointLight culling work end to end', () => {
  const geo = new T.SphereGeometry(3, 12, 8)
  assert.equal(bakeVertexLighting(geo, { aoStrength: 0.35 }), true)
  assert.ok(geo.attributes.color.array instanceof Uint8Array)
  assert.equal(geo.attributes.color.normalized, true)

  const lightmap = createBakedLightmapTexture({ size: 32 })
  assert.equal(lightmap.channel, 0)
  assert.equal(lightmap.image.width, 32)

  const scene = new T.Scene()
  const lights = []
  for (let i = 0; i < 10; i++) {
    const l = new T.PointLight(0x55ccff, 2, 40)
    l.position.set(i * 30, 5, 0)
    scene.add(l)
    lights.push(l)
  }
  const culler = createPointLightCuller(scene, { maxActive: 3, maxDistance: 100 })
  const r = culler.update(new T.Vector3(0, 5, 0))
  assert.equal(r.total, 10)
  assert.equal(r.active, 3)
  assert.equal(r.culled, 7)
  assert.equal(lights[0].visible, true)
  assert.equal(lights[1].visible, true)
  assert.equal(lights[2].visible, true)
  assert.equal(lights[9].visible, false)
})

test('createFrustumCuller culls objects behind the camera and retains visible objects', () => {
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.5, 1000)
  cam.position.set(0, 10, 0)
  cam.lookAt(0, 10, -100)
  cam.updateMatrixWorld(true)

  const inFront = new T.Mesh(new T.BoxGeometry(5, 5, 5))
  inFront.position.set(0, 10, -60)
  const behind = new T.Mesh(new T.BoxGeometry(5, 5, 5))
  behind.position.set(0, 10, 80)

  const fc = createFrustumCuller()
  fc.register(inFront, { center: inFront.position, radius: 4, map: 'city' })
  fc.register(behind, { center: behind.position, radius: 4, map: 'city' })
  const res = fc.update(cam, 'city')
  assert.equal(res.tested, 2)
  assert.equal(res.visible, 1)
  assert.equal(res.culled, 1)
  assert.equal(inFront.visible, true)
  assert.equal(behind.visible, false)
})

test('createOcclusionCuller rasterizes skyscraper Hi-Z buffer and culls hidden objects behind wall', () => {
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.5, 1000)
  cam.position.set(0, 20, 100)
  cam.lookAt(0, 20, 0)
  cam.updateMatrixWorld(true)

  const occ = createOcclusionCuller({ width: 32, height: 18 })
  // Huge skyscraper wall directly between camera (z=100) and hidden target (z=-40)
  occ.addOccluder({ minX: -45, minY: 0, minZ: 20, maxX: 45, maxY: 120, maxZ: 45, map: 'city' })
  const rasterized = occ.update(cam, 'city')
  assert.equal(rasterized, 1)

  const hiddenTarget = new T.Vector3(0, 20, -40)
  const sideTarget = new T.Vector3(120, 20, -40)
  const frontTarget = new T.Vector3(0, 20, 65)

  assert.equal(occ.isSphereOccluded(hiddenTarget, 5, cam), true, 'object directly behind skyscraper must be occluded')
  assert.equal(occ.isSphereOccluded(sideTarget, 5, cam), false, 'object off to the side must remain visible')
  assert.equal(occ.isSphereOccluded(frontTarget, 5, cam), false, 'object in front of skyscraper must remain visible')
})

test('createLODManager swaps LODs with hysteresis and culls distant shadows', () => {
  const lod0 = new T.Group()
  const caster = new T.Mesh(new T.BoxGeometry(2, 2, 2))
  caster.castShadow = true
  lod0.add(caster)
  const lod1 = new T.Group()
  const lod2 = new T.Group()

  const mgr = createLODManager({ lod1Dist: 100, lod2Dist: 250, cullDist: 600, shadowDist: 80, hysteresis: 15 })
  mgr.register({ target: lod0, lod0, lod1, lod2, center: new T.Vector3(0, 0, 0), radius: 0, map: 'city' })

  // Near: LOD0 + shadows ON
  mgr.update(new T.Vector3(0, 0, 40), 'city')
  assert.equal(lod0.visible, true)
  assert.equal(lod1.visible, false)
  assert.equal(caster.castShadow, true)

  // Move just past 100m (inside hysteresis band 100..115): stays LOD0, shadow turns OFF (>80m)
  mgr.update(new T.Vector3(0, 0, 108), 'city')
  assert.equal(lod0.visible, true)
  assert.equal(caster.castShadow, false)

  // Move past 115m: switches to LOD1
  mgr.update(new T.Vector3(0, 0, 140), 'city')
  assert.equal(lod0.visible, false)
  assert.equal(lod1.visible, true)

  // Move past 265m: switches to LOD2
  mgr.update(new T.Vector3(0, 0, 300), 'city')
  assert.equal(lod1.visible, false)
  assert.equal(lod2.visible, true)
})

test('createBillboardImpostorSystem creates 1-draw-call instanced impostors for pine and tower', () => {
  const pines = createBillboardImpostorSystem({
    kind: 'pine',
    placements: [
      { x: 100, y: 0, z: 100, scale: 1 },
      { x: -120, y: 2, z: 80, scale: 1.2 }
    ]
  })
  assert.ok(pines.mesh.isInstancedMesh)
  assert.equal(pines.count, 2)
  assert.ok(pines.mesh.geometry.userData.quantized, 'impostor quad geometry is quantized')

  const towers = createBillboardImpostorSystem({
    kind: 'tower',
    placements: [{ x: 1400, y: 0, z: 0, sx: 1.5, sy: 2.0 }]
  })
  assert.equal(towers.count, 1)
  assert.ok(towers.material.vertexShader.includes('cameraPosition'))
})

test('createObjectPool reuses pre-warmed items with zero extra allocations', () => {
  let resetCalls = 0
  const pool = createObjectPool(() => ({ x: 0, active: false }), {
    initialSize: 4,
    maxSize: 8,
    reset: item => { item.x = 0; item.active = false; resetCalls++ }
  })
  const a = pool.acquire()
  const b = pool.acquire()
  a.x = 42
  pool.release(a)
  const c = pool.acquire()
  assert.equal(c, a, 'released item must be reused immediately')
  assert.equal(c.x, 0, 'reset hook must clear item state')
  assert.equal(resetCalls, 1)
  assert.equal(pool.stats().created, 4)
  assert.equal(pool.stats().reused, 3)
  pool.release(b)
  pool.release(c)
  assert.equal(pool.stats().active, 0)
})

test('createSceneOptimizer coordinates frustum, Hi-Z occlusion, LOD and PointLights in one update', () => {
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.5, 1000)
  cam.position.set(0, 20, 100)
  cam.lookAt(0, 20, 0)
  cam.updateMatrixWorld(true)

  const behindTarget = new T.Mesh(new T.BoxGeometry(6, 6, 6))
  behindTarget.position.set(0, 20, 200)
  const occludedTarget = new T.Mesh(new T.BoxGeometry(6, 6, 6))
  occludedTarget.position.set(0, 20, -40)
  scene.add(behindTarget, occludedTarget)

  const opt = createSceneOptimizer(scene)
  opt.registerSkyscraperOccluders([{ x: 0, z: 32, w: 90, d: 24, h: 120 }])
  opt.registerCullTarget(behindTarget, { center: behindTarget.position, radius: 5, map: 'city' })
  opt.registerCullTarget(occludedTarget, { center: occludedTarget.position, radius: 5, map: 'city' })

  const s = opt.update(cam, 'city')
  assert.equal(s.frustumCulled, 1)
  assert.equal(s.occlusionCulled, 1)
  assert.equal(behindTarget.visible, false)
  assert.equal(occludedTarget.visible, false)
})

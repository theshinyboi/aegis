import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createSceneOptimizer, createOcclusionCuller, createPointLightCuller } from '../src/engine-opt.js'
import { resolveModel51PrimaryWeaponMode } from '../src/avengers-combat.js'

test('registerSkyscraperOccluders registers podium bounds and floors*4 fallback', () => {
  const scene = new T.Scene()
  const opt = createSceneOptimizer(scene)
  const lots = [
    { id: 'tower_podium', x: 100, z: 200, w: 30, d: 30, floors: 20, layers: [{ b: [85, 0, 185, 115, 62, 215] }] },
    { id: 'tower_floors', x: -120, z: 80, w: 28, d: 28, floors: 18 },
    { id: 'tower_tiny', x: 0, z: 0, w: 10, d: 10, floors: 2 }
  ]
  const count = opt.registerSkyscraperOccluders(lots, 'city')
  assert.ok(count >= 2, `expected >= 2 skyscraper occluders, got ${count}`)
  assert.equal(opt.occlusion.occluderCount, count)
  assert.equal(opt.occlusion.removeOccluder('tower_podium'), true)
  assert.equal(opt.occlusion.occluderCount, count - 1)
})

test('createOcclusionCuller removes and restores occluders safely', () => {
  const occluder = createOcclusionCuller()
  occluder.addOccluder({ id: 'b1', minX: -20, maxX: 20, minY: 0, maxY: 60, minZ: -50, maxZ: -30, map: 'city' })
  assert.equal(occluder.occluderCount, 1)
  assert.equal(occluder.removeOccluder('missing'), false)
  assert.equal(occluder.removeOccluder('b1'), true)
  assert.equal(occluder.occluderCount, 0)
  occluder.addOccluder({ id: 'b1', minX: -20, maxX: 20, minY: 0, maxY: 60, minZ: -50, maxZ: -30, map: 'city' })
  assert.equal(occluder.occluderCount, 1)
})

test('resolveModel51PrimaryWeaponMode respects balanced vs weapons/thrusters modes', () => {
  assert.equal(resolveModel51PrimaryWeaponMode({ isModel51: true, model51Mode: 'assault', powerMode: 'balanced' }).useStandardRepulsor, true)
  assert.equal(resolveModel51PrimaryWeaponMode({ isModel51: true, model51Mode: 'assault', powerMode: 'weapons' }).useStandardRepulsor, false)
  assert.equal(resolveModel51PrimaryWeaponMode({ isModel51: false, model51Mode: 'assault', powerMode: 'weapons' }).useStandardRepulsor, true)
})

test('createPointLightCuller culls via intensity only and skips dynamic 0-intensity FX lights', () => {
  const scene = new T.Scene()
  const near = new T.PointLight(0xffffff, 2.5, 50)
  near.position.set(0, 5, 0)
  const far = new T.PointLight(0xffffff, 3.0, 50)
  far.position.set(500, 5, 0)
  const dynamicFx = new T.PointLight(0xffffff, 0, 30)
  dynamicFx.position.set(0, 2, 0)
  const optedIn = new T.PointLight(0xffffff, 0, 30)
  optedIn.userData.cullable = true
  optedIn.position.set(1, 2, 0)
  scene.add(near, far, dynamicFx, optedIn)
  scene.updateMatrixWorld(true)

  const culler = createPointLightCuller(scene, { maxActive: 1, maxDistance: 100 })
  culler.scan()
  assert.equal(culler.count, 3)

  const s1 = culler.update(new T.Vector3(0, 5, 0))
  assert.equal(s1.active, 1)
  assert.equal(s1.culled, 2)
  assert.equal(near.visible, true)
  assert.equal(near.intensity, 2.5)
  assert.equal(far.visible, true)
  assert.equal(far.intensity, 0)
  assert.equal(dynamicFx.visible, true)
  assert.equal(dynamicFx.intensity, 0)
  assert.equal(optedIn.visible, true)

  // Dynamic FX light stays untouched even if activated later
  dynamicFx.intensity = 4.2
  const s2 = culler.update(new T.Vector3(500, 5, 0))
  assert.equal(s2.active, 1)
  assert.equal(far.visible, true)
  assert.equal(far.intensity, 3.0)
  assert.equal(near.visible, true)
  assert.equal(near.intensity, 0)
  assert.equal(dynamicFx.intensity, 4.2)
  assert.equal(dynamicFx.visible, true)
})

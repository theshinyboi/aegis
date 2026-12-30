import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Box3 } from 'three'
import { buildStreetHumanParts, createTonyHumanRig } from '../src/human-models.js'
import { TONY_OUTFITS } from '../src/stark-outfits.js'
import { createTonyNpc } from '../src/hall.js'

const REQUIRED_KEYS = new Set([
  'coat', 'sleeve', 'thigh', 'calf', 'shoe', 'hand', 'proxy', 'face', 'hair', 'wardrobe'
])

test('buildStreetHumanParts produces valid UV-mapped geometries aligned with people21.glb envelopes', () => {
  const parts = buildStreetHumanParts()
  assert.ok(parts.length >= 20, `expected rich GTA 3 street part set, got ${parts.length}`)

  const seenKeys = new Set()
  const hairMasks = new Set()
  const wardrobeMasks = new Set()
  const validDyes = new Set(['A', 'B', 'C', 'D', 'E', 'F'])

  for (const part of parts) {
    const [collection, key, ruleRaw] = part.name.split('__')
    assert.equal(collection, 'street', part.name)
    seenKeys.add(key)
    const rule = Number(ruleRaw || 0)
    assert.ok(Number.isFinite(rule) && rule >= 0 && rule <= 256, `invalid rule on ${part.name}: ${rule}`)
    if (key === 'hair') hairMasks.add(rule)
    if (key === 'wardrobe') wardrobeMasks.add(rule)
    assert.ok(validDyes.has(part.material[0]), `invalid dye channel on ${part.name}: ${part.material}`)

    const g = part.geometry
    const pos = g.attributes.position
    const norm = g.attributes.normal
    const uv = g.attributes.uv
    assert.ok(pos && norm && uv && g.index, `missing attributes on ${part.name}`)
    assert.equal(norm.count, pos.count, `normal count mismatch on ${part.name}`)
    assert.equal(uv.count, pos.count, `uv count mismatch on ${part.name}`)
    assert.ok(g.index.count > 0 && g.index.count % 3 === 0, `invalid triangle index on ${part.name}`)
    assert.ok(pos.array.every(Number.isFinite), `non-finite positions in ${part.name}`)
    assert.ok(norm.array.every(Number.isFinite), `non-finite normals in ${part.name}`)
    assert.ok(uv.array.every(Number.isFinite), `non-finite uvs in ${part.name}`)
    assert.ok(g.index.array.every(i => i >= 0 && i < pos.count), `out-of-bounds index in ${part.name}`)
  }

  for (const k of REQUIRED_KEYS) {
    assert.ok(seenKeys.has(k), `missing required street key: ${k}`)
  }
  for (const bit of [1, 2, 4, 8, 16, 32, 64, 128]) {
    assert.ok([...hairMasks].some(m => (m & bit) !== 0), `hair style bit ${bit} uncovered`)
    assert.ok([...wardrobeMasks].some(m => (m & bit) !== 0), `wardrobe style bit ${bit} uncovered`)
  }
  assert.ok(hairMasks.has(256), 'glasses bitmask 256 must be present')

  // Check coat and face alignment bounds match people21.glb expectations
  const coatBox = new Box3()
  for (const p of parts.filter(x => x.name === 'street__coat')) {
    p.geometry.computeBoundingBox()
    coatBox.union(p.geometry.boundingBox)
  }
  assert.ok(coatBox.min.y >= -0.10 && coatBox.min.y <= -0.05)
  assert.ok(coatBox.max.y >= 0.56 && coatBox.max.y <= 0.62)
  assert.ok(coatBox.max.x <= 0.23 && coatBox.min.x >= -0.23)
})

test('createTonyHumanRig and createTonyNpc pose cleanly across all 7 outfits in headless Node', () => {
  const scene = new Scene()
  const rig = createTonyHumanRig(scene)
  assert.ok(rig.root && rig.torso && rig.head)
  assert.equal(rig.legs.length, 2)
  assert.equal(rig.arms.length, 2)

  const npcScene = new Scene()
  const tony = createTonyNpc(npcScene, 'stark_executive')
  assert.equal(tony.fitted, true)

  for (const outfit of TONY_OUTFITS) {
    tony.setOutfit(outfit.id)
    assert.equal(tony.outfit.id, outfit.id)
    for (const poseArgs of [
      { phase: 0, weight: 0, run: 0, time: 0.4, bodyYaw: Math.PI, lookYaw: 0.2, lookPitch: -0.1, callArm: 0 },
      { phase: 0.35, weight: 1, run: 0.9, time: 1.2, bodyYaw: 0.5, lookYaw: -0.3, lookPitch: 0.1, callArm: 1 }
    ]) {
      tony.pose(poseArgs)
      tony.group.traverse(obj => {
        if (obj.matrix?.elements) {
          assert.ok(obj.matrix.elements.every(Number.isFinite), `NaN matrix in ${outfit.id} (${obj.name})`)
        }
      })
    }
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import {
  AEGIS_HUMANOID_BONES,
  TONY_CLAUDE_META,
  GTA_NPC_CATALOG,
  WALK_REF_SPEED,
  RUN_REF_SPEED,
  NPC_CROSSFADE_SEC,
  HIP_BASELINE_Y,
  computeWalkTimeScale,
  computeRunTimeScale,
  computeHipDeltaPosition,
  pickNpcArchetype,
  resolveTonyClipState,
  preserveRootScale,
  unpackCharacterPack,
  ensureCharacterPackLoaded
} from '../src/aegis-character-pack.js'

function parseGlbJson(filePath) {
  const buf = readFileSync(filePath)
  assert.equal(buf.toString('utf8', 0, 4), 'glTF', `${filePath} must have glTF magic`)
  assert.equal(buf.readUInt32LE(4), 2, `${filePath} must be glTF 2.0`)
  const jsonLen = buf.readUInt32LE(12)
  const chunkType = buf.readUInt32LE(16)
  assert.equal(chunkType, 0x4e4f534a, `${filePath} chunk 0 must be JSON`)
  return { buf, json: JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) }
}

test('all 12 character & NPC GLBs exist in models/glb/, match models/manifest.json, and expose the 13-bone AEGIS rig', () => {
  const manifest = JSON.parse(readFileSync('models/manifest.json', 'utf8'))
  const allEntries = [
    { id: TONY_CLAUDE_META.id, relPath: 'models/glb/aegis_tony_claude.glb', expectedClips: TONY_CLAUDE_META.clips },
    ...GTA_NPC_CATALOG.map(m => ({
      id: m.id,
      relPath: `models/glb/aegis_${m.id}.glb`,
      expectedClips: ['walk', 'run']
    }))
  ]

  assert.equal(allEntries.length, 12, 'Expected 1 Tony Stark + 11 GTA III NPC GLBs')

  for (const entry of allEntries) {
    assert.ok(existsSync(entry.relPath), `Missing GLB asset: ${entry.relPath}`)
    assert.ok(manifest[entry.relPath], `Missing manifest entry for ${entry.relPath}`)

    const { buf, json } = parseGlbJson(entry.relPath)
    const sha256 = createHash('sha256').update(buf).digest('hex')
    assert.equal(buf.length, manifest[entry.relPath].bytes, `Byte size mismatch for ${entry.relPath}`)
    assert.equal(sha256, manifest[entry.relPath].sha256, `SHA-256 mismatch for ${entry.relPath}`)

    const nodeNames = new Set((json.nodes || []).map(n => n.name))
    for (const bone of AEGIS_HUMANOID_BONES) {
      assert.ok(nodeNames.has(bone), `${entry.relPath} missing required bone "${bone}"`)
    }

    const animNames = new Set((json.animations || []).map(a => a.name))
    for (const clip of entry.expectedClips) {
      assert.ok(animNames.has(clip), `${entry.relPath} missing baked animation clip "${clip}"`)
    }
  }
})

test('aegis_tony_claude.glb preserves Mark 50 Arc Reactor emissive texture and native hipRestPos', () => {
  const { json } = parseGlbJson('models/glb/aegis_tony_claude.glb')
  const hasEmissive = (json.materials || []).some(m => m.emissiveTexture != null)
  assert.ok(hasEmissive, 'Tony Stark GLB must include emissiveTexture for Mark 50 Arc Reactor')

  const hipNode = (json.nodes || []).find(n => n.name === 'hip')
  assert.ok(hipNode && Array.isArray(hipNode.translation), 'Tony hip node must define native translation')
  assert.ok(
    Math.abs(hipNode.translation[1] - TONY_CLAUDE_META.hipRestPos[1]) < 0.01,
    `Expected hipRestPos.y near ${TONY_CLAUDE_META.hipRestPos[1]}, got ${hipNode.translation[1]}`
  )
})

test('walk and run timeScale helpers match AEGIS_INTEGRATION_GUIDE reference speeds without foot skating', () => {
  assert.equal(WALK_REF_SPEED, 1.42)
  assert.equal(RUN_REF_SPEED, 4.8)
  assert.equal(NPC_CROSSFADE_SEC, 0.20)

  assert.equal(computeWalkTimeScale(0), 0)
  assert.equal(computeWalkTimeScale(0.05), 0)
  assert.ok(Math.abs(computeWalkTimeScale(1.42) - 1) < 1e-6)
  assert.equal(computeWalkTimeScale(0.2), 0.3)
  assert.equal(computeWalkTimeScale(12), 2.8)

  assert.equal(computeRunTimeScale(0), 0)
  assert.ok(Math.abs(computeRunTimeScale(4.8) - 1) < 1e-6)
  assert.equal(computeRunTimeScale(1.0), 0.45)
  assert.equal(computeRunTimeScale(20), 2.6)
})

test('computeHipDeltaPosition preserves native hipRestPos instead of hardcoding 0.90 m', () => {
  const [x0, y0, z0] = computeHipDeltaPosition(TONY_CLAUDE_META.hipRestPos, 0, HIP_BASELINE_Y)
  assert.ok(Math.abs(x0 - TONY_CLAUDE_META.hipRestPos[0]) < 1e-6)
  assert.ok(Math.abs(y0 - TONY_CLAUDE_META.hipRestPos[1]) < 1e-6)
  assert.ok(Math.abs(z0 - TONY_CLAUDE_META.hipRestPos[2]) < 1e-6)

  const [, yCrouch] = computeHipDeltaPosition(TONY_CLAUDE_META.hipRestPos, 0, 0.75)
  assert.ok(Math.abs(yCrouch - (TONY_CLAUDE_META.hipRestPos[1] - 0.15)) < 1e-6)

  const v = new THREE.Vector3(0.01, 0.97, -0.02)
  const [vx, vy, vz] = computeHipDeltaPosition(v, 0.04, 0.95, 0.90)
  assert.ok(Math.abs(vx - 0.05) < 1e-6)
  assert.ok(Math.abs(vy - 1.02) < 1e-6)
  assert.ok(Math.abs(vz - (-0.02)) < 1e-6)
})

test('pickNpcArchetype deterministically covers all 11 GTA III NPCs and role subsets', () => {
  const seenAll = new Set()
  for (let i = 0; i < 11; i++) {
    seenAll.add(pickNpcArchetype(i, 'all').id)
  }
  assert.equal(seenAll.size, 11, 'All 11 GTA III NPC archetypes must be reachable')

  const gangIds = new Set()
  for (let i = 0; i < 20; i++) {
    const pick = pickNpcArchetype(i, 'gang')
    assert.ok(pick.tags.includes('gang'), `${pick.id} must have gang tag`)
    gangIds.add(pick.id)
  }
  assert.ok(gangIds.size >= 5, 'Gang pool must include multiple GTA III archetypes')

  const crewIds = new Set()
  for (let i = 0; i < 20; i++) {
    const pick = pickNpcArchetype(i, 'crew')
    assert.ok(pick.tags.includes('crew'), `${pick.id} must have crew tag`)
    crewIds.add(pick.id)
  }
  assert.ok(crewIds.size >= 4, 'Crew pool must include multiple GTA III archetypes')
})

test('resolveTonyClipState maps idle, walk, run, jump, fall, calling, and emotes cleanly', () => {
  assert.deepEqual(resolveTonyClipState({ weight: 0 }), { clip: 'idle', timeScale: 1, loop: true })

  const walk = resolveTonyClipState({ weight: 0.8, run: 0, speed: 1.42 })
  assert.equal(walk.clip, 'walk')
  assert.equal(walk.loop, true)
  assert.ok(Math.abs(walk.timeScale - 1) < 1e-6)

  const run = resolveTonyClipState({ weight: 1, run: 1, speed: 4.8 })
  assert.equal(run.clip, 'run')
  assert.equal(run.loop, true)
  assert.ok(Math.abs(run.timeScale - 1) < 1e-6)

  assert.equal(resolveTonyClipState({ airborne: true, jumping: true, vy: 3 }).clip, 'jump')
  assert.equal(resolveTonyClipState({ airborne: true, jumping: false, vy: -2 }).clip, 'fall')
  assert.equal(resolveTonyClipState({ calling: true }).clip, 'check_wrist')
  assert.deepEqual(resolveTonyClipState({ emote: 'wave' }), { clip: 'wave', timeScale: 1, loop: false })
  assert.deepEqual(resolveTonyClipState({ emote: 'look_around' }), { clip: 'look_around', timeScale: 1, loop: false })
})

test('preserveRootScale multiplies baked NPC stature scale rather than overwriting it', () => {
  const base = new THREE.Vector3(0.9558, 0.9558, 0.9558)
  const target = new THREE.Vector3(1, 1, 1)
  preserveRootScale(target, base, 1.04)
  assert.ok(Math.abs(target.x - 0.9558 * 1.04) < 1e-6)
  assert.ok(Math.abs(target.y - 0.9558 * 1.04) < 1e-6)
  assert.ok(Math.abs(target.z - 0.9558 * 1.04) < 1e-6)
})

test('unpackCharacterPack round-trips 4-byte-aligned GLB buffers cleanly', () => {
  const payloadA = new Uint8Array([1, 2, 3, 4, 5])
  const payloadB = new Uint8Array([9, 8, 7, 6])
  const padA = (4 - (payloadA.length % 4)) % 4
  const padB = (4 - (payloadB.length % 4)) % 4
  const headerJson = new TextEncoder().encode(JSON.stringify([
    ['tony_claude', payloadA.length, padA],
    ['gta_navy_suit', payloadB.length, padB]
  ]))
  const headerPad = (4 - (headerJson.length % 4)) % 4
  const total = 4 + headerJson.length + headerPad + payloadA.length + padA + payloadB.length + padB
  const out = new Uint8Array(total)
  new DataView(out.buffer).setUint32(0, headerJson.length + headerPad, true)
  out.set(headerJson, 4)
  out.fill(0x20, 4 + headerJson.length, 4 + headerJson.length + headerPad)
  let off = 4 + headerJson.length + headerPad
  out.set(payloadA, off)
  off += payloadA.length + padA
  out.set(payloadB, off)

  const unpacked = unpackCharacterPack(out.buffer)
  assert.equal(unpacked.size, 2)
  assert.deepEqual(Array.from(new Uint8Array(unpacked.get('tony_claude'))), [1, 2, 3, 4, 5])
  assert.deepEqual(Array.from(new Uint8Array(unpacked.get('gta_navy_suit'))), [9, 8, 7, 6])
})

test('ensureCharacterPackLoaded is a safe no-op in headless Node without DOM', async () => {
  const ok = await ensureCharacterPackLoaded()
  assert.equal(ok, false)
})

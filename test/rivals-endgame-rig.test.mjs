import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, Matrix4, Quaternion, Vector3, Scene } from 'three'
import {
  RIVALS_BONE_MAP,
  RIVALS_FOREARM_TWIST_MAP,
  RIVALS_PBR_PRESET,
  buildAegisRestQuat,
  classifyRivalsMesh,
  computeFloatingGunMotion,
  computeRetargetLocalQuat,
  computeRivalsWeaponVisibility,
  extractAxialTwistAngle,
  transformWrapperOffsetToParentLocal
} from '../src/rivals-endgame-rig.js'
import { suits, finishes } from '../src/suits.js'
import { createHero } from '../src/hero.js'
import { buildSkillList } from '../src/skill-wheel.js'
import { MAX_FLIGHT_SPEED, stepFlightVelocity } from '../src/flight-feel.js'
import { createWorkshopNpcs } from '../src/workshop-npcs.js'
import { findSegmentHostileHit, createRivalsSystem } from '../src/rivals.js'

test('Mark 86 is registered at index 36 with Marvel Rivals gameplay kit, ~400 km/h cap, and Skill Wheel excluded', () => {
  assert.equal(suits.length, 37)
  assert.equal(finishes.length, 37)
  assert.ok(!suits.some(s => s.title === 'Mark 42'), 'Mark 42 must be removed')
  assert.ok(!suits.some(s => s.title === 'Mark 40 Shotgun'), 'Mark 40 Shotgun must be removed')
  const kit = suits[36]
  assert.equal(kit.title, 'Mark 86')
  assert.equal(kit.rivals, true)
  assert.equal(kit.rivalsOnly, true)
  assert.equal(kit.rivalsEndgameModel, true)
  assert.equal(kit.highAltitude, true)
  assert.ok(kit.boost >= 100 && kit.boost <= MAX_FLIGHT_SPEED, 'Mark 86 boost stays grounded around ~400 km/h')
  assert.equal(buildSkillList(kit, { hulkbuster: false, inPatrol: true }).length, 0, 'Skill Wheel must be excluded for Mark 86')
  assert.equal(buildSkillList(suits[35], { hulkbuster: false, inPatrol: true }).length, 0, 'Skill Wheel must be excluded for Model 51')
  // Every other armor MUST keep the Skill Wheel enabled
  for (let i = 0; i < suits.length; i++) {
    if (i === 35 || i === 36) continue
    assert.ok(!suits[i].rivalsEndgameModel, `${suits[i].title} must not use the Endgame GLB bottom bar`)
    assert.ok(buildSkillList(suits[i], { hulkbuster: false, inPatrol: true }).length > 0, `${suits[i].title} must use the Skill Wheel`)
  }
})

test('Flight velocity physics never exceed ~400 km/h ceiling even during power-dive slingshot', () => {
  const vel = new Vector3(0, -140, -140)
  const dest = new Vector3(0, -50, -135)
  const out = stepFlightVelocity(vel, dest, {
    dt: 0.1,
    burning: true,
    boostCap: 111,
    pitch: -0.6,
    heading: new Vector3(0, -0.5, -0.866),
    diveEnergy: 1.0,
    maxSpeed: MAX_FLIGHT_SPEED
  })
  assert.ok(out.length() <= MAX_FLIGHT_SPEED + 1e-4, 'flight speed must stay capped at ~400 km/h')
})

test('Sky workshop props (Pepper, piano, holo table) are removed', () => {
  const npc = createWorkshopNpcs(new Scene())
  assert.equal(npc.root.children.length, 0)
  assert.equal(npc.getTargets().length, 0)
})

test('Hand rest orientation applies ±90 deg wrist yaw compensation and forearm twist extraction is accurate', () => {
  const handL = RIVALS_BONE_MAP.find(e => e.bone === 'hand_l_014')
  const handR = RIVALS_BONE_MAP.find(e => e.bone === 'hand_r_072')
  assert.equal(handL.aegisWristYaw, -Math.PI / 2)
  assert.equal(handR.aegisWristYaw, Math.PI / 2)
  assert.equal(RIVALS_FOREARM_TWIST_MAP.length, 2)
  assert.equal(RIVALS_FOREARM_TWIST_MAP.reduce((n, g) => n + g.twists.length, 0), 6)

  const qBase = buildAegisRestQuat(handL.aegisRest, 0)
  const qComp = buildAegisRestQuat(handL.aegisRest, handL.aegisWristYaw)
  assert.ok(qBase.angleTo(qComp) > 1.4, 'wrist yaw offset rotates hand rest frame by ~90 deg')

  const axis = new Vector3(0, 1, 0)
  const twistQ = new Quaternion().setFromAxisAngle(axis, 0.85)
  const extracted = extractAxialTwistAngle(twistQ, axis)
  assert.ok(Math.abs(extracted - 0.85) < 1e-4, 'axial twist extraction recovers exact forearm roll angle')
})

test('computeRetargetLocalQuat preserves exact bind pose at neutral AEGIS rest rotation', () => {
  const aegisRest = new Quaternion().setFromEuler(new Euler(0.06, 0, -0.26))
  const parentCur = new Quaternion().setFromEuler(new Euler(0.42, -1.15, 0.78))
  const glbRestLocal = new Quaternion().setFromEuler(new Euler(-0.31, 0.88, -0.52))
  const glbRestRoot = parentCur.clone().multiply(glbRestLocal).normalize()

  const out = computeRetargetLocalQuat(aegisRest, aegisRest, glbRestRoot, parentCur, new Quaternion(), 1)
  assert.ok(Math.abs(out.dot(glbRestLocal)) > 0.999999, 'neutral pose must yield identical local bone quaternion')
})

test('computeRetargetLocalQuat maps 90 deg world pitch cleanly across twisted UE5 axes', () => {
  const aegisRest = new Quaternion()
  const aegisPitch90 = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0))
  const parentCur = new Quaternion().setFromEuler(new Euler(0.5, 1.2, -0.7))
  const glbRestRoot = new Quaternion().setFromEuler(new Euler(-0.8, 0.3, 1.1))

  const localQ = computeRetargetLocalQuat(aegisPitch90, aegisRest, glbRestRoot, parentCur, new Quaternion(), 1)
  const resultingWorldQ = parentCur.clone().multiply(localQ).normalize()

  const testVec = new Vector3(0, -1, 0)
  const bindDir = testVec.clone().applyQuaternion(glbRestRoot)
  const expectedDir = bindDir.clone().applyQuaternion(aegisPitch90)
  const actualDir = testVec.clone().applyQuaternion(resultingWorldQ)
  assert.ok(actualDir.distanceTo(expectedDir) < 1e-5, 'world vector must rotate by exact AEGIS delta')
})

test('spine distribution weights increase monotonically from spine_01 to spine_05', () => {
  const spineEntries = RIVALS_BONE_MAP.filter(e => e.joint === 'spine')
  assert.equal(spineEntries.length, 5)
  for (let i = 1; i < spineEntries.length; i++) {
    assert.ok(spineEntries[i].weight > spineEntries[i - 1].weight)
  }
  assert.equal(spineEntries.at(-1).weight, 1.0)
})

test('classifyRivalsMesh and computeRivalsWeaponVisibility control Endgame hardware layers', () => {
  assert.equal(classifyRivalsMesh('Ironman_MI_1034800_Head_0'), 'armor')
  assert.equal(classifyRivalsMesh('Object_382', 'MI_1034800_Head'), 'armor')
  assert.equal(classifyRivalsMesh('Beam Emitter_MI_1034800_EnergyBeamEmitter_0'), 'beamEmitter')
  assert.equal(classifyRivalsMesh('Object_389', 'MI_1034800_EnergyBeamEmitter'), 'beamEmitter')
  assert.equal(classifyRivalsMesh('Floating Gun_MI_1034800_FloatingGun_Weapon_02_0'), 'floatingGuns')
  assert.equal(classifyRivalsMesh('Object_391', 'MI_1034800_FloatingGun_Weapon_02'), 'floatingGuns')
  assert.equal(classifyRivalsMesh('Gauntlets_MI_1034800_Equip_02_0'), 'armor')
  assert.equal(classifyRivalsMesh('Object_393', 'MI_1034800_Equip_02'), 'armor')
  assert.equal(classifyRivalsMesh('Object_394', 'MI_1034800_Equip_01'), 'armor')

  const showcase = computeRivalsWeaponVisibility({ overdrivePose: 1, unibeamActive: true, showcase: true })
  assert.equal(showcase.beamEmitter, false)
  assert.equal(showcase.floatingGuns, false)
  assert.equal(showcase.emissiveIntensity, RIVALS_PBR_PRESET.baseEmissive)

  const overdrive = computeRivalsWeaponVisibility({ overdrivePose: 1, unibeamActive: true, showcase: false })
  assert.equal(overdrive.beamEmitter, true)
  assert.equal(overdrive.floatingGuns, true)
  assert.ok(overdrive.emissiveIntensity >= RIVALS_PBR_PRESET.overdriveEmissive - 0.01)

  const ult = computeRivalsWeaponVisibility({ ultWindup: 0.4, showcase: false })
  assert.equal(ult.beamEmitter, true)
  assert.equal(ult.floatingGuns, true)
  assert.ok(ult.emissiveIntensity >= RIVALS_PBR_PRESET.ultEmissive)
})

test('computeFloatingGunMotion flares outward and recoils during missiles/overdrive', () => {
  const idle = computeFloatingGunMotion({ time: 1, overdrivePose: 0, missilePose: 0, side: 1 })
  assert.equal(idle.x, 0)
  assert.equal(idle.z, 0)
  const active = computeFloatingGunMotion({ time: 1, overdrivePose: 1, missilePose: 1, side: 1 })
  assert.ok(active.x > 0.05)
  assert.ok(active.z < -0.04)

  // Verify spine_04_09 rotated UE5 axes (X=up, Y=back, Z=right) transform back to exact wrapper displacement
  const spineMat = new Quaternion().setFromRotationMatrix(
    new Matrix4().set(
      0, 0, -1, 0,
      1, 0,  0, 0,
      0, -1, 0, 0,
      0, 0,  0, 1
    )
  )
  const local = transformWrapperOffsetToParentLocal({ x: 0.07, y: 0.03, z: -0.095 }, spineMat, new Vector3())
  const roundtrip = local.clone().applyQuaternion(spineMat)
  assert.ok(Math.abs(roundtrip.x - 0.07) < 1e-5)
  assert.ok(Math.abs(roundtrip.y - 0.03) < 1e-5)
  assert.ok(Math.abs(roundtrip.z + 0.095) < 1e-5)
})

test('createHero equips Mark 86 cleanly in Node without DOM/fetch errors', () => {
  const hero = createHero(new Scene())
  hero.setSuit(36)
  hero.update(1 / 60, { time: 0.5, suit: 36, showcase: false, fly: 1, rivalsOverdrive: 1, rivalsUnibeam: 1 })
  assert.ok(hero.rivalsEndgame)
  assert.equal(hero.root.getObjectByName('Mark 86 GLB') != null, true)
})

test('findSegmentHostileHit catches patrol enemies and bosses along repulsor flight segments', () => {
  const foes = [
    { pos: [0, 10, -15], radius: 1.1 },
    { pos: [4, 10, -40], radius: 2.5, isBoss: true }
  ]
  const hit = findSegmentHostileHit(new Vector3(0, 11.05, -10), new Vector3(0, 11.05, -20), foes, 0.45)
  assert.ok(hit, 'repulsor segment must hit patrol enemy directly in front')
  assert.equal(hit.enemy, true)
  assert.equal(hit.target, foes[0])
  assert.ok(hit.distance < 5.1)

  const miss = findSegmentHostileHit(new Vector3(12, 11, -10), new Vector3(12, 11, -20), foes, 0.45)
  assert.equal(miss, null)
})

test('Mark 86 Unibeam invokes damageBuilding on wall hits and Repulsor damages hostiles on direct hit', () => {
  const buildingHits = []
  const enemyHits = []
  const foe = { pos: [0, 9.0, -12], radius: 1.3 }
  const rivals = createRivalsSystem({
    scene: new Scene(),
    hero: null,
    trace: (o, d, max) => {
      if (max <= 30 && d.z < -0.5) {
        return { distance: 18, point: o.clone().addScaledVector(d, 18), normal: new Vector3(0, 0, 1), building: true, id: 7 }
      }
      return null
    },
    damageArea: (pt, r, dmg, _dir, kind) => {
      enemyHits.push({ pt, r, dmg, kind })
      return 1
    },
    damageBuilding: (pt, r, dir, hit) => {
      buildingHits.push({ pt, r, dir, hit })
      return 4
    },
    getHostiles: () => [foe]
  })
  const baseArgs = {
    dt: 0.1,
    active: true,
    pos: new Vector3(0, 9, 0),
    vel: new Vector3(),
    eyePos: new Vector3(0, 10.2, 0),
    camPos: new Vector3(0, 10.2, 0),
    camDir: new Vector3(0, 0, -1),
    heading: new Vector3(0, 0, -1),
    lateral: new Vector3(1, 0, 0),
    lmb: false,
    rmb: true,
    unibeamKey: false,
    hyperActive: false
  }
  rivals.update(baseArgs)
  assert.ok(buildingHits.length >= 1, 'Unibeam must invoke damageBuilding when hitting a building')
  assert.equal(buildingHits[0].hit.building, true)
  assert.ok(buildingHits[0].r >= 4.0)

  enemyHits.length = 0
  rivals.update({ ...baseArgs, lmb: true, rmb: false })
  for (let i = 0; i < 6; i++) {
    rivals.update({ ...baseArgs, lmb: false, rmb: false })
  }
  assert.ok(enemyHits.some(h => h.kind === 'pulse' && h.dmg >= 80), 'Repulsor must hit enemy directly and deal full pulse damage')
})

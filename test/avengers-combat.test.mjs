import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SHORT_MELEE_DASH_MAX_RANGE,
  SHORT_MELEE_DASH_MIN_RANGE,
  MELEE_MOVE_SPECS,
  resolveMouseCombatIntent,
  pickNextMeleeMove,
  resolveMeleeDashTarget,
  computeOverShoulderAimFraming
} from '../src/avengers-combat.js'
import { computeRivalsIronManCamera } from '../src/flight-camera.js'

test('RMB alone aims without firing repulsors or triggering melee', () => {
  const intent = resolveMouseCombatIntent({
    lmb: false,
    rmb: true,
    lmbJustPressed: false,
    canFire: true,
    canMelee: true
  })
  assert.equal(intent.aiming, true)
  assert.equal(intent.fireRepulsor, false)
  assert.equal(intent.triggerMelee, false)
})

test('RMB + LMB fires aimed repulsors and does not trigger melee', () => {
  const intent = resolveMouseCombatIntent({
    lmb: true,
    rmb: true,
    lmbJustPressed: true,
    canFire: true,
    canMelee: true
  })
  assert.equal(intent.aiming, true)
  assert.equal(intent.fireRepulsor, true)
  assert.equal(intent.triggerMelee, false)
})

test('LMB without RMB triggers melee and never fires repulsors', () => {
  const intent = resolveMouseCombatIntent({
    lmb: true,
    rmb: false,
    lmbJustPressed: true,
    canFire: true,
    canMelee: true
  })
  assert.equal(intent.aiming, false)
  assert.equal(intent.fireRepulsor, false)
  assert.equal(intent.triggerMelee, true)
})

test('short-range target-lock dash activates only inside short distance window', () => {
  const origin = { x: 0, y: 2, z: 0 }

  // Too close (already in melee reach) -> no dash
  const closeRes = resolveMeleeDashTarget({
    origin,
    lockedTarget: { pos: { x: 0, y: 2, z: -2.0 } }
  })
  assert.equal(closeRes.shouldDash, false)
  assert.ok(closeRes.distance <= SHORT_MELEE_DASH_MIN_RANGE)

  // Short range (12m) -> dash into enemy
  const shortRes = resolveMeleeDashTarget({
    origin,
    lockedTarget: { pos: { x: 0, y: 5, z: -12 } }
  })
  assert.equal(shortRes.shouldDash, true)
  assert.ok(shortRes.distance > SHORT_MELEE_DASH_MIN_RANGE && shortRes.distance <= SHORT_MELEE_DASH_MAX_RANGE)
  assert.ok(shortRes.dashSpeed >= 34 && shortRes.dashSpeed <= 48)
  assert.ok(shortRes.dashDuration >= 0.09 && shortRes.dashDuration <= 0.46)

  // Far locked target (45m) -> strictly NO dash
  const farRes = resolveMeleeDashTarget({
    origin,
    lockedTarget: { pos: { x: 0, y: 2, z: -45 } }
  })
  assert.equal(farRes.shouldDash, false)
  assert.ok(farRes.distance > SHORT_MELEE_DASH_MAX_RANGE)

  // No locked target -> no dash
  const noneRes = resolveMeleeDashTarget({ origin, lockedTarget: null })
  assert.equal(noneRes.shouldDash, false)
})

test('expanded melee moveset cycles across varied attacks and contextual strikes', () => {
  const groundSeq = []
  let idx = 0
  for (let i = 0; i < 5; i++) {
    const res = pickNextMeleeMove({ chainIndex: idx, grounded: true, flying: false })
    groundSeq.push(res.move.id)
    idx = res.nextChainIndex
  }
  assert.deepEqual(groundSeq, ['punch', 'cross', 'spinKick', 'uppercut', 'repulsorPalm'])
  assert.equal(new Set(groundSeq).size, 5)
  assert.equal(MELEE_MOVE_SPECS.repulsorPalm.palmBlast, true)

  // Dash-in strike uses Jet Ram Strike
  const dashMove = pickNextMeleeMove({ chainIndex: 0, grounded: true, dashing: true })
  assert.equal(dashMove.move.id, 'jetRam')
  assert.equal(dashMove.move.jetDash, true)

  // Airborne directional back + LMB uses Hammer Slam
  const airHeavy = pickNextMeleeMove({ chainIndex: 0, grounded: false, flying: true, holdingBack: true })
  assert.equal(airHeavy.move.id, 'helmSmash')
  assert.equal(airHeavy.move.slam, true)

  // Sprinting ground opener uses Jet Ram Strike
  const sprintOpener = pickNextMeleeMove({ chainIndex: 0, grounded: true, sprinting: true })
  assert.equal(sprintOpener.move.id, 'jetRam')
})

test('over-the-shoulder aim framing pulls camera close behind right shoulder with tighter FOV', () => {
  const aimData = computeOverShoulderAimFraming(1, { flying: false, boost: 0 })
  assert.ok(aimData.targetDist <= 2.0)
  assert.ok(aimData.targetFov <= 47)
  assert.ok(aimData.targetLateral >= 0.7)
  assert.ok(aimData.shakeScale < 0.2)

  const normalCam = computeRivalsIronManCamera({
    flying: false,
    speed: 0,
    boost: 0,
    aim: 0,
    bank: 0,
    pitch: 0
  })
  const aimCam = computeRivalsIronManCamera({
    flying: false,
    speed: 0,
    boost: 0,
    aim: 1,
    bank: 0,
    pitch: 0
  })
  assert.ok(aimCam.dist < normalCam.dist - 1.2, `expected aim dist (${aimCam.dist}) much closer than normal (${normalCam.dist})`)
  assert.ok(aimCam.dist <= 2.2, `expected over-shoulder close dist <= 2.2, got ${aimCam.dist}`)
  assert.ok(aimCam.fov < normalCam.fov - 8, `expected tighter aim FOV (${aimCam.fov}) than normal (${normalCam.fov})`)
  assert.ok(aimCam.lateralOffset >= 0.68, `expected right-shoulder offset >= 0.68, got ${aimCam.lateralOffset}`)
})

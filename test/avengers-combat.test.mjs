import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SHORT_MELEE_DASH_MAX_RANGE,
  SHORT_MELEE_DASH_MIN_RANGE,
  MELEE_MOVE_SPECS,
  resolveMouseCombatIntent,
  pickNextMeleeMove,
  resolveLockedMeleeCameraFocus,
  resolveMeleeDashTarget,
  computeOverShoulderAimFraming,
  resolveModel51PrimaryWeaponMode
} from '../src/avengers-combat.js'
import { computeRivalsIronManCamera } from '../src/flight-camera.js'
import { shouldUseManualAirbrake, computeFlightPathYaw } from '../src/flight-feel.js'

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

test('expanded melee moveset cycles across varied attacks and uses slower weighty durations', () => {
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

  // Every melee move uses crisp responsive timings (0.40s - 0.65s, ~0.5x faster than heavy 0.72s-0.88s)
  for (const spec of Object.values(MELEE_MOVE_SPECS)) {
    assert.ok(spec.dur >= 0.4 && spec.dur <= 0.65, `expected ${spec.id} duration in [0.40, 0.65], got ${spec.dur}`)
  }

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

test('melee camera framing stays steady behind the player and levels roll cleanly', () => {
  const idleCam = computeRivalsIronManCamera({
    flying: false,
    speed: 0,
    boost: 0,
    aim: 0,
    bank: 0.6,
    melee: 0,
    rollBoost: 0.2
  })
  const meleeCam = computeRivalsIronManCamera({
    flying: false,
    speed: 0,
    boost: 0,
    aim: 0,
    bank: 0.6,
    melee: 1,
    rollBoost: 0.2
  })
  assert.ok(meleeCam.dist >= idleCam.dist + 0.2 && meleeCam.dist <= idleCam.dist + 0.4, 'melee should preserve steady behind-the-player chase distance')
  assert.ok(Math.abs(meleeCam.lateralOffset - idleCam.lateralOffset) < 0.12, 'melee should keep consistent over-shoulder alignment')
  assert.ok(meleeCam.fov > idleCam.fov + 1.5, 'melee should slightly widen FOV for combat readability')
  assert.ok(Math.abs(meleeCam.rollAngle) < Math.abs(idleCam.rollAngle) * 0.15, 'melee should strongly level camera roll')
})

test('locked close-combat melee holds camera behind player instead of snapping yaw at point-blank range', () => {
  const closeSide = resolveLockedMeleeCameraFocus({
    dx: 1.4,
    dy: 0.8,
    dz: 0.9,
    yaw: 0.2,
    pitch: -0.08,
    dt: 1 / 60,
    focused: true,
    intercept: false,
    isMelee: true
  })
  assert.equal(closeSide.heldBehindPlayer, true)
  assert.equal(closeSide.yaw, 0.2, 'point-blank melee must not spin camera yaw around the enemy')
  assert.ok(Math.abs(closeSide.pitch - (-0.08)) < 0.03, 'point-blank melee pitch must transition smoothly without snapping')

  // Beyond 2.4m, locked melee steers smoothly with capped turn step rather than snapping 180 degrees
  const approach = resolveLockedMeleeCameraFocus({
    dx: 8.0,
    dy: 0.5,
    dz: 2.0,
    yaw: 0,
    pitch: 0,
    dt: 1 / 60,
    focused: true,
    intercept: true,
    isMelee: true
  })
  assert.equal(approach.heldBehindPlayer, false)
  assert.ok(Math.abs(approach.yaw) <= 3.2 / 60 + 1e-6)
})

test('Model 51 fires standard repulsor by default and unlocks Tri-Pulse exclusively in Weapons power mode', () => {
  const nonM51 = resolveModel51PrimaryWeaponMode({ isModel51: false, model51Mode: 'assault', powerMode: 'weapons' })
  assert.equal(nonM51.useStandardRepulsor, true)
  assert.equal(nonM51.useTriPulse, false)

  for (const powerMode of ['balanced', 'thrusters', 'shields']) {
    const assaultDefault = resolveModel51PrimaryWeaponMode({ isModel51: true, model51Mode: 'assault', powerMode })
    assert.equal(assaultDefault.useStandardRepulsor, true, `expected standard repulsor in ${powerMode}`)
    assert.equal(assaultDefault.useTriPulse, false, `tri-pulse must stay locked in ${powerMode}`)
    assert.equal(assaultDefault.useModel51Primary, false)
  }

  const assaultWeapons = resolveModel51PrimaryWeaponMode({ isModel51: true, model51Mode: 'assault', powerMode: 'weapons' })
  assert.equal(assaultWeapons.useStandardRepulsor, false)
  assert.equal(assaultWeapons.useTriPulse, true)
  assert.equal(assaultWeapons.useModel51Primary, true)

  const samuraiMode = resolveModel51PrimaryWeaponMode({ isModel51: true, model51Mode: 'samurai', powerMode: 'balanced' })
  assert.equal(samuraiMode.useStandardRepulsor, false)
  assert.equal(samuraiMode.useTriPulse, false)
  assert.equal(samuraiMode.useModel51Primary, true)
})

test('backward flight avoids airbrake oscillation and discontinuous +/-PI yaw flipping', () => {
  // Holding S while moving fast forward triggers manual airbrake
  assert.equal(shouldUseManualAirbrake({ skid: false, forward: -1, velDotHeading: 32, speed: 32 }), true)
  // Once flying backward faster than 26 m/s, manual airbrake must NOT re-trigger
  assert.equal(shouldUseManualAirbrake({ skid: false, forward: -1, velDotHeading: -30, speed: 30 }), false)
  // Explicit Alt airbrake always works
  assert.equal(shouldUseManualAirbrake({ skid: true, forward: -1, velDotHeading: -30, speed: 30 }), true)

  // Flying backward facing -Z (sinYaw=0, cosYaw=1 -> heading=(0,0,-1))
  // Slight left/right drift must stay smooth and bounded without +/-PI discontinuity
  const backLeft = computeFlightPathYaw({ velX: -0.4, velZ: 28, sinYaw: 0, cosYaw: 1, freeFlight: true })
  const backRight = computeFlightPathYaw({ velX: 0.4, velZ: 28, sinYaw: 0, cosYaw: 1, freeFlight: true })
  assert.ok(backLeft.backwardFlow > 0.9)
  assert.ok(backRight.backwardFlow > 0.9)
  assert.ok(Math.abs(backLeft.desiredYaw) <= 0.65 && Math.abs(backRight.desiredYaw) <= 0.65)
  assert.ok(Math.abs(backLeft.desiredYaw - backRight.desiredYaw) < 0.2, 'no discontinuous +/-PI flip during backward flight')
})

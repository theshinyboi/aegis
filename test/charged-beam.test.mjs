import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHARGED_BEAM_HOLD_THRESHOLD,
  CHARGED_BEAM_CHARGE_DURATION,
  CHARGED_BEAM_SHOT_POWER_COST,
  CHARGED_BEAM_WEAPONS_DRAIN_PER_SEC,
  CHARGED_BEAM_SHOT_DURATION,
  createChargedBeamState,
  resetChargedBeamState,
  stepChargedBeam
} from '../src/charged-beam.js'

test('quick RMB + LMB tap under hold threshold suppresses while held and fires single tap repulsor on release', () => {
  const s = createChargedBeamState()
  const r1 = stepChargedBeam(s, { dt: 0.10, aiming: true, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(r1.charging, false)
  assert.equal(r1.suppressAutoRepulsor, true)
  assert.equal(r1.ready, false)
  assert.equal(r1.fireChargedShot, false)
  assert.equal(r1.fireTapRepulsor, false)

  const r2 = stepChargedBeam(s, { dt: 0.05, aiming: true, lmb: false, powerMode: 'balanced', power: 1 })
  assert.equal(r2.fireTapRepulsor, true)
  assert.equal(r2.fireChargedShot, false)
  assert.equal(s.holdTime, 0)
})

test('holding RMB + LMB charges to 100% at exactly 4.0s and suppresses auto-repulsor immediately from frame 1', () => {
  const s = createChargedBeamState()
  const firstFrame = stepChargedBeam(s, { dt: 0.016, aiming: true, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(firstFrame.suppressAutoRepulsor, true)
  assert.equal(firstFrame.charging, false)
  assert.equal(firstFrame.fireTapRepulsor, false)

  const start = stepChargedBeam(s, { dt: CHARGED_BEAM_HOLD_THRESHOLD, aiming: true, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(start.charging, true)
  assert.equal(start.justStartedCharge, true)
  assert.equal(start.suppressAutoRepulsor, true)
  assert.equal(start.ready, false)

  const mid = stepChargedBeam(s, { dt: 1.824, aiming: true, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(mid.charging, true)
  assert.equal(mid.justStartedCharge, false)
  assert.ok(Math.abs(mid.progress - 0.5) < 0.02)

  // Release early at 3.5s -> cancels without firing either charged shot or tap repulsor
  stepChargedBeam(s, { dt: 1.5, aiming: true, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(s.ready, false)
  const earlyRelease = stepChargedBeam(s, { dt: 0.016, aiming: true, lmb: false, powerMode: 'balanced', power: 1 })
  assert.equal(earlyRelease.fireChargedShot, false)
  assert.equal(earlyRelease.fireTapRepulsor, false)
  assert.equal(s.holdTime, 0)
})

test('releasing LMB at 4.0s fires heavy Charged Beam Shot in balanced, thrusters, and shields modes', () => {
  for (const mode of ['balanced', 'thrusters', 'shields']) {
    const s = createChargedBeamState()
    stepChargedBeam(s, { dt: 3.9, aiming: true, lmb: true, powerMode: mode, power: 1 })
    assert.equal(s.ready, false)

    const readyStep = stepChargedBeam(s, { dt: 0.1, aiming: true, lmb: true, powerMode: mode, power: 1 })
    assert.equal(readyStep.ready, true)
    assert.equal(readyStep.justReady, true)
    assert.equal(readyStep.continuousActive, false)
    assert.equal(readyStep.progress, 1)

    const fireStep = stepChargedBeam(s, { dt: 0.016, aiming: true, lmb: false, powerMode: mode, power: 1 })
    assert.equal(fireStep.fireChargedShot, true)
    assert.equal(fireStep.fireTapRepulsor, false)
    assert.ok(Math.abs(fireStep.powerDrain - CHARGED_BEAM_SHOT_POWER_COST) < 1e-6)
    assert.equal(s.burstActive, true)
    assert.equal(s.ready, false)
    assert.equal(s.holdTime, 0)

    const endBurst = stepChargedBeam(s, { dt: CHARGED_BEAM_SHOT_DURATION + 0.01, aiming: false, lmb: false, powerMode: mode, power: 1 })
    assert.equal(endBurst.state.burstActive, false)
  }
})

test('Arc Power weapons mode auto-ignites continuous right-arm beam at 4.0s and stops cleanly on release, mode change, or power depletion', () => {
  const s = createChargedBeamState()
  stepChargedBeam(s, { dt: CHARGED_BEAM_CHARGE_DURATION - 0.1, aiming: true, lmb: true, powerMode: 'weapons', power: 1 })
  assert.equal(s.continuousActive, false)

  const ignite = stepChargedBeam(s, { dt: 0.1, aiming: true, lmb: true, powerMode: 'weapons', power: 1 })
  assert.equal(ignite.continuousActive, true)
  assert.equal(ignite.justIgnitedContinuous, true)
  assert.equal(ignite.suppressAutoRepulsor, true)
  assert.ok(Math.abs(ignite.powerDrain - CHARGED_BEAM_WEAPONS_DRAIN_PER_SEC * 0.1) < 1e-6)

  // Stays active while held
  const sustain = stepChargedBeam(s, { dt: 0.5, aiming: true, lmb: true, powerMode: 'weapons', power: 0.8 })
  assert.equal(sustain.continuousActive, true)
  assert.equal(sustain.justIgnitedContinuous, false)

  // Releasing LMB stops continuous beam without firing single burst or tap repulsor
  const release = stepChargedBeam(s, { dt: 0.016, aiming: true, lmb: false, powerMode: 'weapons', power: 0.7 })
  assert.equal(release.continuousActive, false)
  assert.equal(release.fireChargedShot, false)
  assert.equal(release.fireTapRepulsor, false)

  // Mode switch away from weapons ends continuous beam immediately
  resetChargedBeamState(s)
  stepChargedBeam(s, { dt: 4.0, aiming: true, lmb: true, powerMode: 'weapons', power: 1 })
  assert.equal(s.continuousActive, true)
  const switched = stepChargedBeam(s, { dt: 0.016, aiming: true, lmb: true, powerMode: 'balanced', power: 0.9 })
  assert.equal(switched.continuousActive, false)
  assert.equal(s.holdTime, 0)

  // Low power stops continuous beam immediately
  resetChargedBeamState(s)
  stepChargedBeam(s, { dt: 4.0, aiming: true, lmb: true, powerMode: 'weapons', power: 0.5 })
  assert.equal(s.continuousActive, true)
  const drained = stepChargedBeam(s, { dt: 0.016, aiming: true, lmb: true, powerMode: 'weapons', power: 0.01 })
  assert.equal(drained.continuousActive, false)
})

test('releasing RMB cancels charge safely without misfiring', () => {
  const s = createChargedBeamState()
  stepChargedBeam(s, { dt: 4.1, aiming: true, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(s.ready, true)

  const dropAim = stepChargedBeam(s, { dt: 0.016, aiming: false, lmb: true, powerMode: 'balanced', power: 1 })
  assert.equal(dropAim.fireChargedShot, false)
  assert.equal(dropAim.fireTapRepulsor, false)
  assert.equal(s.ready, false)
  assert.equal(s.holdTime, 0)
})

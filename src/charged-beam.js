// Pure state machine for the 4-second right-arm charged beam shot.
// In standard Arc Power modes (balanced / thrusters / shields), holding RMB + LMB
// for 4.0 seconds primes the right palm repulsor and releasing LMB fires a heavy
// charged beam shot. In Arc Power `weapons` mode, hitting 4.0 seconds auto-ignites
// a continuous Uni-Beam-style cutting beam from the right arm repulsor ONLY while
// RMB + LMB stays held.

export const CHARGED_BEAM_HOLD_THRESHOLD = 0.16
export const CHARGED_BEAM_CHARGE_DURATION = 4.0
export const CHARGED_BEAM_SHOT_POWER_COST = 0.16
export const CHARGED_BEAM_WEAPONS_DRAIN_PER_SEC = 0.15
export const CHARGED_BEAM_SHOT_DURATION = 0.48

export function createChargedBeamState() {
  return {
    holdTime: 0,
    progress: 0,
    charging: false,
    ready: false,
    continuousActive: false,
    burstAge: 0,
    burstActive: false
  }
}

export function resetChargedBeamState(state) {
  state.holdTime = 0
  state.progress = 0
  state.charging = false
  state.ready = false
  state.continuousActive = false
  state.burstAge = 0
  state.burstActive = false
  return state
}

export function stepChargedBeam(
  state,
  {
    dt = 0,
    aiming = false,
    lmb = false,
    canFire = true,
    powerMode = 'balanced',
    power = 1
  } = {}
) {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0
  const safePower = Number.isFinite(power) ? Math.max(0, power) : 0
  const isWeapons = String(powerMode || '').toLowerCase() === 'weapons'

  const prevHoldTime = state.holdTime
  const prevCharging = Boolean(state.charging)
  const prevReady = Boolean(state.ready)
  const prevContinuous = Boolean(state.continuousActive)

  let fireChargedShot = false
  let fireTapRepulsor = false
  let powerDrain = 0

  if (state.burstActive) {
    state.burstAge += safeDt
    if (state.burstAge >= CHARGED_BEAM_SHOT_DURATION) {
      state.burstActive = false
      state.burstAge = 0
    }
  }

  if (aiming && lmb && canFire) {
    if (state.continuousActive) {
      if (isWeapons && safePower > 0.02) {
        powerDrain = Math.min(safePower, CHARGED_BEAM_WEAPONS_DRAIN_PER_SEC * safeDt)
        state.progress = 1
        state.ready = true
        state.charging = false
      } else {
        state.continuousActive = false
        state.holdTime = 0
        state.progress = 0
        state.ready = false
        state.charging = false
      }
    } else {
      state.holdTime += safeDt
      state.progress = Math.max(0, Math.min(1, state.holdTime / CHARGED_BEAM_CHARGE_DURATION))
      state.charging =
        state.holdTime >= CHARGED_BEAM_HOLD_THRESHOLD &&
        state.holdTime < CHARGED_BEAM_CHARGE_DURATION
      if (state.holdTime >= CHARGED_BEAM_CHARGE_DURATION) {
        if (isWeapons && safePower > 0.03) {
          state.continuousActive = true
          state.ready = true
          state.charging = false
          powerDrain = Math.min(safePower, CHARGED_BEAM_WEAPONS_DRAIN_PER_SEC * safeDt)
        } else {
          state.ready = true
          state.charging = false
          state.continuousActive = false
        }
      }
    }
  } else {
    if (!lmb && aiming && canFire && !state.continuousActive) {
      if (state.ready) {
        fireChargedShot = true
        powerDrain = Math.min(safePower, CHARGED_BEAM_SHOT_POWER_COST)
        state.burstActive = true
        state.burstAge = 0
      } else if (prevHoldTime > 0 && prevHoldTime < CHARGED_BEAM_HOLD_THRESHOLD) {
        fireTapRepulsor = true
      }
    }
    state.holdTime = 0
    state.progress = 0
    state.charging = false
    state.ready = false
    state.continuousActive = false
  }

  const suppressAutoRepulsor = Boolean(aiming && lmb)

  return {
    state,
    charging: state.charging,
    progress: state.progress,
    ready: state.ready,
    continuousActive: state.continuousActive,
    suppressAutoRepulsor,
    justStartedCharge: !prevCharging && state.charging,
    justReady: !prevReady && state.ready && !state.continuousActive,
    justIgnitedContinuous: !prevContinuous && state.continuousActive,
    fireChargedShot,
    fireTapRepulsor,
    powerDrain
  }
}

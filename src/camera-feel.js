import * as T from 'three'

const clamp = T.MathUtils.clamp
const smoothstep = T.MathUtils.smoothstep
const DEG2RAD = Math.PI / 180

/**
 * Balanced Cinematic Speed Camera & Radial Motion Blur configuration.
 * Tuned for 60 FPS responsiveness: cruise ~60 deg -> max boost/dive 88 deg,
 * smooth turn banking clamped to +/- 10 deg, subtle micro-shake > 180 km/h,
 * and radial blur keeping the central ~20% (suit & aiming reticle) razor-sharp.
 */
export const CAMERA_FEEL_CONFIG = {
  cruiseSpeedKmh: 90,
  maxSpeedKmh: 400,
  baseFov: 60,
  maxFov: 88,
  fovDampRate: 7.2,
  fovDirtyThreshold: 0.01,
  maxBankDeg: 10.0,
  bankDampRate: 8.5,
  pullbackMax: 1.35,
  pullbackDampRate: 6.4,
  divePitchCompMaxRad: 0.065,
  shakeStartKmh: 150,
  shakeFullKmh: 500,
  lowAltSkimMeters: 28,
  shakePosAmp: 0.0185,
  shakeRotAmp: 0.0036,
  aimDampMultiplier: 0.16
}

export const FLIGHT_SHAKE_START_KMH = CAMERA_FEEL_CONFIG.shakeStartKmh
export const FLIGHT_SHAKE_MAX_KMH = CAMERA_FEEL_CONFIG.shakeFullKmh

export const RADIAL_BLUR_CONFIG = {
  enabledDefault: true,
  startSpeedKmh: 140,
  maxSpeedKmh: 380,
  maxIntensity: 0.68,
  samples: 10,
  centerX: 0.5,
  centerY: 0.48,
  innerClearRadius: 0.18,
  outerFullRadius: 0.72,
  chromaticMaxPx: 1.65,
  dampRate: 7.5
}

/**
 * Eased normalized speed factor in [0, 1] from cruiseSpeedKmh to maxSpeedKmh.
 */
export function computeSpeedFactor(speedKmh, config = CAMERA_FEEL_CONFIG) {
  const raw = clamp((speedKmh - config.cruiseSpeedKmh) / Math.max(1, config.maxSpeedKmh - config.cruiseSpeedKmh), 0, 1)
  // Smooth cubic ease-in-out
  return raw * raw * (3 - 2 * raw)
}

/**
 * Speed-proportional flight screen shake factor in [0, 1].
 * Active ONLY while boosted flying (strictly 0 when grounded, unboosted, or below startKmh),
 * scaling linearly in direct proportion to airspeed up to the game's max speed (500 km/h).
 */
export function computeFlightShakeFactor(speedKmh, {
  flying = true,
  boost = 0,
  boosting = null,
  inGarage = false,
  startKmh = FLIGHT_SHAKE_START_KMH,
  maxKmh = FLIGHT_SHAKE_MAX_KMH
} = {}) {
  const boostVal = clamp(Number(boost) || 0, 0, 1)
  const isBoosted = boosting === null ? boostVal > 0.01 : (!!boosting && boostVal > 0.01)
  if (!flying || inGarage || !isBoosted) return 0
  const spd = Math.max(0, Number(speedKmh) || 0)
  if (spd <= startKmh) return 0
  return clamp((spd - startKmh) / Math.max(1, maxKmh - startKmh), 0, 1) * boostVal
}

/**
 * Target radial motion blur intensity in [0, maxIntensity].
 * Guaranteed 0 below startSpeedKmh (~140 km/h) or when aiming/disabled/in garage.
 */
export function computeRadialBlurIntensity(speedKmh, {
  flying = true,
  boost = 0,
  aim = 0,
  enabled = true,
  inGarage = false,
  config = RADIAL_BLUR_CONFIG
} = {}) {
  if (!enabled || inGarage || !flying) return 0
  const spdT = smoothstep(speedKmh, config.startSpeedKmh, config.maxSpeedKmh)
  if (spdT <= 0.0001) return 0
  const boostLift = 0.78 + 0.22 * clamp(boost, 0, 1)
  const aimSuppress = 1 - clamp(aim, 0, 1) * 0.88
  return clamp(spdT * boostLift * aimSuppress * config.maxIntensity, 0, config.maxIntensity)
}

/**
 * Aspect-corrected radial protection mask matching the GLSL RadialBlurPass verbatim:
 *   smoothstep(0.18, 0.72, length((uv - center) * vec2(aspect, 1.0)))
 * Ensures the central ~20% viewport (suit & aiming reticle) has mask === 0.
 */
export function computeRadialMask(u, v, aspect = 16 / 9, config = RADIAL_BLUR_CONFIG) {
  const dx = (u - config.centerX) * aspect
  const dy = v - config.centerY
  const dist = Math.hypot(dx, dy)
  return smoothstep(dist, config.innerClearRadius, config.outerFullRadius)
}

function expDamp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt)))
}

/**
 * Stateful Velocity-Driven Camera Feel Controller.
 * Zero per-frame heap allocations; drives FOV progression, clamped +/-10 deg turn roll banking,
 * acceleration spring-lag pullback, steep dive pitch compensation, tight micro-shake, and
 * radial motion blur intensity.
 */
export function createCameraFeelController(
  camConfig = CAMERA_FEEL_CONFIG,
  blurConfig = RADIAL_BLUR_CONFIG
) {
  const maxBankRad = camConfig.maxBankDeg * DEG2RAD
  let speedT = 0
  let fovBonus = 0
  let bankRad = 0
  let pullback = 0
  let pitchComp = 0
  let radialIntensity = 0
  let shakeTime = 0
  let shakeAmp = 0
  let lastAppliedFov = -1
  let radialEnabled = blurConfig.enabledDefault !== false

  const out = {
    speedKmh: 0,
    speedT: 0,
    targetFov: camConfig.baseFov,
    fovBonus: 0,
    bankRad: 0,
    pullback: 0,
    pitchComp: 0,
    shakeX: 0,
    shakeY: 0,
    shakeZ: 0,
    shakePitch: 0,
    shakeYaw: 0,
    radialIntensity: 0,
    maxFov: camConfig.maxFov,
    maxBankRad
  }

  function reset() {
    speedT = 0
    fovBonus = 0
    bankRad = 0
    pullback = 0
    pitchComp = 0
    radialIntensity = 0
    shakeTime = 0
    shakeAmp = 0
    lastAppliedFov = -1
    out.speedKmh = 0
    out.speedT = 0
    out.fovBonus = 0
    out.bankRad = 0
    out.pullback = 0
    out.pitchComp = 0
    out.shakeX = 0
    out.shakeY = 0
    out.shakeZ = 0
    out.shakePitch = 0
    out.shakeYaw = 0
    out.radialIntensity = 0
  }

  function setRadialEnabled(flag) {
    radialEnabled = !!flag
    if (!radialEnabled) {
      radialIntensity = 0
      out.radialIntensity = 0
    }
  }

  /**
   * Update camera feel modifiers in-place (zero allocations).
   */
  function update({
    dt = 1 / 60,
    speedMs = 0,
    flying = false,
    boost = 0,
    boosting = null,
    aim = 0,
    orbit = 0,
    turn = 0,
    bank = 0,
    accelMs2 = 0,
    pitchRad = 0,
    diving = false,
    altitude = 50,
    inGarage = false
  } = {}) {
    const safeDt = clamp(dt, 0, 0.1)
    const speedKmh = Math.max(0, speedMs) * 3.6
    const clean = (1 - clamp(aim, 0, 1)) * (1 - clamp(orbit, 0, 1))

    const targetSpeedT = flying && !inGarage ? computeSpeedFactor(speedKmh, camConfig) : 0
    speedT = expDamp(speedT, targetSpeedT, 7.0, safeDt)

    // Dynamic FOV delta up to balanced cinematic ceiling (88 deg)
    const diveExtra = diving ? 3.5 : Math.max(0, -pitchRad - 0.25) * 4.5
    const maxSpan = camConfig.maxFov - camConfig.baseFov
    const targetFovBonus = flying && !inGarage
      ? clamp((speedT * maxSpan * 0.84 + clamp(boost, 0, 1) * 4.8 + diveExtra * speedT) * clean, 0, maxSpan)
      : 0
    fovBonus = expDamp(fovBonus, targetFovBonus, camConfig.fovDampRate, safeDt)

    // Smooth turn roll banking strictly clamped to +/- 10 deg
    const steerSignal = clamp(bank * 0.72 + turn * 0.45, -1, 1)
    const bankSpeedScale = 0.35 + 0.65 * speedT
    const targetBank = flying && !inGarage
      ? clamp(steerSignal * maxBankRad * bankSpeedScale * clean, -maxBankRad, maxBankRad)
      : 0
    bankRad = expDamp(bankRad, targetBank, camConfig.bankDampRate, safeDt)

    // Acceleration / boost spring-lag pullback
    const accelNorm = clamp(accelMs2 / 65, -0.35, 1.0)
    const targetPullback = flying && !inGarage
      ? clamp((speedT * 0.65 + clamp(boost, 0, 1) * 0.42 + Math.max(0, accelNorm) * 0.38) * camConfig.pullbackMax * clean, 0, camConfig.pullbackMax)
      : 0
    pullback = expDamp(pullback, targetPullback, camConfig.pullbackDampRate, safeDt)

    // Subtle pitch compensation during steep high-speed dives so the horizon stays readable
    const diveStrength = flying && !inGarage ? clamp((-pitchRad - 0.28) / 0.72, 0, 1) * (0.4 + 0.6 * speedT) * clean : 0
    const targetPitchComp = diveStrength * camConfig.divePitchCompMaxRad
    pitchComp = expDamp(pitchComp, targetPitchComp, 6.2, safeDt)

    // Boosted-only speed-proportional flight micro-shake: strictly 0 unless boosted flying above 150 km/h
    const speedShakeRatio = computeFlightShakeFactor(speedKmh, {
      flying,
      boost,
      boosting,
      inGarage,
      startKmh: camConfig.shakeStartKmh,
      maxKmh: camConfig.shakeFullKmh
    })
    const aimScale = 1 - clamp(aim, 0, 1) * (1 - camConfig.aimDampMultiplier)
    const targetShake = speedShakeRatio * aimScale
    if (speedShakeRatio <= 0) {
      shakeAmp = 0
    } else {
      shakeAmp = expDamp(shakeAmp, targetShake, targetShake > shakeAmp ? 9.0 : 5.5, safeDt)
    }
    shakeTime += safeDt * (18.0 + 14.0 * speedT)

    if (shakeAmp > 0.0005 && speedShakeRatio > 0) {
      const s1 = Math.sin(shakeTime * 1.0) + 0.42 * Math.sin(shakeTime * 2.37 + 1.1)
      const s2 = Math.cos(shakeTime * 1.31 + 0.7) + 0.38 * Math.sin(shakeTime * 2.83 + 2.4)
      const s3 = Math.sin(shakeTime * 0.89 + 1.9)
      out.shakeX = s1 * camConfig.shakePosAmp * shakeAmp * 0.7
      out.shakeY = s2 * camConfig.shakePosAmp * shakeAmp * 0.65
      out.shakeZ = s3 * camConfig.shakePosAmp * shakeAmp * 0.35
      out.shakePitch = s2 * camConfig.shakeRotAmp * shakeAmp
      out.shakeYaw = s1 * camConfig.shakeRotAmp * shakeAmp
    } else {
      out.shakeX = out.shakeY = out.shakeZ = out.shakePitch = out.shakeYaw = 0
    }

    // Radial motion blur intensity (0 below ~140 km/h)
    const targetRadial = computeRadialBlurIntensity(speedKmh, {
      flying,
      boost,
      aim,
      enabled: radialEnabled,
      inGarage,
      config: blurConfig
    })
    radialIntensity = expDamp(radialIntensity, targetRadial, blurConfig.dampRate, safeDt)
    if (radialIntensity < 0.002) radialIntensity = 0

    out.speedKmh = speedKmh
    out.speedT = speedT
    out.fovBonus = fovBonus
    out.targetFov = clamp(camConfig.baseFov + fovBonus, 46, camConfig.maxFov)
    out.bankRad = bankRad
    out.pullback = pullback
    out.pitchComp = pitchComp
    out.radialIntensity = radialIntensity
    return out
  }

  /**
   * Apply FOV to camera only when |Δfov| > fovDirtyThreshold (avoids redundant projection rebuilds).
   */
  function applyFovIfChanged(camera, nextFov) {
    const clampedFov = clamp(nextFov, 20, camConfig.maxFov)
    if (Math.abs(clampedFov - camera.fov) > camConfig.fovDirtyThreshold || lastAppliedFov < 0) {
      camera.fov = clampedFov
      camera.updateProjectionMatrix()
      lastAppliedFov = clampedFov
      return true
    }
    return false
  }

  function dispose() {
    reset()
  }

  return {
    config: camConfig,
    blurConfig,
    state: out,
    update,
    applyFovIfChanged,
    setRadialEnabled,
    get radialEnabled() { return radialEnabled },
    reset,
    dispose
  }
}

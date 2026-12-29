// Pure Marvel's Avengers-inspired Iron Man combat rules:
// - Hold RMB: over-the-shoulder aim mode (no auto-beam)
// - RMB + LMB: aimed repulsor fire
// - LMB (without RMB): expanded melee combo + short-range target-lock jet-dash strike

export const SHORT_MELEE_DASH_MAX_RANGE = 22
export const SHORT_MELEE_DASH_MIN_RANGE = 2.6

export const MELEE_MOVE_SPECS = Object.freeze({
  punch: Object.freeze({
    id: 'punch',
    label: 'Repulsor Jab',
    clip: 'punch',
    dur: 0.42,
    hitAt: 0.24,
    dmg: 30,
    reach: 2.85,
    knock: 13,
    lift: 1.5,
    radius: 1.55,
    hitstop: 0.04,
    palmBlast: false,
    jetDash: false,
    spin: false,
    slam: false
  }),
  cross: Object.freeze({
    id: 'cross',
    label: 'Power Cross',
    clip: 'cross',
    dur: 0.47,
    hitAt: 0.26,
    dmg: 40,
    reach: 3.05,
    knock: 17,
    lift: 2.0,
    radius: 1.75,
    hitstop: 0.048,
    palmBlast: false,
    jetDash: false,
    spin: false,
    slam: false
  }),
  spinKick: Object.freeze({
    id: 'spinKick',
    label: 'Jet Spin Kick',
    clip: 'kick',
    dur: 0.56,
    hitAt: 0.31,
    dmg: 52,
    reach: 3.35,
    knock: 23,
    lift: 3.5,
    radius: 2.15,
    hitstop: 0.06,
    palmBlast: false,
    jetDash: false,
    spin: true,
    slam: false
  }),
  uppercut: Object.freeze({
    id: 'uppercut',
    label: 'Thruster Uppercut',
    clip: 'uppercut',
    dur: 0.52,
    hitAt: 0.28,
    dmg: 56,
    reach: 3.05,
    knock: 22,
    lift: 12.5,
    radius: 1.95,
    hitstop: 0.062,
    palmBlast: false,
    jetDash: false,
    spin: false,
    slam: false
  }),
  repulsorPalm: Object.freeze({
    id: 'repulsorPalm',
    label: 'Repulsor Palm Blast',
    clip: 'pulse',
    dur: 0.58,
    hitAt: 0.26,
    dmg: 68,
    reach: 5.4,
    knock: 32,
    lift: 4.0,
    radius: 2.9,
    hitstop: 0.072,
    palmBlast: true,
    jetDash: false,
    spin: false,
    slam: false
  }),
  jetRam: Object.freeze({
    id: 'jetRam',
    label: 'Jet Ram Strike',
    clip: 'punch',
    dur: 0.52,
    hitAt: 0.30,
    dmg: 64,
    reach: 3.65,
    knock: 28,
    lift: 4.5,
    radius: 2.4,
    hitstop: 0.068,
    palmBlast: false,
    jetDash: true,
    spin: false,
    slam: false
  }),
  helmSmash: Object.freeze({
    id: 'helmSmash',
    label: 'Hammer Slam',
    clip: 'uppercut',
    dur: 0.60,
    hitAt: 0.32,
    dmg: 74,
    reach: 3.65,
    knock: 26,
    lift: -11,
    radius: 2.85,
    hitstop: 0.076,
    palmBlast: false,
    jetDash: false,
    spin: false,
    slam: true
  })
})

export const GROUND_MELEE_CHAIN = Object.freeze([
  'punch',
  'cross',
  'spinKick',
  'uppercut',
  'repulsorPalm'
])

export const AIR_MELEE_CHAIN = Object.freeze([
  'punch',
  'cross',
  'spinKick',
  'repulsorPalm',
  'helmSmash'
])

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

function readXYZ(raw, fallbackYOffset = 0) {
  if (!raw) return null
  const p = raw.pos || raw.position || raw
  if (Array.isArray(p) && p.length >= 3) {
    const x = Number(p[0])
    const y = Number(p[1]) + fallbackYOffset
    const z = Number(p[2])
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return { x, y, z }
    return null
  }
  if (typeof p === 'object') {
    const x = Number(p.x)
    const y = Number(p.y) + fallbackYOffset
    const z = Number(p.z)
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return { x, y, z }
  }
  return null
}

/**
 * Resolves mouse combat intent for Marvel's Avengers-style Iron Man controls:
 * - Holding RMB alone enters Over-the-Shoulder Aim Mode (does NOT fire beam/repulsor).
 * - Holding RMB + pressing/holding LMB fires aimed repulsors at the crosshair.
 * - Clicking LMB while NOT holding RMB triggers melee attacks.
 */
export function resolveMouseCombatIntent({
  lmb = false,
  rmb = false,
  lmbJustPressed = false,
  canFire = true,
  canMelee = true
} = {}) {
  const aiming = Boolean(rmb)
  const fireRepulsor = Boolean(aiming && lmb && canFire)
  const triggerMelee = Boolean(!aiming && lmbJustPressed && canMelee)
  return { aiming, fireRepulsor, triggerMelee }
}

/**
 * Picks the next melee attack in Iron Man's expanded moveset based on combo index,
 * flight/ground state, sprint, directional input, and target-lock dash state.
 */
export function pickNextMeleeMove({
  chainIndex = 0,
  grounded = true,
  flying = false,
  sprinting = false,
  holdingBack = false,
  dashing = false
} = {}) {
  if (dashing) {
    return {
      move: MELEE_MOVE_SPECS.jetRam,
      nextChainIndex: 1
    }
  }
  if (flying && !grounded && holdingBack) {
    return {
      move: MELEE_MOVE_SPECS.helmSmash,
      nextChainIndex: 0
    }
  }
  if (grounded && sprinting && chainIndex === 0) {
    return {
      move: MELEE_MOVE_SPECS.jetRam,
      nextChainIndex: 1
    }
  }
  const chain = grounded ? GROUND_MELEE_CHAIN : AIR_MELEE_CHAIN
  const safeIdx = ((chainIndex % chain.length) + chain.length) % chain.length
  const moveId = chain[safeIdx]
  return {
    move: MELEE_MOVE_SPECS[moveId] || MELEE_MOVE_SPECS.punch,
    nextChainIndex: (safeIdx + 1) % chain.length
  }
}

/**
 * Determines whether Iron Man should jet-dash / fly into a target-locked enemy
 * to close the gap for a melee strike. Strictly limited to short distances
 * (minRange < dist <= maxRange) so distant locks never pull the player across the map.
 */
export function resolveMeleeDashTarget({
  origin,
  lockedTarget,
  maxRange = SHORT_MELEE_DASH_MAX_RANGE,
  minRange = SHORT_MELEE_DASH_MIN_RANGE
} = {}) {
  const from = readXYZ(origin)
  const yOffset = typeof lockedTarget?.yOffset === 'number' ? lockedTarget.yOffset : 0
  const to = readXYZ(lockedTarget, yOffset)
  if (!from || !to) {
    return { shouldDash: false, distance: Infinity, targetPoint: null, dashSpeed: 0, dashDuration: 0 }
  }
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dz = to.z - from.z
  const distance = Math.hypot(dx, dy, dz)
  if (!Number.isFinite(distance) || distance > maxRange || distance <= minRange) {
    return { shouldDash: false, distance, targetPoint: to, dashSpeed: 0, dashDuration: 0 }
  }
  const dashSpeed = clamp(32 + distance * 0.85, 34, 48)
  const travel = Math.max(0.5, distance - 1.55)
  const dashDuration = clamp(travel / dashSpeed, 0.09, 0.46)
  return {
    shouldDash: true,
    distance,
    targetPoint: to,
    dashSpeed,
    dashDuration
  }
}

/**
 * Computes Marvel's Avengers over-the-shoulder aiming camera targets blended by aim [0..1].
 */
export function computeOverShoulderAimFraming(aim = 0, { flying = false, boost = 0 } = {}) {
  const a = clamp(aim, 0, 1)
  const smooth = a * a * (3 - 2 * a)
  return {
    blend: smooth,
    targetDist: flying ? (2.12 + clamp(boost, 0, 1) * 0.24) : 1.92,
    targetFov: flying ? 48.5 : 46.0,
    targetLateral: flying ? 0.78 : 0.74,
    targetHeight: flying ? 1.50 : 1.54,
    shakeScale: 1 - smooth * 0.86,
    rollScale: 1 - smooth * 0.82
  }
}

/**
 * Resolves Model 51 primary repulsor behavior:
 * - Default Assault repulsor fires the standard palm repulsor shared across suits.
 * - Model 51's Tri-Pulse spread is unlocked exclusively in Arc Power Weapons mode.
 * - Samurai (Katana Wave) and Stealth (Rail-Dart) keep their morph weapons.
 */
export function resolveModel51PrimaryWeaponMode({
  isModel51 = false,
  model51Mode = 'assault',
  powerMode = 'balanced'
} = {}) {
  if (!isModel51) {
    return { useStandardRepulsor: true, useTriPulse: false, useModel51Primary: false }
  }
  const m = String(model51Mode || 'assault').toLowerCase()
  const p = String(powerMode || 'balanced').toLowerCase()
  if (m === 'assault') {
    const useTriPulse = p === 'weapons'
    return {
      useStandardRepulsor: !useTriPulse,
      useTriPulse,
      useModel51Primary: useTriPulse
    }
  }
  return {
    useStandardRepulsor: false,
    useTriPulse: false,
    useModel51Primary: true
  }
}

/**
 * Stabilizes camera yaw/pitch when Enemy Lock or melee intercept is active:
 * - During melee close-combat (horizontal <= 2.4m), holds yaw steady behind the
 *   player so the camera never whips 180 degrees or flickers around the enemy.
 * - Keeps melee vertical pitch calm and horizon-level instead of snapping up/down.
 */
export function resolveLockedMeleeCameraFocus({
  dx = 0,
  dy = 0,
  dz = 0,
  yaw = 0,
  pitch = 0,
  dt = 1 / 60,
  focused = false,
  intercept = false,
  isMelee = false
} = {}) {
  const safeDt = clamp(dt, 0, 0.05)
  const horizontal = Math.hypot(dx, dz)
  const minTurnDist = isMelee ? 2.4 : (intercept ? 0.65 : 0.45)

  let nextYaw = yaw
  if (horizontal > minTurnDist) {
    const desiredYaw = Math.atan2(-dx, -dz)
    const rawDelta = Math.atan2(Math.sin(desiredYaw - yaw), Math.cos(desiredYaw - yaw))
    const rate = isMelee ? 5.2 : (focused ? 9.5 : 15)
    const maxStep = isMelee ? 3.2 * safeDt : Infinity
    const step = clamp(rawDelta * (1 - Math.exp(-safeDt * rate)), -maxStep, maxStep)
    nextYaw = yaw + step
  }

  let nextPitch = pitch
  if (focused || intercept) {
    if (isMelee) {
      const meleeTargetPitch = clamp(Math.atan2(dy - 0.35, Math.max(horizontal, 4.0) + 4.5), -0.32, 0.16)
      nextPitch = pitch + (meleeTargetPitch - pitch) * (1 - Math.exp(-safeDt * 4.5))
    } else {
      const targetPitch = clamp(Math.atan2(dy - 0.46, horizontal + 3.6), -0.78, 0.52)
      nextPitch = pitch + (targetPitch - pitch) * (1 - Math.exp(-safeDt * 7))
    }
  }

  return {
    yaw: nextYaw,
    pitch: nextPitch,
    horizontal,
    heldBehindPlayer: horizontal <= minTurnDist
  }
}

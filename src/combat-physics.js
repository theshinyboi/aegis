// Pure combat physics, armor repair rules, progressive armor plate tearing,
// ragdoll tumbling, knockback impulses, and F1 solid collision math.
// Decoupled from Three.js scene/DOM for deterministic unit testing.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/**
 * Returns true only for nanotech armors that passively self-repair in the field.
 * Non-nanotech suits must visit Stark Tower or defeat enemies to restore HP.
 */
export function isNanotechArmor(kit) {
  if (!kit) return false
  return Boolean(kit.nano || kit.model51 || kit.rivals)
}

/**
 * Out-of-combat overall suit HP regeneration rate (HP per second).
 * Applies to ALL armors (mechanical and nanotech) once out of combat.
 * Note: Individual armor piece integrity (`limbState.zones`) does NOT
 * automatically regenerate out of combat — pieces require explicit repair,
 * suit swap, Tower visit, or nanotech on-demand mass redistribution.
 */
export function computeOverallHpRegenRate(kit, { outOfCombat = true } = {}) {
  if (!outOfCombat) return 0
  return isNanotechArmor(kit) ? 2.0 : 3.0
}

/**
 * HP restored upon defeating a hostile in combat (works for all suits,
 * and is the primary field recovery method for non-nanotech armors).
 */
export function computeKillHeal(kind = 'patrol') {
  if (kind === 'boss') return 45
  if (kind === 'warden' || kind === 'heavy') return 28
  if (kind === 'meridian') return 22
  return 18
}

/**
 * Progressive outer armor plate tearing thresholds based on normalized HP [0..1].
 * Returns which removable plate groups remain intact (true = attached, false = torn off).
 * Restoring HP automatically reattaches plates whose threshold is met again.
 */
export function computeArmorTearState(hpRatio = 1) {
  const hp = clamp(Number.isFinite(hpRatio) ? hpRatio : 1, 0, 1)
  return {
    tier: hp > 0.8 ? 0 : hp > 0.6 ? 1 : hp > 0.4 ? 2 : hp > 0.2 ? 3 : 4,
    shoulderRightIntact: hp > 0.8,
    shoulderLeftIntact: hp > 0.6,
    forearmsIntact: hp > 0.4,
    chestGreavesIntact: hp > 0.2
  }
}

export const ARMOR_LIMB_ZONES = ['torso', 'shoulders', 'leftArm', 'rightArm', 'legs']
export const LIMB_TORN_THRESHOLD = 0.28

export function createLimbIntegrityState() {
  return {
    zones: { torso: 1, shoulders: 1, leftArm: 1, rightArm: 1, legs: 1 },
    repairProgress: 0,
    lastHitZone: 'torso'
  }
}

export function isLimbTorn(limbState, zone) {
  if (!limbState?.zones) return false
  return (limbState.zones[zone] ?? 1) <= LIMB_TORN_THRESHOLD
}

/**
 * Applies incoming combat damage across the 5 armor limb zones.
 * Accepts an optional hitZone ('legs'|'leftArm'|'rightArm'|'shoulders'|'torso')
 * or automatically selects a deterministic biased zone based on damage & hitSeed.
 */
export function applyLimbDamage(limbState, amount = 10, {
  hitZone = null,
  limbArmorMult = 1,
  hitSeed = 0
} = {}) {
  const dmg = Math.max(0, Number(amount) || 0)
  if (!limbState?.zones || dmg <= 0) return { zone: 'torso', newlyTorn: [] }
  const resist = Math.max(0.5, Number(limbArmorMult) || 1)
  const zones = limbState.zones
  const before = {}
  for (const z of ARMOR_LIMB_ZONES) before[z] = isLimbTorn(limbState, z)

  let primary = hitZone && ARMOR_LIMB_ZONES.includes(hitZone) ? hitZone : null
  if (!primary) {
    const order = ['shoulders', 'rightArm', 'leftArm', 'legs', 'torso']
    primary = order[Math.abs(Math.floor(hitSeed)) % order.length]
  }
  const primaryLoss = (dmg * 0.045) / resist
  const splashLoss = (dmg * 0.003) / resist
  zones[primary] = clamp(zones[primary] - primaryLoss, 0, 1)
  for (const z of ARMOR_LIMB_ZONES) {
    if (z !== primary) zones[z] = clamp(zones[z] - splashLoss, 0, 1)
  }
  limbState.lastHitZone = primary

  const newlyTorn = []
  for (const z of ARMOR_LIMB_ZONES) {
    if (!before[z] && isLimbTorn(limbState, z)) newlyTorn.push(z)
  }
  return { zone: primary, newlyTorn }
}

/**
 * Legs torn apart disable flight thrusters (grounded until repaired or redistributed).
 */
export function canFlyWithLimbs(limbState) {
  return !isLimbTorn(limbState, 'legs')
}

export const SKILL_REQUIRED_LIMB = {
  wrist_laser: 'rightArm',
  sweep: 'rightArm',
  displacer: 'rightArm',
  rotary: 'rightArm',
  blades: 'rightArm',
  rv_blade: 'rightArm',
  hammer: 'rightArm',
  repulsor_right: 'rightArm',

  fire: 'leftArm',
  shield: 'leftArm',
  rv_shield: 'leftArm',
  tether: 'leftArm',
  repulsor_left: 'leftArm',

  salvo: 'shoulders',
  rockets: 'shoulders',
  rv_missiles: 'shoulders',
  turret: 'shoulders',
  crab: 'shoulders',
  shock: 'shoulders',
  signature: 'shoulders',
  fracture: 'shoulders',
  drones: 'shoulders',

  unibeam: 'torso',
  rv_unibeam: 'torso',
  rv_ult: 'torso'
}

export function requiredLimbForSkill(skillId) {
  return SKILL_REQUIRED_LIMB[skillId] || null
}

export function canUseSkillWithLimbs(skillId, limbState) {
  const req = requiredLimbForSkill(skillId)
  if (!req) return { ok: true, requiredLimb: null }
  if (isLimbTorn(limbState, req)) {
    return { ok: false, requiredLimb: req }
  }
  return { ok: true, requiredLimb: req }
}

/**
 * Picks the healthiest intact donor armor zone to supply nanotech mass
 * when a nanotech armor reconstructs a torn limb/weapon on demand.
 */
export function selectNanoDonorZone(targetZone, limbState) {
  if (!limbState?.zones) return null
  let bestZone = null
  let bestVal = LIMB_TORN_THRESHOLD + 0.16
  for (const z of ARMOR_LIMB_ZONES) {
    if (z === targetZone) continue
    const v = limbState.zones[z] ?? 0
    if (v > bestVal) {
      bestVal = v
      bestZone = z
    }
  }
  return bestZone
}

/**
 * Nanotech mass redistribution: strips nano particles from an intact donor zone
 * and moves them into the torn target zone so the requested skill or flight works.
 */
export function transferNanoMass(targetZone, limbState) {
  const donor = selectNanoDonorZone(targetZone, limbState)
  if (!donor) return { ok: false, donor: null, target: targetZone }
  const donorVal = limbState.zones[donor]
  const shift = clamp(donorVal - 0.18, 0.22, 0.45)
  limbState.zones[donor] = clamp(donorVal - shift, 0.12, 1)
  limbState.zones[targetZone] = clamp((limbState.zones[targetZone] ?? 0) + shift * 0.85, 0.42, 0.72)
  return { ok: true, donor, target: targetZone, transferred: shift }
}

/**
 * Passive nanotech self-repair tick (only active on nanotech suits).
 */
export function stepNanoLimbRegen(limbState, dt = 0.016, nanoRegenMult = 1) {
  if (!limbState?.zones) return false
  const rate = 0.0085 * Math.max(0.4, Number(nanoRegenMult) || 1) * clamp(dt, 0, 0.1)
  let changed = false
  for (const z of ARMOR_LIMB_ZONES) {
    if (limbState.zones[z] < 1) {
      limbState.zones[z] = clamp(limbState.zones[z] + rate, 0, 1)
      changed = true
    }
  }
  return changed
}

/**
 * Mechanical field repair tick while holding [R] (restores all torn limbs).
 */
export function stepFieldRepair(limbState, dt = 0.016, repairSpeedMult = 1) {
  if (!limbState?.zones) return { completed: false, progress: 0 }
  const needsRepair = ARMOR_LIMB_ZONES.some(z => limbState.zones[z] < 0.99)
  if (!needsRepair) {
    limbState.repairProgress = 0
    return { completed: false, progress: 0 }
  }
  const speed = 0.32 * Math.max(0.5, Number(repairSpeedMult) || 1)
  limbState.repairProgress = clamp((limbState.repairProgress || 0) + speed * clamp(dt, 0, 0.1), 0, 1)
  if (limbState.repairProgress >= 1) {
    for (const z of ARMOR_LIMB_ZONES) limbState.zones[z] = 1
    limbState.repairProgress = 0
    return { completed: true, progress: 1 }
  }
  return { completed: false, progress: limbState.repairProgress }
}

export function restoreAllLimbs(limbState) {
  if (!limbState?.zones) return
  for (const z of ARMOR_LIMB_ZONES) limbState.zones[z] = 1
  limbState.repairProgress = 0
}

/**
 * Computes knockback velocity impulse and stagger/ragdoll duration for hits.
 */
export function computeKnockbackImpulse({
  amount = 10,
  isPlayer = false,
  heavy = false,
  thrown = false,
  resistance = 1
} = {}) {
  const dmg = Math.max(0, Number(amount) || 0)
  const scale = Math.max(0.25, Number(resistance) || 1)
  if (isPlayer) {
    const horiz = clamp(dmg * 0.68 + (heavy ? 5.5 : 1.5), 2.5, 19) / scale
    const lift = clamp(heavy ? 5.2 : dmg >= 14 ? 3.4 : 1.1, 0, 8.5) / scale
    const stagger = clamp(heavy ? 0.58 : dmg >= 12 ? 0.36 : 0.18, 0.12, 0.85)
    return { horiz, lift, stagger, ragdoll: heavy || dmg >= 16 }
  }
  const horiz = clamp((thrown ? 29 : heavy ? 16.5 : 5.5 + dmg * 0.18), 3, 36) / scale
  const lift = clamp((thrown ? 10.5 : heavy ? 6.8 : 1.8), 0, 14) / scale
  const ragdoll = Boolean(thrown || heavy || dmg >= 38)
  const duration = ragdoll ? (thrown ? 1.45 : 0.85) : 0.35
  return { horiz, lift, stagger: duration, ragdoll }
}

/**
 * Computes throw velocity vector when hurling a grabbed enemy.
 */
export function computeThrowVelocity(dir = { x: 0, y: 0, z: -1 }, power = 32) {
  const len = Math.hypot(dir.x || 0, dir.y || 0, dir.z || 0)
  const nx = len > 1e-4 ? dir.x / len : 0
  const ny = len > 1e-4 ? dir.y / len : 0
  const nz = len > 1e-4 ? dir.z / len : -1
  return {
    x: nx * power,
    y: Math.max(4.5, ny * power + 5.2),
    z: nz * power
  }
}

/**
 * Steps a tumbling ragdoll body with gravity, ground bounce, spin damping, and rest settle.
 */
export function stepRagdollPhysics(state, dt = 1 / 60, floorY = 0) {
  const step = clamp(dt, 0, 0.05)
  state.vy -= 26.0 * step
  state.x += state.vx * step
  state.y += state.vy * step
  state.z += state.vz * step

  state.rx += state.wx * step
  state.ry += state.wy * step
  state.rz += state.wz * step

  const drag = Math.exp(-0.9 * step)
  state.vx *= drag
  state.vz *= drag
  const angDrag = Math.exp(-1.15 * step)
  state.wx *= angDrag
  state.wy *= angDrag
  state.wz *= angDrag

  let bounced = false
  let impactSpeed = 0
  if (state.y <= floorY) {
    state.y = floorY
    if (state.vy < -3.2) {
      impactSpeed = -state.vy
      state.vy = -state.vy * 0.36
      state.vx *= 0.68
      state.vz *= 0.68
      state.wx *= 0.62
      state.wz *= 0.62
      bounced = true
    } else {
      state.vy = 0
      state.vx *= Math.exp(-7.5 * step)
      state.vz *= Math.exp(-7.5 * step)
      state.wx *= Math.exp(-9.0 * step)
      state.wy *= Math.exp(-9.0 * step)
      state.wz *= Math.exp(-9.0 * step)
    }
  }
  return { bounced, impactSpeed }
}

/**
 * Pure solid capsule/OBB-approx separation for Formula 1 cars.
 * Cars are treated as oriented capsules along their heading so players
 * cannot walk or fly through the chassis, nose cone, or rear wing.
 */
export function separateFromOrientedCar(pos, vel, playerRadius, car) {
  if (!pos || !car) return false
  const cy = car.y ?? 0
  const height = car.height ?? 1.45
  if (pos.y > cy + height + playerRadius || pos.y + 1.8 < cy - 0.15) return false

  const cosH = Math.cos(car.heading || 0)
  const sinH = Math.sin(car.heading || 0)
  // Transform player into car local frame (car faces +Z local: fwd = (sinH, cosH), right = (cosH, -sinH))
  const dx = pos.x - car.x
  const dz = pos.z - car.z
  const localZ = dx * sinH + dz * cosH
  const localX = dx * cosH - dz * sinH

  const halfL = (car.length ?? 5.4) * 0.5 + playerRadius
  const halfW = (car.width ?? 2.15) * 0.5 + playerRadius

  if (Math.abs(localX) >= halfW || Math.abs(localZ) >= halfL) return false

  // Push out along shallowest penetration axis
  const penX = halfW - Math.abs(localX)
  const penZ = halfL - Math.abs(localZ)
  let pushLX = 0
  let pushLZ = 0
  if (penX < penZ) {
    pushLX = (localX >= 0 ? 1 : -1) * penX
  } else {
    pushLZ = (localZ >= 0 ? 1 : -1) * penZ
  }
  const wx = pushLX * cosH + pushLZ * sinH
  const wz = -pushLX * sinH + pushLZ * cosH
  pos.x += wx
  pos.z += wz

  if (vel) {
    const nLen = Math.hypot(wx, wz)
    if (nLen > 1e-5) {
      const nx = wx / nLen
      const nz = wz / nLen
      const vn = vel.x * nx + vel.z * nz
      if (vn < 0) {
        vel.x -= nx * vn * 1.15
        vel.z -= nz * vn * 1.15
      }
    }
  }
  return true
}

/**
 * Pure solid separation for F1 circuit inner/outer safety barriers along the track spline.
 */
export function separateFromBarrierSegment(pos, vel, playerRadius, a, b, barrierHeight = 2.0) {
  if (!pos || !a || !b) return false
  const baseY = a.y ?? 0
  if (pos.y > baseY + barrierHeight + playerRadius || pos.y + 1.8 < baseY - 0.5) return false

  const abx = b.x - a.x
  const abz = b.z - a.z
  const abLen2 = abx * abx + abz * abz
  if (abLen2 < 1e-6) return false
  const t = clamp(((pos.x - a.x) * abx + (pos.z - a.z) * abz) / abLen2, 0, 1)
  const cx = a.x + abx * t
  const cz = a.z + abz * t
  const dx = pos.x - cx
  const dz = pos.z - cz
  const minDist = playerRadius + 0.42
  const dist2 = dx * dx + dz * dz
  if (dist2 >= minDist * minDist) return false
  const dist = Math.sqrt(dist2)
  const nx = dist > 1e-5 ? dx / dist : 1
  const nz = dist > 1e-5 ? dz / dist : 0
  const push = minDist - dist
  pos.x += nx * push
  pos.z += nz * push
  if (vel) {
    const vn = vel.x * nx + vel.z * nz
    if (vn < 0) {
      vel.x -= nx * vn * 1.05
      vel.z -= nz * vn * 1.05
    }
  }
  return true
}

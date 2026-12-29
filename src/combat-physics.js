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

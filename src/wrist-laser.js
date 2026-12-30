import * as T from 'three'
import { beamFactory } from './fx32.js'

const V = T.Vector3
const UP = new V(0, 1, 0)
const LASER_CRIMSON = 0xff1e42
const LASER_CORE = 0xffd8e0

// Pure state machine + 3D crimson cutting beam VFX for the forearm Wrist Laser.
export const WRIST_LASER_DURATION = 2.2
export const WRIST_LASER_COOLDOWN = 4.5
export const WRIST_LASER_TICK_INTERVAL = 0.06
export const WRIST_LASER_RANGE = 220

export function createWristLaserState() {
  return {
    active: false,
    timeLeft: 0,
    cooldown: 0,
    tickAccum: 0
  }
}

export function resetWristLaserState(state, resetCooldown = true) {
  state.active = false
  state.timeLeft = 0
  state.tickAccum = 0
  if (resetCooldown) state.cooldown = 0
  return state
}

export function triggerWristLaser(state, { canFire = true } = {}) {
  if (!canFire) return { triggered: false, reason: 'busy' }
  if (state.active) return { triggered: false, reason: 'busy' }
  if (state.cooldown > 0) return { triggered: false, reason: 'cooldown' }
  state.active = true
  state.timeLeft = WRIST_LASER_DURATION
  state.cooldown = WRIST_LASER_COOLDOWN
  state.tickAccum = 0
  return { triggered: true }
}

export function stepWristLaser(state, { dt = 0, canFire = true } = {}) {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0
  state.cooldown = Math.max(0, state.cooldown - safeDt)

  let shouldDamageTick = false
  if (state.active) {
    if (!canFire) {
      state.active = false
      state.timeLeft = 0
      state.tickAccum = 0
    } else {
      // Emit immediately on first frame (tickAccum === 0), then every interval
      if (state.tickAccum <= 0) {
        shouldDamageTick = true
        state.tickAccum = WRIST_LASER_TICK_INTERVAL
      } else {
        state.tickAccum -= safeDt
        if (state.tickAccum <= 0) {
          shouldDamageTick = true
          state.tickAccum += WRIST_LASER_TICK_INTERVAL
        }
      }
      state.timeLeft -= safeDt
      if (state.timeLeft <= 0) {
        state.active = false
        state.timeLeft = 0
        state.tickAccum = 0
      }
    }
  }

  return {
    active: state.active,
    timeLeft: state.timeLeft,
    cooldown: state.cooldown,
    progress: state.active ? Math.max(0, Math.min(1, 1 - state.timeLeft / WRIST_LASER_DURATION)) : 0,
    shouldDamageTick
  }
}

export function createWristLaserFx(scene, hero) {
  const group = new T.Group()
  group.name = 'Wrist Laser FX'
  scene.add(group)

  const radiance = beamFactory(group)
  const beam = radiance.make('Wrist Laser Conduit')
  beam.material.side = T.DoubleSide

  const coreMat = new T.MeshBasicMaterial({
    color: LASER_CORE,
    transparent: true,
    opacity: 0.92,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide
  })
  const coreBeam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10, 1, true), coreMat)
  coreBeam.name = 'Wrist Laser Filament'
  coreBeam.visible = false
  group.add(coreBeam)

  const muzzleOrbMat = new T.MeshBasicMaterial({
    color: 0xff8095,
    transparent: true,
    opacity: 0.9,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  })
  const muzzleOrb = new T.Mesh(new T.SphereGeometry(0.045, 12, 8), muzzleOrbMat)
  muzzleOrb.name = 'Wrist Laser Muzzle Glow'
  muzzleOrb.visible = false
  group.add(muzzleOrb)

  const impactOrbMat = new T.MeshBasicMaterial({
    color: 0xff5a2c,
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  })
  const impactOrb = new T.Mesh(new T.SphereGeometry(0.095, 12, 8), impactOrbMat)
  impactOrb.name = 'Wrist Laser Impact Glow'
  impactOrb.visible = false
  group.add(impactOrb)

  const muzzleLight = new T.PointLight(0xff2a4b, 0, 9)
  const impactLight = new T.PointLight(0xff5228, 0, 8)
  group.add(muzzleLight, impactLight)

  const axis = new V()
  const fallbackOrigin = new V()

  function resolveOrigin(out = fallbackOrigin) {
    if (hero?.wristLaserMuzzle?.getWorldPosition) return hero.wristLaserMuzzle.getWorldPosition(out)
    if (hero?.palms?.[1]?.getWorldPosition) return hero.palms[1].getWorldPosition(out)
    return out
  }

  function reset() {
    beam.visible = false
    coreBeam.visible = false
    muzzleOrb.visible = false
    impactOrb.visible = false
    muzzleLight.intensity = 0
    impactLight.intensity = 0
  }

  function update({ origin, end, dir, time = 0, detail = 1 } = {}) {
    const start = origin || resolveOrigin()
    if (!start || !end) {
      reset()
      return
    }
    const len = axis.subVectors(end, start).length()
    if (len < 0.01) {
      reset()
      return
    }
    const unitDir = dir || axis.clone().multiplyScalar(1 / len)
    const shimmer = 1 + 0.14 * Math.sin(time * 58)
    const outerRadius = 0.082 * shimmer

    const u = beam.material.uniforms
    u.ink.value.setHex(LASER_CRIMSON)
    u.drive.value.set(3.8, 1.85, 0.015)
    u.detail.value = detail
    radiance.draw(beam, start, end, outerRadius, time, 1, -1)

    coreBeam.visible = true
    coreBeam.position.copy(start).lerp(end, 0.5)
    coreBeam.scale.set(0.022 * shimmer, len, 0.022 * shimmer)
    coreBeam.quaternion.setFromUnitVectors(UP, axis.copy(end).sub(start).multiplyScalar(1 / len))

    muzzleOrb.visible = true
    muzzleOrb.position.copy(start)
    muzzleOrb.scale.setScalar(0.85 + 0.25 * Math.sin(time * 52))

    impactOrb.visible = true
    impactOrb.position.copy(end)
    impactOrb.scale.setScalar(0.8 + 0.35 * Math.cos(time * 48))

    muzzleLight.position.copy(start).addScaledVector(unitDir, 0.12)
    muzzleLight.intensity = 5.5 + 1.5 * Math.sin(time * 54)
    impactLight.position.copy(end).addScaledVector(unitDir, -0.2)
    impactLight.intensity = 7.0 + 2.0 * Math.cos(time * 46)
  }

  return {
    group,
    beam,
    coreBeam,
    muzzleOrb,
    impactOrb,
    update,
    reset
  }
}

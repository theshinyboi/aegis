import * as T from 'three'
import { beamFactory, coreFlux } from './fx32.js'

const V = T.Vector3
const clamp = T.MathUtils.clamp
const WEAPONS_AMBER = 0xffaa38
const WEAPONS_HOT = 0xfff3d4

// 3D VFX renderer for the 4-second right-arm repulsor charged beam shot and
// Arc Power Weapons mode continuous right-arm Uni-Beam.
// Reuses AEGIS's Conduit shader (beamFactory) and CoreFlux induction shader (fx32.js).
export function createChargedBeamFx(scene, hero) {
  const group = new T.Group()
  group.name = 'Right Arm Charged Beam FX'
  scene.add(group)

  const radiance = beamFactory(group)
  const beam = radiance.make('Right Arm Charged Beam')
  beam.material.side = T.DoubleSide
  const flux = coreFlux(group)

  const ringMat = new T.MeshBasicMaterial({
    color: 0x7ceeff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide
  })
  const innerRingMat = new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide
  })
  const orbMat = new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  })

  const chargeRing = new T.Group()
  chargeRing.name = 'Right Arm Charge Rings'
  const outerRing = new T.Mesh(new T.TorusGeometry(0.18, 0.0075, 8, 28), ringMat)
  const innerRing = new T.Mesh(new T.TorusGeometry(0.095, 0.0055, 8, 22), innerRingMat)
  const chargeOrb = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), orbMat)
  chargeRing.add(outerRing, innerRing, chargeOrb)
  chargeRing.visible = false
  group.add(chargeRing)

  const light = new T.PointLight(0x7ceeff, 0, 8)
  group.add(light)

  const tintColor = new T.Color()
  const baseColor = new T.Color()
  const hotColor = new T.Color(WEAPONS_HOT)
  const fallbackOrigin = new V()

  function resolveOrigin(out = fallbackOrigin) {
    if (hero?.palms?.[1]) return hero.palms[1].getWorldPosition(out)
    return out
  }

  function resolveTint(color, weaponsMode, pulse = 0) {
    baseColor.set(color ?? 0x68e8ff)
    if (weaponsMode) {
      tintColor.setHex(WEAPONS_AMBER).lerp(hotColor, clamp(pulse, 0, 0.72))
    } else {
      tintColor.copy(baseColor).lerp(hotColor, clamp(pulse * 0.45, 0, 0.45))
    }
    return tintColor
  }

  function reset() {
    beam.visible = false
    flux.mesh.visible = false
    chargeRing.visible = false
    light.intensity = 0
    ringMat.opacity = 0
    innerRingMat.opacity = 0
    orbMat.opacity = 0
  }

  function hideBeam() {
    beam.visible = false
  }

  function hideCharge() {
    chargeRing.visible = false
    flux.mesh.visible = false
    light.intensity *= 0.65
  }

  function updateCharge({
    origin,
    dir,
    camera,
    progress = 0,
    ready = false,
    weaponsMode = false,
    color = 0x68e8ff,
    time = 0,
    dt = 1 / 60,
    detail = 1
  } = {}) {
    const p = clamp(progress, 0, 1)
    if (p <= 0.001 && !ready) {
      hideCharge()
      return
    }
    const at = origin || resolveOrigin()
    const pulse = ready ? 0.55 + 0.45 * Math.sin(time * 28) : 0.2 * Math.sin(time * (10 + 18 * p))
    const tint = resolveTint(color, weaponsMode, ready ? 0.55 + 0.2 * pulse : p * 0.35)

    chargeRing.visible = true
    chargeRing.position.copy(at)
    if (camera?.position) chargeRing.lookAt(camera.position)

    const outerScale = ready ? 0.58 + 0.06 * Math.sin(time * 28) : 1.12 - 0.52 * p
    outerRing.scale.setScalar(outerScale)
    innerRing.scale.setScalar(0.55 + 0.42 * p + (ready ? 0.05 * Math.cos(time * 34) : 0))
    innerRing.rotation.z += dt * (4 + 18 * p)
    outerRing.rotation.z -= dt * (2 + 7 * p)
    chargeOrb.scale.setScalar(0.24 + 0.60 * p + (ready ? 0.12 * pulse : 0))

    ringMat.color.copy(tint)
    ringMat.opacity = clamp(0.10 + 0.30 * p + (ready ? 0.08 : 0), 0, 0.48)
    innerRingMat.color.copy(hotColor).lerp(tint, 0.35)
    innerRingMat.opacity = clamp(0.08 + 0.34 * p, 0, 0.46)
    orbMat.color.copy(hotColor).lerp(tint, 0.28)
    orbMat.opacity = clamp(0.14 + 0.36 * p, 0, 0.54)

    if (dir) {
      flux.show(at, dir, tint.getHex(), 0.08 + 0.32 * p, time, -1, 0, detail)
    }
    light.color.copy(tint)
    light.position.copy(at)
    light.intensity = 0.45 + 2.0 * p * p + (ready ? 1.0 * pulse : 0)
  }

  function updateBurst({
    origin,
    end,
    dir,
    age = 0,
    duration = 0.48,
    weaponsMode = false,
    color = 0x68e8ff,
    time = 0,
    fx,
    detail = 1
  } = {}) {
    if (!origin || !end || !dir) {
      beam.visible = false
      return
    }
    const u = clamp(age / Math.max(0.05, duration), 0, 1)
    if (u >= 1) {
      beam.visible = false
      flux.mesh.visible = false
      light.intensity = 0
      return
    }
    chargeRing.visible = false
    const tint = resolveTint(color, weaponsMode, 0.35 * (1 - u))
    const width = (1 - u * u * u) * (0.94 + 0.12 * Math.sin(time * 88))
    const uCore = beam.material.uniforms
    uCore.ink.value.copy(tint)
    uCore.drive.value.set(2.1, 1.08, 0.125)
    uCore.detail.value = detail
    radiance.draw(beam, origin, end, 0.72 * width, time, 1 - u * 0.65, u)

    const len = origin.distanceTo(end)
    flux.show(origin, dir, tint.getHex(), width, time, u, len, detail)
    fx?.pressure?.(origin, end, tint.getHex(), 0.62 * width, 0.95 * width, u, time, 2, 0.92)

    light.color.copy(tint)
    light.position.copy(origin).addScaledVector(dir, 0.48)
    light.intensity = 22 * (1 - u) * (1 - u)
  }

  function updateContinuous({
    origin,
    end,
    dir,
    color = 0x68e8ff,
    time = 0,
    fx,
    detail = 1
  } = {}) {
    if (!origin || !end || !dir) {
      beam.visible = false
      return
    }
    chargeRing.visible = false
    const tint = resolveTint(color, true, 0.25 + 0.2 * Math.sin(time * 26))
    const pulse = 1 + 0.08 * Math.sin(time * 38)
    const radius = 0.44 * pulse
    const uCore = beam.material.uniforms
    uCore.ink.value.copy(tint)
    uCore.drive.value.set(2.9, 1.24, 0.1)
    uCore.detail.value = detail
    radiance.draw(beam, origin, end, radius, time, 1, -1)

    const len = origin.distanceTo(end)
    flux.show(origin, dir, tint.getHex(), 0.96, time, (time * 1.4) % 1, len, detail)
    fx?.pressure?.(origin, end, tint.getHex(), 0.36, 0.92, 0, time * 1.2, 2, 1.2)

    light.color.copy(tint)
    light.position.copy(origin).addScaledVector(dir, 0.55)
    light.intensity = 16 + 4.5 * Math.sin(time * 42)
  }

  return {
    group,
    beam,
    flux,
    chargeRing,
    reset,
    hideBeam,
    hideCharge,
    updateCharge,
    updateBurst,
    updateContinuous
  }
}

// Pure skeletal retargeting, mesh classification, and weapon-phase logic for
// Iron Monger boss replacement (models/iron_man_mark_1.glb).
// DOM/loader-free so Node unit tests verify every invariant directly.

export const IRON_MONGER_SCALE = 1.04

export const IRON_MONGER_PBR = Object.freeze({
  metalness: 0.78,
  roughnessScale: 0.84,
  minRoughness: 0.24,
  maxRoughness: 0.74,
  envMapIntensity: 1.28,
  baseGlassEmissive: 2.2,
  overdriveGlassEmissive: 4.0
})

// Ordered parent-to-child UE5 bone mapping to src/bosses.js patrolKit skeleton.
// patrolKit actor faces +Z locally (bosses.js rotates actor by PI to face -Z).
export const IRON_MONGER_BONE_MAP = Object.freeze([
  { bone: 'pelvis_08',       joint: 'hips',  side: 0,  weight: 1.0 },
  { bone: 'spine_01_09',     joint: 'chest', side: 0,  weight: 0.25 },
  { bone: 'spine_02_010',    joint: 'chest', side: 0,  weight: 0.45 },
  { bone: 'spine_03_011',    joint: 'chest', side: 0,  weight: 0.68 },
  { bone: 'spine_04_012',    joint: 'chest', side: 0,  weight: 0.86 },
  { bone: 'spine_05_013',    joint: 'chest', side: 0,  weight: 1.0 },
  { bone: 'neck_01_0226',    joint: 'head',  side: 0,  weight: 0.45 },
  { bone: 'head_0228',       joint: 'head',  side: 0,  weight: 1.0 },
  // Left arm (GLB +X in +Z-facing patrolKit corresponds to side +1)
  { bone: 'upperarm_l_015',  joint: 'arm',   side: 1,  weight: 1.0 },
  { bone: 'lowerarm_l_016',  joint: 'elbow', side: 1,  weight: 1.0 },
  { bone: 'hand_l_017',      joint: 'fist',  side: 1,  weight: 1.0 },
  // Right arm (GLB -X in +Z-facing patrolKit corresponds to side -1)
  { bone: 'upperarm_r_0123', joint: 'arm',   side: -1, weight: 1.0 },
  { bone: 'lowerarm_r_0124', joint: 'elbow', side: -1, weight: 1.0 },
  { bone: 'hand_r_0125',     joint: 'fist',  side: -1, weight: 1.0 },
  // Left leg
  { bone: 'thigh_l_0306',    joint: 'thigh', side: 1,  weight: 1.0 },
  { bone: 'calf_l_0307',     joint: 'calf',  side: 1,  weight: 1.0 },
  { bone: 'foot_l_0321',     joint: 'foot',  side: 1,  weight: 1.0 },
  // Right leg
  { bone: 'thigh_r_05',      joint: 'thigh', side: -1, weight: 1.0 },
  { bone: 'calf_r_0327',     joint: 'calf',  side: -1, weight: 1.0 },
  { bone: 'foot_r_0355',     joint: 'foot',  side: -1, weight: 1.0 }
])

/**
 * Classifies the 8 skinned meshes in models/iron_man_mark_1.glb.
 */
export function classifyIronMongerMesh(name = '', matName = '') {
  const combined = `${name} ${matName}`
  if (/Glass|Object_695/i.test(combined)) return 'glass'
  if (/Railgun_L|Object_697/i.test(combined)) return 'railgunL'
  if (/Railgun_R|Object_698/i.test(combined)) return 'railgunR'
  if (/FloatingGun|Object_699/i.test(combined)) return 'floatingGun'
  return 'armor'
}

/**
 * Computes weapon deployment, glass emissive surge, and dorsal pod motion for
 * Iron Monger across Phase I (Twin Railguns) and Phase II (Overdrive + FloatingGun_02).
 */
export function computeIronMongerWeaponState({
  phase = 1,
  strikeTimer = 0,
  telegraphTimer = 0,
  flash = 0,
  time = 0
} = {}) {
  const isPhase2 = phase >= 2
  const strike = Math.max(0, Math.min(1, strikeTimer / 0.28))
  const telegraph = telegraphTimer > 0 ? Math.max(0, Math.min(1, 1 - telegraphTimer / 0.85)) : 0
  const hurt = Math.max(0, Math.min(1, flash / 0.18))

  const floatingGun = isPhase2 || telegraph > 0.25
  const gunFloatY = floatingGun ? Math.sin(time * 3.8) * 0.045 + (isPhase2 ? 0.08 : 0.03) : 0
  const gunFloatZ = floatingGun ? -0.06 * (isPhase2 ? 1 : 0.5) - 0.05 * strike : 0

  let glassEmissive = isPhase2
    ? IRON_MONGER_PBR.overdriveGlassEmissive + 0.65 * Math.sin(time * 8)
    : IRON_MONGER_PBR.baseGlassEmissive
  if (telegraph > 0.01) glassEmissive = Math.max(glassEmissive, 3.2 + 2.8 * telegraph)
  if (hurt > 0.01) glassEmissive = Math.max(glassEmissive, 5.5)

  return {
    railguns: true,
    floatingGun,
    gunFloatY,
    gunFloatZ,
    railgunEmissive: strike * 2.2 + telegraph * 1.4,
    glassEmissive,
    hitFlash: hurt,
    telegraph
  }
}

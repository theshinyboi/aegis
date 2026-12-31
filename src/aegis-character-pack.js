import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

// Shared character & NPC GLB pack loader + pure animation/skeleton helpers for AEGIS.
// Implements models/AEGIS_INTEGRATION_GUIDE.md:
// - Tony Stark (aegis_tony_claude.glb): 1.81 m, 13-bone AEGIS rig, 8 baked AnimationClips,
//   glowing Mark 50 Arc Reactor emissiveMap preserved, hipRestPos delta compensation.
// - 11 GTA III NPCs (aegis_gta_*.glb): 1.73 m–1.83 m baked stature scale, 13-bone AEGIS rig,
//   2 baked AnimationClips (walk @ ~1.42 m/s, run @ ~4.8 m/s), cloned strictly with
//   SkeletonUtils.clone() so each SkinnedMesh owns its own skeleton bones.

export const AEGIS_HUMANOID_BONES = [
  'hip', 'spine', 'head',
  'armL', 'elbowL', 'armR', 'elbowR',
  'thighL', 'kneeL', 'ankleL',
  'thighR', 'kneeR', 'ankleR'
]

export const WALK_REF_SPEED = 1.42
export const RUN_REF_SPEED = 4.8
export const NPC_CROSSFADE_SEC = 0.20
export const TONY_CROSSFADE_SEC = 0.18
export const HIP_BASELINE_Y = 0.90

export const TONY_CLAUDE_META = {
  id: 'tony_claude',
  name: 'Tony Stark (Infinity War Stealth Track Suit)',
  file: '/models/glb/aegis_tony_claude.glb',
  targetHeight: 1.81,
  hipRestPos: [-0.00452, 0.96982, -0.00034],
  clips: ['idle', 'walk', 'run', 'jump', 'fall', 'wave', 'check_wrist', 'look_around']
}

export const GTA_NPC_CATALOG = [
  { id: 'gta_navy_suit', name: 'Navy Suit Pedestrian', role: 'Suit & Fedora', file: '/models/glb/aegis_gta_navy_suit.glb', targetHeight: 1.81, tags: ['city', 'pier', 'crew', 'exec'] },
  { id: 'gta_olive_suit', name: 'Olive Suit Pedestrian', role: 'Olive Overcoat', file: '/models/glb/aegis_gta_olive_suit.glb', targetHeight: 1.80, tags: ['city', 'pier', 'gang'] },
  { id: 'gta_lc_red', name: 'LC Street Guy', role: 'Red Vest & Jeans', file: '/models/glb/aegis_gta_lc_red.glb', targetHeight: 1.78, tags: ['city', 'pier', 'gang'] },
  { id: 'gta_brown_coat', name: 'Brown Coat Woman', role: 'Downtown Citizen', file: '/models/glb/aegis_gta_brown_coat.glb', targetHeight: 1.73, tags: ['city', 'pier'] },
  { id: 'gta_dark_jacket', name: 'Dark Jacket Guy', role: 'Charcoal Street Jacket', file: '/models/glb/aegis_gta_dark_jacket.glb', targetHeight: 1.82, tags: ['city', 'pier', 'gang', 'crew'] },
  { id: 'gta_dark_blazer', name: 'Businesswoman (Dark Suit)', role: 'Tower Executive', file: '/models/glb/aegis_gta_dark_blazer.glb', targetHeight: 1.74, tags: ['city', 'pier', 'crew', 'exec'] },
  { id: 'gta_lib_worker', name: 'FBI Agent', role: 'Suit & Khaki Pants', file: '/models/glb/aegis_gta_lib_worker.glb', targetHeight: 1.82, tags: ['city', 'pier', 'crew', 'gang'] },
  { id: 'gta_purple_coat', name: 'Purple Coat Woman', role: 'Midtown Pedestrian', file: '/models/glb/aegis_gta_purple_coat.glb', targetHeight: 1.75, tags: ['city', 'pier'] },
  { id: 'gta_charcoal_suit', name: 'Charcoal Suit Guy', role: 'Executive Bodyguard', file: '/models/glb/aegis_gta_charcoal_suit.glb', targetHeight: 1.80, tags: ['city', 'pier', 'crew', 'gang', 'exec'] },
  { id: 'gta_tan_suit', name: 'Tan Suit Woman', role: 'City Commuter', file: '/models/glb/aegis_gta_tan_suit.glb', targetHeight: 1.74, tags: ['city', 'pier'] },
  { id: 'gta_bomber_jacket', name: 'Pinstripe Mobster', role: 'High-Detail Pinstripe Suit', file: '/models/glb/aegis_gta_bomber_jacket.glb', targetHeight: 1.83, tags: ['city', 'pier', 'gang'] }
]

const NPC_BY_TAG = {
  all: GTA_NPC_CATALOG,
  city: GTA_NPC_CATALOG,
  pier: GTA_NPC_CATALOG,
  gang: GTA_NPC_CATALOG.filter(m => m.tags.includes('gang')),
  crew: GTA_NPC_CATALOG.filter(m => m.tags.includes('crew')),
  exec: GTA_NPC_CATALOG.filter(m => m.tags.includes('exec'))
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

export function computeWalkTimeScale(speed) {
  if (!Number.isFinite(speed) || speed < 0.08) return 0
  return clamp(speed / WALK_REF_SPEED, 0.3, 2.8)
}

export function computeRunTimeScale(speed) {
  if (!Number.isFinite(speed) || speed < 0.08) return 0
  return clamp(speed / RUN_REF_SPEED, 0.45, 2.6)
}

export function computeHipDeltaPosition(hipRest, hipX = 0, hipY = HIP_BASELINE_Y, baselineY = HIP_BASELINE_Y) {
  const rx = Array.isArray(hipRest) ? hipRest[0] : (hipRest?.x ?? 0)
  const ry = Array.isArray(hipRest) ? hipRest[1] : (hipRest?.y ?? HIP_BASELINE_Y)
  const rz = Array.isArray(hipRest) ? hipRest[2] : (hipRest?.z ?? 0)
  return [rx + hipX, ry + (hipY - baselineY), rz]
}

export function pickNpcArchetype(seed, roleFilter = 'all') {
  const list = NPC_BY_TAG[roleFilter] || GTA_NPC_CATALOG
  const idx = Math.abs(Math.trunc(Number.isFinite(seed) ? seed : 0)) % list.length
  return list[idx]
}

export function resolveTonyClipState({
  weight = 0,
  run = 0,
  speed = 0,
  airborne = false,
  jumping = false,
  vy = 0,
  calling = false,
  emote = null
} = {}) {
  if (airborne) {
    const isJump = !!jumping || vy > 1.2
    return { clip: isJump ? 'jump' : 'fall', timeScale: 1, loop: !isJump }
  }
  if (calling) {
    return { clip: 'check_wrist', timeScale: 1.15, loop: true }
  }
  if (emote && TONY_CLAUDE_META.clips.includes(emote)) {
    return { clip: emote, timeScale: 1, loop: false }
  }
  if (weight > 0.14) {
    if (run > 0.45) {
      const spd = speed > 0.1 ? speed : RUN_REF_SPEED * (0.72 + 0.32 * run)
      return { clip: 'run', timeScale: computeRunTimeScale(spd), loop: true }
    }
    const spd = speed > 0.1 ? speed : WALK_REF_SPEED * (0.55 + 0.72 * weight)
    return { clip: 'walk', timeScale: computeWalkTimeScale(spd), loop: true }
  }
  return { clip: 'idle', timeScale: 1, loop: true }
}

export function preserveRootScale(scaleTarget, baseScale, multiplier = 1) {
  scaleTarget.set(
    baseScale.x * multiplier,
    baseScale.y * multiplier,
    baseScale.z * multiplier
  )
  return scaleTarget
}

export function unpackCharacterPack(buffer) {
  const view = new DataView(buffer)
  const headerLen = view.getUint32(0, true)
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLen)))
  const entries = new Map()
  let offset = 4 + headerLen
  for (const item of manifest) {
    const [id, byteLength, pad = 0] = item
    entries.set(id, buffer.slice(offset, offset + byteLength))
    offset += byteLength + pad
  }
  return entries
}

// ---------------------------------------------------------------------------
// Runtime GLB Cache, Loader & SkeletonUtils.clone Instantiator
// ---------------------------------------------------------------------------

const templates = new Map()
const readyListeners = new Set()
let loadPromise = null
let packReady = false
let packFailed = false

function resolveCharPackUrl() {
  if (typeof __CHAR_PACK_URL__ === 'string' && __CHAR_PACK_URL__) return __CHAR_PACK_URL__
  if (typeof globalThis.__AEGIS_CHAR_PACK_URL__ === 'string' && globalThis.__AEGIS_CHAR_PACK_URL__) {
    return globalThis.__AEGIS_CHAR_PACK_URL__
  }
  return ''
}

function configureTemplate(id, gltf) {
  const scene = gltf.scene
  scene.updateMatrixWorld(true)
  let hipRestPos = null
  const isHero = id === TONY_CLAUDE_META.id
  scene.traverse(obj => {
    if (obj.isBone && obj.name === 'hip') {
      obj.userData.restPos = obj.position.clone()
      hipRestPos = obj.position.clone()
    }
    if (obj.isMesh) {
      obj.castShadow = isHero
      obj.receiveShadow = true
      if (obj.isSkinnedMesh) {
        obj.frustumCulled = true
        obj.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.8)
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of mats) {
        if (!mat) continue
        mat.toneMapped = true
        if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace
        if (mat.emissiveMap) {
          mat.emissiveMap.colorSpace = THREE.SRGBColorSpace
          if (mat.emissive && mat.emissive.r === 0 && mat.emissive.g === 0 && mat.emissive.b === 0) {
            mat.emissive.setHex(0xffffff)
          }
          if (!(mat.emissiveIntensity > 0)) mat.emissiveIntensity = 1.35
        }
        mat.needsUpdate = true
      }
    }
  })
  const entry = {
    id,
    scene,
    animations: gltf.animations || [],
    hipRestPos: hipRestPos || new THREE.Vector3(0, HIP_BASELINE_Y, 0.01)
  }
  templates.set(id, entry)
  return entry
}

function parseGlbArrayBuffer(loader, buffer) {
  return new Promise((resolve, reject) => {
    loader.parse(buffer, '', resolve, reject)
  })
}

async function fetchPackBuffer() {
  if (typeof globalThis.__fetchCharPack__ === 'function') {
    const buf = await globalThis.__fetchCharPack__()
    if (buf) return buf
  }
  const url = resolveCharPackUrl()
  if (url && typeof fetch === 'function') {
    const res = await fetch(url, { credentials: 'same-origin' })
    if (res.ok) return await res.arrayBuffer()
  }
  return null
}

export function isCharacterPackReady() {
  return packReady
}

export function hasCharacterTemplate(id) {
  return templates.has(id)
}

export function getLoadedNpcIds() {
  return GTA_NPC_CATALOG.map(m => m.id).filter(id => templates.has(id))
}

export function onCharacterPackReady(cb) {
  if (typeof cb !== 'function') return () => {}
  if (packReady) {
    queueMicrotask(() => {
      try { cb() } catch (err) { console.warn('[AEGIS chars] listener error:', err) }
    })
    return () => {}
  }
  readyListeners.add(cb)
  return () => readyListeners.delete(cb)
}

export function ensureCharacterPackLoaded() {
  if (packReady) return Promise.resolve(true)
  if (loadPromise) return loadPromise
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve(false)
  }

  loadPromise = (async () => {
    const loader = new GLTFLoader()
    const isFile = typeof location !== 'undefined' && location.protocol === 'file:'
    const resolveFileUrl = p => (isFile && p.startsWith('/')) ? ('.' + p) : p
    try {
      const packBuf = await fetchPackBuffer()
      if (packBuf) {
        const entries = unpackCharacterPack(packBuf)
        await Promise.allSettled(
          Array.from(entries.entries())
            .filter(([id]) => !templates.has(id))
            .map(async ([id, glbBuf]) => {
              try {
                const gltf = await parseGlbArrayBuffer(loader, glbBuf)
                if (gltf?.scene) configureTemplate(id, gltf)
              } catch (err) {
                console.warn('[AEGIS chars] Failed to parse packed GLB', id, err?.message || err)
              }
            })
        )
      } else if (isFile) {
        packReady = false
        packFailed = true
        if (typeof document !== 'undefined' && document.body) {
          document.body.dataset.charPack = 'offline'
        }
        return false
      } else {
        const allItems = [
          { id: TONY_CLAUDE_META.id, file: TONY_CLAUDE_META.file },
          ...GTA_NPC_CATALOG.map(m => ({ id: m.id, file: m.file }))
        ].filter(item => !templates.has(item.id))
        await Promise.allSettled(
          allItems.map(async item => {
            const url = resolveFileUrl(item.file)
            try {
              const gltf = await loader.loadAsync(url)
              if (gltf?.scene) configureTemplate(item.id, gltf)
            } catch (err) {
              console.warn('[AEGIS chars] Failed to load GLB', url, err?.message || err)
            }
          })
        )
      }

      packReady = templates.size > 0
      if (!packReady) loadPromise = null
      if (typeof document !== 'undefined' && document.body) {
        document.body.dataset.charPack = packReady ? 'ready' : 'empty'
        if (templates.has(TONY_CLAUDE_META.id)) {
          document.body.dataset.tonyClaude = 'ready'
        }
        document.body.dataset.gtaNpcCount = String(getLoadedNpcIds().length)
      }
      if (packReady) {
        for (const fn of Array.from(readyListeners)) {
          try { fn() } catch (err) { console.warn('[AEGIS chars] listener error:', err) }
        }
        readyListeners.clear()
      }
      return packReady
    } catch (err) {
      packFailed = true
      loadPromise = null
      console.warn('[AEGIS chars] Pack load fallback:', err?.message || err)
      return false
    }
  })()

  return loadPromise
}

function collectHumanoidBones(root) {
  const bones = {}
  root.traverse(obj => {
    if (obj.isBone && AEGIS_HUMANOID_BONES.includes(obj.name)) {
      bones[obj.name] = obj
    }
  })
  if (bones.hip) {
    bones.hip.userData.restPos = bones.hip.position.clone()
  }
  return bones
}

export function createTonyClaudeInstance() {
  const tpl = templates.get(TONY_CLAUDE_META.id)
  if (!tpl) return null

  const root = SkeletonUtils.clone(tpl.scene)
  root.name = 'Tony Stark · Claude Stealth Track Suit'
  const bones = collectHumanoidBones(root)
  const hipRest = bones.hip?.userData?.restPos?.clone() || tpl.hipRestPos.clone()

  const mixer = new THREE.AnimationMixer(root)
  const actions = {}
  for (const clip of tpl.animations) {
    actions[clip.name] = mixer.clipAction(clip)
  }

  let activeClip = 'idle'
  let activeEmote = null
  let emoteTime = 0
  let emoteDuration = 0
  let appliedHeadYaw = 0
  let appliedHeadPitch = 0

  if (actions.idle) {
    actions.idle.play()
  }

  function crossfadeTo(name, duration = TONY_CROSSFADE_SEC, loop = true) {
    if (!actions[name] || activeClip === name) return
    const prev = actions[activeClip]
    const next = actions[name]
    next.reset()
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
    next.clampWhenFinished = !loop
    next.enabled = true
    next.setEffectiveWeight(1)
    next.play()
    if (prev && prev !== next) {
      prev.crossFadeTo(next, duration, false)
    }
    activeClip = name
  }

  function triggerEmote(name) {
    if (!actions[name]) return false
    activeEmote = name
    emoteTime = 0
    emoteDuration = actions[name].getClip()?.duration || 2.2
    crossfadeTo(name, 0.16, false)
    return true
  }

  function update(dt, state = {}) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
    if (activeEmote) {
      emoteTime += safeDt
      if (state.weight > 0.25 || state.airborne || emoteTime >= emoteDuration - 0.12) {
        activeEmote = null
      }
    }

    const desired = resolveTonyClipState({
      ...state,
      emote: activeEmote
    })

    if (actions[desired.clip]) {
      crossfadeTo(desired.clip, TONY_CROSSFADE_SEC, desired.loop)
      actions[desired.clip].timeScale = desired.timeScale
    }

    if (bones.head && (appliedHeadYaw || appliedHeadPitch)) {
      bones.head.rotation.y -= appliedHeadYaw
      bones.head.rotation.x -= appliedHeadPitch
      appliedHeadYaw = 0
      appliedHeadPitch = 0
    }

    mixer.update(safeDt)

    if (bones.head && (state.lookYaw || state.lookPitch)) {
      appliedHeadYaw = clamp(state.lookYaw || 0, -0.55, 0.55) * 0.55
      appliedHeadPitch = clamp((state.lookPitch || 0) * 0.45, -0.35, 0.35) * 0.5
      bones.head.rotation.y += appliedHeadYaw
      bones.head.rotation.x += appliedHeadPitch
    }
  }

  function dispose() {
    mixer.stopAllAction()
    mixer.uncacheRoot(root)
  }

  return {
    root,
    mixer,
    actions,
    bones,
    hipRest,
    get currentClip() { return activeClip },
    triggerEmote,
    crossfadeTo,
    update,
    dispose
  }
}

export function createGtaNpcInstance(archetypeId) {
  const tpl = templates.get(archetypeId) || templates.get(GTA_NPC_CATALOG[0].id)
  if (!tpl) return null

  const root = SkeletonUtils.clone(tpl.scene)
  root.name = `GTA3 NPC · ${tpl.id}`
  const baseScale = root.scale.clone()
  const bones = collectHumanoidBones(root)
  const hipRest = bones.hip?.userData?.restPos?.clone() || tpl.hipRestPos.clone()
  const boneRestRots = new Map()
  for (const [k, b] of Object.entries(bones)) {
    if (b) boneRestRots.set(k, b.rotation.clone())
  }
  const restoreRestPose = () => {
    if (bones.hip) bones.hip.position.copy(hipRest)
    for (const [k, rot] of boneRestRots) {
      if (bones[k]) bones[k].rotation.copy(rot)
    }
  }

  const mixer = new THREE.AnimationMixer(root)
  const walkClip = THREE.AnimationClip.findByName(tpl.animations, 'walk') || tpl.animations[0] || null
  const runClip = THREE.AnimationClip.findByName(tpl.animations, 'run') || walkClip
  const walkAction = walkClip ? mixer.clipAction(walkClip) : null
  const runAction = runClip ? mixer.clipAction(runClip) : null

  let currentMode = 'walk'
  let isSeated = false
  if (walkAction) {
    walkAction.play()
    walkAction.time = Math.random() * (walkClip?.duration || 1.02)
  }

  function setLocomotion(dt, speed, isRunning = false, forceSnap = false) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
    if (isSeated) {
      restoreRestPose()
      isSeated = false
    }
    const targetMode = isRunning && speed > 1.8 ? 'run' : 'walk'

    if (walkAction && runAction && walkAction !== runAction && targetMode !== currentMode) {
      const from = currentMode === 'run' ? runAction : walkAction
      const to = targetMode === 'run' ? runAction : walkAction
      if (from !== to) {
        to.reset()
        to.enabled = true
        to.setEffectiveWeight(1)
        to.play()
        if (forceSnap) {
          from.stop()
        } else {
          from.crossFadeTo(to, NPC_CROSSFADE_SEC, true)
        }
      }
      currentMode = targetMode
    }

    const moving = Number.isFinite(speed) && speed >= 0.08
    if (currentMode === 'run' && runAction) {
      runAction.timeScale = moving ? computeRunTimeScale(speed) : 0
    } else if (walkAction) {
      walkAction.timeScale = moving ? computeWalkTimeScale(speed) : 0
    }

    if (safeDt > 0) {
      if (moving) {
        mixer.update(safeDt)
      } else {
        const alpha = 1 - Math.exp(-safeDt * 8)
        if (bones.hip) bones.hip.position.lerp(hipRest, alpha)
        for (const [k, rot] of boneRestRots) {
          const b = bones[k]
          if (!b) continue
          b.rotation.x += (rot.x - b.rotation.x) * alpha
          b.rotation.y += (rot.y - b.rotation.y) * alpha
          b.rotation.z += (rot.z - b.rotation.z) * alpha
        }
      }
    }
  }

  function setStatureMultiplier(multiplier = 1) {
    preserveRootScale(root.scale, baseScale, multiplier)
  }

  function setSeatedPose(seatAmount = 1, sway = 0) {
    const s = clamp(seatAmount, 0, 1)
    if (s <= 0.001) {
      if (isSeated) {
        restoreRestPose()
        isSeated = false
      }
      return
    }
    isSeated = true
    if (walkAction) walkAction.timeScale = 0
    if (runAction) runAction.timeScale = 0
    if (!bones.hip) return
    const [hx, hy, hz] = computeHipDeltaPosition(hipRest, 0, HIP_BASELINE_Y - 0.34 * s)
    bones.hip.position.set(hx, hy, hz - 0.04 * s)
    bones.hip.rotation.set(0, 0, 0)
    if (bones.spine) bones.spine.rotation.set(-0.06 * s, 0, sway * 0.05)
    if (bones.head) bones.head.rotation.set(0, sway * 0.2, 0)
    if (bones.thighL) bones.thighL.rotation.set(-1.42 * s, 0, 0.05)
    if (bones.thighR) bones.thighR.rotation.set(-1.42 * s, 0, -0.05)
    if (bones.kneeL) bones.kneeL.rotation.set(1.42 * s, 0, 0)
    if (bones.kneeR) bones.kneeR.rotation.set(1.42 * s, 0, 0)
    if (bones.ankleL) bones.ankleL.rotation.set(0, 0, 0)
    if (bones.ankleR) bones.ankleR.rotation.set(0, 0, 0)
    if (bones.armL) bones.armL.rotation.set(-0.42 * s, 0, 0.14)
    if (bones.armR) bones.armR.rotation.set(-0.42 * s, 0, -0.14)
    if (bones.elbowL) bones.elbowL.rotation.set(-0.65 * s, 0, 0)
    if (bones.elbowR) bones.elbowR.rotation.set(-0.65 * s, 0, 0)
  }

  function syncFromProceduralRig(rig, baselineHipY = 0.93) {
    if (!bones.hip || !rig) return
    const [hx, hy, hz] = computeHipDeltaPosition(
      hipRest,
      rig.hips.position.x,
      rig.hips.position.y,
      baselineHipY
    )
    bones.hip.position.set(hx, hy, hz + rig.hips.position.z)
    bones.hip.quaternion.copy(rig.hips.quaternion)
    if (bones.spine && rig.chest) bones.spine.quaternion.copy(rig.chest.quaternion)
    if (bones.head && rig.head) bones.head.quaternion.copy(rig.head.quaternion)
    const legR = rig.legs?.[0]
    const legL = rig.legs?.[1]
    if (legL) {
      if (bones.thighL) bones.thighL.quaternion.copy(legL.thigh.quaternion)
      if (bones.kneeL) bones.kneeL.quaternion.copy(legL.calf.quaternion)
      if (bones.ankleL) bones.ankleL.quaternion.copy(legL.foot.quaternion)
    }
    if (legR) {
      if (bones.thighR) bones.thighR.quaternion.copy(legR.thigh.quaternion)
      if (bones.kneeR) bones.kneeR.quaternion.copy(legR.calf.quaternion)
      if (bones.ankleR) bones.ankleR.quaternion.copy(legR.foot.quaternion)
    }
    const armR = rig.arms?.[0]
    const armL = rig.arms?.[1]
    if (armL) {
      if (bones.armL) bones.armL.quaternion.copy(armL.arm.quaternion)
      if (bones.elbowL) bones.elbowL.quaternion.copy(armL.elbow.quaternion)
    }
    if (armR) {
      if (bones.armR) bones.armR.quaternion.copy(armR.arm.quaternion)
      if (bones.elbowR) bones.elbowR.quaternion.copy(armR.elbow.quaternion)
    }
  }

  function dispose() {
    mixer.stopAllAction()
    mixer.uncacheRoot(root)
  }

  return {
    id: tpl.id,
    root,
    baseScale,
    mixer,
    walkAction,
    runAction,
    bones,
    hipRest,
    get currentMode() { return currentMode },
    setLocomotion,
    setStatureMultiplier,
    setSeatedPose,
    syncFromProceduralRig,
    dispose
  }
}

export function isCharacterPackFailed() {
  return packFailed
}

export function createTonyClaudeModel(parentGroup, { onReady = null } = {}) {
  const root = new THREE.Group()
  root.name = 'Tony Stark · Claude GLB'
  root.visible = false
  parentGroup.add(root)

  let active = false
  let disposed = false
  let instance = null
  let shadow = null
  let lastTime = null
  let pendingEmote = null

  function mountIfReady() {
    if (disposed) return false
    if (instance) return true
    if (!hasCharacterTemplate(TONY_CLAUDE_META.id)) return false
    instance = createTonyClaudeInstance()
    if (!instance) return false
    root.add(instance.root)
    shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 18),
      new THREE.MeshBasicMaterial({ color: 0x02050a, transparent: true, opacity: 0.34, depthWrite: false })
    )
    shadow.rotation.x = -Math.PI * 0.5
    shadow.position.y = 0.015
    root.add(shadow)
    root.visible = active
    if (pendingEmote) {
      instance.triggerEmote(pendingEmote)
      pendingEmote = null
    }
    onReady?.()
    return true
  }

  onCharacterPackReady(() => {
    mountIfReady()
  })

  function ensureLoaded() {
    if (disposed) return
    if (mountIfReady()) return
    ensureCharacterPackLoaded()
  }

  function setActive(enabled) {
    if (disposed) return
    active = !!enabled
    if (active) ensureLoaded()
    root.visible = active && !!instance
  }

  function triggerEmote(name) {
    if (disposed) return false
    if (instance) return instance.triggerEmote(name)
    pendingEmote = name
    return false
  }

  function pose(args = {}) {
    if (disposed || !active) return false
    if (!instance && !mountIfReady()) return false
    root.visible = true
    root.rotation.set(0, args.bodyYaw ?? Math.PI, 0)

    let dt = args.dt
    if (!Number.isFinite(dt)) {
      const t = Number.isFinite(args.time) ? args.time : 0
      dt = lastTime === null ? 1 / 60 : clamp(t - lastTime, 0, 0.1)
      lastTime = t
    } else if (Number.isFinite(args.time)) {
      lastTime = args.time
    }

    instance.update(dt, {
      weight: args.weight ?? 0,
      run: args.run ?? 0,
      speed: args.speed ?? 0,
      airborne: !!args.airborne,
      jumping: !!args.jumping,
      vy: args.vy ?? 0,
      calling: !!args.calling || (args.callArm ?? 0) > 0.25,
      lookYaw: args.lookYaw ?? 0,
      lookPitch: args.lookPitch ?? 0
    })
    return true
  }

  function dispose() {
    if (disposed) return
    disposed = true
    active = false
    pendingEmote = null
    if (instance) {
      instance.dispose?.()
      instance = null
    }
    if (shadow) {
      shadow.geometry?.dispose()
      shadow.material?.dispose()
      shadow = null
    }
    parentGroup?.remove(root)
  }

  return {
    root,
    setActive,
    pose,
    ensureLoaded,
    triggerEmote,
    dispose,
    get currentClip() { return instance?.currentClip ?? 'idle' },
    isReady: () => !!instance,
    isActiveAndReady: () => active && !!instance
  }
}

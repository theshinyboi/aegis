import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import {
  RIVALS_BONE_MAP,
  RIVALS_ENDGAME_SCALE,
  RIVALS_FOREARM_TWIST_MAP,
  RIVALS_PBR_PRESET,
  buildAegisRestQuat,
  classifyRivalsMesh,
  computeFloatingGunMotion,
  computeRetargetLocalQuat,
  computeRivalsWeaponVisibility,
  extractAxialTwistAngle,
  transformWrapperOffsetToParentLocal
} from './rivals-endgame-rig.js'

const CACHE_NAME = 'aegis-assets-v1'
let cachedGltfBufferPromise = null

function resolveModelUrl() {
  if (typeof __RIVALS_ENDGAME_GLB__ === 'string') return __RIVALS_ENDGAME_GLB__
  if (typeof globalThis.__RIVALS_ENDGAME_GLB__ === 'string') return globalThis.__RIVALS_ENDGAME_GLB__
  return ''
}

async function fetchGlbBuffer(url) {
  if (!url || typeof fetch !== 'function') return null
  if (typeof location !== 'undefined' && location.protocol === 'file:' && !/^(?:data|blob):/i.test(url)) {
    return null
  }
  let cache = null
  try {
    if (typeof caches !== 'undefined') cache = await caches.open(CACHE_NAME)
  } catch {}
  if (cache) {
    try {
      const hit = await cache.match(url)
      if (hit && hit.ok) return await hit.arrayBuffer()
    } catch {}
  }
  const res = await fetch(url, { credentials: 'same-origin' })
  if (!res.ok) throw new Error('Mark 86 GLB HTTP ' + res.status)
  const buf = await res.arrayBuffer()
  if (cache) {
    try {
      await cache.put(url, new Response(buf.slice(0), {
        headers: { 'Content-Type': 'model/gltf-binary' }
      }))
    } catch {}
  }
  return buf
}

function loadEndgameBuffer(url) {
  if (!cachedGltfBufferPromise) {
    cachedGltfBufferPromise = fetchGlbBuffer(url).catch(err => {
      cachedGltfBufferPromise = null
      throw err
    })
  }
  return cachedGltfBufferPromise
}

function getAegisJoint(rig, joint, side) {
  if (joint === 'hip') return rig.hip
  if (joint === 'spine') return rig.spine
  if (joint === 'head') return rig.head
  const limb = rig.limbs[side > 0 ? 1 : 0]
  return limb?.[joint] || null
}

/**
 * Mounts and drives the high-detail Mark 86 (Marvel Rivals Endgame Iron Man) GLB
 * on the existing AEGIS hero rig, lazily downloading on demand while keeping the
 * procedural armor visible until ready.
 */
export function createRivalsEndgameModel(rig) {
  const wrapper = new THREE.Group()
  wrapper.name = 'Mark 86 GLB'
  wrapper.visible = false
  // Mount under rig.pivot so flight pitch, banking, loops, corkscrews, crouch,
  // and landing compression transfer 1:1 from AEGIS's motion engine.
  wrapper.position.set(0, -1.035, 0)
  wrapper.rotation.y = Math.PI
  wrapper.scale.setScalar(RIVALS_ENDGAME_SCALE)
  rig.pivot.add(wrapper)

  let active = false
  let loading = false
  let ready = false
  let failed = false
  let modelRoot = null
  const bindings = []
  const forearmTwists = []
  const glbRestLocalMap = new Map()
  const weaponMeshes = { beamEmitter: [], floatingGuns: [], armor: [] }
  const materials = []
  const gunBones = []

  // Scratch quaternions/vectors reused per frame (zero GC churn)
  const _invPivotQ = new THREE.Quaternion()
  const _aegisCurWorldQ = new THREE.Quaternion()
  const _aegisCurPivotQ = new THREE.Quaternion()
  const _parentWorldQ = new THREE.Quaternion()
  const _parentPivotQ = new THREE.Quaternion()
  const _tmpQuat = new THREE.Quaternion()
  const _handRelDelta = new THREE.Quaternion()
  const _twistQ = new THREE.Quaternion()
  const _showcaseEuler = new THREE.Euler()
  const _invWrapperWorldQ = new THREE.Quaternion()
  const _gunParentInWrapperQ = new THREE.Quaternion()
  const _gunLocalOffset = new THREE.Vector3()

  function upgradeMaterials(root) {
    const seen = new Set()
    root.traverse(o => {
      if (!o.isMesh) return
      // AEGIS renders a dedicated ground contact shadow under the hero rather
      // than re-skinning high-poly hero meshes into the shadow map every frame.
      o.castShadow = false
      o.receiveShadow = false
      o.frustumCulled = false
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      const matName = mats.map(m => m?.name || '').join(' ')
      const role = classifyRivalsMesh(o.name, matName, o.geometry?.name || '')
      weaponMeshes[role].push(o)
      if (role !== 'armor') o.visible = false

      for (const m of mats) {
        if (!m || seen.has(m)) continue
        seen.add(m)
        // Sketchfab export flattened metallicFactor=0, roughnessFactor=0.821;
        // restore lustrous Endgame crimson/gold metallic PBR response while
        // preserving all baked baseColor, normal, and emissive textures.
        if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
          m.metalness = RIVALS_PBR_PRESET.metalness
          m.roughness = RIVALS_PBR_PRESET.roughness
          m.envMapIntensity = RIVALS_PBR_PRESET.envMapIntensity
          if (m.emissiveMap) {
            m.emissive.setHex(0xffffff)
            m.emissiveIntensity = RIVALS_PBR_PRESET.baseEmissive
          }
          m.needsUpdate = true
          materials.push(m)
        }
      }
    })
  }

  function bindSkeleton(root) {
    // Ensure wrapper + root world matrices reflect neutral bind pose in pivot space.
    rig.pivot.updateMatrixWorld(true)
    rig.pivot.getWorldQuaternion(_invPivotQ).invert()

    const byName = new Map()
    root.traverse(o => {
      if (o.isBone || o.type === 'Bone') byName.set(o.name, o)
    })

    for (const entry of RIVALS_BONE_MAP) {
      const bone = byName.get(entry.bone)
      const aegisJoint = getAegisJoint(rig, entry.joint, entry.side)
      if (!bone || !aegisJoint) continue
      const glbRestWorldQ = new THREE.Quaternion()
      bone.getWorldQuaternion(glbRestWorldQ)
      const glbRestPivotQ = _invPivotQ.clone().multiply(glbRestWorldQ).normalize()
      glbRestLocalMap.set(entry.bone, bone.quaternion.clone())
      bindings.push({
        bone,
        aegisJoint,
        weight: entry.weight,
        glbRestPivotQ,
        glbRestLocalQ: bone.quaternion.clone(),
        aegisRestPivotQ: buildAegisRestQuat(entry.aegisRestEuler, entry.aegisWristYaw || 0)
      })
    }

    // Bind UE5 forearm twist chains so wrist pronation/supination twists smoothly
    // along the entire gauntlet without candy-wrapper pinching at the cuff.
    for (const chain of RIVALS_FOREARM_TWIST_MAP) {
      const lowerarm = byName.get(chain.lowerarm)
      const hand = byName.get(chain.hand)
      if (!lowerarm || !hand) continue
      const axisInLower = hand.position.clone()
      if (axisInLower.lengthSq() < 1e-6) continue
      axisInLower.normalize()
      const invHandRestLocalQ = hand.quaternion.clone().invert()
      const twistBones = []
      for (const tEntry of chain.twists) {
        const tb = byName.get(tEntry.bone)
        if (!tb) continue
        // Express the forearm axis in the twist bone's own parent space
        const axisInTwist = axisInLower.clone().applyQuaternion(tb.quaternion.clone().invert()).normalize()
        twistBones.push({
          bone: tb,
          weight: tEntry.weight,
          restLocalQ: tb.quaternion.clone(),
          axisLocal: axisInTwist
        })
      }
      if (twistBones.length) {
        forearmTwists.push({
          hand,
          axisInLower,
          invHandRestLocalQ,
          twistBones
        })
      }
    }

    // Track dorsal Floating Gun anchor bones for Overdrive hover/recoil animation
    for (const [name, side] of [['FloatingGun_l_4_03', -1], ['FloatingGun_r_4_0136', 1]]) {
      const bone = byName.get(name)
      if (bone) {
        gunBones.push({
          bone,
          side,
          restPos: bone.position.clone(),
          restQuat: bone.quaternion.clone()
        })
      }
    }
  }

  function ensureLoaded() {
    if (ready || loading || failed) return
    const url = resolveModelUrl()
    if (!url) {
      failed = true
      return
    }
    if (typeof window === 'undefined' || typeof fetch !== 'function') return
    loading = true
    loadEndgameBuffer(url)
      .then(buf => {
        if (!buf) {
          loading = false
          failed = true
          return
        }
        const loader = new GLTFLoader()
        return new Promise((resolve, reject) => {
          loader.parse(buf, '', resolve, reject)
        })
      })
      .then(gltf => {
        if (!gltf?.scene) {
          loading = false
          return
        }
        modelRoot = gltf.scene
        // Measure unparented local bounds so feet sit flush on y = 0 regardless of
        // the hero's world altitude when async loading completes.
        modelRoot.updateMatrixWorld(true)
        const localBox = new THREE.Box3().setFromObject(modelRoot)
        if (Number.isFinite(localBox.min.y) && Math.abs(localBox.min.y) > 0.002) {
          modelRoot.position.y -= localBox.min.y
        }
        wrapper.add(modelRoot)
        upgradeMaterials(modelRoot)
        bindSkeleton(modelRoot)
        ready = true
        loading = false
        wrapper.visible = active
        if (typeof document !== 'undefined' && document.body) {
          document.body.dataset.rivalsGlb = 'ready'
        }
      })
      .catch(err => {
        loading = false
        failed = true
        if (typeof console !== 'undefined') {
          console.warn('Mark 86 GLB load fallback:', err?.message || err)
        }
      })
  }

  function setActive(enabled) {
    active = !!enabled
    if (active) ensureLoaded()
    wrapper.visible = active && ready
  }

  function update(dt, state) {
    if (!active || !ready) {
      wrapper.visible = false
      return false
    }
    wrapper.visible = true

    const showcase = !!(state.showcase || state.statue)
    const t = state.time || 0

    // 1. Update weapon hardware visibility & Arc Reactor / Overdrive glow
    const vis = computeRivalsWeaponVisibility({
      overdrivePose: state.rivalsOverdrive || 0,
      unibeamActive: (state.rivalsUnibeam || 0) > 0.1 || state.action === 'beam' || state.action === 'chest',
      ultWindup: state.rivalsUltWindup || 0,
      pulsePose: state.rivalsPulse || 0,
      missilePose: state.rivalsMissiles || 0,
      showcase,
      fly: state.fly || 0
    })
    for (const m of weaponMeshes.beamEmitter) m.visible = vis.beamEmitter
    for (const m of weaponMeshes.floatingGuns) m.visible = vis.floatingGuns
    for (const m of materials) {
      if (m.emissiveMap) m.emissiveIntensity = vis.emissiveIntensity
    }

    // 2. Retarget skeleton
    if (showcase) {
      // Showcase / Hangar mode: preserve the Mark 86 model's sculpted heroic A-pose
      // with subtle breathing and head awareness so every armor plate reads crisply.
      const breath = Math.sin(t * 1.9) * 0.014
      const scanY = Math.sin(t * 0.65) * 0.08
      for (const b of bindings) {
        b.bone.quaternion.copy(b.glbRestLocalQ)
        if (b.bone.name === 'spine_03_08') {
          _tmpQuat.setFromEuler(_showcaseEuler.set(breath, 0, 0))
          b.bone.quaternion.multiply(_tmpQuat)
        } else if (b.bone.name === 'head_0129') {
          _tmpQuat.setFromEuler(_showcaseEuler.set(0, scanY, 0))
          b.bone.quaternion.multiply(_tmpQuat)
        }
      }
      for (const chain of forearmTwists) {
        for (const tb of chain.twistBones) tb.bone.quaternion.copy(tb.restLocalQ)
      }
      for (const g of gunBones) {
        g.bone.position.copy(g.restPos)
        g.bone.quaternion.copy(g.restQuat)
      }
      wrapper.updateMatrixWorld(true)
      return true
    }

    // Live gameplay: world-space delta quaternion retargeting in rig.pivot space (ancestor chains only)
    rig.pivot.updateMatrixWorld(true)
    rig.pivot.getWorldQuaternion(_invPivotQ).invert()
    wrapper.updateWorldMatrix(true, false)

    for (const b of bindings) {
      b.bone.parent.updateWorldMatrix(true, false)
      b.aegisJoint.getWorldQuaternion(_aegisCurWorldQ)
      _aegisCurPivotQ.copy(_invPivotQ).multiply(_aegisCurWorldQ).normalize()

      b.bone.parent.getWorldQuaternion(_parentWorldQ)
      _parentPivotQ.copy(_invPivotQ).multiply(_parentWorldQ).normalize()

      computeRetargetLocalQuat(
        _aegisCurPivotQ,
        b.aegisRestPivotQ,
        b.glbRestPivotQ,
        _parentPivotQ,
        b.bone.quaternion,
        b.weight
      )
      b.bone.updateMatrix()
    }

    // Distribute forearm pronation/supination across UE5 twist bones so gauntlets
    // rotate organically with the palms instead of pinching at the wrist joint.
    for (const chain of forearmTwists) {
      _handRelDelta.copy(chain.hand.quaternion).multiply(chain.invHandRestLocalQ).normalize()
      const twistAngle = THREE.MathUtils.clamp(
        extractAxialTwistAngle(_handRelDelta, chain.axisInLower),
        -1.65,
        1.65
      )
      for (const tb of chain.twistBones) {
        _twistQ.setFromAxisAngle(tb.axisLocal, twistAngle * tb.weight)
        tb.bone.quaternion.copy(tb.restLocalQ).multiply(_twistQ).normalize()
        tb.bone.updateMatrix()
      }
    }

    // 3. Animate dorsal Floating Guns during Armor Overdrive / Micro-Missile Barrage
    if (gunBones.length) {
      if (vis.floatingGuns) {
        wrapper.getWorldQuaternion(_invWrapperWorldQ).invert()
        for (const g of gunBones) {
          const motion = computeFloatingGunMotion({
            time: t,
            overdrivePose: state.rivalsOverdrive || 0,
            pulsePose: state.rivalsPulse || 0,
            missilePose: state.rivalsMissiles || 0,
            side: g.side
          })
          // Map lateral flare (X), vertical bob (Y), and recoil (Z) from wrapper space
          // into spine_04_09's rotated UE5 local space.
          if (g.bone.parent) {
            g.bone.parent.updateWorldMatrix(true, false)
            g.bone.parent.getWorldQuaternion(_parentWorldQ)
            _gunParentInWrapperQ.copy(_invWrapperWorldQ).multiply(_parentWorldQ).normalize()
            // Raw GLB wrapper space has +X = left, -X = right, +Y = up, +Z = forward.
            transformWrapperOffsetToParentLocal(
              { x: -motion.x, y: motion.y, z: motion.z },
              _gunParentInWrapperQ,
              _gunLocalOffset
            )
          } else {
            _gunLocalOffset.set(-motion.x, motion.y, motion.z)
          }
          g.bone.position.set(
            g.restPos.x + _gunLocalOffset.x,
            g.restPos.y + _gunLocalOffset.y,
            g.restPos.z + _gunLocalOffset.z
          )
          _tmpQuat.setFromEuler(_showcaseEuler.set(motion.pitchX, 0, 0))
          g.bone.quaternion.copy(g.restQuat).multiply(_tmpQuat)
          g.bone.updateMatrix()
        }
      } else {
        for (const g of gunBones) {
          g.bone.position.copy(g.restPos)
          g.bone.quaternion.copy(g.restQuat)
          g.bone.updateMatrix()
        }
      }
    }
    wrapper.updateMatrixWorld(true)

    return true
  }

  function createStandingClone() {
    if (!ready || !modelRoot) return null
    const cloneGroup = new THREE.Group()
    cloneGroup.name = 'Mark 86 Standing Clone'
    const clonedRoot = cloneSkinned(modelRoot)
    const vis = computeRivalsWeaponVisibility({ showcase: true, fly: 0 })
    const twistRestByName = new Map()
    for (const chain of forearmTwists) {
      for (const tb of chain.twistBones) twistRestByName.set(tb.bone.name, tb.restLocalQ)
    }
    const gunRestByName = new Map()
    for (const g of gunBones) {
      gunRestByName.set(g.bone.name, { pos: g.restPos, quat: g.restQuat })
    }
    const matCloneMap = new Map()
    clonedRoot.traverse(o => {
      if (o.isBone || o.type === 'Bone') {
        if (glbRestLocalMap.has(o.name)) o.quaternion.copy(glbRestLocalMap.get(o.name))
        if (twistRestByName.has(o.name)) o.quaternion.copy(twistRestByName.get(o.name))
        if (gunRestByName.has(o.name)) {
          const gr = gunRestByName.get(o.name)
          o.position.copy(gr.pos)
          o.quaternion.copy(gr.quat)
        }
      }
      if (!o.isMesh) return
      o.castShadow = false
      o.receiveShadow = false
      o.frustumCulled = true
      if (o.isSkinnedMesh) {
        o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 1.8)
      }
      const cloneMat = m => {
        if (!m) return m
        if (!matCloneMap.has(m)) matCloneMap.set(m, m.clone())
        return matCloneMap.get(m)
      }
      o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material)
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      const matName = mats.map(m => m?.name || '').join(' ')
      const role = classifyRivalsMesh(o.name, matName, o.geometry?.name || '')
      o.visible = role === 'beamEmitter'
        ? vis.beamEmitter
        : role === 'floatingGuns'
          ? vis.floatingGuns
          : true
    })
    cloneGroup.add(clonedRoot)
    cloneGroup.rotation.y = Math.PI
    cloneGroup.scale.setScalar(RIVALS_ENDGAME_SCALE)
    cloneGroup.updateMatrixWorld(true)
    return cloneGroup
  }

  return {
    wrapper,
    setActive,
    update,
    ensureLoaded,
    createStandingClone,
    isLoading: () => loading,
    isReady: () => ready,
    isActiveAndReady: () => active && ready
  }
}

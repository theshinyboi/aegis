import * as THREE from 'three'
import { fetchGlbBuffer, parseGlbBuffer } from './glb-cache.js'
import { computeRetargetLocalQuat } from './rivals-endgame-rig.js'
import {
  IRON_MONGER_BONE_MAP,
  IRON_MONGER_PBR,
  IRON_MONGER_SCALE,
  classifyIronMongerMesh,
  computeIronMongerWeaponState
} from './iron-monger-rig.js'

function resolveIronMongerUrl() {
  if (typeof __IRON_MONGER_GLB__ === 'string') return __IRON_MONGER_GLB__
  if (typeof globalThis.__IRON_MONGER_GLB__ === 'string') return globalThis.__IRON_MONGER_GLB__
  return ''
}

function getBossJoint(skel, joint, side) {
  if (joint === 'hips') return skel.hips
  if (joint === 'chest') return skel.chest
  if (joint === 'head') return skel.head
  if (joint === 'arm' || joint === 'elbow' || joint === 'fist') {
    const a = skel.arms[side > 0 ? 1 : 0]
    return a?.[joint] || null
  }
  if (joint === 'thigh' || joint === 'calf' || joint === 'foot') {
    const l = skel.legs[side > 0 ? 1 : 0]
    return l?.[joint] || null
  }
  return null
}

/**
 * Loads and retargets Iron Monger's replacement GLB (iron_man_mark_1.glb) onto
 * a boss patrolKit skeleton, handling KHR_materials_pbrSpecularGlossiness and
 * wiring Railgun_L, Railgun_R, and FloatingGun_02 to Phase I & II attacks.
 */
export function createIronMongerModel(skel) {
  const wrapper = new THREE.Group()
  wrapper.name = 'Iron Monger Mark 1 GLB'
  wrapper.visible = false
  wrapper.scale.setScalar(IRON_MONGER_SCALE)
  skel.actor.add(wrapper)

  let loading = false
  let ready = false
  let failed = false
  let disposed = false
  let modelRoot = null
  const bindings = []
  const weaponMeshes = { armor: [], glass: [], railgunL: [], railgunR: [], floatingGun: [] }
  const armorMats = []
  const glassMats = []
  const railMats = []
  const floatGunBones = []
  let railBoneL = null
  let railBoneR = null

  const _invActorQ = new THREE.Quaternion()
  const _bossCurWorldQ = new THREE.Quaternion()
  const _bossCurActorQ = new THREE.Quaternion()
  const _parentWorldQ = new THREE.Quaternion()
  const _parentActorQ = new THREE.Quaternion()

  function setupMeshes(root) {
    const seen = new Set()
    root.traverse(o => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      o.frustumCulled = false
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      const matName = mats.map(m => m?.name || '').join(' ')
      const role = classifyIronMongerMesh(o.name, matName)
      weaponMeshes[role].push(o)
      if (role === 'floatingGun') o.visible = false

      for (const m of mats) {
        if (!m || seen.has(m)) continue
        seen.add(m)
        if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
          if (role === 'glass') {
            m.emissive.setHex(0xffc978)
            m.emissiveIntensity = IRON_MONGER_PBR.baseGlassEmissive
            m.metalness = 0.25
            m.roughness = 0.16
            glassMats.push(m)
          } else if (role === 'railgunL' || role === 'railgunR') {
            m.metalness = 0.84
            m.roughness = 0.28
            m.envMapIntensity = IRON_MONGER_PBR.envMapIntensity
            railMats.push(m)
          } else {
            m.metalness = IRON_MONGER_PBR.metalness
            m.envMapIntensity = IRON_MONGER_PBR.envMapIntensity
            armorMats.push(m)
          }
          m.needsUpdate = true
        }
      }
    })
  }

  function disposeRoot(root) {
    if (!root) return
    const geos = new Set()
    const mats = new Set()
    const texs = new Set()
    root.traverse(o => {
      if (o.geometry) geos.add(o.geometry)
      const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
      for (const m of list) {
        if (!m) continue
        mats.add(m)
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) {
          if (m[k]?.isTexture) texs.add(m[k])
        }
      }
    })
    for (const g of geos) g.dispose?.()
    for (const t of texs) t.dispose?.()
    for (const m of mats) m.dispose?.()
  }

  function bindSkeleton(root) {
    skel.actor.updateMatrixWorld(true)
    skel.actor.getWorldQuaternion(_invActorQ).invert()

    const byName = new Map()
    root.traverse(o => {
      if (o.isBone || o.type === 'Bone') byName.set(o.name, o)
    })

    for (const entry of IRON_MONGER_BONE_MAP) {
      const bone = byName.get(entry.bone)
      const joint = getBossJoint(skel, entry.joint, entry.side)
      if (!bone || !joint) continue
      const glbRestWorldQ = new THREE.Quaternion()
      bone.getWorldQuaternion(glbRestWorldQ)
      const glbRestActorQ = _invActorQ.clone().multiply(glbRestWorldQ).normalize()
      // Deterministic static rest identity in actor space avoids capturing animated mid-frame poses
      const bossRestActorQ = new THREE.Quaternion()
      bindings.push({
        bone,
        joint,
        weight: entry.weight,
        glbRestActorQ,
        bossRestActorQ
      })
    }

    for (const name of ['FloatingGun_l_4_0255', 'FloatingGun_r_4_0246']) {
      const bone = byName.get(name)
      if (bone) floatGunBones.push({ bone, restPos: bone.position.clone() })
    }
    railBoneL = byName.get('hand_l_017') || null
    railBoneR = byName.get('hand_r_0125') || null
  }

  function ensureLoaded() {
    if (ready || loading || failed || disposed) return
    const url = resolveIronMongerUrl()
    if (!url) {
      failed = true
      return
    }
    if (typeof window === 'undefined' || typeof fetch !== 'function') return
    loading = true
    fetchGlbBuffer(url, 'Iron Monger GLB')
      .then(buf =>
        buf
          ? parseGlbBuffer(buf, {
              specGloss: true,
              specGlossDefaults: {
                metalness: IRON_MONGER_PBR.metalness,
                roughnessScale: IRON_MONGER_PBR.roughnessScale,
                minRoughness: IRON_MONGER_PBR.minRoughness,
                maxRoughness: IRON_MONGER_PBR.maxRoughness,
                envMapIntensity: IRON_MONGER_PBR.envMapIntensity
              }
            })
          : null
      )
      .then(gltf => {
        if (disposed || !gltf?.scene) {
          if (disposed && gltf?.scene) disposeRoot(gltf.scene)
          else failed = true
          loading = false
          return
        }
        modelRoot = gltf.scene
        modelRoot.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(modelRoot)
        if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.002) {
          modelRoot.position.y -= box.min.y
        }
        wrapper.add(modelRoot)
        setupMeshes(modelRoot)
        bindSkeleton(modelRoot)
        ready = true
        loading = false
        wrapper.visible = true
        if (typeof document !== 'undefined' && document.body) {
          document.body.dataset.ironMongerGlb = 'ready'
        }
      })
      .catch(err => {
        loading = false
        failed = true
        if (typeof console !== 'undefined') {
          console.warn('Iron Monger GLB load fallback:', err?.message || err)
        }
      })
  }

  const _gunWorldOffset = new THREE.Vector3()
  const _invParentWorldQ = new THREE.Quaternion()

  function update(dt, state = {}) {
    void dt
    if (!ready) return false
    wrapper.visible = true

    const ws = computeIronMongerWeaponState(state)
    for (const m of weaponMeshes.floatingGun) m.visible = ws.floatingGun
    for (const m of glassMats) m.emissiveIntensity = ws.glassEmissive
    for (const m of railMats) {
      if (ws.railgunEmissive > 0.05) {
        m.emissive.setHex(0xff7e28)
        m.emissiveIntensity = ws.railgunEmissive
      } else {
        m.emissiveIntensity = 0
      }
    }
    for (const m of armorMats) {
      if (ws.hitFlash > 0.02) {
        m.emissive.setHex(0xff8c48)
        m.emissiveIntensity = ws.hitFlash * 1.4
      } else if (ws.telegraph > 0.02) {
        m.emissive.setHex(0xff4a18)
        m.emissiveIntensity = ws.telegraph * 0.45
      } else {
        m.emissiveIntensity = 0
      }
    }

    // Retarget UE5 skeleton to patrolKit boss animation pose (update ancestor chains only, avoiding O(N^2) subtree cascades)
    skel.actor.updateMatrixWorld(true)
    skel.actor.getWorldQuaternion(_invActorQ).invert()
    wrapper.updateWorldMatrix(true, false)

    for (const b of bindings) {
      b.bone.parent.updateWorldMatrix(true, false)
      b.joint.getWorldQuaternion(_bossCurWorldQ)
      _bossCurActorQ.copy(_invActorQ).multiply(_bossCurWorldQ).normalize()
      b.bone.parent.getWorldQuaternion(_parentWorldQ)
      _parentActorQ.copy(_invActorQ).multiply(_parentWorldQ).normalize()

      computeRetargetLocalQuat(
        _bossCurActorQ,
        b.bossRestActorQ,
        b.glbRestActorQ,
        _parentActorQ,
        b.bone.quaternion,
        b.weight
      )
      b.bone.updateMatrix()
    }

    for (const fg of floatGunBones) {
      fg.bone.parent.updateWorldMatrix(true, false)
      fg.bone.parent.getWorldQuaternion(_invParentWorldQ).invert()
      _gunWorldOffset.set(0, ws.gunFloatY, ws.gunFloatZ).applyQuaternion(_invParentWorldQ)
      fg.bone.position.copy(fg.restPos).add(_gunWorldOffset)
      fg.bone.updateMatrix()
    }
    wrapper.updateMatrixWorld(true)
    return true
  }

  function getMuzzlePositions(fallbackPos) {
    const out = []
    if (ready) {
      if (railBoneL) out.push(railBoneL.getWorldPosition(new THREE.Vector3()))
      if (railBoneR) out.push(railBoneR.getWorldPosition(new THREE.Vector3()))
      if (floatGunBones.length && weaponMeshes.floatingGun[0]?.visible) {
        for (const fg of floatGunBones) {
          out.push(fg.bone.getWorldPosition(new THREE.Vector3()))
        }
      }
    }
    if (!out.length && fallbackPos) out.push(fallbackPos.clone())
    return out
  }

  ensureLoaded()

  return {
    wrapper,
    update,
    getMuzzlePositions,
    dispose() {
      if (disposed) return
      disposed = true
      ready = false
      wrapper.visible = false
      if (modelRoot) {
        disposeRoot(modelRoot)
        wrapper.remove(modelRoot)
        modelRoot = null
      }
      bindings.length = 0
      floatGunBones.length = 0
      armorMats.length = 0
      glassMats.length = 0
      railMats.length = 0
      skel.actor.remove(wrapper)
    },
    isReady: () => ready,
    isLoading: () => loading
  }
}

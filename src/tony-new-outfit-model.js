import * as THREE from 'three'
import {
  bakeMeshGeometry,
  buildSkinAttributes,
  createBoneSkeleton,
  fetchGlbBuffer,
  parseGlbBuffer
} from './glb-cache.js'
import {
  TONY_NEW_BONE_SPECS,
  TONY_NEW_TARGET_HEIGHT,
  classifyTonyNewMesh,
  computeTonyNewPose,
  computeTonyNewVertexWeights
} from './tony-new-outfit-rig.js'
import { computeHipDeltaPosition, HIP_BASELINE_Y } from './aegis-character-pack.js'

function resolveTonyNewUrl() {
  if (typeof __TONY_NEW_GLB__ === 'string') return __TONY_NEW_GLB__
  if (typeof globalThis.__TONY_NEW_GLB__ === 'string') return globalThis.__TONY_NEW_GLB__
  return ''
}

/**
 * Loads and auto-skins Tony Stark's "all new outfit" GLB with articulated
 * walking, sprinting, breathing, head-tracking, and beckon-gesture animations.
 */
export function createTonyNewOutfitModel(parentGroup) {
  const root = new THREE.Group()
  root.name = 'Tony Stark · all new outfit GLB'
  root.visible = false
  parentGroup.add(root)

  const body = new THREE.Group()
  root.add(body)

  let active = false
  let loading = false
  let ready = false
  let failed = false
  let bones = null

  function buildFromGltf(gltf) {
    const scene = gltf.scene
    scene.updateMatrixWorld(true)

    const rawMeshes = []
    scene.traverse(o => {
      if (o.isMesh) rawMeshes.push(o)
    })
    if (!rawMeshes.length) return

    const invScene = new THREE.Matrix4().copy(scene.matrixWorld).invert()
    const totalBox = new THREE.Box3()
    const baked = rawMeshes.map(m => {
      const rel = new THREE.Matrix4().multiplyMatrices(invScene, m.matrixWorld)
      const geo = bakeMeshGeometry(m, rel)
      if (geo.boundingBox) totalBox.union(geo.boundingBox)
      const kind = classifyTonyNewMesh(m.name || '')
      const mat = Array.isArray(m.material) ? m.material[0] : m.material
      if (mat && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) {
        mat.roughness = Math.max(0.32, Math.min(0.82, mat.roughness ?? 0.6))
        mat.metalness = kind === 'suit' ? 0.08 : 0.04
        mat.envMapIntensity = 1.05
        mat.needsUpdate = true
      }
      return { geo, mat, kind, name: m.name || kind }
    })

    const rawHeight = Math.max(0.1, totalBox.max.y - totalBox.min.y)
    const scale = TONY_NEW_TARGET_HEIGHT / rawHeight
    const centerX = (totalBox.min.x + totalBox.max.x) * 0.5
    const centerZ = (totalBox.min.z + totalBox.max.z) * 0.5
    const minY = totalBox.min.y

    const { byId, skeleton } = createBoneSkeleton(TONY_NEW_BONE_SPECS)
    bones = byId
    if (bones.hip) bones.hip.userData.restPos = bones.hip.position.clone()
    body.add(byId.hip)
    body.updateMatrixWorld(true)
    skeleton.calculateInverses()

    for (const item of baked) {
      item.geo.translate(-centerX, -minY, -centerZ)
      item.geo.scale(scale, scale, scale)
      item.geo.computeBoundingBox()
      item.geo.computeBoundingSphere()

      const pos = item.geo.attributes.position
      const { skinIndex, skinWeight } = buildSkinAttributes(pos.count, i =>
        computeTonyNewVertexWeights(pos.getX(i), pos.getY(i), item.kind)
      )
      item.geo.setAttribute('skinIndex', skinIndex)
      item.geo.setAttribute('skinWeight', skinWeight)

      const skinned = new THREE.SkinnedMesh(item.geo, item.mat)
      skinned.name = `Tony all new outfit · ${item.kind}`
      skinned.castShadow = true
      skinned.receiveShadow = true
      skinned.frustumCulled = false
      body.add(skinned)
      skinned.updateMatrixWorld(true)
      skinned.bind(skeleton, skinned.matrixWorld)
    }

    // Soft grounded contact shadow matching procedural Tony
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 18),
      new THREE.MeshBasicMaterial({ color: 0x02050a, transparent: true, opacity: 0.34, depthWrite: false })
    )
    shadow.rotation.x = -Math.PI * 0.5
    shadow.position.y = 0.015
    root.add(shadow)
  }

  function ensureLoaded() {
    if (ready || loading || failed) return
    const url = resolveTonyNewUrl()
    if (!url) {
      failed = true
      return
    }
    if (typeof window === 'undefined' || typeof fetch !== 'function') return
    loading = true
    fetchGlbBuffer(url, 'Tony all new outfit GLB')
      .then(buf => (buf ? parseGlbBuffer(buf) : null))
      .then(gltf => {
        if (!gltf?.scene) {
          loading = false
          failed = true
          return
        }
        buildFromGltf(gltf)
        ready = true
        loading = false
        root.visible = active
        if (typeof document !== 'undefined' && document.body) {
          document.body.dataset.tonyNewGlb = 'ready'
        }
      })
      .catch(err => {
        loading = false
        failed = true
        if (typeof console !== 'undefined') {
          console.warn('Tony all new outfit GLB fallback:', err?.message || err)
        }
      })
  }

  function setActive(enabled) {
    active = !!enabled
    if (active) ensureLoaded()
    root.visible = active && ready
  }

  function pose(args = {}) {
    if (!active || !ready || !bones) return false
    root.visible = true
    root.rotation.set(0, args.bodyYaw ?? Math.PI, 0)

    const p = computeTonyNewPose(args)
    const hipRest = bones.hip.userData.restPos
    const [hx, hy, hz] = computeHipDeltaPosition(hipRest, p.hipX, p.hipY, HIP_BASELINE_Y)
    bones.hip.position.set(hx, hy, hz)
    bones.hip.rotation.set(0, p.hipYaw, 0)
    bones.spine.rotation.set(p.spinePitch, p.spineYaw, p.spineRoll)
    bones.head.rotation.set(p.headPitch, p.headYaw, 0)

    bones.thighL.rotation.set(p.thighL, 0, 0)
    bones.kneeL.rotation.set(p.kneeL, 0, 0)
    bones.ankleL.rotation.set(p.ankleL, 0, 0)

    bones.thighR.rotation.set(p.thighR, 0, 0)
    bones.kneeR.rotation.set(p.kneeR, 0, 0)
    bones.ankleR.rotation.set(p.ankleR, 0, 0)

    bones.armL.rotation.set(p.armLX, 0, p.armLZ)
    bones.elbowL.rotation.set(p.elbowLX, 0, 0)
    bones.armR.rotation.set(p.armRX, 0, p.armRZ)
    bones.elbowR.rotation.set(p.elbowRX, 0, 0)
    return true
  }

  return {
    root,
    setActive,
    pose,
    ensureLoaded,
    isLoading: () => loading,
    isReady: () => ready,
    isActiveAndReady: () => active && ready
  }
}

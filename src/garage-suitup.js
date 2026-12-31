import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { model19 } from './assets19.js'
import {
  TONY_CLAUDE_META,
  ensureCharacterPackLoaded,
  getCharacterTemplate
} from './aegis-character-pack.js'
import {
  ARMOR_TRACKS,
  DEFAULT_TITAN_COLORS,
  SEQUENCE_DURATION,
  collectCrossedLatches,
  evaluateBodyClipY,
  evaluateCamera,
  evaluateEnergyState,
  evaluatePartTransform,
  evaluateTonyClipWeights,
  getChapterForTime,
  resolveSuitFinishColors
} from './garage-suitup-timeline.js'
import { SuitUpAudio } from './garage-suitup-audio.js'

const TITAN_SCALE = 0.975
const TONY_SCALE = 1.035

// Material finish specs: [roughness, metalness, clearcoat, baseEmissiveIntensity]
const SLOT_PBR = [
  [0.64, 0.15, 0.0, 0.0],  // 0: rubber gasket
  [0.38, 0.82, 0.12, 0.0], // 1: dark gunmetal
  [0.23, 0.80, 0.78, 0.0], // 2: primary shell
  [0.24, 0.88, 0.32, 0.0], // 3: edge trim
  [0.19, 0.78, 0.82, 0.0], // 4: accent plate
  [0.27, 0.75, 0.50, 0.0], // 5: underplate
  [0.66, 0.14, 0.0, 0.0],  // 6: vents
  [0.14, 0.25, 0.35, 1.3], // 7: light pipe
  [0.12, 0.18, 0.20, 2.4], // 8: hot core
  [0.29, 0.82, 0.28, 0.0], // 9: brass frame
  [0.24, 0.86, 0.55, 0.0], // 10: gold visor/faceplate
  [0.34, 0.86, 0.20, 0.0]  // 11: joint collar / alloy
]

const FOREARM_RIGID_JOINTS = new Set(['wrist', 'knuckles', 'tips', 'distal', 'thumb', 'thumbTip'])

// Pre-allocated scratch vectors (zero GC in render loop)
const _camPos = new T.Vector3()
const _camTarget = new T.Vector3()
const _chestWorld = new T.Vector3()
const _headWorld = new T.Vector3()
const _partWorld = new T.Vector3()
const _partLocal = new T.Vector3()
const _fwd = new T.Vector3(0, 0, 1)
const _invQuat = new T.Quaternion()

function createBrushedMetalTexture() {
  if (typeof document === 'undefined') return null
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 640; i++) {
      const y = Math.floor((i * 97) % size)
      const x = Math.floor((i * 53) % size)
      const len = 28 + (i % 74)
      const v = 112 + ((i * 29) % 34)
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.fillRect(x, y, len, 1)
      if (x + len > size) ctx.fillRect(0, y, x + len - size, 1)
    }
    for (let i = 0; i < 220; i++) {
      const x = (i * 71) % size
      const y = (i * 113) % size
      const v = 104 + (i % 40)
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`
      ctx.fillRect(x, y, 2, 2)
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.repeat.set(3, 3)
  return tex
}

function createSparkTexture() {
  if (typeof document === 'undefined') return null
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30)
    grad.addColorStop(0.0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.28, 'rgba(255,232,160,0.95)')
    grad.addColorStop(0.62, 'rgba(255,152,44,0.45)')
    grad.addColorStop(1.0, 'rgba(255,110,16,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function mirrorGeometryX(src) {
  const geo = src.clone()
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i))
  }
  pos.needsUpdate = true

  const norm = geo.attributes.normal
  if (norm) {
    for (let i = 0; i < norm.count; i++) {
      norm.setX(i, -norm.getX(i))
    }
    norm.needsUpdate = true
  }

  const index = geo.index
  if (index) {
    const arr = index.array
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1]
      arr[i + 1] = arr[i + 2]
      arr[i + 2] = tmp
    }
    index.needsUpdate = true
  } else {
    for (const key of Object.keys(geo.attributes)) {
      const attr = geo.attributes[key]
      const itemSize = attr.itemSize
      for (let i = 0; i < attr.count; i += 3) {
        for (let k = 0; k < itemSize; k++) {
          const i1 = (i + 1) * itemSize + k
          const i2 = (i + 2) * itemSize + k
          const tmp = attr.array[i1]
          attr.array[i1] = attr.array[i2]
          attr.array[i2] = tmp
        }
      }
      attr.needsUpdate = true
    }
  }
  geo.computeBoundingSphere()
  return geo
}

function mapPartToTrackId(jointName, trackName) {
  if (jointName === 'head') {
    if (trackName === 'mask') return 'mask'
    if (trackName === 'eyes') return 'eyes'
    return 'helmet'
  }
  if (jointName === 'collarLeft' || jointName === 'collarRight') return 'collar'
  if (jointName === 'spine') {
    if (trackName === 'core') return 'core'
    if (trackName === 'chest') return 'chest'
    if (trackName === 'rear') return 'rear'
    if (trackName === 'waist0') return 'waist0'
    if (trackName === 'waist1') return 'waist1'
    if (trackName === 'waist2') return 'waist2'
    return 'spineFixed'
  }
  if (jointName === 'hatch') return 'hatch'
  if (jointName === 'scoop') return 'scoop'
  if (jointName === 'hip') return 'hip'
  if (jointName === 'thigh') {
    if (trackName === 'thigh') return 'thigh'
    if (trackName === 'thighBack') return 'thighBack'
    return 'thighFixed'
  }
  if (jointName === 'knee') {
    if (trackName === 'cap') return 'cap'
    if (trackName === 'shin') return 'shin'
    if (trackName === 'calf') return 'calf'
    return 'kneeFixed'
  }
  if (jointName === 'boot') return 'boot'
  if (jointName === 'guard') return 'shoulder'
  if (jointName === 'arm') return 'arm'
  if (jointName === 'elbow') {
    if (trackName === 'wrist') return 'wrist'
    if (trackName === 'wristBack') return 'wristBack'
    return 'elbow'
  }
  if (jointName === 'wrist') return 'wrist'
  return 'hands'
}

function parseNodeName(rawName, parentName = '') {
  const candidates = [parentName, rawName]
  for (const raw of candidates) {
    if (!raw) continue
    const cleaned = raw.replace(/_\d+$/, '')
    const parts = cleaned.split('__')
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return {
        jointName: parts[0],
        trackName: parts[1],
        tier: parts[2] ?? '0'
      }
    }
  }
  return null
}

function applyHandFlex(limb, amount) {
  const s = limb.s
  const grip = T.MathUtils.clamp(amount, 0, 1)
  const bend = 0.42 * grip + 0.58 * T.MathUtils.smoothstep(grip, 0.25, 0.965)
  limb.knuckles.rotation.x = 0.045 + 1.235 * bend
  limb.tips.rotation.x = 0.072 + 1.405 * bend
  limb.distal.rotation.x = 0.036 + 0.395 * bend
  const oppose = T.MathUtils.smoothstep(bend, 0.69, 0.97)
  const arch =
    T.MathUtils.smoothstep(bend, 0.54, 0.79) *
    (1 - T.MathUtils.smoothstep(bend, 0.88, 1))
  limb.thumb.position.set(
    s * (0.043 + 0.0105 * arch),
    -0.043 + 0.008 * arch,
    -0.014 - 0.008 * arch - 0.0025 * oppose
  )
  limb.thumb.rotation.set(
    0.16 + 1.12 * bend + 0.04 * arch,
    0,
    s * (0.575 - 0.12 * bend - 0.65 * oppose),
    'ZXY'
  )
  limb.thumbTip.rotation.set(
    0.33 - 0.07 * oppose + 0.41 * arch,
    0,
    s * (0.37 - 0.27 * bend - 1.11 * oppose),
    'ZXY'
  )
  _invQuat.copy(limb.thumb.quaternion).invert()
  limb.thumbTip.quaternion.premultiply(_invQuat)
}

function applyHeroShowcasePose(pivot, hip, spine, head, limbs, breathe = 0, wave = 0) {
  pivot.rotation.set(0.025, 0, 0, 'ZXY')
  hip.rotation.set(0, -0.055, 0)
  spine.rotation.set(0.01 + breathe * 0.012, -0.075, 0.012, 'YXZ')
  head.position.set(0, 0.612, -0.018)
  head.rotation.set(-0.045 - breathe * 0.008, 0.085, -0.01)

  for (const limb of limbs) {
    const s = limb.s
    const isLeadLeg = s === -1
    const thighX = isLeadLeg ? 0.065 : -0.025
    const kneeX = isLeadLeg ? -0.105 : -0.04
    const bootX = -(thighX + kneeX) - 0.02
    const spreadZ = s * (isLeadLeg ? 0.076 : 0.072)
    const toeYaw = -s * 0.125

    limb.thigh.rotation.set(thighX, toeYaw, spreadZ, 'YXZ')
    limb.knee.rotation.set(kneeX, 0, 0)
    limb.boot.rotation.set(bootX, 0, -spreadZ * 0.65, 'ZXY')

    limb.arm.position.set(s * 0.221, 0.458 + breathe * 0.004, 0)
    limb.arm.rotation.set(
      -0.25 + 0.045 * s + 0.01 * wave,
      0.38 * s,
      s * (0.205 + 0.012 * s + 0.006 * wave),
      'YXZ'
    )
    limb.guard.rotation.set(0, 0, -s * 0.05)
    limb.elbow.rotation.set(0.43 - 0.03 * s, 0, 0)
    limb.wrist.rotation.set(-0.08, s * 1.82, 0, 'XYZ')
    applyHandFlex(limb, 0.968)
  }
}

/**
 * Builds the articulated Titan suit rig synchronously from Jericho's already-loaded
 * `model19('titan')` parts (with async GLTFLoader fallback if unavailable).
 */
async function buildTitanRig(maxAnisotropy = 4, initialColors = DEFAULT_TITAN_COLORS) {
  let rawParts = model19('titan')
  let gltfScene = null

  if (!rawParts || !rawParts.length) {
    const loader = new GLTFLoader()
    const gltf = await loader.loadAsync('/models/glb/titan.glb')
    gltfScene = gltf.scene
  }

  const brushTex = createBrushedMetalTexture()
  if (brushTex) brushTex.anisotropy = Math.min(8, maxAnisotropy || 4)

  const materials = SLOT_PBR.map(([rough, metal, _clearcoat, emis], idx) => {
    const color = initialColors[idx] ?? DEFAULT_TITAN_COLORS[idx]
    const isLight = idx === 7 || idx === 8
    return new T.MeshStandardMaterial({
      color: new T.Color(color),
      roughness: isLight ? rough : Math.max(0.16, rough - 0.03),
      metalness: metal,
      side: T.DoubleSide,
      bumpMap: isLight ? null : brushTex,
      bumpScale: isLight ? 0 : 0.0018,
      emissive: isLight ? new T.Color(color) : new T.Color(0x000000),
      emissiveIntensity: emis,
      envMapIntensity: isLight ? 0.35 : 1.05
    })
  })

  const eyeMaterial = new T.MeshStandardMaterial({
    color: new T.Color(0xbaf6ff),
    emissive: new T.Color(0x7ae2ff),
    emissiveIntensity: 0.0,
    roughness: 0.08,
    metalness: 0.1,
    side: T.DoubleSide,
    toneMapped: false
  })

  const coreMaterial = new T.MeshStandardMaterial({
    color: new T.Color(0xd2f9ff),
    emissive: new T.Color(0x7ae2ff),
    emissiveIntensity: 0.35,
    roughness: 0.1,
    metalness: 0.12,
    side: T.DoubleSide,
    toneMapped: false
  })

  const repulsorMaterial = new T.MeshStandardMaterial({
    color: new T.Color(0xcff7ff),
    emissive: new T.Color(0x7ae2ff),
    emissiveIntensity: 0.0,
    roughness: 0.14,
    metalness: 0.18,
    side: T.DoubleSide,
    toneMapped: false
  })

  // Rotate root PI on Y so Titan's native -Z front faces +Z (matching aegis_tony_claude.glb)
  const root = new T.Group()
  root.name = 'GarageSuitUp_TitanRoot'
  root.rotation.y = Math.PI
  root.scale.setScalar(TITAN_SCALE)

  const pivot = new T.Group()
  pivot.name = 'pivot'
  pivot.position.set(0, 1.035, 0)
  root.add(pivot)

  const hip = new T.Group()
  hip.name = 'hip'
  pivot.add(hip)

  const spine = new T.Group()
  spine.name = 'spine'
  spine.position.set(0, 0.085, 0)
  pivot.add(spine)

  const head = new T.Group()
  head.name = 'head'
  head.position.set(0, 0.612, -0.006)
  spine.add(head)

  const makeNode = (name, parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    g.name = name
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }

  const makeLimb = (s) => {
    const arm = makeNode(`arm_${s}`, spine, s * 0.221, 0.458, 0)
    const guard = makeNode(`guard_${s}`, arm, 0, 0, 0)
    const elbow = makeNode(`elbow_${s}`, arm, 0, -0.325, 0)
    const forearmAnim = makeNode(`forearmAnim_${s}`, elbow, 0, 0, 0)
    const wrist = makeNode(`wrist_${s}`, forearmAnim, 0, -0.287, 0)
    const knuckles = makeNode(`knuckles_${s}`, wrist, 0, -0.099, -0.001)
    const tips = makeNode(`tips_${s}`, knuckles, 0, -0.047, 0)
    const distal = makeNode(`distal_${s}`, tips, 0, -0.026, 0)
    const thumb = makeNode(`thumb_${s}`, wrist, s * 0.043, -0.043, -0.014)
    const thumbTip = makeNode(`thumbTip_${s}`, thumb, 0, -0.061, 0)

    const thigh = makeNode(`thigh_${s}`, hip, s * 0.093, 0, 0)
    const knee = makeNode(`knee_${s}`, thigh, 0, -0.451, 0)
    const boot = makeNode(`boot_${s}`, knee, 0, -0.445, 0)

    return { s, arm, guard, elbow, forearmAnim, wrist, knuckles, tips, distal, thumb, thumbTip, thigh, knee, boot }
  }

  const limbRight = makeLimb(1)
  const limbLeft = makeLimb(-1)
  const limbs = [limbRight, limbLeft]
  const getLimb = (s) => (s === 1 ? limbRight : limbLeft)

  const shutters = {
    'hatch_1': makeNode('hatch_1', spine, 0.059, 0.49, 0.236),
    'hatch_-1': makeNode('hatch_-1', spine, -0.059, 0.49, 0.236),
    'scoop_1': makeNode('scoop_1', spine, 0.107, 0.433, 0.168),
    'scoop_-1': makeNode('scoop_-1', spine, -0.107, 0.433, 0.168)
  }

  const parentJointFor = (jointName, side) => {
    const s = side === -1 ? -1 : 1
    switch (jointName) {
      case 'head': return head
      case 'spine':
      case 'collarLeft':
      case 'collarRight': return spine
      case 'hatch': return shutters[`hatch_${s}`]
      case 'scoop': return shutters[`scoop_${s}`]
      case 'hip': return hip
      case 'arm': return getLimb(s).arm
      case 'guard': return getLimb(s).guard
      case 'elbow': return getLimb(s).forearmAnim
      case 'wrist': return getLimb(s).wrist
      case 'knuckles': return getLimb(s).knuckles
      case 'tips': return getLimb(s).tips
      case 'distal': return getLimb(s).distal
      case 'thumb': return getLimb(s).thumb
      case 'thumbTip': return getLimb(s).thumbTip
      case 'thigh': return getLimb(s).thigh
      case 'knee': return getLimb(s).knee
      case 'boot': return getLimb(s).boot
      default: return spine
    }
  }

  const partGroupMap = new Map()
  const geometriesToDispose = []
  const bootMeshes = []
  let coreGroupRef = null
  let headGroupRef = null

  for (const s of [-1, 1]) {
    partGroupMap.set(`forearmAnim__${s}`, {
      group: getLimb(s).forearmAnim,
      trackId: 'elbow',
      side: s,
      jointOrigin: new T.Vector3(0, 0, 0)
    })
  }

  const getOrCreatePartGroup = (jointName, trackName, side) => {
    const key = `${jointName}__${trackName}__${side}`
    const existing = partGroupMap.get(key)
    if (existing) return existing

    const parent = parentJointFor(jointName, side)
    const trackId = mapPartToTrackId(jointName, trackName)
    const group = new T.Group()
    group.name = key
    parent.add(group)

    const part = {
      group,
      trackId,
      side,
      jointOrigin: new T.Vector3(0, 0, 0)
    }
    if (jointName !== 'elbow' && !FOREARM_RIGID_JOINTS.has(jointName)) {
      partGroupMap.set(key, part)
    }

    if (trackId === 'core' && !coreGroupRef) coreGroupRef = group
    if (trackId === 'helmet' && !headGroupRef) headGroupRef = group
    return part
  }

  const addPrimitiveMesh = (jointName, trackName, side, geo, mat, mirrorX) => {
    const useGeo = mirrorX ? mirrorGeometryX(geo) : geo.clone()
    geometriesToDispose.push(useGeo)
    const part = getOrCreatePartGroup(jointName, trackName, side)

    const mesh = new T.Mesh(useGeo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (part.trackId === 'eyes') mesh.renderOrder = 4
    if (jointName === 'boot') bootMeshes.push(mesh)
    part.group.add(mesh)
  }

  const ingestPrimitive = (jointName, trackName, slotName, geometry) => {
    const slotNum = Number.parseInt(slotName ?? '2', 10)
    const safeSlot = Number.isInteger(slotNum) && slotNum >= 0 && slotNum < materials.length ? slotNum : 2

    let mat = materials[safeSlot]
    const isEmitterSlot = safeSlot === 7 || safeSlot === 8
    if (jointName === 'head' && trackName === 'eyes' && isEmitterSlot) {
      mat = eyeMaterial
    } else if (jointName === 'spine' && trackName === 'core' && isEmitterSlot) {
      mat = coreMaterial
    } else if ((jointName === 'wrist' || jointName === 'boot') && isEmitterSlot) {
      mat = repulsorMaterial
    }

    const isFullHead = jointName === 'head'
    const isCollar = jointName === 'collarLeft' || jointName === 'collarRight'
    const isAxialHalf = (jointName === 'spine' || jointName === 'hip') && !isCollar

    if (isFullHead) {
      addPrimitiveMesh(jointName, trackName, 0, geometry, mat, false)
    } else if (isCollar) {
      addPrimitiveMesh(jointName, trackName, jointName === 'collarLeft' ? -1 : 1, geometry, mat, false)
    } else if (isAxialHalf) {
      const sideTag = trackName === 'core' ? 0 : 1
      addPrimitiveMesh(jointName, trackName, sideTag, geometry, mat, false)
      addPrimitiveMesh(jointName, trackName, sideTag === 0 ? 0 : -1, geometry, mat, true)
    } else {
      addPrimitiveMesh(jointName, trackName, 1, geometry, mat, false)
      addPrimitiveMesh(jointName, trackName, -1, geometry, mat, true)
    }
  }

  if (rawParts && rawParts.length) {
    for (const p of rawParts) {
      const parsed = parseNodeName(p.name)
      if (!parsed || !p.geometry) continue
      ingestPrimitive(parsed.jointName, parsed.trackName, p.material, p.geometry)
    }
  } else if (gltfScene) {
    gltfScene.updateMatrixWorld(true)
    gltfScene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return
      const parsed = parseNodeName(obj.name, obj.parent?.name || '')
      if (!parsed) return
      const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material
      ingestPrimitive(parsed.jointName, parsed.trackName, srcMat?.name, obj.geometry)
    })
  }

  applyHeroShowcasePose(pivot, hip, spine, head, limbs, 0, 0)
  root.updateMatrixWorld(true)

  // Mathematically ground the lowest posed boot sole flush to y = 0.000
  const bootBox = new T.Box3()
  const tempBox = new T.Box3()
  for (const bm of bootMeshes) {
    tempBox.setFromObject(bm)
    bootBox.union(tempBox)
  }
  if (Number.isFinite(bootBox.min.y)) {
    pivot.position.y -= bootBox.min.y / TITAN_SCALE
  }

  const chestCoreWorldRef = new T.Object3D()
  chestCoreWorldRef.position.set(0, 0.369, -0.215)
  ;(coreGroupRef ?? spine).add(chestCoreWorldRef)

  const headWorldRef = new T.Object3D()
  headWorldRef.position.set(0, 0.115, -0.155)
  ;(headGroupRef ?? head).add(headWorldRef)

  const parts = Array.from(partGroupMap.values())
  const partsByTrack = new Map()
  for (const p of parts) {
    if (!ARMOR_TRACKS[p.trackId]) p.trackId = 'spineFixed'
    let list = partsByTrack.get(p.trackId)
    if (!list) {
      list = []
      partsByTrack.set(p.trackId, list)
    }
    list.push(p)
  }

  const basePivotY = pivot.position.y

  const setIdleBreathing = (time, weight) => {
    const breathe = Math.sin(time * 2.2) * weight
    const wave = Math.cos(time * 1.45) * weight
    pivot.position.y = basePivotY + breathe * 0.0025
    applyHeroShowcasePose(pivot, hip, spine, head, limbs, breathe, wave)
    pivot.position.y = basePivotY + breathe * 0.0025
  }

  const applyFinishColors = (colors) => {
    for (let idx = 0; idx < materials.length; idx++) {
      const m = materials[idx]
      const hex = colors[idx] ?? DEFAULT_TITAN_COLORS[idx]
      m.color.setHex(hex)
      if (idx === 7 || idx === 8) m.emissive.setHex(hex)
    }
    const emitterHex = colors[7] ?? DEFAULT_TITAN_COLORS[7]
    const hotHex = colors[8] ?? DEFAULT_TITAN_COLORS[8]
    eyeMaterial.color.setHex(hotHex)
    eyeMaterial.emissive.setHex(emitterHex)
    coreMaterial.color.setHex(hotHex)
    coreMaterial.emissive.setHex(emitterHex)
    repulsorMaterial.color.setHex(hotHex)
    repulsorMaterial.emissive.setHex(emitterHex)
  }

  const setGlowLevels = (reactorGlow, eyeGlow, thrusterGlow) => {
    coreMaterial.emissiveIntensity = 0.25 + reactorGlow * 0.92
    eyeMaterial.emissiveIntensity = eyeGlow * 1.15
    repulsorMaterial.emissiveIntensity = thrusterGlow * 1.25
    materials[7].emissiveIntensity = 0.3 + reactorGlow * 0.55
    materials[8].emissiveIntensity = 0.45 + reactorGlow * 0.85
  }

  const dispose = () => {
    brushTex?.dispose()
    for (const g of geometriesToDispose) g.dispose()
    for (const m of materials) m.dispose()
    eyeMaterial.dispose()
    coreMaterial.dispose()
    repulsorMaterial.dispose()
  }

  return {
    root,
    pivot,
    parts,
    partsByTrack,
    chestCoreWorldRef,
    headWorldRef,
    applyFinishColors,
    setGlowLevels,
    setIdleBreathing,
    dispose
  }
}

/**
 * Instantiates Tony Stark (`aegis_tony_claude.glb`) for the gantry suit-up,
 * cloning from Jericho's shared character pack cache when available (zero extra fetch).
 */
async function buildTonyRig() {
  let root = null
  let animations = []

  await ensureCharacterPackLoaded().catch(() => {})
  const tpl = getCharacterTemplate(TONY_CLAUDE_META.id)
  if (tpl?.scene) {
    root = SkeletonUtils.clone(tpl.scene)
    animations = tpl.animations || []
  } else {
    const loader = new GLTFLoader()
    const gltf = await loader.loadAsync(TONY_CLAUDE_META.file)
    root = gltf.scene
    animations = gltf.animations || []
  }

  root.name = 'GarageSuitUp_TonyRoot'
  root.scale.setScalar(TONY_SCALE)
  root.position.set(0.022, 0, 0)

  let headMesh = null
  const handMeshes = []
  let bodyMesh = null
  let headBone = null

  // Rising horizontal clipping plane in world space (+Y normal keeps vertices ABOVE worldClipY).
  const bodyClipPlane = new T.Plane(new T.Vector3(0, 1, 0), 0.1)
  const clonedMaterials = new Set()

  root.traverse((obj) => {
    if (obj.name === 'tony_claude_head') headMesh = obj
    if (obj.name === 'tony_claude_handL' || obj.name === 'tony_claude_handR') handMeshes.push(obj)
    if (obj.name === 'tony_claude_body') bodyMesh = obj
    if (obj.name === 'head') headBone = obj

    if (!obj.isMesh) return
    obj.castShadow = false
    obj.receiveShadow = true
    obj.frustumCulled = false

    const isBodyMesh = obj.name === 'tony_claude_body' || obj.parent?.name === 'tony_claude_body'
    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material]
    const outMats = srcMats.map((m) => {
      if (!m) return m
      const mat = isBodyMesh ? m.clone() : m
      if (isBodyMesh) clonedMaterials.add(mat)
      if (mat.emissiveMap) {
        mat.emissiveIntensity = Math.max(mat.emissiveIntensity ?? 1, 1.35)
      }
      mat.roughness = Math.max(mat.roughness ?? 0.6, 0.45)
      mat.envMapIntensity = 0.8
      if (isBodyMesh) {
        mat.clippingPlanes = [bodyClipPlane]
        mat.clipShadows = true
        mat.side = T.DoubleSide
      }
      return mat
    })
    obj.material = Array.isArray(obj.material) ? outMats : outMats[0]
  })

  // Ground Tony's boots strictly flush to y = 0.000 in bay-local space
  root.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(root)
  if (Number.isFinite(box.min.y)) {
    root.position.y -= box.min.y
  }

  const headRestPos = headBone ? headBone.position.clone() : new T.Vector3()

  const mixer = new T.AnimationMixer(root)
  const findClip = (name) => T.AnimationClip.findByName(animations, name)

  const idleClip = findClip('idle') ?? animations[0]
  const checkWristClip = findClip('check_wrist') ?? idleClip
  const lookAroundClip = findClip('look_around') ?? idleClip

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null
  const checkWristAction = checkWristClip ? mixer.clipAction(checkWristClip) : null
  const lookAroundAction = lookAroundClip ? mixer.clipAction(lookAroundClip) : null

  idleAction?.play()
  checkWristAction?.play()
  lookAroundAction?.play()

  const setSequenceTime = (t, weights) => {
    if (idleAction && idleClip) {
      idleAction.paused = false
      idleAction.time = t % Math.max(0.01, idleClip.duration)
      idleAction.setEffectiveWeight(weights.idle)
    }
    if (checkWristAction && checkWristClip) {
      checkWristAction.paused = false
      checkWristAction.time = Math.max(0, t - 0.6) % Math.max(0.01, checkWristClip.duration)
      checkWristAction.setEffectiveWeight(weights.checkWrist)
    }
    if (lookAroundAction && lookAroundClip) {
      lookAroundAction.paused = false
      lookAroundAction.time = Math.max(0, t - 8.2) % Math.max(0.01, lookAroundClip.duration)
      lookAroundAction.setEffectiveWeight(weights.lookAround)
    }
    mixer.update(0)
  }

  const setVisibilityGates = (hideHead, hideHands, helmetTuck, localClipY, worldClipY) => {
    bodyClipPlane.constant = -worldClipY

    if (headMesh) headMesh.visible = !hideHead
    for (const h of handMeshes) h.visible = !hideHands

    if (headBone) {
      const tuck = Math.max(0, Math.min(1, helmetTuck))
      const hScaleXZ = 1 - tuck * 0.34
      const hScaleY = 1 - tuck * 0.14
      headBone.scale.set(hScaleXZ, hScaleY, hScaleXZ)
      headBone.position.set(
        headRestPos.x - tuck * 0.018,
        headRestPos.y + tuck * 0.008,
        headRestPos.z - tuck * 0.058
      )
    }

    if (bodyMesh) {
      bodyMesh.visible = localClipY < 1.69
    }
  }

  const dispose = () => {
    mixer.stopAllAction()
    for (const m of clonedMaterials) m.dispose()
  }

  return {
    root,
    setSequenceTime,
    setVisibilityGates,
    dispose
  }
}

/**
 * Builds one composite 9-part articulated mechanical gantry robot arm with dual clamp jaws.
 * Shared geometries across all 6 arms for low draw/memory overhead.
 */
function createSixGantryArms(parent) {
  const darkSteel = new T.MeshStandardMaterial({ color: 0x161c26, roughness: 0.42, metalness: 0.85 })
  const machinedMetal = new T.MeshStandardMaterial({ color: 0x485466, roughness: 0.25, metalness: 0.90 })
  const amberAccent = new T.MeshStandardMaterial({
    color: 0xd98a2b,
    emissive: 0xd98a2b,
    emissiveIntensity: 0.48,
    roughness: 0.34,
    metalness: 0.3
  })

  const geos = {
    base: new T.BoxGeometry(0.46, 0.22, 0.62),
    pedestal: new T.CylinderGeometry(0.16, 0.22, 0.34, 10),
    boom: new T.BoxGeometry(0.11, 1.05, 0.13),
    piston: new T.CylinderGeometry(0.026, 0.026, 0.72, 8),
    fore: new T.BoxGeometry(0.08, 0.85, 0.095),
    knuckle: new T.CylinderGeometry(0.095, 0.095, 0.17, 12),
    collar: new T.BoxGeometry(0.15, 0.1, 0.15),
    jaw: new T.BoxGeometry(0.028, 0.04, 0.18),
    stripe: new T.BoxGeometry(0.13, 0.036, 0.036)
  }
  geos.knuckle.rotateZ(Math.PI / 2)

  // 6 arms arranged strictly on flanks & rear arc so the front hero camera corridor stays 100% unobstructed
  const armConfigs = [
    [Math.PI * 0.14, 2.72, 0.45],  // 0: right flank
    [-Math.PI * 0.14, 2.72, 0.65], // 1: rear-right flank
    [Math.PI * 0.92, 2.78, 1.05],  // 2: left flank
    [-Math.PI * 0.92, 2.78, 1.08], // 3: rear-left flank
    [Math.PI * 0.68, 2.86, 1.48],  // 4: left-rear high
    [-Math.PI * 0.68, 2.86, 1.42]  // 5: right-rear high
  ]

  const arms = armConfigs.map(([angle, radius, targetHeight], index) => {
    const root = new T.Group()
    root.name = `GarageGantryArm_${index}`
    root.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
    root.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle))

    const baseMesh = new T.Mesh(geos.base, darkSteel)
    baseMesh.position.y = 0.11
    baseMesh.castShadow = true
    baseMesh.receiveShadow = true
    root.add(baseMesh)

    const turret = new T.Group()
    turret.position.y = 0.22
    root.add(turret)

    const pedestal = new T.Mesh(geos.pedestal, machinedMetal)
    pedestal.position.y = 0.17
    pedestal.castShadow = true
    turret.add(pedestal)

    const lowerBoom = new T.Group()
    lowerBoom.position.set(0, 0.34, 0)
    turret.add(lowerBoom)

    const lowerMesh = new T.Mesh(geos.boom, darkSteel)
    lowerMesh.position.set(0, 0.525, 0)
    lowerMesh.castShadow = true
    lowerBoom.add(lowerMesh)

    const piston = new T.Mesh(geos.piston, machinedMetal)
    piston.position.set(0, 0.44, 0.1)
    lowerBoom.add(piston)

    const accentBar = new T.Mesh(geos.stripe, amberAccent)
    accentBar.position.set(0, 0.74, 0.072)
    lowerBoom.add(accentBar)

    const elbowKnuckle = new T.Mesh(geos.knuckle, machinedMetal)
    elbowKnuckle.position.set(0, 1.05, 0)
    lowerBoom.add(elbowKnuckle)

    const upperBoom = new T.Group()
    upperBoom.position.set(0, 1.05, 0)
    lowerBoom.add(upperBoom)

    const foreMesh = new T.Mesh(geos.fore, darkSteel)
    foreMesh.position.set(0, 0.425, 0)
    foreMesh.castShadow = true
    upperBoom.add(foreMesh)

    const headCollar = new T.Mesh(geos.collar, machinedMetal)
    headCollar.position.set(0, 0.85, 0)
    upperBoom.add(headCollar)

    const clampJawL = new T.Mesh(geos.jaw, machinedMetal)
    clampJawL.position.set(-0.052, 0.85, 0.12)
    upperBoom.add(clampJawL)

    const clampJawR = new T.Mesh(geos.jaw, machinedMetal)
    clampJawR.position.set(0.052, 0.85, 0.12)
    upperBoom.add(clampJawR)

    const tipAnchor = new T.Object3D()
    tipAnchor.position.set(0, 0.85, 0.2)
    upperBoom.add(tipAnchor)

    parent.add(root)

    return {
      root,
      turret,
      lowerBoom,
      upperBoom,
      clampJawL,
      clampJawR,
      tipAnchor,
      baseAngle: angle,
      baseRadius: radius,
      targetHeight
    }
  })

  const updateArms = (time, engage) => {
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i]
      const phase = i * 1.15 + time * 0.85
      const sway = Math.sin(phase) * 0.08 * engage
      const pulse = Math.cos(phase * 0.7) * 0.06 * engage

      // Slide base carriages smoothly along the circular deck (always outside r >= 2.35m)
      const r = T.MathUtils.lerp(arm.baseRadius + 0.35, arm.baseRadius - 0.32, engage)
      arm.root.position.set(Math.cos(arm.baseAngle) * r, 0, Math.sin(arm.baseAngle) * r)

      arm.turret.rotation.y = sway
      arm.lowerBoom.rotation.x = T.MathUtils.lerp(-0.34, 0.38 + pulse, engage)
      arm.upperBoom.rotation.x = T.MathUtils.lerp(0.68, 0.92 - pulse * 0.6, engage)

      const jawGap = T.MathUtils.lerp(0.08, 0.044, engage)
      arm.clampJawL.position.x = -jawGap
      arm.clampJawR.position.x = jawGap
    }
  }

  // Initialize stowed wide
  updateArms(0, 0)

  const dispose = () => {
    Object.values(geos).forEach((g) => g.dispose())
    darkSteel.dispose()
    machinedMetal.dispose()
    amberAccent.dispose()
  }

  return { arms, updateArms, dispose }
}

/**
 * Zero-GC pooled weld spark particle system in bay-local coordinates.
 */
function createWeldSparkPool(parent) {
  const MAX = 240
  const positions = new Float32Array(MAX * 3)
  const colors = new Float32Array(MAX * 3)
  const velX = new Float32Array(MAX)
  const velY = new Float32Array(MAX)
  const velZ = new Float32Array(MAX)
  const life = new Float32Array(MAX)
  const maxLife = new Float32Array(MAX)
  const baseR = new Float32Array(MAX)
  const baseG = new Float32Array(MAX)
  const baseB = new Float32Array(MAX)

  // Park dead sparks far below floor
  for (let i = 0; i < MAX; i++) {
    positions[i * 3 + 1] = -99
  }

  const geo = new T.BufferGeometry()
  const posAttr = new T.BufferAttribute(positions, 3)
  const colAttr = new T.BufferAttribute(colors, 3)
  geo.setAttribute('position', posAttr)
  geo.setAttribute('color', colAttr)

  const sparkTex = createSparkTexture()
  const mat = new T.PointsMaterial({
    size: 0.095,
    map: sparkTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.96,
    blending: T.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  })

  const points = new T.Points(geo, mat)
  points.name = 'GarageSuitUp_WeldSparks'
  points.frustumCulled = false
  points.renderOrder = 6
  parent.add(points)

  let cursor = 0
  let activeCount = 0

  const emitBurst = (localOrigin, kind = 'latch', count = 20) => {
    const isArc = kind === 'core' || kind === 'visor'
    for (let i = 0; i < count; i++) {
      const idx = cursor
      cursor = (cursor + 1) % MAX

      const theta = Math.random() * Math.PI * 2
      const elev = (Math.random() - 0.15) * 1.35
      const speed = (kind === 'heavy' ? 1.85 : isArc ? 2.15 : 1.4) * (0.45 + Math.random() * 0.95)
      const jitter = 0.04

      positions[idx * 3] = localOrigin.x + (Math.random() - 0.5) * jitter
      positions[idx * 3 + 1] = Math.max(0.03, localOrigin.y + (Math.random() - 0.5) * jitter)
      positions[idx * 3 + 2] = localOrigin.z + (Math.random() - 0.5) * jitter

      velX[idx] = Math.cos(theta) * Math.cos(elev) * speed
      velY[idx] = Math.sin(elev) * speed + 0.65
      velZ[idx] = Math.sin(theta) * Math.cos(elev) * speed

      const ttl = 0.28 + Math.random() * 0.42
      life[idx] = ttl
      maxLife[idx] = ttl

      if (isArc && Math.random() < 0.68) {
        baseR[idx] = 0.55 + Math.random() * 0.45
        baseG[idx] = 0.92 + Math.random() * 0.08
        baseB[idx] = 1.0
      } else {
        baseR[idx] = 1.0
        baseG[idx] = 0.68 + Math.random() * 0.30
        baseB[idx] = 0.22 + Math.random() * 0.35
      }
      colors[idx * 3] = baseR[idx]
      colors[idx * 3 + 1] = baseG[idx]
      colors[idx * 3 + 2] = baseB[idx]
    }
    activeCount = MAX
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
  }

  const update = (dt) => {
    if (activeCount <= 0) return
    const safeDt = Math.min(0.05, Math.max(0, dt))
    const drag = Math.exp(-safeDt * 2.6)
    let alive = 0

    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue
      life[i] -= safeDt
      if (life[i] <= 0) {
        life[i] = 0
        positions[i * 3 + 1] = -99
        colors[i * 3] = 0
        colors[i * 3 + 1] = 0
        colors[i * 3 + 2] = 0
        continue
      }
      alive++
      velY[i] -= 6.8 * safeDt
      velX[i] *= drag
      velZ[i] *= drag

      let x = positions[i * 3] + velX[i] * safeDt
      let y = positions[i * 3 + 1] + velY[i] * safeDt
      let z = positions[i * 3 + 2] + velZ[i] * safeDt

      if (y < 0.015) {
        y = 0.015
        velY[i] = Math.abs(velY[i]) * 0.32
        velX[i] *= 0.65
        velZ[i] *= 0.65
      }

      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z

      const fade = Math.max(0, life[i] / maxLife[i])
      const glow = fade * fade
      colors[i * 3] = baseR[i] * glow
      colors[i * 3 + 1] = baseG[i] * glow
      colors[i * 3 + 2] = baseB[i] * glow
    }

    activeCount = alive
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
  }

  const clear = () => {
    for (let i = 0; i < MAX; i++) {
      life[i] = 0
      positions[i * 3 + 1] = -99
      colors[i * 3] = 0
      colors[i * 3 + 1] = 0
      colors[i * 3 + 2] = 0
    }
    activeCount = 0
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
  }

  const dispose = () => {
    geo.dispose()
    mat.dispose()
    sparkTex?.dispose()
  }

  return { emitBurst, update, clear, dispose }
}

const OVERLAY_STYLE_ID = 'garage-suitup-overlay-styles'

function ensureOverlayStyles() {
  if (typeof document === 'undefined' || document.getElementById(OVERLAY_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = OVERLAY_STYLE_ID
  style.textContent = `
body[data-gantry-suitup="active"] #hud,
body[data-gantry-suitup="active"] #equippedSkillChip,
body[data-gantry-suitup="active"] .sg-prompt{display:none!important}
`
  document.head.appendChild(style)
}

/**
 * Stark Tower B1 Garage Gantry Suit-Up Controller.
 *
 * Mounts the 6 articulated mechanical gantry arms, pooled weld sparks,
 * dynamic Arc Reactor & visor eye PointLights, and the full 24s Tony + Titan
 * suit-up choreography directly onto the existing B1 Garage gantry deck.
 */
export function createGarageSuitUp(scene, {
  padPos,
  deckOffsetY = 0.16,
  suits = [],
  finishes = [],
  getMaxAnisotropy = () => 4,
  getMuted = () => false,
  getForgePalette = () => null,
  fx = null,
  onStart = null,
  onComplete = null
} = {}) {
  const bayGroup = new T.Group()
  bayGroup.name = 'StarkGarageSuitUpBay'
  bayGroup.position.set(
    padPos?.x ?? 52,
    (padPos?.y ?? -42) + deckOffsetY,
    padPos?.z ?? 1.8
  )
  // Face +Z toward the spacious south launch tunnel so every camera sweep stays 100% clear of walls
  bayGroup.rotation.y = 0
  bayGroup.visible = false
  scene.add(bayGroup)

  const gantryArms = createSixGantryArms(bayGroup)
  const sparks = createWeldSparkPool(bayGroup)
  const audio = new SuitUpAudio()

  // Dynamic Arc Reactor & optical eye PointLights (zero intensity when idle)
  const reactorPointLight = new T.PointLight(0x5ae4ff, 0, 7.2, 1.5)
  reactorPointLight.position.set(0, 1.38, 0.35)
  reactorPointLight.userData.noCull = true
  bayGroup.add(reactorPointLight)

  const eyePointLight = new T.PointLight(0x8ceeff, 0, 3.6, 1.5)
  eyePointLight.position.set(0, 1.66, 0.25)
  eyePointLight.userData.noCull = true
  bayGroup.add(eyePointLight)

  // Lazy-created cutscene actors (loaded once on first trigger, reused on every subsequent suit-up)
  let titanRig = null
  let tonyRig = null
  let loadPromise = null

  let active = false
  let pendingStart = false
  let seqTime = 0
  let prevSeqTime = -0.01
  let playbackSpeed = 1.0
  let targetSuitIndex = 0
  let targetSuitTitle = 'Titan'
  let idleEngage = 0
  let idleClock = 0
  let lastHudChapter = ''

  function syncBodyDataset(chapterId = '') {
    if (typeof document === 'undefined' || !document.body) return
    document.body.dataset.gantrySuitup = active ? 'active' : 'idle'
    if (active && chapterId) document.body.dataset.suitupChapter = chapterId
    else delete document.body.dataset.suitupChapter
  }

  function updateChapterState(t) {
    if (!active) return
    const ch = getChapterForTime(t)
    if (ch.id !== lastHudChapter) {
      lastHudChapter = ch.id
      syncBodyDataset(ch.id)
    }
  }

  async function ensureActorsReady() {
    if (titanRig && tonyRig) return true
    if (!loadPromise) {
      loadPromise = Promise.all([
        buildTitanRig(getMaxAnisotropy(), resolveSuitFinishColors(finishes, targetSuitIndex, getForgePalette())),
        buildTonyRig()
      ]).then(([titan, tony]) => {
        titanRig = titan
        tonyRig = tony
        titanRig.root.visible = false
        tonyRig.root.visible = false
        bayGroup.add(tonyRig.root, titanRig.root)
        return true
      }).catch((err) => {
        loadPromise = null
        console.warn('[GarageSuitUp] Failed to initialize actors:', err)
        return false
      })
    }
    return loadPromise
  }

  function emitSparksForTrack(track) {
    if (!titanRig) return
    const list = titanRig.partsByTrack.get(track.id)
    if (list && list.length) {
      for (const part of list) {
        part.group.getWorldPosition(_partWorld)
        _partLocal.copy(_partWorld)
        bayGroup.worldToLocal(_partLocal)
        sparks.emitBurst(_partLocal, track.sound, track.sound === 'heavy' || track.sound === 'core' ? 24 : 16)
        fx?.flash?.(
          _partWorld,
          track.sound === 'core' || track.sound === 'visor' ? 0x7beeff : 0xffb85c,
          track.sound === 'core' ? 2.4 : 1.45,
          0.08
        )
      }
      return
    }
    // Fallback burst at chest height if track has no discrete group
    _partLocal.set(0, 1.25, 0.12)
    sparks.emitBurst(_partLocal, track.sound, 18)
  }

  function applyFrame(t, prevT, camera) {
    if (!titanRig || !tonyRig) return
    const energy = evaluateEnergyState(t)
    const clipWeights = evaluateTonyClipWeights(t)
    const localClipY = evaluateBodyClipY(t)
    const worldClipY = bayGroup.position.y + localClipY

    tonyRig.setSequenceTime(t, clipWeights)
    tonyRig.setVisibilityGates(
      energy.hideTonyHead,
      energy.hideTonyHands,
      energy.helmetTuck,
      localClipY,
      worldClipY
    )

    titanRig.setIdleBreathing(t, energy.suitCoverage > 0.92 ? 1 : 0.25)
    for (const part of titanRig.parts) {
      const tf = evaluatePartTransform(ARMOR_TRACKS[part.trackId], t, part.side)
      part.group.position.set(
        part.jointOrigin.x - tf.px,
        part.jointOrigin.y + tf.py,
        part.jointOrigin.z - tf.pz
      )
      part.group.rotation.set(-tf.rx, tf.ry, -tf.rz, 'YXZ')
      part.group.visible = tf.visible
    }
    titanRig.setGlowLevels(energy.reactorGlow, energy.eyeGlow, energy.thrusterGlow)

    // Update matrices so world refs & spark origins are 100% accurate this frame
    bayGroup.updateMatrixWorld(true)

    // Dynamic Arc Reactor & Eye PointLights tracking real GLB diamond core & visor eyes
    titanRig.chestCoreWorldRef.getWorldPosition(_chestWorld)
    bayGroup.worldToLocal(_chestWorld)
    reactorPointLight.position.copy(_chestWorld).addScaledVector(_fwd, 0.24)
    reactorPointLight.intensity = energy.reactorGlow * 2.2

    titanRig.headWorldRef.getWorldPosition(_headWorld)
    bayGroup.worldToLocal(_headWorld)
    eyePointLight.position.copy(_headWorld).addScaledVector(_fwd, 0.18)
    eyePointLight.intensity = energy.eyeGlow * 1.4

    gantryArms.updateArms(t, energy.gantryEngage)

    // Trigger latch weld sparks & procedural Web Audio SFX on forward latch crossings
    if (t > prevT) {
      const crossed = collectCrossedLatches(prevT, t)
      let triggeredSound = null
      for (const track of crossed) {
        if (track.sparks) emitSparksForTrack(track)
        if (track.sound !== triggeredSound) {
          audio.triggerLatch(track.sound)
          triggeredSound = track.sound
        }
      }
    }

    // Drive cinematic camera in world space with subtle latch impact micro-shake
    if (camera) {
      const cam = evaluateCamera(t)
      _camPos.set(cam.px, cam.py, cam.pz)
      _camTarget.set(cam.tx, cam.ty, cam.tz)
      if (energy.shake > 0.001) {
        const amp = energy.shake * 0.022
        _camPos.x += Math.sin(t * 78) * amp
        _camPos.y += Math.cos(t * 92) * amp
      }
      bayGroup.localToWorld(_camPos)
      bayGroup.localToWorld(_camTarget)
      camera.position.copy(_camPos)
      camera.up.set(0, 1, 0)
      camera.lookAt(_camTarget)
      if (Math.abs(camera.fov - cam.fov) > 0.01) {
        camera.fov = cam.fov
        camera.updateProjectionMatrix()
      }
      camera.updateMatrixWorld()
    }

    updateChapterState(t)
  }

  function finishSequence(cancelled = false) {
    if (!active && !pendingStart) return
    active = false
    pendingStart = false
    if (titanRig) titanRig.root.visible = false
    if (tonyRig) tonyRig.root.visible = false
    reactorPointLight.intensity = 0
    eyePointLight.intensity = 0
    sparks.clear()
    lastHudChapter = ''
    syncBodyDataset('')
    if (!cancelled) {
      onComplete?.(targetSuitIndex, bayGroup.position)
    }
  }

  function start(suitIndex = 0, { speed = null } = {}) {
    const len = suits.length
    targetSuitIndex = len > 0 ? ((Math.trunc(Number(suitIndex) || 0) % len) + len) % len : 0
    targetSuitTitle = suits[targetSuitIndex]?.title || 'Titan'
    if (typeof speed === 'number' && speed > 0) playbackSpeed = speed

    audio.setMuted(!!getMuted())
    audio.unlock()

    seqTime = 0
    prevSeqTime = -0.01
    lastHudChapter = ''
    sparks.clear()
    bayGroup.visible = true
    pendingStart = true
    active = true
    ensureOverlayStyles()
    syncBodyDataset('stand')
    onStart?.(targetSuitIndex)

    const beginPlayback = () => {
      if (!active) return
      pendingStart = false
      const colors = resolveSuitFinishColors(finishes, targetSuitIndex, getForgePalette())
      titanRig.applyFinishColors(colors)
      const emitterHex = colors[7] ?? DEFAULT_TITAN_COLORS[7]
      reactorPointLight.color.setHex(emitterHex)
      eyePointLight.color.setHex(emitterHex)
      titanRig.root.visible = true
      tonyRig.root.visible = true
      applyFrame(0, -0.01, null)
    }

    if (titanRig && tonyRig) {
      beginPlayback()
    } else {
      ensureActorsReady().then((ok) => {
        if (!active) return
        if (ok) beginPlayback()
        else finishSequence(false)
      })
    }
    return true
  }

  function skip() {
    if (!active) return false
    finishSequence(false)
    return true
  }

  function cancel() {
    if (!active && !pendingStart) return false
    finishSequence(true)
    return true
  }

  /**
   * Jump directly to a specific timestamp in seconds (useful for cinematic preview & tests).
   */
  function seek(seconds, camera = null) {
    if (!active || !titanRig || !tonyRig) return false
    const next = Math.max(0, Math.min(SEQUENCE_DURATION, Number(seconds) || 0))
    const prev = seqTime
    seqTime = next
    prevSeqTime = next
    applyFrame(seqTime, prev, camera)
    return true
  }

  function setVisible(v) {
    bayGroup.visible = !!v
    if (!v && active) cancel()
  }

  /**
   * Called every frame when inside B1 Garage.
   * Animates the 6 gantry arms gently when idle/occupied, or runs the full
   * 24-second suit-up choreography when active.
   */
  function update(dt, camera, { gantryOccupied = false } = {}) {
    const safeDt = Math.min(0.08, Math.max(0, Number.isFinite(dt) ? dt : 0))
    audio.setMuted(!!getMuted())
    sparks.update(safeDt)

    if (!active) {
      if (!bayGroup.visible) return false
      idleClock += safeDt
      const targetEngage = gantryOccupied ? 0.42 : 0.0
      idleEngage += (targetEngage - idleEngage) * (1 - Math.exp(-safeDt * 4.5))
      gantryArms.updateArms(idleClock, idleEngage)
      return false
    }

    if (!titanRig || !tonyRig) {
      // Keep camera aimed cleanly at the gantry center while actors finish initializing
      if (camera) {
        const cam = evaluateCamera(0)
        _camPos.set(cam.px, cam.py, cam.pz)
        _camTarget.set(cam.tx, cam.ty, cam.tz)
        bayGroup.localToWorld(_camPos)
        bayGroup.localToWorld(_camTarget)
        camera.position.copy(_camPos)
        camera.up.set(0, 1, 0)
        camera.lookAt(_camTarget)
        camera.fov = cam.fov
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
      }
      return true
    }

    prevSeqTime = seqTime
    seqTime = Math.min(SEQUENCE_DURATION, seqTime + safeDt * playbackSpeed)
    applyFrame(seqTime, prevSeqTime, camera)

    if (seqTime >= SEQUENCE_DURATION) {
      finishSequence(false)
      return false
    }
    return true
  }

  function dispose() {
    cancel()
    gantryArms.dispose()
    sparks.dispose()
    titanRig?.dispose()
    tonyRig?.dispose()
    audio.dispose()
    scene.remove(bayGroup)
  }

  return {
    root: bayGroup,
    arms: gantryArms.arms,
    reactorPointLight,
    eyePointLight,
    start,
    skip,
    cancel,
    seek,
    setVisible,
    update,
    dispose,
    preload: ensureActorsReady,
    get active() { return active },
    get time() { return seqTime },
    get duration() { return SEQUENCE_DURATION },
    get suitIndex() { return targetSuitIndex },
    get playbackSpeed() { return playbackSpeed },
    set playbackSpeed(v) {
      if (typeof v === 'number' && v > 0) playbackSpeed = v
    },
    stats: () => ({
      active,
      time: seqTime,
      duration: SEQUENCE_DURATION,
      chapter: getChapterForTime(seqTime).id,
      suitIndex: targetSuitIndex,
      suitTitle: targetSuitTitle,
      armCount: gantryArms.arms.length,
      actorsReady: !!(titanRig && tonyRig),
      reactorLightIntensity: reactorPointLight.intensity,
      eyeLightIntensity: eyePointLight.intensity
    })
  }
}

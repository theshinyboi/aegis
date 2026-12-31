/**
 * Living Street Level & Reactive Water (Upgrade 4):
 *  - TrafficSystem: 240 GPU-instanced bi-directional vehicles (sedans, SUVs, yellow cabs,
 *    delivery vans) on Jericho's 104m avenue grid with crisp emissive HDR headlights &
 *    taillights readable from 250m and street level. Zero per-frame allocations.
 *  - WaterBoats: 6 slow-moving instanced river ferries / yellow water taxis cruising the
 *    river channel with fading translucent rear V-wakes.
 *  - WaterWakeSystem: Low-altitude reactive V-chevron foam trail (waterY + 0.08) +
 *    cyan-white boot downwash mist spray triggered below 18m over water, plus thruster
 *    glow intensity feed for the river water shader.
 */
import * as T from 'three'

export const TRAFFIC_SYSTEM_CONFIG = {
  vehicleCount: 240,
  avenueSpacing: 104,
  roadMinX: -624,
  roadMaxX: 624,
  northRoadMinZ: 92,
  northRoadMaxZ: 612,
  southRoadMinZ: -612,
  southRoadMaxZ: -92,
  laneOffset: 3.1,
  minSpeed: 10.5,
  maxSpeed: 19.5,
  headlightIntensity: 2.8,
  taillightIntensity: 2.6,
  cullAltitude: 340
}

export const WATER_BOATS_CONFIG = {
  boatCount: 6,
  channelMinX: -760,
  channelMaxX: 760,
  minSpeed: 4.5,
  maxSpeed: 8.8,
  wakeTrailQuadsPerBoat: 14,
  wakeFadeSeconds: 4.6
}

export const WATER_WAKE_CONFIG = {
  triggerAltitude: 18.0,
  maxSpeedKmhRef: 120.0,
  minSpeedFactor: 0.25,
  wakePoolSize: 112,
  sprayPoolSize: 96,
  wakeLiftY: 0.08,
  wakeMinLife: 1.55,
  wakeMaxLife: 2.4,
  wakeEmitDistance: 2.4,
  sprayEmitRate: 58
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

/**
 * Pure helper computing reactive low-altitude water wake & spray intensities.
 * Exported for deterministic node:test verification.
 */
export function computeWaterWakeParams({
  isOverWater = false,
  altAboveWater = 999,
  speedKmh = 0,
  boost = 0,
  config = WATER_WAKE_CONFIG
} = {}) {
  if (!isOverWater || altAboveWater >= config.triggerAltitude || altAboveWater < -3.0) {
    return {
      active: false,
      proximity: 0,
      speedFactor: 0,
      intensity: 0,
      thrusterGlow: 0,
      wakeScale: 0,
      sprayRate: 0
    }
  }
  const prox = 1 - clamp(Math.max(0, altAboveWater) / config.triggerAltitude, 0, 1)
  const spd = clamp(Math.max(0, speedKmh) / config.maxSpeedKmhRef, config.minSpeedFactor, 1.0)
  const intensity = clamp(prox * spd, 0, 1)
  const thrusterGlow = clamp(prox * (0.48 + 0.52 * spd) + boost * prox * 0.35, 0, 1.25)
  const wakeScale = 0.72 + prox * 0.78 + spd * 0.45
  const sprayRate = config.sprayEmitRate * intensity
  return {
    active: true,
    proximity: prox,
    speedFactor: spd,
    intensity,
    thrusterGlow,
    wakeScale,
    sprayRate
  }
}

function makeSeededRand(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ============================================================================
// 1. GPU-INSTANCED ROAD TRAFFIC SYSTEM (150–350 vehicles, emissive lights)
// ============================================================================
export function createTrafficSystem(scene, overrides = {}) {
  const cfg = { ...TRAFFIC_SYSTEM_CONFIG, ...overrides }
  const rand = makeSeededRand(7331)
  const root = new T.Group()
  root.name = 'LivingTrafficSystem'
  scene.add(root)

  const geometries = []
  const materials = []

  // Build Jericho's bi-directional road corridors (avoiding the river channel |z| < 88)
  const roads = []
  // East-West avenues: z = ±(92 + 104 * j), j = 0..4
  for (let j = 0; j <= 4; j++) {
    const zPos = 92 + j * cfg.avenueSpacing
    roads.push({ axis: 'x', coord: zPos, min: cfg.roadMinX, max: cfg.roadMaxX, dir: 1 })
    roads.push({ axis: 'x', coord: zPos, min: cfg.roadMinX, max: cfg.roadMaxX, dir: -1 })
    roads.push({ axis: 'x', coord: -zPos, min: cfg.roadMinX, max: cfg.roadMaxX, dir: 1 })
    roads.push({ axis: 'x', coord: -zPos, min: cfg.roadMinX, max: cfg.roadMaxX, dir: -1 })
  }
  // North-South avenues north & south of the river: x = i * 104, i = -5..5
  for (let i = -5; i <= 5; i++) {
    const xPos = i * cfg.avenueSpacing
    // Skip central Stark Plaza / Times Square immediate pedestrianized blocks lightly by keeping outer & open lanes
    roads.push({ axis: 'z', coord: xPos, min: cfg.northRoadMinZ, max: cfg.northRoadMaxZ, dir: 1 })
    roads.push({ axis: 'z', coord: xPos, min: cfg.northRoadMinZ, max: cfg.northRoadMaxZ, dir: -1 })
    roads.push({ axis: 'z', coord: xPos, min: cfg.southRoadMinZ, max: cfg.southRoadMaxZ, dir: 1 })
    roads.push({ axis: 'z', coord: xPos, min: cfg.southRoadMinZ, max: cfg.southRoadMaxZ, dir: -1 })
  }

  // 4 distinct vehicle silhouettes (dimensions: length, width, lowerH, cabinLen, cabinH, cabinOffsetZ)
  const archetypes = [
    { name: 'sedan', len: 4.5, wid: 1.86, lowH: 0.72, cabLen: 2.35, cabH: 0.62, cabOff: -0.18, colors: [0x2c3645, 0x8e99a6, 0x1c222c, 0x7b2525, 0x324c68, 0xc9cfd6] },
    { name: 'suv', len: 4.85, wid: 2.02, lowH: 0.88, cabLen: 3.1, cabH: 0.78, cabOff: -0.32, colors: [0x1b212a, 0x4b5563, 0x263544, 0x5c5346, 0x8b95a1] },
    { name: 'cab', len: 4.55, wid: 1.88, lowH: 0.74, cabLen: 2.4, cabH: 0.64, cabOff: -0.15, colors: [0xf4b91e, 0xf2b014, 0xe8a512] },
    { name: 'van', len: 5.55, wid: 2.12, lowH: 1.18, cabLen: 4.15, cabH: 1.04, cabOff: -0.45, colors: [0xdde2e8, 0xcbd3dc, 0x3b4d63, 0xd8c9ae] }
  ]

  const count = cfg.vehicleCount
  const vehicles = new Array(count)
  const bodyGeo = new T.BoxGeometry(1, 1, 1)
  const cabGeo = new T.BoxGeometry(1, 1, 1)
  const lightGeo = new T.BoxGeometry(1, 1, 1)
  geometries.push(bodyGeo, cabGeo, lightGeo)

  const bodyMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.42
  })
  const cabMat = new T.MeshStandardMaterial({
    color: 0x182330,
    roughness: 0.16,
    metalness: 0.72
  })
  // HDR emissive headlights & taillights (toneMapped: false so bloom picks them up crisply from 250m)
  const headMat = new T.MeshBasicMaterial({
    color: new T.Color(1.45, 1.4, 1.22).multiplyScalar(cfg.headlightIntensity),
    toneMapped: false
  })
  const tailMat = new T.MeshBasicMaterial({
    color: new T.Color(1.6, 0.14, 0.1).multiplyScalar(cfg.taillightIntensity),
    toneMapped: false
  })
  materials.push(bodyMat, cabMat, headMat, tailMat)

  const bodyIM = new T.InstancedMesh(bodyGeo, bodyMat, count)
  const cabIM = new T.InstancedMesh(cabGeo, cabMat, count)
  const headIM = new T.InstancedMesh(lightGeo, headMat, count * 2)
  const tailIM = new T.InstancedMesh(lightGeo, tailMat, count * 2)
  for (const im of [bodyIM, cabIM, headIM, tailIM]) {
    im.frustumCulled = false
    im.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(im)
  }

  const dummyColor = new T.Color()
  for (let i = 0; i < count; i++) {
    const road = roads[Math.floor(rand() * roads.length)]
    // Weight: 34% sedan, 24% SUV, 26% NYC yellow cab, 16% delivery van
    const rArch = rand()
    const archIdx = rArch < 0.34 ? 0 : rArch < 0.58 ? 1 : rArch < 0.84 ? 2 : 3
    const arch = archetypes[archIdx]
    const span = road.max - road.min
    const posAlong = road.min + rand() * span
    // Right-hand driving lane offset relative to direction of travel
    const laneSign = road.axis === 'x' ? road.dir : -road.dir
    const laneOffset = laneSign * (cfg.laneOffset + (rand() < 0.35 ? 2.4 : 0))
    const speed = (cfg.minSpeed + rand() * (cfg.maxSpeed - cfg.minSpeed)) * (archIdx === 3 ? 0.82 : 1.0)
    const hex = arch.colors[Math.floor(rand() * arch.colors.length)]
    dummyColor.setHex(hex)
    bodyIM.setColorAt(i, dummyColor)
    // Yellow cab gets roof light tone tint on cabin; others dark tinted glass
    if (archIdx === 2) {
      cabIM.setColorAt(i, dummyColor.setHex(0x28323e))
    } else {
      cabIM.setColorAt(i, dummyColor.setHex(0x16212e))
    }

    vehicles[i] = {
      road,
      arch,
      pos: posAlong,
      laneOffset,
      speed,
      yaw: road.axis === 'x' ? (road.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (road.dir > 0 ? 0 : Math.PI)
    }
  }
  if (bodyIM.instanceColor) bodyIM.instanceColor.needsUpdate = true
  if (cabIM.instanceColor) cabIM.instanceColor.needsUpdate = true

  // Zero-GC reusable scratch objects
  const _mat = new T.Matrix4()
  const _pos = new T.Vector3()
  const _quat = new T.Quaternion()
  const _scale = new T.Vector3()
  const _yAxis = new T.Vector3(0, 1, 0)
  const _qPosX = new T.Quaternion().setFromAxisAngle(_yAxis, Math.PI * 0.5)
  const _qNegX = new T.Quaternion().setFromAxisAngle(_yAxis, -Math.PI * 0.5)
  const _qPosZ = new T.Quaternion().setFromAxisAngle(_yAxis, 0)
  const _qNegZ = new T.Quaternion().setFromAxisAngle(_yAxis, Math.PI)

  function update(dt, { activeMap = 'city', cameraY = 20, nightBoost = 0 } = {}) {
    const visible = activeMap === 'city' && cameraY < cfg.cullAltitude
    root.visible = visible
    if (!visible) return

    // Boost emissive readability smoothly at dusk/night while remaining crisp in daytime
    const lightGain = 0.72 + 0.65 * clamp(nightBoost, 0, 1)
    headMat.color.setRGB(1.45 * cfg.headlightIntensity * lightGain, 1.4 * cfg.headlightIntensity * lightGain, 1.22 * cfg.headlightIntensity * lightGain)
    tailMat.color.setRGB(1.65 * cfg.taillightIntensity * lightGain, 0.14 * cfg.taillightIntensity * lightGain, 0.1 * cfg.taillightIntensity * lightGain)

    const safeDt = Math.min(0.067, Math.max(0, dt))
    if (safeDt <= 0) return
    const bArr = bodyIM.instanceMatrix.array
    const cArr = cabIM.instanceMatrix.array
    const hArr = headIM.instanceMatrix.array
    const tArr = tailIM.instanceMatrix.array
    for (let i = 0; i < count; i++) {
      const v = vehicles[i]
      const r = v.road
      v.pos += r.dir * v.speed * safeDt
      if (v.pos > r.max) v.pos = r.min + (v.pos - r.max)
      else if (v.pos < r.min) v.pos = r.max - (r.min - v.pos)

      let wx, wz, fx, fz, rx, rz
      const isX = r.axis === 'x'
      const d = r.dir
      if (isX) {
        wx = v.pos; wz = r.coord + v.laneOffset
        fx = d; fz = 0; rx = 0; rz = d
      } else {
        wx = r.coord + v.laneOffset; wz = v.pos
        fx = 0; fz = d; rx = -d; rz = 0
      }

      const a = v.arch
      const groundY = 0.18
      const o = i * 16
      const o0 = i * 32
      const o1 = o0 + 16
      const bw = a.wid, bh = a.lowH, bl = a.len
      const cw = bw * 0.84, ch = a.cabH, cl = a.cabLen
      const cy = groundY + bh + ch * 0.48
      const halfL = bl * 0.5 + 0.08
      const lampY = groundY + bh * 0.62
      const lampSpread = bw * 0.34
      const hx0 = wx + fx * halfL + rx * lampSpread, hz0 = wz + fz * halfL + rz * lampSpread
      const hx1 = wx + fx * halfL - rx * lampSpread, hz1 = wz + fz * halfL - rz * lampSpread
      const tx0 = wx - fx * halfL + rx * lampSpread, tz0 = wz - fz * halfL + rz * lampSpread
      const tx1 = wx - fx * halfL - rx * lampSpread, tz1 = wz - fz * halfL - rz * lampSpread

      if (isX) {
        const s = d > 0 ? 1 : -1
        bArr[o]=0;bArr[o+1]=0;bArr[o+2]=-s*bw;bArr[o+3]=0; bArr[o+4]=0;bArr[o+5]=bh;bArr[o+6]=0;bArr[o+7]=0; bArr[o+8]=s*bl;bArr[o+9]=0;bArr[o+10]=0;bArr[o+11]=0;
        cArr[o]=0;cArr[o+1]=0;cArr[o+2]=-s*cw;cArr[o+3]=0; cArr[o+4]=0;cArr[o+5]=ch;cArr[o+6]=0;cArr[o+7]=0; cArr[o+8]=s*cl;cArr[o+9]=0;cArr[o+10]=0;cArr[o+11]=0;
        hArr[o0]=0;hArr[o0+1]=0;hArr[o0+2]=-s*0.46;hArr[o0+3]=0; hArr[o0+4]=0;hArr[o0+5]=0.26;hArr[o0+6]=0;hArr[o0+7]=0; hArr[o0+8]=s*0.44;hArr[o0+9]=0;hArr[o0+10]=0;hArr[o0+11]=0;
        hArr[o1]=0;hArr[o1+1]=0;hArr[o1+2]=-s*0.46;hArr[o1+3]=0; hArr[o1+4]=0;hArr[o1+5]=0.26;hArr[o1+6]=0;hArr[o1+7]=0; hArr[o1+8]=s*0.44;hArr[o1+9]=0;hArr[o1+10]=0;hArr[o1+11]=0;
        tArr[o0]=0;tArr[o0+1]=0;tArr[o0+2]=-s*0.52;tArr[o0+3]=0; tArr[o0+4]=0;tArr[o0+5]=0.24;tArr[o0+6]=0;tArr[o0+7]=0; tArr[o0+8]=s*0.42;tArr[o0+9]=0;tArr[o0+10]=0;tArr[o0+11]=0;
        tArr[o1]=0;tArr[o1+1]=0;tArr[o1+2]=-s*0.52;tArr[o1+3]=0; tArr[o1+4]=0;tArr[o1+5]=0.24;tArr[o1+6]=0;tArr[o1+7]=0; tArr[o1+8]=s*0.42;tArr[o1+9]=0;tArr[o1+10]=0;tArr[o1+11]=0;
      } else {
        const s = d > 0 ? 1 : -1
        bArr[o]=s*bw;bArr[o+1]=0;bArr[o+2]=0;bArr[o+3]=0; bArr[o+4]=0;bArr[o+5]=bh;bArr[o+6]=0;bArr[o+7]=0; bArr[o+8]=0;bArr[o+9]=0;bArr[o+10]=s*bl;bArr[o+11]=0;
        cArr[o]=s*cw;cArr[o+1]=0;cArr[o+2]=0;cArr[o+3]=0; cArr[o+4]=0;cArr[o+5]=ch;cArr[o+6]=0;cArr[o+7]=0; cArr[o+8]=0;cArr[o+9]=0;cArr[o+10]=s*cl;cArr[o+11]=0;
        hArr[o0]=s*0.46;hArr[o0+1]=0;hArr[o0+2]=0;hArr[o0+3]=0; hArr[o0+4]=0;hArr[o0+5]=0.26;hArr[o0+6]=0;hArr[o0+7]=0; hArr[o0+8]=0;hArr[o0+9]=0;hArr[o0+10]=s*0.44;hArr[o0+11]=0;
        hArr[o1]=s*0.46;hArr[o1+1]=0;hArr[o1+2]=0;hArr[o1+3]=0; hArr[o1+4]=0;hArr[o1+5]=0.26;hArr[o1+6]=0;hArr[o1+7]=0; hArr[o1+8]=0;hArr[o1+9]=0;hArr[o1+10]=s*0.44;hArr[o1+11]=0;
        tArr[o0]=s*0.52;tArr[o0+1]=0;tArr[o0+2]=0;tArr[o0+3]=0; tArr[o0+4]=0;tArr[o0+5]=0.24;tArr[o0+6]=0;tArr[o0+7]=0; tArr[o0+8]=0;tArr[o0+9]=0;tArr[o0+10]=s*0.42;tArr[o0+11]=0;
        tArr[o1]=s*0.52;tArr[o1+1]=0;tArr[o1+2]=0;tArr[o1+3]=0; tArr[o1+4]=0;tArr[o1+5]=0.24;tArr[o1+6]=0;tArr[o1+7]=0; tArr[o1+8]=0;tArr[o1+9]=0;tArr[o1+10]=s*0.42;tArr[o1+11]=0;
      }
      bArr[o+12]=wx; bArr[o+13]=groundY+bh*0.5; bArr[o+14]=wz; bArr[o+15]=1
      cArr[o+12]=wx+fx*a.cabOff; cArr[o+13]=cy; cArr[o+14]=wz+fz*a.cabOff; cArr[o+15]=1
      hArr[o0+12]=hx0; hArr[o0+13]=lampY; hArr[o0+14]=hz0; hArr[o0+15]=1
      hArr[o1+12]=hx1; hArr[o1+13]=lampY; hArr[o1+14]=hz1; hArr[o1+15]=1
      tArr[o0+12]=tx0; tArr[o0+13]=lampY+0.06; tArr[o0+14]=tz0; tArr[o0+15]=1
      tArr[o1+12]=tx1; tArr[o1+13]=lampY+0.06; tArr[o1+14]=tz1; tArr[o1+15]=1
    }

    bodyIM.instanceMatrix.needsUpdate = true
    cabIM.instanceMatrix.needsUpdate = true
    headIM.instanceMatrix.needsUpdate = true
    tailIM.instanceMatrix.needsUpdate = true
  }

  function dispose() {
    scene.remove(root)
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
  }

  return {
    root,
    config: cfg,
    get vehicleCount() { return count },
    update,
    dispose
  }
}

// ============================================================================
// 2. RIVER BOATS / YELLOW WATER TAXIS WITH FADING REAR WAKES
// ============================================================================
function createWakeChevronTexture() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 128, 128)

  // Soft V-shaped chevron foam arms with feathered outer edges
  const gradL = ctx.createLinearGradient(64, 14, 16, 118)
  gradL.addColorStop(0, 'rgba(240, 252, 255, 0.92)')
  gradL.addColorStop(0.55, 'rgba(215, 244, 252, 0.52)')
  gradL.addColorStop(1, 'rgba(195, 236, 248, 0.0)')

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = gradL
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.moveTo(18, 114)
  ctx.quadraticCurveTo(44, 52, 64, 18)
  ctx.quadraticCurveTo(84, 52, 110, 114)
  ctx.stroke()

  // Center frothy turbulence ribbon
  const centerGrad = ctx.createRadialGradient(64, 56, 4, 64, 68, 44)
  centerGrad.addColorStop(0, 'rgba(235, 252, 255, 0.62)')
  centerGrad.addColorStop(0.55, 'rgba(205, 242, 250, 0.24)')
  centerGrad.addColorStop(1, 'rgba(190, 236, 248, 0.0)')
  ctx.fillStyle = centerGrad
  ctx.beginPath()
  ctx.ellipse(64, 64, 34, 46, 0, 0, Math.PI * 2)
  ctx.fill()

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createSoftMistTexture() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31)
  g.addColorStop(0, 'rgba(235, 252, 255, 0.92)')
  g.addColorStop(0.45, 'rgba(198, 244, 255, 0.45)')
  g.addColorStop(1, 'rgba(175, 238, 255, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function createWaterBoats(scene, overrides = {}) {
  const cfg = { ...WATER_BOATS_CONFIG, ...overrides }
  const rand = makeSeededRand(9941)
  const root = new T.Group()
  root.name = 'RiverWaterBoats'
  scene.add(root)

  const geometries = []
  const materials = []
  const textures = []

  const boatCount = cfg.boatCount
  const hullGeo = new T.BoxGeometry(1, 1, 1)
  const cabinGeo = new T.BoxGeometry(1, 1, 1)
  const navLightGeo = new T.BoxGeometry(0.45, 0.4, 0.45)
  const wakeGeo = new T.PlaneGeometry(1, 1)
  wakeGeo.rotateX(-Math.PI * 0.5)
  geometries.push(hullGeo, cabinGeo, navLightGeo, wakeGeo)

  const hullMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2 })
  const cabinMat = new T.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.35, metalness: 0.15 })
  const navMat = new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.9, 1.1), toneMapped: false })
  const wakeTex = createWakeChevronTexture()
  if (wakeTex) textures.push(wakeTex)
  const wakeMat = new T.MeshBasicMaterial({
    map: wakeTex,
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: T.DoubleSide
  })
  materials.push(hullMat, cabinMat, navMat, wakeMat)

  const hullIM = new T.InstancedMesh(hullGeo, hullMat, boatCount)
  const cabinIM = new T.InstancedMesh(cabinGeo, cabinMat, boatCount)
  const navIM = new T.InstancedMesh(navLightGeo, navMat, boatCount)
  const totalWakes = boatCount * cfg.wakeTrailQuadsPerBoat
  const wakeIM = new T.InstancedMesh(wakeGeo, wakeMat, totalWakes)
  for (const im of [hullIM, cabinIM, navIM, wakeIM]) {
    im.frustumCulled = false
    im.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(im)
  }

  // Spread 6 river lanes cleanly inside the channel z ∈ [-40, +40] (away from concrete piers at z=±74)
  const laneZs = [-36, -22, -9, 10, 24, 38]
  const boats = []
  const cTmp = new T.Color()
  for (let i = 0; i < boatCount; i++) {
    const isTaxi = i % 2 === 0
    const dir = i < 3 ? 1 : -1
    const len = isTaxi ? 11.5 : 15.8
    const wid = isTaxi ? 3.8 : 4.8
    const x = cfg.channelMinX + ((i + 0.3 + rand() * 0.4) / boatCount) * (cfg.channelMaxX - cfg.channelMinX)
    const speed = cfg.minSpeed + rand() * (cfg.maxSpeed - cfg.minSpeed)
    hullIM.setColorAt(i, cTmp.setHex(isTaxi ? 0xf2b51d : 0x264b6e))
    cabinIM.setColorAt(i, cTmp.setHex(isTaxi ? 0x1f2833 : 0xeff4f8))
    boats.push({
      x,
      z: laneZs[i % laneZs.length],
      dir,
      len,
      wid,
      speed,
      bobPhase: rand() * Math.PI * 2,
      isTaxi
    })
  }
  if (hullIM.instanceColor) hullIM.instanceColor.needsUpdate = true
  if (cabinIM.instanceColor) cabinIM.instanceColor.needsUpdate = true

  const _mat = new T.Matrix4()
  const _pos = new T.Vector3()
  const _quat = new T.Quaternion()
  const _scale = new T.Vector3()
  const _yAxis = new T.Vector3(0, 1, 0)
  const _qEast = new T.Quaternion().setFromAxisAngle(_yAxis, Math.PI * 0.5)
  const _qWest = new T.Quaternion().setFromAxisAngle(_yAxis, -Math.PI * 0.5)
  const _qWakeEast = new T.Quaternion().setFromAxisAngle(_yAxis, Math.PI * 0.5)
  const _qWakeWest = new T.Quaternion().setFromAxisAngle(_yAxis, -Math.PI * 0.5)
  let elapsed = 0

  function update(dt, { waterY = -5.02, activeMap = 'city' } = {}) {
    root.visible = activeMap === 'city'
    if (!root.visible) return

    const safeDt = Math.min(0.067, Math.max(0, dt))
    if (safeDt <= 0) return
    elapsed += safeDt
    const qCount = cfg.wakeTrailQuadsPerBoat

    const hullArr = hullIM.instanceMatrix.array
    const cabinArr = cabinIM.instanceMatrix.array
    const navArr = navIM.instanceMatrix.array
    const wakeArr = wakeIM.instanceMatrix.array
    const phaseShift = (elapsed * 0.85) % 1
    for (let i = 0; i < boatCount; i++) {
      const b = boats[i]
      b.x += b.dir * b.speed * safeDt
      if (b.x > cfg.channelMaxX) b.x = cfg.channelMinX
      else if (b.x < cfg.channelMinX) b.x = cfg.channelMaxX

      const bob = Math.sin(elapsed * 1.9 + b.bobPhase) * 0.12
      const boatY = waterY + 0.55 + bob
      const dir = b.dir
      const off = i * 16

      // Pure ±90° Y rotation written directly into instanceMatrix arrays (avoids Matrix4.compose)
      hullArr[off + 0] = 0; hullArr[off + 1] = 0; hullArr[off + 2] = -dir * b.wid; hullArr[off + 3] = 0
      hullArr[off + 4] = 0; hullArr[off + 5] = 1.35; hullArr[off + 6] = 0; hullArr[off + 7] = 0
      hullArr[off + 8] = dir * b.len; hullArr[off + 9] = 0; hullArr[off + 10] = 0; hullArr[off + 11] = 0
      hullArr[off + 12] = b.x; hullArr[off + 13] = boatY; hullArr[off + 14] = b.z; hullArr[off + 15] = 1

      cabinArr[off + 0] = 0; cabinArr[off + 1] = 0; cabinArr[off + 2] = -dir * b.wid * 0.78; cabinArr[off + 3] = 0
      cabinArr[off + 4] = 0; cabinArr[off + 5] = 1.5; cabinArr[off + 6] = 0; cabinArr[off + 7] = 0
      cabinArr[off + 8] = dir * b.len * 0.54; cabinArr[off + 9] = 0; cabinArr[off + 10] = 0; cabinArr[off + 11] = 0
      cabinArr[off + 12] = b.x - dir * (b.len * 0.08); cabinArr[off + 13] = boatY + 1.25; cabinArr[off + 14] = b.z; cabinArr[off + 15] = 1

      navArr[off + 0] = 0; navArr[off + 1] = 0; navArr[off + 2] = -dir; navArr[off + 3] = 0
      navArr[off + 4] = 0; navArr[off + 5] = 1; navArr[off + 6] = 0; navArr[off + 7] = 0
      navArr[off + 8] = dir; navArr[off + 9] = 0; navArr[off + 10] = 0; navArr[off + 11] = 0
      navArr[off + 12] = b.x + dir * (b.len * 0.12); navArr[off + 13] = boatY + 2.25; navArr[off + 14] = b.z; navArr[off + 15] = 1

      for (let k = 0; k < qCount; k++) {
        const frac = (k + phaseShift) / qCount
        const trailDist = b.len * 0.52 + frac * 34.0
        const wScale = (b.wid * 1.05 + frac * 9.5) * (1 - frac * 0.35)
        const fade = Math.max(0.001, (1 - frac) * (1 - frac))
        const zScale = wScale * 0.85 * fade + 1.2
        const wo = (i * qCount + k) * 16
        wakeArr[wo + 0] = 0; wakeArr[wo + 1] = 0; wakeArr[wo + 2] = -dir * wScale; wakeArr[wo + 3] = 0
        wakeArr[wo + 4] = 0; wakeArr[wo + 5] = 1; wakeArr[wo + 6] = 0; wakeArr[wo + 7] = 0
        wakeArr[wo + 8] = dir * zScale; wakeArr[wo + 9] = 0; wakeArr[wo + 10] = 0; wakeArr[wo + 11] = 0
        wakeArr[wo + 12] = b.x - dir * trailDist; wakeArr[wo + 13] = waterY + 0.07; wakeArr[wo + 14] = b.z; wakeArr[wo + 15] = 1
      }
    }

    hullIM.instanceMatrix.needsUpdate = true
    cabinIM.instanceMatrix.needsUpdate = true
    navIM.instanceMatrix.needsUpdate = true
    wakeIM.instanceMatrix.needsUpdate = true
  }

  function dispose() {
    scene.remove(root)
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return {
    root,
    config: cfg,
    get boatCount() { return boatCount },
    update,
    dispose
  }
}

// ============================================================================
// 3. LOW-ALTITUDE WATER WAKE & BOOT DOWNWASH MIST SPRAY SYSTEM
// ============================================================================
export function createWaterWakeSystem(scene, overrides = {}) {
  const cfg = { ...WATER_WAKE_CONFIG, ...overrides }
  const root = new T.Group()
  root.name = 'WaterWakeSystem'
  scene.add(root)

  const geometries = []
  const materials = []
  const textures = []

  const wakeTex = createWakeChevronTexture()
  const mistTex = createSoftMistTexture()
  if (wakeTex) textures.push(wakeTex)
  if (mistTex) textures.push(mistTex)

  // Ring-buffered V-chevron foam trail (80–120 horizontal quads at waterY + 0.08)
  const wakeGeo = new T.PlaneGeometry(1, 1)
  wakeGeo.rotateX(-Math.PI * 0.5)
  geometries.push(wakeGeo)

  const wakeMat = new T.MeshBasicMaterial({
    map: wakeTex,
    color: 0xeafaff,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    side: T.DoubleSide
  })
  materials.push(wakeMat)

  const wakePool = cfg.wakePoolSize
  const wakeIM = new T.InstancedMesh(wakeGeo, wakeMat, wakePool)
  wakeIM.frustumCulled = false
  wakeIM.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(wakeIM)

  const wakes = new Array(wakePool)
  for (let i = 0; i < wakePool; i++) {
    wakes[i] = { active: false, age: 0, life: 2.0, x: 0, y: -5, z: 0, yaw: 0, baseScale: 1, intensity: 1 }
  }
  let wakeHead = 0

  // Pooled cyan-white downwash mist spray particles beneath suit boots
  const sprayGeo = new T.PlaneGeometry(1, 1)
  geometries.push(sprayGeo)
  const sprayMat = new T.MeshBasicMaterial({
    map: mistTex,
    color: 0xdaf8ff,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide
  })
  materials.push(sprayMat)

  const sprayPool = cfg.sprayPoolSize
  const sprayIM = new T.InstancedMesh(sprayGeo, sprayMat, sprayPool)
  sprayIM.frustumCulled = false
  sprayIM.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(sprayIM)

  const sprays = new Array(sprayPool)
  for (let i = 0; i < sprayPool; i++) {
    sprays[i] = { active: false, age: 0, life: 0.7, x: 0, y: -5, z: 0, vx: 0, vy: 0, vz: 0, size: 1 }
  }
  let sprayHead = 0
  let sprayAccum = 0
  let lastEmitX = 1e9
  let lastEmitZ = 1e9
  let emitTimer = 0

  // Zero-GC scratch objects
  const _mat = new T.Matrix4()
  const _zeroMat = new T.Matrix4().makeScale(0, 0, 0)
  const _pos = new T.Vector3()
  const _quat = new T.Quaternion()
  const _scale = new T.Vector3()
  const _yAxis = new T.Vector3(0, 1, 0)
  const _col = new T.Color()
  const _state = {
    active: false,
    proximity: 0,
    speedFactor: 0,
    intensity: 0,
    thrusterGlow: 0,
    activeWakes: 0,
    activeSprays: 0
  }

  for (let i = 0; i < wakePool; i++) {
    wakeIM.setMatrixAt(i, _zeroMat)
    wakeIM.setColorAt(i, _col.setRGB(1, 1, 1))
  }
  for (let i = 0; i < sprayPool; i++) {
    sprayIM.setMatrixAt(i, _zeroMat)
    sprayIM.setColorAt(i, _col.setRGB(1, 1, 1))
  }
  wakeIM.visible = false
  sprayIM.visible = false
  wakeIM.instanceMatrix.needsUpdate = true
  if (wakeIM.instanceColor) wakeIM.instanceColor.needsUpdate = true
  sprayIM.instanceMatrix.needsUpdate = true
  if (sprayIM.instanceColor) sprayIM.instanceColor.needsUpdate = true
  let hadActiveWakes = false
  let hadActiveSprays = false

  function reset() {
    for (let i = 0; i < wakePool; i++) {
      wakes[i].active = false
      wakeIM.setMatrixAt(i, _zeroMat)
    }
    for (let i = 0; i < sprayPool; i++) {
      sprays[i].active = false
      sprayIM.setMatrixAt(i, _zeroMat)
    }
    wakeIM.visible = false
    sprayIM.visible = false
    hadActiveWakes = false
    hadActiveSprays = false
    wakeIM.instanceMatrix.needsUpdate = true
    sprayIM.instanceMatrix.needsUpdate = true
    lastEmitX = 1e9
    lastEmitZ = 1e9
    sprayAccum = 0
    emitTimer = 0
  }

  function update(dt, {
    pos,
    vel,
    camera,
    waterY = -5.02,
    isOverWater = false,
    boost = 0,
    flying = false,
    activeMap = 'city'
  } = {}) {
    if (activeMap !== 'city' || !pos) {
      root.visible = false
      _state.active = false
      _state.thrusterGlow = 0
      return _state
    }
    root.visible = true
    const safeDt = Math.min(0.067, Math.max(0, dt))
    const horizSpeedMs = vel ? Math.hypot(vel.x, vel.z) : 0
    const speedKmh = horizSpeedMs * 3.6
    const altAboveWater = pos.y - waterY

    const params = computeWaterWakeParams({
      isOverWater: isOverWater && (flying || altAboveWater > 0.2),
      altAboveWater,
      speedKmh,
      boost,
      config: cfg
    })

    _state.active = params.active
    _state.proximity = params.proximity
    _state.speedFactor = params.speedFactor
    _state.intensity = params.intensity
    _state.thrusterGlow = params.thrusterGlow

    // Emit ring-buffered V-chevron foam wake quads at waterY + 0.08
    if (params.active) {
      emitTimer += safeDt
      const dx = pos.x - lastEmitX
      const dz = pos.z - lastEmitZ
      const moved = Math.hypot(dx, dz)
      if (moved >= cfg.wakeEmitDistance || emitTimer >= 0.14) {
        emitTimer = 0
        lastEmitX = pos.x
        lastEmitZ = pos.z
        const yaw = horizSpeedMs > 1.2 ? Math.atan2(vel.x, vel.z) : (Math.random() * Math.PI * 2)
        const w = wakes[wakeHead]
        wakeHead = (wakeHead + 1) % wakePool
        w.active = true
        w.age = 0
        w.life = cfg.wakeMinLife + Math.random() * (cfg.wakeMaxLife - cfg.wakeMinLife)
        w.x = pos.x
        w.y = waterY + cfg.wakeLiftY
        w.z = pos.z
        w.yaw = yaw + (Math.random() - 0.5) * 0.12
        w.baseScale = (3.4 + params.wakeScale * 4.2) * (0.85 + Math.random() * 0.3)
        w.intensity = params.intensity
      }

      // Emit pooled cyan-white boot downwash mist spray particles
      sprayAccum += params.sprayRate * safeDt
      let emitted = 0
      while (sprayAccum >= 1 && emitted < 8) {
        sprayAccum -= 1
        emitted++
        const sp = sprays[sprayHead]
        sprayHead = (sprayHead + 1) % sprayPool
        const ang = Math.random() * Math.PI * 2
        const outSpd = (3.8 + Math.random() * 8.5) * (0.55 + params.intensity * 0.85)
        sp.active = true
        sp.age = 0
        sp.life = 0.42 + Math.random() * 0.55
        sp.x = pos.x + Math.cos(ang) * (0.6 + Math.random() * 1.4)
        sp.y = waterY + 0.35 + Math.random() * 0.4
        sp.z = pos.z + Math.sin(ang) * (0.6 + Math.random() * 1.4)
        sp.vx = Math.cos(ang) * outSpd + (vel ? vel.x * 0.18 : 0)
        sp.vy = (2.8 + Math.random() * 5.6) * (0.5 + params.proximity * 0.8)
        sp.vz = Math.sin(ang) * outSpd + (vel ? vel.z * 0.18 : 0)
        sp.size = 1.4 + Math.random() * 2.2 * (0.6 + params.intensity * 0.7)
      }
    }

    // Update active wake quads (expand + fade smoothly over 1.5–2.4s)
    let activeWakes = 0
    for (let i = 0; i < wakePool; i++) {
      const w = wakes[i]
      if (!w.active) continue
      w.age += safeDt
      if (w.age >= w.life) {
        w.active = false
        wakeIM.setMatrixAt(i, _zeroMat)
        continue
      }
      activeWakes++
      const t = w.age / w.life
      const expand = 1.0 + t * 2.35
      const fade = (1 - t) * (1 - t) * w.intensity
      const sx = w.baseScale * expand * (0.45 + 0.55 * fade)
      const sz = w.baseScale * (1.0 + t * 1.4) * (0.45 + 0.55 * fade)
      _pos.set(w.x, w.y, w.z)
      _quat.setFromAxisAngle(_yAxis, w.yaw)
      _scale.set(sx, 1, sz)
      _mat.compose(_pos, _quat, _scale)
      wakeIM.setMatrixAt(i, _mat)
      const bright = 0.28 + 0.72 * fade
      wakeIM.setColorAt(i, _col.setRGB(bright * 0.88, bright * 0.97, bright))
    }

    // Update active downwash spray billboards (billboarded toward camera)
    let activeSprays = 0
    if (camera) _quat.copy(camera.quaternion)
    else _quat.identity()
    for (let i = 0; i < sprayPool; i++) {
      const sp = sprays[i]
      if (!sp.active) continue
      sp.age += safeDt
      if (sp.age >= sp.life) {
        sp.active = false
        sprayIM.setMatrixAt(i, _zeroMat)
        continue
      }
      activeSprays++
      sp.x += sp.vx * safeDt
      sp.y += sp.vy * safeDt
      sp.z += sp.vz * safeDt
      sp.vy -= 8.2 * safeDt
      sp.vx *= Math.exp(-safeDt * 1.8)
      sp.vz *= Math.exp(-safeDt * 1.8)
      const t = sp.age / sp.life
      const grow = sp.size * (0.65 + t * 1.45) * (1 - t * 0.45)
      const fade = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * (1 - t)
      _pos.set(sp.x, Math.max(waterY + 0.15, sp.y), sp.z)
      _scale.set(grow, grow, grow)
      _mat.compose(_pos, _quat, _scale)
      sprayIM.setMatrixAt(i, _mat)
      sprayIM.setColorAt(i, _col.setRGB(fade * 0.76, fade * 0.94, fade))
    }

    _state.activeWakes = activeWakes
    _state.activeSprays = activeSprays
    if (activeWakes > 0 || hadActiveWakes) {
      wakeIM.visible = activeWakes > 0
      wakeIM.instanceMatrix.needsUpdate = true
      if (activeWakes > 0 && wakeIM.instanceColor) wakeIM.instanceColor.needsUpdate = true
      hadActiveWakes = activeWakes > 0
    }
    if (activeSprays > 0 || hadActiveSprays) {
      sprayIM.visible = activeSprays > 0
      sprayIM.instanceMatrix.needsUpdate = true
      if (activeSprays > 0 && sprayIM.instanceColor) sprayIM.instanceColor.needsUpdate = true
      hadActiveSprays = activeSprays > 0
    }

    return _state
  }

  function dispose() {
    scene.remove(root)
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return {
    root,
    config: cfg,
    state: _state,
    reset,
    update,
    dispose
  }
}

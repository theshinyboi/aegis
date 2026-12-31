import * as T from 'three'

// Suits that use the cinematic liquid-metal nanotech suit-up animation
// (chest Arc-Reactor eruption + swirling hex nanobot swarm + dual wavefront scan)
// instead of the classic mechanical hinged-plate assembly.
export const NANOTECH_SUIT_TITLES = Object.freeze([
  'Mark 50',
  'Bleeding Edge',
  'Mark 85',
  'Model 51',
  'Mark 51',
  'Mark 86'
])

export const NANOTECH_DURATION = 2.15
export const NANOTECH_TICKS = Object.freeze([
  0.06, 0.20, 0.34, 0.48, 0.62, 0.76, 0.90, 1.04, 1.18, 1.34, 1.52, 1.72, 1.92
])

const NANOTECH_SET = new Set(NANOTECH_SUIT_TITLES.map(s => s.toLowerCase()))

export function isNanotechSuitUp(suitOrTitle) {
  const title = typeof suitOrTitle === 'string'
    ? suitOrTitle
    : (suitOrTitle && typeof suitOrTitle.title === 'string' ? suitOrTitle.title : '')
  return NANOTECH_SET.has(title.trim().toLowerCase())
}

const clamp01 = x => x < 0 ? 0 : (x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/**
 * Pure choreography curve for the nanotech suit-up animation.
 * Chest reactor core starts at local Y = 1.40; wavefront splits upward to
 * helmet crown (2.14) and downward to boot soles (-0.08).
 */
export function computeNanotechWaveState(t) {
  if (!(t >= 0 && t < NANOTECH_DURATION)) {
    return {
      active: false,
      u: 1,
      upperY: 10,
      lowerY: -10,
      chestPulse: 0,
      helmetSnap: 0,
      ringAlpha: 0,
      swarmFade: 0,
      glowIntensity: 1
    }
  }
  const u = clamp01(t / NANOTECH_DURATION)
  // Smooth ease-out expansion racing upward to the crown and downward to boots.
  const upWave = smooth(0.06, 0.80, u)
  const dnWave = smooth(0.08, 0.72, u)
  const chestY = 1.40
  const upperY = chestY + upWave * 0.76   // 1.40 -> 2.16 (clears helmet top)
  const lowerY = chestY - dnWave * 1.48   // 1.40 -> -0.08 (clears boot soles)

  const chestPulse = Math.exp(-Math.pow((u - 0.08) / 0.09, 2))
  const helmetSnap = Math.exp(-Math.pow((u - 0.76) / 0.08, 2))
  const lockFlash = Math.exp(-Math.pow((u - 0.90) / 0.06, 2))

  const ringAlpha = smooth(0.02, 0.12, u) * (1 - smooth(0.76, 0.94, u))
  const swarmFade = smooth(0.00, 0.09, u) * (1 - smooth(0.78, 0.98, u))
  const glowIntensity = 0.55 + 0.9 * chestPulse + 0.95 * helmetSnap + 1.15 * lockFlash

  return {
    active: true,
    u,
    upperY,
    lowerY,
    chestPulse,
    helmetSnap,
    ringAlpha,
    swarmFade,
    glowIntensity
  }
}

// Reusable GLSL snippet injected into both hero armorMaterial and Mark 86 GLB materials.
export const NANO_SWEEP_VERTEX_DECL = `varying vec3 vNanoWorldPos;\n`
export const NANO_SWEEP_VERTEX_BODY = `
#include <worldpos_vertex>
vNanoWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`
export const NANO_SWEEP_FRAG_DECL = `uniform vec4 nanoSweep; uniform vec3 nanoTint; uniform vec3 nanoOrigin; uniform vec3 nanoAxis; varying vec3 vNanoWorldPos;\n`
export const NANO_SWEEP_FRAG_BODY = `
if (nanoSweep.x > 0.5) {
  float _ny = dot(vNanoWorldPos - nanoOrigin, nanoAxis);
  float _hi = nanoSweep.y;
  float _lo = nanoSweep.z;
  // Subtle hexagonal lattice wave along the advancing liquid-nanotech frontier
  vec2 _hp = vNanoWorldPos.xz * 26.0 + vec2(_ny * 18.0, -_ny * 11.0);
  float _hex = abs(sin(_hp.x) * sin(_hp.y + _hp.x * 0.5));
  float _ripple = (_hex - 0.35) * 0.048;
  float _distHi = _hi - (_ny + _ripple);
  float _distLo = (_ny + _ripple) - _lo;
  float _edge = min(_distHi, _distLo);
  if (_edge < 0.0) discard;
  float _seam = 1.0 - smoothstep(0.0, 0.085, _edge);
  float _fine = 1.0 - smoothstep(0.0, 0.022, _edge);
  float _hexGrid = smoothstep(0.42, 0.62, _hex) * (1.0 - smoothstep(0.0, 0.24, _edge));
  vec3 _nanoCol = mix(nanoTint, vec3(0.95, 0.99, 1.0), _fine * 0.58);
  outgoingLight += _nanoCol * (_seam * 1.35 + _hexGrid * 0.55 + nanoSweep.w * 0.22);
}
#include <opaque_fragment>`

const hookedMats = new WeakSet()

export function hookMaterialNanotechSweep(mat, sweepUniform, tintUniform, skipMat = null, originUniform = null, axisUniform = null) {
  if (!mat || mat === skipMat || hookedMats.has(mat) || mat.userData?.noHeroHook) return false
  if (!(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial || mat.isMeshLambertMaterial || mat.isMeshBasicMaterial)) {
    return false
  }
  hookedMats.add(mat)
  const prevCompile = typeof mat.onBeforeCompile === 'function' ? mat.onBeforeCompile : null
  const prevCache = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey : null
  mat.customProgramCacheKey = () => `${prevCache ? prevCache.call(mat) : mat.type}:nanoSweep`
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(mat, shader, renderer)
    shader.uniforms.nanoSweep = sweepUniform
    shader.uniforms.nanoTint = tintUniform
    shader.uniforms.nanoOrigin = originUniform || { value: new T.Vector3() }
    shader.uniforms.nanoAxis = axisUniform || { value: new T.Vector3(0, 1, 0) }
    if (!shader.vertexShader.includes('vNanoWorldPos')) {
      shader.vertexShader = NANO_SWEEP_VERTEX_DECL + shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        NANO_SWEEP_VERTEX_BODY
      )
    }
    if (!shader.fragmentShader.includes('uniform vec4 nanoSweep')) {
      shader.fragmentShader = NANO_SWEEP_FRAG_DECL + shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        NANO_SWEEP_FRAG_BODY
      )
    }
  }
  mat.needsUpdate = true
  return true
}

const TILE_COUNT = 72
const _mat = new T.Matrix4()
const _pos = new T.Vector3()
const _quat = new T.Quaternion()
const _euler = new T.Euler()
const _scale = new T.Vector3()
const _col = new T.Color()
const _colAlt = new T.Color()
const _colGlow = new T.Color()

// Deterministic per-tile seed table (zero allocations inside frame tick).
function buildSeeds(count) {
  const out = new Array(count)
  let s = 133791
  const rand = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < count; i++) {
    const upper = i < Math.floor(count * 0.42)
    out[i] = {
      upper,
      angle: rand() * Math.PI * 2,
      swirl: (rand() > 0.5 ? 1 : -1) * (1.8 + rand() * 3.6),
      radialBase: upper ? (0.19 + rand() * 0.14) : (0.15 + rand() * 0.24),
      burstDist: 0.28 + rand() * 0.52,
      phase: rand(),
      spinX: (rand() - 0.5) * 9,
      spinY: (rand() - 0.5) * 9,
      spinZ: (rand() - 0.5) * 9,
      size: 0.65 + rand() * 0.78,
      role: i % 5 === 0 ? 2 : (i % 3 === 0 ? 1 : 0) // 0=shell, 1=gold/trim, 2=cyan glow
    }
  }
  return out
}

export function createNanotechSuitUp(rig, armor) {
  const group = new T.Group()
  group.name = 'Nanotech Suit-Up Swarm'
  group.visible = false
  group.userData.noWarmReveal = true

  // Shared uniforms driving the shader materialization wipe along the suit's local up axis
  const sweepUniform = {value: new T.Vector4(0, 10, -10, 0)}
  const tintUniform = {value: new T.Color(0x64f0ff)}
  const originUniform = {value: new T.Vector3()}
  const axisUniform = {value: new T.Vector3(0, 1, 0)}
  const hookedRoots = new WeakSet()

  // Chest Arc-Reactor housing flare
  const chestCoreMat = new T.MeshBasicMaterial({
    color: 0xaef6ff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false
  })
  const chestCore = new T.Mesh(new T.SphereGeometry(0.11, 14, 12), chestCoreMat)
  chestCore.position.set(0, 1.40, -0.17)
  const chestRingMat = new T.MeshBasicMaterial({
    color: 0x5beaff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  })
  const chestRing = new T.Mesh(new T.RingGeometry(0.08, 0.16, 6), chestRingMat)
  chestRing.position.set(0, 1.40, -0.21)
  chestRing.rotation.y = Math.PI
  group.add(chestCore, chestRing)

  // Dual luminous wavefront scan rings (upper torso->crown, lower waist->boots)
  const ringMat = new T.MeshBasicMaterial({
    color: 0x5cf2ff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false
  })
  const accentRingMat = new T.MeshBasicMaterial({
    color: 0xffd268,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false
  })
  const upperRing = new T.Mesh(new T.TorusGeometry(0.32, 0.014, 8, 36), ringMat)
  upperRing.rotation.x = Math.PI / 2
  const upperHexRing = new T.Mesh(new T.TorusGeometry(0.36, 0.008, 6, 6), accentRingMat)
  upperHexRing.rotation.x = Math.PI / 2
  const lowerRing = new T.Mesh(new T.TorusGeometry(0.34, 0.014, 8, 36), ringMat)
  lowerRing.rotation.x = Math.PI / 2
  const lowerHexRing = new T.Mesh(new T.TorusGeometry(0.38, 0.008, 6, 6), accentRingMat)
  lowerHexRing.rotation.x = Math.PI / 2
  group.add(upperRing, upperHexRing, lowerRing, lowerHexRing)

  // Instanced beveled hexagonal nanobot platelets (zero-GC liquid metal swarm)
  const hexGeo = new T.CylinderGeometry(0.024, 0.028, 0.010, 6)
  hexGeo.rotateX(Math.PI / 2)
  const hexMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.86,
    emissive: 0x0b2a36,
    emissiveIntensity: 0.35
  })
  const swarm = new T.InstancedMesh(hexGeo, hexMat, TILE_COUNT)
  swarm.instanceMatrix.setUsage(T.DynamicDrawUsage)
  swarm.frustumCulled = false
  group.add(swarm)

  const seeds = buildSeeds(TILE_COUNT)
  let active = false
  let lastPaletteKey = ''

  const hostNode = rig?.pivot || rig?.root
  if (hostNode) hostNode.add(group)

  function syncPalette(palette) {
    const key = Array.isArray(palette) ? `${palette[2]}:${palette[3]}:${palette[7]}` : 'default'
    if (key === lastPaletteKey) return
    lastPaletteKey = key
    _col.setHex(palette?.[2] ?? 0xa51d28)      // deep crimson armor shell
    _colAlt.setHex(palette?.[3] ?? 0xdba94c)   // gold/titanium trim
    _colGlow.setHex(palette?.[7] ?? 0x5cecff)  // vivid arc-cyan core
    tintUniform.value.copy(_colGlow)
    ringMat.color.copy(_colGlow)
    chestRingMat.color.copy(_colGlow)
    accentRingMat.color.copy(_colAlt)
    hexMat.emissive.copy(_colGlow).multiplyScalar(0.32)
    for (let i = 0; i < TILE_COUNT; i++) {
      const role = seeds[i].role
      swarm.setColorAt(i, role === 2 ? _colGlow : (role === 1 ? _colAlt : _col))
    }
    if (swarm.instanceColor) swarm.instanceColor.needsUpdate = true
  }

  function hookExternalRoot(rootObj) {
    if (!rootObj || hookedRoots.has(rootObj)) return
    hookedRoots.add(rootObj)
    rootObj.traverse(obj => {
      if (!obj.isMesh) return
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) hookMaterialNanotechSweep(m, sweepUniform, tintUniform, armor?.material, originUniform, axisUniform)
    })
  }

  function close() {
    if (!active && !group.visible && sweepUniform.value.x === 0) return
    active = false
    group.visible = false
    sweepUniform.value.set(0, 10, -10, 0)
    armor?.energy?.(1)
  }

  function update(t, _suitMeta, palette, worldTime = 0, externalRoot = null) {
    if (!(t >= 0 && t < NANOTECH_DURATION)) {
      close()
      return false
    }
    const st = computeNanotechWaveState(t)
    if (!st.active) {
      close()
      return false
    }
    active = true
    group.visible = true
    syncPalette(palette)
    if (externalRoot) hookExternalRoot(externalRoot)

    if (hostNode) {
      hostNode.getWorldPosition(originUniform.value)
      hostNode.getWorldQuaternion(_quat)
      axisUniform.value.set(0, 1, 0).applyQuaternion(_quat).normalize()
    } else {
      originUniform.value.set(0, 0, 0)
      axisUniform.value.set(0, 1, 0)
    }
    sweepUniform.value.set(1, st.upperY, st.lowerY, st.helmetSnap + st.chestPulse * 0.6)
    armor?.energy?.(st.glowIntensity)

    // Chest reactor housing bloom & hex aperture expansion
    chestCoreMat.opacity = clamp01(st.chestPulse * 0.52 + st.helmetSnap * 0.14)
    chestCore.scale.setScalar(0.55 + st.chestPulse * 0.85)
    chestRingMat.opacity = clamp01(st.chestPulse * 0.46 + st.ringAlpha * 0.20)
    chestRing.scale.setScalar(0.75 + st.u * 2.0)
    chestRing.rotation.z = worldTime * 2.6 + st.u * 5.2

    // Dual racing wavefront rings track the exact silhouette profile of the suit
    const uHead = smooth(0.45, 0.78, st.u)
    const uRadius = 0.34 - uHead * 0.14 + Math.sin(st.u * Math.PI) * 0.05
    const lLeg = smooth(0.32, 0.68, st.u)
    const lRadius = 0.34 - lLeg * 0.06 + Math.sin(st.u * Math.PI) * 0.05

    ringMat.opacity = st.ringAlpha * 0.48
    accentRingMat.opacity = st.ringAlpha * 0.34
    upperRing.position.y = st.upperY
    upperRing.scale.setScalar(uRadius / 0.32)
    upperHexRing.position.y = st.upperY + 0.015
    upperHexRing.scale.setScalar(uRadius / 0.32)
    upperHexRing.rotation.z = st.u * 8.5

    lowerRing.position.y = st.lowerY
    lowerRing.scale.setScalar(lRadius / 0.34)
    lowerHexRing.position.y = st.lowerY - 0.015
    lowerHexRing.scale.setScalar(lRadius / 0.34)
    lowerHexRing.rotation.z = -st.u * 7.2

    // Animate 220 hexagonal nanobots erupting from chest housing & snapping along both wavefronts
    for (let i = 0; i < TILE_COUNT; i++) {
      const sd = seeds[i]
      const targetY = sd.upper ? st.upperY : st.lowerY
      // Stagger each tile's flight along the active wave so swarm looks continuously flowing
      const localT = clamp01((st.u - sd.phase * 0.42) / 0.42)
      if (localT <= 0 || localT >= 1 || st.swarmFade <= 0.01) {
        _scale.setScalar(0.0001)
        _pos.set(0, 1.40, -0.17)
        _quat.identity()
        _mat.compose(_pos, _quat, _scale)
        swarm.setMatrixAt(i, _mat)
        continue
      }
      const arc = Math.sin(localT * Math.PI)
      const snap = localT * localT * (3 - 2 * localT)
      const theta = sd.angle + sd.swirl * localT
      const radial = (sd.radialBase * (0.4 + 0.6 * snap)) + arc * sd.burstDist * (1 - snap * 0.45)

      const startY = 1.40
      const endY = targetY + (sd.phase - 0.5) * 0.16
      const py = startY + (endY - startY) * snap + arc * (sd.upper ? 0.14 : -0.12)
      const px = Math.cos(theta) * radial
      const pz = Math.sin(theta) * radial * (sd.upper ? 0.78 : 0.88) - (1 - snap) * 0.18

      _pos.set(px, py, pz)
      _euler.set(sd.spinX * (1 - snap), sd.spinY * (1 - snap) + theta, sd.spinZ * (1 - snap))
      _quat.setFromEuler(_euler)
      const sVal = sd.size * arc * 0.95 * st.swarmFade
      _scale.set(sVal, sVal, sVal)
      _mat.compose(_pos, _quat, _scale)
      swarm.setMatrixAt(i, _mat)
    }
    swarm.instanceMatrix.needsUpdate = true
    return true
  }

  return {
    group,
    sweepUniform,
    tintUniform,
    originUniform,
    axisUniform,
    update,
    close,
    hookExternalRoot,
    get active() { return active },
    get count() { return TILE_COUNT }
  }
}

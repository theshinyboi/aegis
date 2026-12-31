import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { getModel51Skin, getModel51Mode, getModel51SkinForMode } from './model51-data.js'

const PI = Math.PI
const TAU = PI * 2

function mergeGroupMeshes(group, skip = null) {
  const buckets = new Map()
  for (const ch of group.children) {
    if (!ch.isMesh || Array.isArray(ch.material) || (skip && skip.has(ch))) continue
    const key = ch.material.uuid + '|' + (ch.castShadow ? 1 : 0) + '|' + (ch.receiveShadow ? 1 : 0)
    if (!buckets.has(key)) buckets.set(key, { mat: ch.material, cast: ch.castShadow, recv: ch.receiveShadow, items: [] })
    buckets.get(key).items.push(ch)
  }
  for (const b of buckets.values()) {
    if (b.items.length < 2) continue
    const geos = []
    for (const m of b.items) {
      m.updateMatrix()
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      if (!g.attributes.normal) g.computeVertexNormals()
      g.applyMatrix4(m.matrix)
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
      if (m.matrix.determinant() < 0) {
        const pos = g.attributes.position, norm = g.attributes.normal
        for (let i = 0; i < pos.count; i += 3) {
          for (let c = 0; c < 3; c++) {
            const p1 = pos.array[(i + 1) * 3 + c]
            pos.array[(i + 1) * 3 + c] = pos.array[(i + 2) * 3 + c]
            pos.array[(i + 2) * 3 + c] = p1
            if (norm) {
              const n1 = norm.array[(i + 1) * 3 + c]
              norm.array[(i + 1) * 3 + c] = norm.array[(i + 2) * 3 + c]
              norm.array[(i + 2) * 3 + c] = n1
            }
          }
        }
        pos.needsUpdate = true
        if (norm) norm.needsUpdate = true
      }
      geos.push(g)
    }
    const merged = mergeGeometries(geos, false)
    for (const g of geos) g.dispose()
    if (!merged) continue
    merged.computeBoundingSphere()
    const mesh = new T.Mesh(merged, b.mat)
    mesh.castShadow = b.cast
    mesh.receiveShadow = b.recv
    for (const m of b.items) group.remove(m)
    group.add(mesh)
  }
}
const clamp01 = x => Math.max(0, Math.min(1, x))
const smooth = (x, a, b) => {
  const t = clamp01((x - a) / Math.max(1e-5, b - a))
  return t * t * (3 - 2 * t)
}
const ease = x => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

// Pure palette resolver for Model 51 Arc Power Mode nanotech modifications.
// Adapts shell, metallic titanium frame, trim, carbon channels, and plasma core
// dynamically to the active Model 51 armor mode (assault / samurai / stealth) and skin.
export function getModel51PowerModPalette(modeId = 'assault', skinId = null) {
  const resolvedMode = modeId === 'samurai' || modeId === 'stealth' ? modeId : 'assault'
  const resolvedSkinId = skinId || getModel51SkinForMode(resolvedMode)
  const skin = getModel51Skin(resolvedSkinId)
  const modeSpec = getModel51Mode(resolvedMode)
  const gc = skin.gearColors

  if (resolvedMode === 'stealth' || resolvedSkinId === 'hex_obsidian') {
    return {
      mode: resolvedMode,
      shell: gc.shell,       // #1b202b matte stealth carbon
      trim: gc.trim,         // #d4384a crimson stealth trim
      chrome: 0x4b5568,      // dark stealth gunmetal titanium
      carbon: gc.carbon,     // #0c0f15 deep obsidian
      energy: resolvedMode === 'stealth' ? modeSpec.hex : gc.energy, // #a68cff ultraviolet
      plumeCore: 0xe6dfff,
      plumeOuter: resolvedMode === 'stealth' ? modeSpec.hex : gc.energy,
      metalness: 0.74,
      roughness: 0.28
    }
  }
  if (resolvedMode === 'samurai' || resolvedSkinId === 'samurai_crimson') {
    return {
      mode: resolvedMode,
      shell: gc.shell,       // #a6111c imperial scarlet lacquer
      trim: gc.trim,         // #ffd166 forged gold
      chrome: 0xded2b8,      // warm brushed champagne steel
      carbon: gc.carbon,     // #141620 midnight ink
      energy: resolvedMode === 'samurai' ? modeSpec.hex : gc.energy, // #ffd166 forged gold plasma
      plumeCore: 0xfff8de,
      plumeOuter: resolvedMode === 'samurai' ? modeSpec.hex : 0xffb84d,
      metalness: 0.88,
      roughness: 0.19
    }
  }
  // Default: Assault / Classic Prime (or Chrono-Spectre if selected)
  const isSpectre = resolvedSkinId === 'chrono_spectre'
  return {
    mode: resolvedMode,
    shell: gc.shell,         // #c91e28 classic crimson (or #e6eef8 spectre)
    trim: gc.trim,           // #f2c45a champagne gold
    chrome: isSpectre ? 0xdbe6f6 : 0xe0e8f2, // iconic Mark L brushed titanium silver
    carbon: gc.carbon,       // #1b2029 dark gunmetal
    energy: gc.energy,       // #5cf2ff Chronovium cyan arc core
    plumeCore: 0xf4feff,
    plumeOuter: gc.energy,
    metalness: 0.88,
    roughness: 0.18
  }
}

// Pure visibility/target resolver for Model 51 Arc Power Mode nanotech additions:
// - 'balanced': none
// - 'thrusters': unified leg rocket mega-thruster booster
// - 'weapons': twin forearm nano-repulsor hand cannons
// - 'shields': none (normal shield mode effects only)
export function resolveModel51PowerModTargets(powerMode = 'balanced', { showcase = false, statue = false, assembling = false } = {}) {
  if (showcase || statue || assembling) {
    return { thrusterTarget: 0, weaponTarget: 0 }
  }
  return {
    thrusterTarget: powerMode === 'thrusters' ? 1 : 0,
    weaponTarget: powerMode === 'weapons' ? 1 : 0
  }
}

function extrude(points, depth, { bevelSize = 0.006, bevelThickness = 0.005, bevelSegments = 2 } = {}) {
  const s = new T.Shape()
  s.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1])
  s.closePath()
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSegments, steps: 1, bevelSize, bevelThickness })
  g.translate(0, 0, -depth * 0.5)
  return g
}

function makeTriangleShape(radius) {
  const s = new T.Shape()
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i * TAU) / 3
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return s
}

function makePlasmaPlumeMat(coreHex, outerHex) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      coreCol: { value: new T.Color(coreHex) },
      outerCol: { value: new T.Color(outerHex) },
      clock: { value: 0 },
      power: { value: 1 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFres;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFres = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float vFres;
      uniform vec3 coreCol;
      uniform vec3 outerCol;
      uniform float clock;
      uniform float power;
      void main(){
        float along = clamp(1.0 - vUv.y, 0.0, 1.0);
        float diamonds = 0.68 + 0.32 * sin(along * 28.0 - clock * 46.0);
        float core = exp(-along * 2.1) * pow(vFres, 0.8) * diamonds;
        float rim = exp(-along * 1.35) * pow(vFres, 1.3);
        vec3 col = mix(outerCol, coreCol, clamp(core * 1.3, 0.0, 1.0));
        float alpha = clamp((core * 0.95 + rim * 0.52) * power, 0.0, 0.96);
        gl_FragColor = vec4(col * (1.25 + 0.55 * power), alpha);
      }`
  })
}

// Builds the iconic Mark L / Model 51 Unified Circular Rocket Foot-Thruster Mega-Booster:
// Wide contoured titanium-silver mechanical housing wrapping both calves/boots,
// interlocking sculpted armor petals, machined concentric turbine rings, glowing triangular
// Arc-Reactor core nozzle + 3 radial plasma vents, and roaring multi-cone volumetric plume.
function buildUnifiedMegaBooster(mats, plumeMat) {
  const g = new T.Group()
  g.name = 'Model 51 unified leg thruster booster'
  g.visible = false

  // Axis convention: +Y points UP along the calves toward the knees, -Y points DOWN out the exhaust nozzle!
  const bellPts = [
    new T.Vector2(0.195, 0.34),
    new T.Vector2(0.245, 0.24),
    new T.Vector2(0.285, 0.09),
    new T.Vector2(0.295, -0.04),
    new T.Vector2(0.278, -0.175),
    new T.Vector2(0.242, -0.210),
    new T.Vector2(0.214, -0.188),
    new T.Vector2(0.202, -0.07)
  ]
  const bell = new T.Mesh(new T.LatheGeometry(bellPts, 32), mats.chrome)
  bell.castShadow = true
  g.add(bell)

  const chamber = new T.Mesh(new T.CylinderGeometry(0.212, 0.212, 0.17, 28), mats.carbon)
  chamber.position.y = -0.08
  g.add(chamber)

  for (const [r, tube, y, mat] of [
    [0.246, 0.019, -0.196, mats.chrome],
    [0.205, 0.014, -0.186, mats.carbon],
    [0.176, 0.017, -0.191, mats.chrome],
    [0.136, 0.011, -0.184, mats.trim]
  ]) {
    const ring = new T.Mesh(new T.TorusGeometry(r, tube, 10, 32), mat)
    ring.rotation.x = PI / 2
    ring.position.y = y
    g.add(ring)
  }

  const triOuterGeo = new T.ExtrudeGeometry(makeTriangleShape(0.114), {
    depth: 0.022, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.005, bevelThickness: 0.005
  })
  triOuterGeo.rotateX(PI / 2)
  const triBezel = new T.Mesh(triOuterGeo, mats.carbon)
  triBezel.position.y = -0.182
  g.add(triBezel)

  const triInnerGeo = new T.ExtrudeGeometry(makeTriangleShape(0.088), {
    depth: 0.018, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 0.004, bevelThickness: 0.004
  })
  triInnerGeo.rotateX(PI / 2)
  const triCore = new T.Mesh(triInnerGeo, mats.energy)
  triCore.position.y = -0.195
  g.add(triCore)

  const triCenterGeo = new T.ExtrudeGeometry(makeTriangleShape(0.042), {
    depth: 0.012, bevelEnabled: false
  })
  triCenterGeo.rotateX(PI / 2)
  const triCenter = new T.Mesh(triCenterGeo, mats.carbon)
  triCenter.position.y = -0.205
  g.add(triCenter)

  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i * TAU) / 3 + PI / 3
    const slot = new T.Mesh(new T.BoxGeometry(0.036, 0.020, 0.062), mats.energy)
    slot.position.set(Math.cos(a) * 0.146, -0.196, Math.sin(a) * 0.146)
    slot.rotation.y = -a + PI / 2
    g.add(slot)

    const strut = new T.Mesh(new T.BoxGeometry(0.048, 0.022, 0.072), mats.chrome)
    strut.position.set(Math.cos(a) * 0.198, -0.192, Math.sin(a) * 0.198)
    strut.rotation.y = -a + PI / 2
    g.add(strut)
  }

  const petalGeo = extrude(
    [[-0.056, -0.17], [0.056, -0.17], [0.074, 0.02], [0.052, 0.30], [0, 0.38], [-0.052, 0.30], [-0.074, 0.02]],
    0.036,
    { bevelSize: 0.008, bevelThickness: 0.007, bevelSegments: 2 }
  )
  const inlayGeo = extrude(
    [[-0.024, -0.08], [0.024, -0.08], [0.034, 0.14], [0, 0.29], [-0.034, 0.14]],
    0.022,
    { bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }
  )
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + PI / 8
    const petalPivot = new T.Group()
    petalPivot.rotation.y = a

    const petal = new T.Mesh(petalGeo, i % 2 === 0 ? mats.chrome : mats.shell)
    petal.position.set(0, 0.02, 0.278)
    petal.rotation.x = 0.15
    petal.castShadow = true
    petalPivot.add(petal)

    const inlay = new T.Mesh(inlayGeo, i % 2 === 0 ? mats.shell : mats.trim)
    inlay.position.set(0, 0.05, 0.296)
    inlay.rotation.x = 0.15
    petalPivot.add(inlay)

    const slit = new T.Mesh(new T.BoxGeometry(0.015, 0.16, 0.015), mats.energy)
    slit.position.set(0, 0.02, 0.306)
    slit.rotation.x = 0.15
    petalPivot.add(slit)

    g.add(petalPivot)
  }

  const upperCollar = new T.Mesh(new T.TorusGeometry(0.242, 0.026, 10, 28), mats.trim)
  upperCollar.rotation.x = PI / 2
  upperCollar.position.y = 0.29
  g.add(upperCollar)

  const exhaustGlowRing = new T.Mesh(new T.TorusGeometry(0.228, 0.010, 8, 30), mats.energy)
  exhaustGlowRing.rotation.x = PI / 2
  exhaustGlowRing.position.y = -0.205
  g.add(exhaustGlowRing)

  const plumeGroup = new T.Group()
  plumeGroup.position.y = -0.208
  const outerPlumeGeo = new T.CylinderGeometry(0.235, 0.022, 1.65, 20, 1, true)
  outerPlumeGeo.translate(0, -0.825, 0)
  const outerPlume = new T.Mesh(outerPlumeGeo, plumeMat)
  const innerPlumeGeo = new T.CylinderGeometry(0.128, 0.010, 1.12, 16, 1, true)
  innerPlumeGeo.translate(0, -0.56, 0)
  const innerPlume = new T.Mesh(innerPlumeGeo, plumeMat)
  plumeGroup.add(outerPlume, innerPlume)
  g.add(plumeGroup)

  return { group: g, plumeGroup, triCore }
}

function buildLegCalfBoosterPod(side, mats) {
  const pod = new T.Group()
  pod.name = 'Model 51 leg thruster pod ' + side
  pod.visible = false

  const fairingGeo = extrude(
    [[0, -0.14], [0.056, -0.10], [0.068, 0.05], [0.042, 0.22], [-0.018, 0.16], [-0.032, -0.06]],
    0.044,
    { bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 2 }
  )
  const fairing = new T.Mesh(fairingGeo, mats.chrome)
  fairing.scale.x = side
  fairing.position.set(side * 0.076, -0.22, 0.028)
  fairing.rotation.y = side * 0.26
  fairing.castShadow = true
  pod.add(fairing)

  const vaneGeo = extrude(
    [[0, -0.12], [0.036, -0.07], [0.050, 0.08], [0.014, 0.20], [-0.010, 0.05]],
    0.022,
    { bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }
  )
  const vane = new T.Mesh(vaneGeo, mats.shell)
  vane.scale.x = side
  vane.position.set(side * 0.098, -0.21, 0.042)
  vane.rotation.y = side * 0.26
  pod.add(vane)

  const intake = new T.Mesh(new T.BoxGeometry(0.012, 0.13, 0.014), mats.energy)
  intake.position.set(side * 0.106, -0.19, 0.052)
  pod.add(intake)

  const ankleGroup = new T.Group()
  const ankleCollar = new T.Mesh(new T.TorusGeometry(0.092, 0.018, 8, 20), mats.chrome)
  ankleCollar.rotation.x = PI / 2
  ankleCollar.position.set(0, -0.435, 0.005)
  ankleGroup.add(ankleCollar)

  const ankleGlow = new T.Mesh(new T.TorusGeometry(0.082, 0.008, 6, 20), mats.energy)
  ankleGlow.rotation.x = PI / 2
  ankleGlow.position.set(0, -0.452, 0.005)
  ankleGroup.add(ankleGlow)
  pod.add(ankleGroup)

  return { group: pod, ankleGroup }
}

function buildForearmNanoCannon(side, mats, muzzleMat) {
  const cannon = new T.Group()
  cannon.name = 'Model 51 forearm nano cannon ' + side
  cannon.visible = false

  const rearCuff = new T.Mesh(new T.CylinderGeometry(0.088, 0.122, 0.16, 18), mats.carbon)
  rearCuff.position.set(0, -0.095, 0)
  cannon.add(rearCuff)

  const cuffTrim = new T.Mesh(new T.TorusGeometry(0.098, 0.015, 8, 20), mats.trim)
  cuffTrim.rotation.x = PI / 2
  cuffTrim.position.set(0, -0.04, 0)
  cannon.add(cuffTrim)

  const cuffShell = new T.Mesh(new T.CylinderGeometry(0.095, 0.132, 0.11, 16), mats.shell)
  cuffShell.position.set(0, -0.145, 0)
  cannon.add(cuffShell)

  const jawProfile = [
    [-0.012, 0.08],
    [0.095, 0.04],
    [0.156, -0.14],
    [0.168, -0.34],
    [0.124, -0.475],
    [0.056, -0.460],
    [0.084, -0.32],
    [0.072, -0.12],
    [-0.006, -0.01]
  ]
  const jawGeo = extrude(jawProfile, 0.174, { bevelSize: 0.011, bevelThickness: 0.010, bevelSegments: 2 })
  jawGeo.rotateY(PI / 2)

  const cheekGeo = extrude(
    [[0.02, -0.06], [0.068, -0.14], [0.074, -0.31], [0.032, -0.41], [0.01, -0.33], [0.014, -0.14]],
    0.194,
    { bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 }
  )
  cheekGeo.rotateY(PI / 2)

  const buildJaw = (zSign) => {
    const jaw = new T.Group()
    jaw.position.set(0, -0.115, 0)

    const cowl = new T.Mesh(jawGeo, mats.shell)
    if (zSign > 0) cowl.scale.z = -1
    cowl.castShadow = true
    jaw.add(cowl)

    const cheek = new T.Mesh(cheekGeo, mats.chrome)
    if (zSign > 0) cheek.scale.z = -1
    cheek.position.set(0, 0, zSign * 0.065)
    jaw.add(cheek)

    const innerLiner = new T.Mesh(new T.BoxGeometry(0.138, 0.34, 0.032), mats.chrome)
    innerLiner.position.set(0, -0.255, zSign * 0.092)
    innerLiner.rotation.x = -zSign * 0.08
    jaw.add(innerLiner)
    for (let t = 0; t < 7; t++) {
      const tooth = new T.Mesh(new T.BoxGeometry(0.106, 0.016, 0.022), mats.chrome)
      tooth.position.set(0, -0.205 - t * 0.036, zSign * 0.072)
      jaw.add(tooth)
    }

    const dorsalStripe = new T.Mesh(new T.BoxGeometry(0.036, 0.38, 0.020), mats.trim)
    dorsalStripe.position.set(0, -0.235, zSign * 0.172)
    dorsalStripe.rotation.x = zSign * 0.05
    jaw.add(dorsalStripe)

    const tipGlow = new T.Mesh(new T.BoxGeometry(0.096, 0.026, 0.024), mats.energy)
    tipGlow.position.set(0, -0.445, zSign * 0.098)
    jaw.add(tipGlow)

    return jaw
  }

  const upperJaw = buildJaw(-1)
  const lowerJaw = buildJaw(1)
  cannon.add(upperJaw, lowerJaw)

  for (const lx of [-1, 1]) {
    const sideHousing = new T.Mesh(new T.BoxGeometry(0.044, 0.24, 0.094), mats.shell)
    sideHousing.position.set(lx * 0.106, -0.26, 0)
    cannon.add(sideHousing)

    const sideRail = new T.Mesh(new T.CylinderGeometry(0.024, 0.032, 0.38, 12), mats.chrome)
    sideRail.position.set(lx * 0.122, -0.355, 0)
    sideRail.castShadow = true
    cannon.add(sideRail)

    const sideClamp = new T.Mesh(new T.BoxGeometry(0.038, 0.12, 0.082), mats.carbon)
    sideClamp.position.set(lx * 0.114, -0.24, 0)
    cannon.add(sideClamp)

    const sideRing = new T.Mesh(new T.TorusGeometry(0.028, 0.007, 6, 14), mats.trim)
    sideRing.rotation.x = PI / 2
    sideRing.position.set(lx * 0.122, -0.51, 0)
    cannon.add(sideRing)

    const sideBarrelGlow = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.038, 12), mats.energy)
    sideBarrelGlow.position.set(lx * 0.122, -0.552, 0)
    cannon.add(sideBarrelGlow)

    const sideConduit = new T.Mesh(new T.BoxGeometry(0.014, 0.26, 0.024), mats.energy)
    sideConduit.position.set(lx * 0.136, -0.325, 0)
    cannon.add(sideConduit)
  }

  const coreHousing = new T.Mesh(new T.CylinderGeometry(0.072, 0.084, 0.11, 18), mats.carbon)
  coreHousing.position.set(0, -0.39, 0)
  cannon.add(coreHousing)

  const coreLens = new T.Mesh(new T.SphereGeometry(0.066, 16, 14), mats.energy)
  coreLens.scale.set(1, 0.78, 1)
  coreLens.position.set(0, -0.455, 0)
  cannon.add(coreLens)

  const chargeRing = new T.Mesh(new T.TorusGeometry(0.084, 0.012, 8, 24), mats.energy)
  chargeRing.rotation.x = PI / 2
  chargeRing.position.set(0, -0.505, 0)
  cannon.add(chargeRing)

  const outerCoil = new T.Mesh(new T.TorusGeometry(0.102, 0.010, 6, 20), mats.trim)
  outerCoil.rotation.x = PI / 2
  outerCoil.position.set(0, -0.452, 0)
  cannon.add(outerCoil)

  const muzzleGeo = new T.CylinderGeometry(0.078, 0.014, 0.26, 14, 1, true)
  muzzleGeo.translate(0, -0.13, 0)
  const muzzleFlare = new T.Mesh(muzzleGeo, muzzleMat)
  muzzleFlare.position.set(0, -0.495, 0)
  cannon.add(muzzleFlare)

  return { group: cannon, upperJaw, lowerJaw, coreLens, chargeRing, muzzleFlare }
}

export function attachModel51PowerMods({ hip, spine, limbs }, modules) {
  const mats = {
    shell: new T.MeshStandardMaterial({ color: 0xc91e28, metalness: 0.88, roughness: 0.18 }),
    trim: new T.MeshStandardMaterial({ color: 0xf2c45a, metalness: 0.92, roughness: 0.16 }),
    chrome: new T.MeshStandardMaterial({ color: 0xe0e8f2, metalness: 0.94, roughness: 0.14 }),
    carbon: new T.MeshStandardMaterial({ color: 0x1b2029, metalness: 0.78, roughness: 0.28 }),
    energy: new T.MeshStandardMaterial({
      color: 0x5cf2ff,
      emissive: 0x5cf2ff,
      emissiveIntensity: 2.8,
      metalness: 0.18,
      roughness: 0.12
    })
  }
  const plumeMat = makePlasmaPlumeMat(0xf4feff, 0x5cf2ff)
  const muzzleMat = makePlasmaPlumeMat(0xf4feff, 0x5cf2ff)

  let thrusterMorph = 0
  let weaponMorph = 0
  let lastFuseBlend = 1
  let lastPaletteKey = ''
  let lastTime = -1
  let lastDt = 0

  function syncPalette(state, k) {
    const modeId = state.model51Mode || 'assault'
    const skinId = state.model51Skin || getModel51SkinForMode(modeId)
    const key = modeId + ':' + skinId
    if (key !== lastPaletteKey) {
      lastPaletteKey = key
      const pal = getModel51PowerModPalette(modeId, skinId)
      mats.shell.color.setHex(pal.shell)
      mats.shell.metalness = pal.metalness
      mats.shell.roughness = pal.roughness
      mats.trim.color.setHex(pal.trim)
      mats.chrome.color.setHex(pal.chrome)
      mats.carbon.color.setHex(pal.carbon)
      mats.energy.color.setHex(pal.energy)
      mats.energy.emissive.setHex(pal.energy)
      plumeMat.uniforms.coreCol.value.setHex(pal.plumeCore)
      plumeMat.uniforms.outerCol.value.setHex(pal.plumeOuter)
      muzzleMat.uniforms.coreCol.value.setHex(pal.plumeCore)
      muzzleMat.uniforms.outerCol.value.setHex(pal.plumeOuter)
    }
    const pulse = 0.25 * Math.sin((k?.t || 0) * 14)
    const fireBoost = (state.fire || 0) * 1.55 + (state.aim || 0) * 0.65 + (state.boost || 0) * 0.90
    mats.energy.emissiveIntensity = 2.6 + pulse + fireBoost
  }

  function stepMorphs(state, k) {
    const t = k?.t || 0
    const dt = lastTime >= 0 ? Math.min(0.09, Math.max(0, t - lastTime)) : 0
    lastDt = dt
    lastTime = t
    if (dt <= 0 && lastPaletteKey !== '') return
    const { thrusterTarget, weaponTarget } = resolveModel51PowerModTargets(state.powerMode || 'balanced', {
      showcase: !!state.showcase,
      statue: !!state.statue,
      assembling: typeof state.assembly === 'number' && state.assembly >= 0
    })
    const tRate = thrusterTarget > thrusterMorph ? 18 : 30
    const wRate = weaponTarget > weaponMorph ? 18 : 30
    thrusterMorph += (thrusterTarget - thrusterMorph) * (1 - Math.exp(-dt * tRate))
    weaponMorph += (weaponTarget - weaponMorph) * (1 - Math.exp(-dt * wRate))
    if (thrusterTarget === 0 && thrusterMorph < 0.01) thrusterMorph = 0
    if (thrusterTarget === 1 && thrusterMorph > 0.99) thrusterMorph = 1
    if (weaponTarget === 0 && weaponMorph < 0.01) weaponMorph = 0
    if (weaponTarget === 1 && weaponMorph > 0.99) weaponMorph = 1
  }

  const mThigh = new T.Matrix4()
  const mLeg = new T.Matrix4()
  const posL = new T.Vector3()
  const posR = new T.Vector3()
  const midBoot = new T.Vector3()
  const axisL = new T.Vector3()
  const axisR = new T.Vector3()
  const avgUp = new T.Vector3()
  const upRef = new T.Vector3(0, 1, 0)
  const alignQuat = new T.Quaternion()
  const localBootOffset = new T.Vector3(0, -0.075, -0.010)

  const mega = buildUnifiedMegaBooster(mats, plumeMat)
  // Merge static sub-meshes on the mega-booster (~38 -> ~5 draws)
  for (const ch of mega.group.children) {
    if (ch.isGroup && ch !== mega.plumeGroup) mergeGroupMeshes(ch)
  }
  // Flatten static rotated petal groups into mega.group before merging
  const petalGroups = mega.group.children.filter(c => c.isGroup && c !== mega.plumeGroup)
  for (const pg of petalGroups) {
    pg.updateMatrix()
    while (pg.children.length) {
      const m = pg.children[0]
      m.updateMatrix()
      m.matrix.premultiply(pg.matrix)
      m.matrix.decompose(m.position, m.quaternion, m.scale)
      mega.group.add(m)
    }
    mega.group.remove(pg)
  }
  mergeGroupMeshes(mega.group, new Set([mega.plumeGroup, mega.triCore]))

  const boosterParent = hip || spine
  function alignMega(state, tNow = lastTime) {
    const mesh = mega.group
    const gain = ease(thrusterMorph)
    if (gain <= 0.015 || limbs.length < 2) {
      mesh.visible = false
      lastFuseBlend = 0
      return
    }
    const [l0, l1] = limbs
    l0.thigh.updateMatrix(); l0.knee.updateMatrix(); l0.boot.updateMatrix()
    l1.thigh.updateMatrix(); l1.knee.updateMatrix(); l1.boot.updateMatrix()

    mThigh.multiplyMatrices(l0.thigh.matrix, l0.knee.matrix)
    mLeg.multiplyMatrices(mThigh, l0.boot.matrix)
    posL.copy(localBootOffset).applyMatrix4(mLeg)
    axisL.set(0, 1, 0).transformDirection(mThigh)

    mThigh.multiplyMatrices(l1.thigh.matrix, l1.knee.matrix)
    mLeg.multiplyMatrices(mThigh, l1.boot.matrix)
    posR.copy(localBootOffset).applyMatrix4(mLeg)
    axisR.set(0, 1, 0).transformDirection(mThigh)

    const bootDist = posL.distanceTo(posR)
    const flying = (state.fly || 0) > 0.12
    const fuseBlend = flying ? 1 : (1 - smooth(bootDist, 0.36, 0.54))
    lastFuseBlend = fuseBlend
    const effectiveGain = gain * fuseBlend

    mesh.visible = effectiveGain > 0.02
    if (!mesh.visible) return

    midBoot.addVectors(posL, posR).multiplyScalar(0.5)
    avgUp.addVectors(axisL, axisR)
    if (avgUp.lengthSq() < 1e-5) avgUp.set(0, 1, 0)
    else avgUp.normalize()

    mesh.position.copy(midBoot)
    alignQuat.setFromUnitVectors(upRef, avgUp)
    mesh.quaternion.copy(alignQuat)
    mesh.scale.set(0.32 + 0.68 * effectiveGain, 0.28 + 0.72 * effectiveGain, 0.32 + 0.68 * effectiveGain)

    const speedNorm = clamp01((state.speed || 0) / 80)
    const boostAmt = clamp01(state.boost || 0)
    const thrustLevel = flying ? (0.58 + 0.48 * speedNorm + 0.72 * boostAmt) : 0.16
    plumeMat.uniforms.clock.value = tNow || 0
    plumeMat.uniforms.power.value = flying ? clamp01(0.62 + 0.38 * thrustLevel) : 0.0
    mega.plumeGroup.visible = flying && effectiveGain > 0.22
    if (mega.plumeGroup.visible) {
      const flicker = 0.92 + 0.15 * Math.sin((tNow || 0) * 38)
      mega.plumeGroup.scale.set(
        (0.90 + 0.26 * boostAmt) * flicker,
        (0.72 + 1.25 * thrustLevel) * flicker,
        (0.90 + 0.26 * boostAmt) * flicker
      )
    }
  }

  modules.push({
    mesh: mega.group,
    parent: boosterParent,
    s: 1,
    driver(_mesh, _s, k, state) {
      stepMorphs(state, k)
      syncPalette(state, k)
      alignMega(state, k?.t || 0)
    }
  })

  for (const limb of limbs) {
    const side = limb.s

    const calfPod = buildLegCalfBoosterPod(side, mats)
    mergeGroupMeshes(calfPod.group, new Set([calfPod.ankleGroup]))
    mergeGroupMeshes(calfPod.ankleGroup)
    modules.push({
      mesh: calfPod.group,
      parent: limb.knee,
      s: side,
      driver(mesh, _s, _k, _state) {
        const gain = ease(thrusterMorph)
        mesh.visible = gain > 0.015
        if (!mesh.visible) return
        mesh.scale.set(0.2 + 0.8 * gain, 0.2 + 0.8 * gain, 0.2 + 0.8 * gain)
        calfPod.ankleGroup.visible = lastFuseBlend < 0.65
      }
    })

    const cannon = buildForearmNanoCannon(side, mats, muzzleMat)
    mergeGroupMeshes(cannon.upperJaw)
    mergeGroupMeshes(cannon.lowerJaw)
    mergeGroupMeshes(cannon.group, new Set([cannon.upperJaw, cannon.lowerJaw, cannon.coreLens, cannon.chargeRing, cannon.muzzleFlare]))
    let ringAngle = 0
    modules.push({
      mesh: cannon.group,
      parent: limb.elbow,
      s: side,
      driver(mesh, _s, k, state) {
        const gain = ease(weaponMorph)
        mesh.visible = gain > 0.015
        if (!mesh.visible) return

        const sc = 0.86
        mesh.scale.set((0.25 + 0.75 * gain) * sc, (0.28 + 0.72 * gain) * sc, (0.25 + 0.75 * gain) * sc)
        const combatFlare = clamp01((state.aim || 0) * 0.55 + (state.fire || 0) * 0.95)
        const jawSpread = 0.05 + 0.14 * combatFlare
        cannon.upperJaw.rotation.x = jawSpread
        cannon.lowerJaw.rotation.x = -jawSpread
        const corePulse = 1 + 0.16 * combatFlare + 0.07 * Math.sin((k?.t || 0) * 18)
        cannon.coreLens.scale.set(corePulse, 0.78 * corePulse, corePulse)
        ringAngle = (ringAngle + lastDt * (5 + 10 * combatFlare)) % TAU
        cannon.chargeRing.rotation.z = ringAngle

        muzzleMat.uniforms.clock.value = k?.t || 0
        muzzleMat.uniforms.power.value = 0.42 + 0.58 * combatFlare
        const flareScale = 0.75 + 0.65 * combatFlare + 0.08 * Math.sin((k?.t || 0) * 32)
        cannon.muzzleFlare.scale.set(0.9 + 0.25 * combatFlare, flareScale, 0.9 + 0.25 * combatFlare)
      }
    })
  }

  return { mats, alignMega }
}

import * as T from 'three'

const clamp = T.MathUtils.clamp
const lerp = T.MathUtils.lerp
const smoothstep = T.MathUtils.smoothstep

/**
 * Tunable configuration for Layered Atmospheric Depth Fog & Mid-Altitude Cloud Ribbons.
 * Every weather state (Clear, Cloudy, Rain, Mist) and time-of-day phase (Day, Sunset, Night)
 * defines its own dual-tone sun-scatter + ambient-haze mood and cloud-ribbon palette.
 * Daylight Clear defaults to warm golden sun-scatter paired with cool slate-blue haze.
 */
export const ATMOSPHERE_CONFIG = {
  fog: {
    baseHeight: -4.0,
    maxFogAmount: 0.92,
    skyDistanceThreshold: 5400,
    skyFadeEnd: 7400,
    // Mood presets in scene-linear RGB (0..1+ for HDR warmth)
    moods: {
      dayClear: {
        sunColor: [1.05, 0.84, 0.56],    // Warm golden solar scatter
        hazeColor: [0.46, 0.59, 0.74],   // Cool slate-blue ambient haze
        density: 0.00056,
        heightFalloff: 0.0085,
        scatterPower: 4.2,
        cloudSun: [1.08, 0.98, 0.84],
        cloudShade: [0.48, 0.60, 0.74],
        cloudOpacity: 0.42
      },
      dayCloudy: {
        sunColor: [0.86, 0.88, 0.90],    // Soft pale champagne-silver
        hazeColor: [0.44, 0.53, 0.62],   // Muted cool silver-slate
        density: 0.00072,
        heightFalloff: 0.0070,
        scatterPower: 3.0,
        cloudSun: [0.84, 0.87, 0.92],
        cloudShade: [0.36, 0.44, 0.54],
        cloudOpacity: 0.52
      },
      dayRain: {
        sunColor: [0.58, 0.67, 0.76],    // Cool misted pearl-blue
        hazeColor: [0.27, 0.36, 0.45],   // Deep storm steel-slate
        density: 0.00105,
        heightFalloff: 0.0058,
        scatterPower: 2.6,
        cloudSun: [0.56, 0.64, 0.74],
        cloudShade: [0.20, 0.27, 0.35],
        cloudOpacity: 0.56
      },
      dayMist: {
        sunColor: [0.96, 0.90, 0.78],    // Luminous pale gold mist
        hazeColor: [0.58, 0.66, 0.74],   // Milky harbor blue-grey
        density: 0.00155,
        heightFalloff: 0.0062,
        scatterPower: 3.4,
        cloudSun: [0.96, 0.92, 0.86],
        cloudShade: [0.52, 0.60, 0.68],
        cloudOpacity: 0.64
      },
      sunsetClear: {
        sunColor: [1.18, 0.54, 0.26],    // Molten amber-coral sun scatter
        hazeColor: [0.34, 0.24, 0.39],   // Violet-rose twilight ambient haze
        density: 0.00066,
        heightFalloff: 0.0078,
        scatterPower: 3.6,
        cloudSun: [1.22, 0.66, 0.42],
        cloudShade: [0.26, 0.20, 0.34],
        cloudOpacity: 0.48
      },
      sunsetStorm: {
        sunColor: [0.76, 0.46, 0.44],
        hazeColor: [0.26, 0.22, 0.30],
        density: 0.00112,
        heightFalloff: 0.0058,
        scatterPower: 2.8,
        cloudSun: [0.78, 0.52, 0.48],
        cloudShade: [0.18, 0.16, 0.24],
        cloudOpacity: 0.56
      },
      nightClear: {
        sunColor: [0.15, 0.27, 0.48],    // Cool lunar indigo-cyan scatter
        hazeColor: [0.032, 0.062, 0.132], // Deep midnight navy-slate
        density: 0.00064,
        heightFalloff: 0.0080,
        scatterPower: 3.8,
        cloudSun: [0.24, 0.36, 0.58],
        cloudShade: [0.045, 0.075, 0.145],
        cloudOpacity: 0.34
      },
      nightStorm: {
        sunColor: [0.11, 0.19, 0.32],
        hazeColor: [0.028, 0.052, 0.105],
        density: 0.00118,
        heightFalloff: 0.0055,
        scatterPower: 2.6,
        cloudSun: [0.16, 0.24, 0.38],
        cloudShade: [0.032, 0.052, 0.098],
        cloudOpacity: 0.44
      }
    }
  },
  clouds: {
    enabledDefault: true,
    // 3 mid-altitude bands weaving between Manhattan skyscrapers (~35%-65% of max ~300m tower height)
    bands: [
      { altitude: 82, spreadY: 11, count: 18, scaleX: [165, 290], scaleZ: [68, 128], speedMult: 1.0, opacityMult: 0.86 },
      { altitude: 132, spreadY: 14, count: 20, scaleX: [195, 340], scaleZ: [84, 154], speedMult: 1.24, opacityMult: 1.0 },
      { altitude: 182, spreadY: 16, count: 18, scaleX: [220, 390], scaleZ: [96, 175], speedMult: 1.48, opacityMult: 0.88 }
    ],
    boundsX: 980,
    boundsZMin: -1240,
    boundsZMax: 860,
    windSpeed: 5.4,
    cameraFadeNear: 15.0,
    cameraFadeFar: 26.0,
    farFadeStart: 950.0,
    farFadeEnd: 2350.0
  }
}

function lerpRgb(out, a, b, t) {
  out[0] = lerp(a[0], b[0], t)
  out[1] = lerp(a[1], b[1], t)
  out[2] = lerp(a[2], b[2], t)
  return out
}

const _tmpSun = [0, 0, 0]
const _tmpHaze = [0, 0, 0]
const _tmpCloudSun = [0, 0, 0]
const _tmpCloudShade = [0, 0, 0]

/**
 * Pure, zero-allocation mood evaluator blending across time-of-day (day/sunset/night)
 * and continuous weather channels (storm/cloudy, rain, mist).
 */
export function evaluateAtmosphereMood({ dusk = 0, night = 0, storm = 0, rain = 0, mist = 0 } = {}, target = null) {
  const m = ATMOSPHERE_CONFIG.fog.moods
  const out = target || {
    sunColor: [0, 0, 0],
    hazeColor: [0, 0, 0],
    cloudSun: [0, 0, 0],
    cloudShade: [0, 0, 0],
    density: 0.00056,
    heightFalloff: 0.0085,
    scatterPower: 4.2,
    cloudOpacity: 0.42
  }

  const cStorm = clamp(storm, 0, 1)
  const cRain = clamp(rain, 0, 1)
  const cMist = clamp(mist, 0, 1)
  const cDusk = clamp(dusk, 0, 1)
  const cNight = clamp(night, 0, 1)

  // Start with Daylight Clear -> Cloudy -> Rain -> Mist
  const sun = out.sunColor
  const haze = out.hazeColor
  const cSun = out.cloudSun
  const cShd = out.cloudShade

  lerpRgb(sun, m.dayClear.sunColor, m.dayCloudy.sunColor, cStorm)
  lerpRgb(haze, m.dayClear.hazeColor, m.dayCloudy.hazeColor, cStorm)
  lerpRgb(cSun, m.dayClear.cloudSun, m.dayCloudy.cloudSun, cStorm)
  lerpRgb(cShd, m.dayClear.cloudShade, m.dayCloudy.cloudShade, cStorm)
  let density = lerp(m.dayClear.density, m.dayCloudy.density, cStorm)
  let heightFalloff = lerp(m.dayClear.heightFalloff, m.dayCloudy.heightFalloff, cStorm)
  let scatterPower = lerp(m.dayClear.scatterPower, m.dayCloudy.scatterPower, cStorm)
  let cloudOpacity = lerp(m.dayClear.cloudOpacity, m.dayCloudy.cloudOpacity, cStorm)

  if (cRain > 0.001) {
    lerpRgb(sun, sun, m.dayRain.sunColor, cRain)
    lerpRgb(haze, haze, m.dayRain.hazeColor, cRain)
    lerpRgb(cSun, cSun, m.dayRain.cloudSun, cRain)
    lerpRgb(cShd, cShd, m.dayRain.cloudShade, cRain)
    density = lerp(density, m.dayRain.density, cRain)
    heightFalloff = lerp(heightFalloff, m.dayRain.heightFalloff, cRain)
    scatterPower = lerp(scatterPower, m.dayRain.scatterPower, cRain)
    cloudOpacity = lerp(cloudOpacity, m.dayRain.cloudOpacity, cRain)
  }

  if (cMist > 0.001) {
    lerpRgb(sun, sun, m.dayMist.sunColor, cMist * 0.92)
    lerpRgb(haze, haze, m.dayMist.hazeColor, cMist * 0.92)
    lerpRgb(cSun, cSun, m.dayMist.cloudSun, cMist * 0.88)
    lerpRgb(cShd, cShd, m.dayMist.cloudShade, cMist * 0.88)
    density = lerp(density, m.dayMist.density, cMist)
    heightFalloff = lerp(heightFalloff, m.dayMist.heightFalloff, cMist)
    scatterPower = lerp(scatterPower, m.dayMist.scatterPower, cMist)
    cloudOpacity = lerp(cloudOpacity, m.dayMist.cloudOpacity, cMist)
  }

  // Blend Sunset / Dusk vibe
  if (cDusk > 0.001) {
    const weatherAmt = clamp(Math.max(cStorm, cRain, cMist * 0.65), 0, 1)
    lerpRgb(_tmpSun, m.sunsetClear.sunColor, m.sunsetStorm.sunColor, weatherAmt)
    lerpRgb(_tmpHaze, m.sunsetClear.hazeColor, m.sunsetStorm.hazeColor, weatherAmt)
    lerpRgb(_tmpCloudSun, m.sunsetClear.cloudSun, m.sunsetStorm.cloudSun, weatherAmt)
    lerpRgb(_tmpCloudShade, m.sunsetClear.cloudShade, m.sunsetStorm.cloudShade, weatherAmt)
    lerpRgb(sun, sun, _tmpSun, cDusk)
    lerpRgb(haze, haze, _tmpHaze, cDusk)
    lerpRgb(cSun, cSun, _tmpCloudSun, cDusk)
    lerpRgb(cShd, cShd, _tmpCloudShade, cDusk)
    density = lerp(density, lerp(m.sunsetClear.density, m.sunsetStorm.density, weatherAmt) + cMist * 0.00075, cDusk)
    heightFalloff = lerp(heightFalloff, lerp(m.sunsetClear.heightFalloff, m.sunsetStorm.heightFalloff, weatherAmt), cDusk)
    scatterPower = lerp(scatterPower, lerp(m.sunsetClear.scatterPower, m.sunsetStorm.scatterPower, weatherAmt), cDusk)
    cloudOpacity = lerp(cloudOpacity, lerp(m.sunsetClear.cloudOpacity, m.sunsetStorm.cloudOpacity, weatherAmt), cDusk)
  }

  // Blend Night vibe
  if (cNight > 0.001) {
    const weatherAmt = clamp(Math.max(cStorm, cRain, cMist * 0.72), 0, 1)
    lerpRgb(_tmpSun, m.nightClear.sunColor, m.nightStorm.sunColor, weatherAmt)
    lerpRgb(_tmpHaze, m.nightClear.hazeColor, m.nightStorm.hazeColor, weatherAmt)
    lerpRgb(_tmpCloudSun, m.nightClear.cloudSun, m.nightStorm.cloudSun, weatherAmt)
    lerpRgb(_tmpCloudShade, m.nightClear.cloudShade, m.nightStorm.cloudShade, weatherAmt)
    lerpRgb(sun, sun, _tmpSun, cNight)
    lerpRgb(haze, haze, _tmpHaze, cNight)
    lerpRgb(cSun, cSun, _tmpCloudSun, cNight)
    lerpRgb(cShd, cShd, _tmpCloudShade, cNight)
    density = lerp(density, lerp(m.nightClear.density, m.nightStorm.density, weatherAmt) + cMist * 0.00065, cNight)
    heightFalloff = lerp(heightFalloff, lerp(m.nightClear.heightFalloff, m.nightStorm.heightFalloff, weatherAmt), cNight)
    scatterPower = lerp(scatterPower, lerp(m.nightClear.scatterPower, m.nightStorm.scatterPower, weatherAmt), cNight)
    cloudOpacity = lerp(cloudOpacity, lerp(m.nightClear.cloudOpacity, m.nightStorm.cloudOpacity, weatherAmt), cNight)
  }

  out.density = density
  out.heightFalloff = heightFalloff
  out.scatterPower = scatterPower
  out.cloudOpacity = cloudOpacity
  return out
}

/**
 * Pure reference math for Height + Distance exponential atmospheric fog.
 * Matches the GLSL shader in src/optic.js verbatim for deterministic unit testing.
 */
export function evaluateHeightFogFactor({
  dist = 0,
  worldY = 0,
  baseHeight = ATMOSPHERE_CONFIG.fog.baseHeight,
  heightFalloff = 0.0085,
  density = 0.00056,
  maxFog = ATMOSPHERE_CONFIG.fog.maxFogAmount
} = {}) {
  const horiz = 1.0 - Math.exp(-Math.max(0, dist) * Math.max(0, density))
  const heightAtten = Math.exp(-Math.max(0.0, worldY - baseHeight) * Math.max(0, heightFalloff))
  // Keep subtle upper-altitude aerial perspective while giving street/river canyons rich haze
  const effectiveHeight = 0.24 + 0.76 * heightAtten
  return clamp(horiz * effectiveHeight, 0, maxFog)
}

/**
 * Pure reference math for sun-aligned dual-tone atmospheric scattering.
 */
export function evaluateSunScatterFactor({ viewDir, sunDir, scatterPower = 4.2 } = {}) {
  if (!viewDir || !sunDir) return 0
  const vl = Math.hypot(viewDir.x, viewDir.y, viewDir.z) || 1
  const sl = Math.hypot(sunDir.x, sunDir.y, sunDir.z) || 1
  const dot = Math.max(0, (viewDir.x * sunDir.x + viewDir.y * sunDir.y + viewDir.z * sunDir.z) / (vl * sl))
  return Math.pow(dot, Math.max(0.25, scatterPower))
}

function makeSeededRand(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

/**
 * Procedural offscreen <canvas> wispy FBM cloud texture generated ONCE at startup.
 * Uses multi-octave smooth value noise multiplied by a heavily feathered oval alpha falloff
 * so there are zero hard rectangular card edges.
 */
function createCloudRibbonTexture() {
  if (typeof document === 'undefined') {
    const tex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    tex.needsUpdate = true
    return tex
  }
  const w = 512, h = 256
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const data = img.data

  // Tileable 2D value noise table for organic FBM cloud wisps
  const rand = makeSeededRand(0x4c10ad9)
  const N = 32
  const grid = new Float32Array(N * N)
  for (let i = 0; i < grid.length; i++) grid[i] = rand()

  function sampleGrid(x, y, freq) {
    const fx = ((x * freq) % N + N) % N
    const fy = ((y * freq) % N + N) % N
    const x0 = fx | 0, y0 = fy | 0
    const x1 = (x0 + 1) % N, y1 = (y0 + 1) % N
    const tx = fx - x0, ty = fy - y0
    const sx = tx * tx * (3 - 2 * tx)
    const sy = ty * ty * (3 - 2 * ty)
    const a = grid[y0 * N + x0]
    const b = grid[y0 * N + x1]
    const c = grid[y1 * N + x0]
    const d = grid[y1 * N + x1]
    return lerp(lerp(a, b, sx), lerp(c, d, sx), sy)
  }

  function fbm(u, v) {
    let val = 0
    let amp = 0.52
    let freq = 3.2
    for (let oct = 0; oct < 5; oct++) {
      val += amp * sampleGrid(u * 1.45 + oct * 0.17, v * 0.95 + oct * 0.29, freq)
      freq *= 2.04
      amp *= 0.5
    }
    return val
  }

  for (let py = 0; py < h; py++) {
    const v = py / (h - 1)
    const dy = (v - 0.5) * 2.0
    for (let px = 0; px < w; px++) {
      const u = px / (w - 1)
      const dx = (u - 0.5) * 2.0
      // Soft elongated oval radial falloff guaranteeing zero rectangular edges
      const r2 = dx * dx * 1.05 + dy * dy * 1.18
      const oval = smoothstep(1.0, 0.08, Math.sqrt(r2))
      const edgeFeather = oval * oval * (3 - 2 * oval)

      // Domain-warped wispy FBM streaks
      const warpX = fbm(u + 0.31, v + 0.17) - 0.5
      const warpY = fbm(u + 0.73, v + 0.59) - 0.5
      const base = fbm(u + warpX * 0.22, v + warpY * 0.16)
      const detail = fbm(u * 2.1 + 0.4, v * 2.1 + 0.1)
      const density = smoothstep(0.32, 0.84, base * 0.76 + detail * 0.24)
      const alpha = clamp(density * edgeFeather, 0, 1)

      // Encode soft internal lighting relief in RGB (brighter wispy ridge tops, softer bellies)
      const shade = clamp(0.68 + 0.32 * smoothstep(0.36, 0.78, base) - 0.14 * Math.max(0, dy), 0.45, 1.0)
      const idx = (py * w + px) * 4
      const rgb = Math.round(shade * 255)
      data[idx] = rgb
      data[idx + 1] = rgb
      data[idx + 2] = rgb
      data[idx + 3] = Math.round(alpha * 255)
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.wrapS = T.ClampToEdgeWrapping
  tex.wrapT = T.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/**
 * Mid-altitude drifting cloud/mist ribbons weaving between Manhattan skyscrapers.
 * Zero per-frame allocations, seamless city-bounds wind wrapping, directional sun/shadow tinting,
 * and camera-proximity smoothstep fade within 15-25m.
 */
export function createAtmosphereClouds(scene, config = ATMOSPHERE_CONFIG.clouds) {
  const tex = createCloudRibbonTexture()
  const rand = makeSeededRand(0x9a41f07)

  // Gently arched horizontal ribbon geometry (6x2 segments so sheets hug skyline air currents subtly)
  const geo = new T.PlaneGeometry(1, 1, 6, 2)
  geo.rotateX(-Math.PI * 0.5)
  const posAttr = geo.attributes.position
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i)
    const z = posAttr.getZ(i)
    // Gentle parabolic arch (center +3.5m higher than edges) for organic volume when viewed at eye level
    const arch = (1 - Math.min(1, x * x * 4 + z * z * 4)) * 3.8
    posAttr.setY(i, arch)
  }
  geo.computeVertexNormals()

  const uniforms = {
    uMap: { value: tex },
    uSunDir: { value: new T.Vector3(-0.44, 0.88, 0.62).normalize() },
    uSunColor: { value: new T.Color(1.08, 0.98, 0.84) },
    uShadeColor: { value: new T.Color(0.48, 0.60, 0.74) },
    uOpacity: { value: 0.42 },
    uCamNear: { value: config.cameraFadeNear },
    uCamFar: { value: config.cameraFadeFar },
    uFarStart: { value: config.farFadeStart },
    uFarEnd: { value: config.farFadeEnd }
  }

  const mat = new T.ShaderMaterial({
    name: 'Mid-altitude drifting cloud ribbons',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vBandAlpha;
      varying float vTintBias;
      void main() {
        vUv = uv;
        vBandAlpha = instanceColor.r;
        vTintBias = instanceColor.g;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uShadeColor;
      uniform float uOpacity;
      uniform float uCamNear;
      uniform float uCamFar;
      uniform float uFarStart;
      uniform float uFarEnd;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vBandAlpha;
      varying float vTintBias;
      void main() {
        vec4 texSample = texture2D(uMap, vUv);
        if (texSample.a < 0.008) discard;

        vec3 toFrag = vWorldPos - cameraPosition;
        float dist = length(toFrag);
        // Smooth camera-proximity fade within 15-26m so flying through ribbons never pops or clips
        float nearFade = smoothstep(uCamNear, uCamFar, dist);
        if (nearFade < 0.005) discard;
        float farFade = 1.0 - smoothstep(uFarStart, uFarEnd, dist);

        // Edge-on grazing soften so flying at exact ribbon altitude stays volumetric rather than razor-thin
        vec3 viewDir = toFrag / max(dist, 0.001);
        float horizonAngle = abs(viewDir.y);
        float grazingSoft = smoothstep(0.015, 0.14, horizonAngle + 0.055);

        // Directional sun-facing edge warmth vs shadowed underside tint
        float sunAlign = pow(max(dot(viewDir, normalize(uSunDir)), 0.0), 3.0);
        float topLit = clamp(texSample.r * 0.65 + (cameraPosition.y > vWorldPos.y ? 0.30 : -0.10) + vTintBias * 0.18, 0.0, 1.0);
        vec3 col = mix(uShadeColor, uSunColor, clamp(topLit * 0.72 + sunAlign * 0.55, 0.0, 1.0));

        float alpha = texSample.a * uOpacity * vBandAlpha * nearFade * farFade * grazingSoft;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `
  })
  mat.userData.skipSsr = true

  // Build flat ribbon descriptors across all 3 mid-altitude bands
  const ribbons = []
  const spanX = config.boundsX * 2
  const spanZ = config.boundsZMax - config.boundsZMin
  for (let b = 0; b < config.bands.length; b++) {
    const band = config.bands[b]
    for (let i = 0; i < band.count; i++) {
      // Stratified distribution so ribbons weave evenly across Midtown, Downtown, and Harbor approaches
      const gx = ((i + 0.25 + rand() * 0.5) / band.count) * spanX - config.boundsX
      const gz = config.boundsZMin + rand() * spanZ
      const gy = band.altitude + (rand() - 0.5) * 2 * band.spreadY
      const sx = lerp(band.scaleX[0], band.scaleX[1], rand())
      const sz = lerp(band.scaleZ[0], band.scaleZ[1], rand())
      const yaw = (rand() - 0.5) * 0.55 + 0.34 // Gentle alignment with prevailing river wind
      const pitch = (rand() - 0.5) * 0.06
      const roll = (rand() - 0.5) * 0.05
      ribbons.push({
        x: gx,
        y: gy,
        z: gz,
        sx,
        sz,
        yaw,
        pitch,
        roll,
        speedMult: band.speedMult * (0.82 + rand() * 0.36),
        alphaMult: band.opacityMult * (0.72 + rand() * 0.36),
        tintBias: rand() - 0.5
      })
    }
  }

  const mesh = new T.InstancedMesh(geo, mat, ribbons.length)
  mesh.name = 'Atmosphere / Mid-Altitude Cloud Ribbons'
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)

  // Pre-allocated scratch objects (zero per-frame GC)
  const dummyPos = new T.Vector3()
  const dummyScale = new T.Vector3()
  const dummyQuat = new T.Quaternion()
  const dummyEuler = new T.Euler(0, 0, 0, 'YXZ')
  const dummyMat = new T.Matrix4()
  const dummyCol = new T.Color()
  const moodState = evaluateAtmosphereMood({})

  for (let i = 0; i < ribbons.length; i++) {
    const r = ribbons[i]
    dummyCol.setRGB(r.alphaMult, r.tintBias + 0.5, 1)
    mesh.setColorAt(i, dummyCol)
    dummyPos.set(r.x, r.y, r.z)
    dummyEuler.set(r.pitch, r.yaw, r.roll)
    dummyQuat.setFromEuler(dummyEuler)
    dummyScale.set(r.sx, 1, r.sz)
    dummyMat.compose(dummyPos, dummyQuat, dummyScale)
    mesh.setMatrixAt(i, dummyMat)
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  scene.add(mesh)

  let enabled = config.enabledDefault !== false
  let lastDusk = -1, lastNight = -1, lastStorm = -1, lastRain = -1, lastMist = -1

  function setEnabled(flag) {
    enabled = !!flag
    mesh.visible = enabled
  }

  function update(dt, climate, inGarage = false, activeMap = 'city') {
    const show = enabled && !inGarage && activeMap === 'city'
    if (mesh.visible !== show) mesh.visible = show
    if (!show) return

    const dusk = climate?.dusk?.value ?? 0
    const night = climate?.night?.value ?? 0
    const storm = climate?.storm?.value ?? 0
    const rain = climate?.rain?.value ?? 0
    const mist = climate?.mist?.value ?? 0
    if (dusk !== lastDusk || night !== lastNight || storm !== lastStorm || rain !== lastRain || mist !== lastMist) {
      lastDusk = dusk; lastNight = night; lastStorm = storm; lastRain = rain; lastMist = mist
      evaluateAtmosphereMood({ dusk, night, storm, rain, mist }, moodState)
      uniforms.uSunColor.value.setRGB(moodState.cloudSun[0], moodState.cloudSun[1], moodState.cloudSun[2])
      uniforms.uShadeColor.value.setRGB(moodState.cloudShade[0], moodState.cloudShade[1], moodState.cloudShade[2])
      uniforms.uOpacity.value = moodState.cloudOpacity
    }
    if (climate?.sunDir?.value && uniforms.uSunDir.value.distanceToSquared(climate.sunDir.value) > 1e-9) {
      uniforms.uSunDir.value.copy(climate.sunDir.value)
    }

    // Drift along wind vector, wrapping seamlessly across city bounds
    const wx = climate?.wind?.value?.x ?? -2.9
    const wz = climate?.wind?.value?.y ?? -1.14
    const windLen = Math.hypot(wx, wz) || 1
    const dirX = (wx / windLen) * config.windSpeed * (1 + storm * 0.45)
    const dirZ = (wz / windLen) * config.windSpeed * (1 + storm * 0.45)
    const clampedDt = Math.min(0.1, Math.max(0, dt || 0))
    if (clampedDt <= 0) return
    const arr = mesh.instanceMatrix.array
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i]
      r.x += dirX * r.speedMult * clampedDt
      r.z += dirZ * r.speedMult * clampedDt
      if (r.x < -config.boundsX) r.x += spanX
      else if (r.x > config.boundsX) r.x -= spanX
      if (r.z < config.boundsZMin) r.z += spanZ
      else if (r.z > config.boundsZMax) r.z -= spanZ

      // Update only translation components in-place (avoids full TRS rebuild!)
      const off = i * 16
      arr[off + 12] = r.x
      arr[off + 13] = r.y
      arr[off + 14] = r.z
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  function dispose() {
    scene.remove(mesh)
    geo.dispose()
    mat.dispose()
    tex.dispose()
  }

  return {
    mesh,
    config,
    setEnabled,
    get enabled() { return enabled },
    update,
    dispose
  }
}

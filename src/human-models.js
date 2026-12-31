import * as T from 'three'

// GTA 3-inspired realistic procedural human sculpts and PBR CanvasTextures
// for AEGIS city pedestrians and Tony Stark. Zero external files required,
// safe to construct in headless Node tests (textures fall back to null).

const { sin, cos, atan2, abs, exp, max, min, sqrt, PI } = Math
const TAU = PI * 2

const clamp = (x, a, b) => max(a, min(b, x))
const sq = (x) => x * x

export function makeSeededRand(seed = 1337) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Exact shared torso profile so every jacket lapel, shirt front, tie, badge,
// pocket, and belt wraps cleanly OUTSIDE the torso mesh with zero clipping.
const TORSO_ROWS = [
  [-0.073, 0.168, 0.118, 0.002], // 0 hem / waist bottom
  [-0.042, 0.172, 0.122, 0.003], // 1 hips
  [0.030,  0.161, 0.116, 0.004], // 2 lower waist taper
  [0.125,  0.155, 0.113, 0.005], // 3 natural waist
  [0.235,  0.169, 0.122, 0.007], // 4 ribcage
  [0.335,  0.184, 0.128, 0.010], // 5 chest / pecs
  [0.415,  0.197, 0.116, 0.005], // 6 broad shoulder line
  [0.456,  0.184, 0.104, -0.002],// 7 upper trapezius flare
  [0.484,  0.136, 0.089, -0.004],// 8 collar ring
  [0.498,  0.076, 0.071, 0.000]  // 9 collar inner opening
]

function sampleTorsoRow(y) {
  if (y <= TORSO_ROWS[0][0]) return [TORSO_ROWS[0][1], TORSO_ROWS[0][2], TORSO_ROWS[0][3]]
  const last = TORSO_ROWS[TORSO_ROWS.length - 1]
  if (y >= last[0]) return [last[1], last[2], last[3]]
  for (let i = 0; i < TORSO_ROWS.length - 1; i++) {
    const a = TORSO_ROWS[i]
    const b = TORSO_ROWS[i + 1]
    if (y >= a[0] && y <= b[0]) {
      const t = (y - a[0]) / max(1e-4, b[0] - a[0])
      return [
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
        a[3] + (b[3] - a[3]) * t
      ]
    }
  }
  return [0.17, 0.12, 0.005]
}

// Compute exact exterior front (+Z) or back (-Z) surface Z of the torso at (x, y)
// plus optional outward offset for layered lapels/shirts/badges/zippers.
export function torsoSurfaceZ(x, y, sideSign = 1, extra = 0.006) {
  const [rx, rz, oz] = sampleTorsoRow(y)
  const ux = clamp(abs(x) / max(0.01, rx), 0, 0.99)
  const c = sqrt(max(0, 1 - ux * ux))
  const cz = Math.pow(c, 0.80)
  const pecBump = sideSign > 0 && y > 0.18 && y < 0.40
    ? 0.007 * exp(-sq((abs(x) - 0.082) / 0.068)) * exp(-sq((y - 0.30) / 0.09)) * c
    : 0
  return oz + sideSign * (rz * cz + pecBump + extra)
}

function clothQuadUv(uLocal, vLocal, qx, qy) {
  return [
    qx * 0.5 + 0.02 + clamp(uLocal, 0, 1) * 0.46,
    qy * 0.5 + 0.02 + clamp(vLocal, 0, 1) * 0.46
  ]
}

function finalizeGeometry(pos, uvs, indices, shade) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  const col = new Float32Array(shade.length * 3)
  for (let i = 0; i < shade.length; i++) {
    const s = shade[i]
    col[i * 3] = s
    col[i * 3 + 1] = s
    col[i * 3 + 2] = s
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Anatomical loft builder (start seam at -Z so u = 0.5 faces directly +Z front)
export function loft(n, rows, opts = {}) {
  const {
    modify = null,
    uvMode = 'atlas',
    qx = 0,
    qy = 0,
    shadeFn = null,
    capBottom = true,
    capTop = true,
    power = 1,
    faceYMin = -0.116,
    faceYMax = 0.122
  } = opts
  const pos = []
  const uvs = []
  const shade = []
  const idx = []
  const numRows = rows.length
  const y0 = rows[0][0]
  const y1 = rows[numRows - 1][0]
  const ySpan = max(1e-4, y1 - y0)
  const stride = n + 1

  for (let j = 0; j < numRows; j++) {
    const [ry, rx, rz, oz = 0, ox = 0] = rows[j]
    const vNorm = clamp((ry - y0) / ySpan, 0, 1)
    for (let i = 0; i <= n; i++) {
      const frac = i / n
      const a = -PI + frac * TAU
      const s = sin(a)
      const c = cos(a)
      const sx = s === 0 ? 0 : Math.sign(s) * Math.pow(abs(s), power)
      const cz = c === 0 ? 0 : Math.sign(c) * Math.pow(abs(c), power)
      let px = ox + rx * sx
      let py = ry
      let pz = oz + rz * cz
      if (modify) {
        const res = modify(px, py, pz, s, c, j, vNorm, frac)
        px = res[0]
        py = res[1]
        pz = res[2]
      }
      pos.push(px, py, pz)
      if (uvMode === 'face') {
        uvs.push(clamp(frac, 0.002, 0.998), clamp((py - faceYMin) / (faceYMax - faceYMin), 0.002, 0.998))
      } else if (uvMode === 'unit') {
        uvs.push(frac, vNorm)
      } else {
        const [u, v] = clothQuadUv(frac, vNorm, qx, qy)
        uvs.push(u, v)
      }
      shade.push(shadeFn ? shadeFn(j, vNorm, s, c) : j === 0 ? 0.78 : j === numRows - 1 ? 0.95 : 1.0)
    }
  }

  for (let j = 0; j < numRows - 1; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * stride + i
      idx.push(k, k + 1, k + stride, k + 1, k + stride + 1, k + stride)
    }
  }

  if (capBottom) {
    const cIdx = pos.length / 3
    const [ry, , , oz = 0, ox = 0] = rows[0]
    pos.push(ox, ry, oz)
    uvs.push(...(uvMode === 'face' ? [0.5, 0.02] : uvMode === 'unit' ? [0.5, 0] : clothQuadUv(0.5, 0.05, qx, qy)))
    shade.push(0.68)
    for (let i = 0; i < n; i++) idx.push(cIdx, i + 1, i)
  }
  if (capTop) {
    const base = (numRows - 1) * stride
    const cIdx = pos.length / 3
    const [ry, , , oz = 0, ox = 0] = rows[numRows - 1]
    pos.push(ox, ry, oz)
    uvs.push(...(uvMode === 'face' ? [0.5, 0.98] : uvMode === 'unit' ? [0.5, 1] : clothQuadUv(0.5, 0.95, qx, qy)))
    shade.push(0.95)
    for (let i = 0; i < n; i++) idx.push(cIdx, base + i, base + i + 1)
  }

  return finalizeGeometry(pos, uvs, idx, shade)
}

// Builds a curved chest/back overlay panel that hugs TORSO_ROWS cleanly
// at `offset` meters OUTSIDE the torso surface (eliminating flat box clipping!).
export function buildTorsoPatchGeometry({
  xMin = -0.10,
  xMax = 0.10,
  yMin = 0.05,
  yMax = 0.44,
  sideSign = 1,
  offset = 0.008,
  thickness = 0.008,
  segX = 8,
  segY = 6,
  qx = 1,
  qy = 1,
  unitUv = false,
  xTopScale = 1,
  xBotScale = 1,
  xCenter = 0
} = {}) {
  const pos = []
  const uvs = []
  const shade = []
  const idx = []
  const stride = segX + 1

  const addGrid = (zExtra, shadeMult, flip) => {
    const start = pos.length / 3
    for (let j = 0; j <= segY; j++) {
      const ty = j / segY
      const y = yMin + (yMax - yMin) * ty
      const wScale = xBotScale + (xTopScale - xBotScale) * ty
      for (let i = 0; i <= segX; i++) {
        const tx = i / segX
        const rawX = xMin + (xMax - xMin) * tx
        const x = xCenter + (rawX - xCenter) * wScale
        const z = torsoSurfaceZ(x, y, sideSign, zExtra)
        pos.push(x, y, z)
        if (unitUv) uvs.push(tx, ty)
        else {
          const [u, v] = clothQuadUv(tx, ty, qx, qy)
          uvs.push(u, v)
        }
        shade.push(shadeMult)
      }
    }
    for (let j = 0; j < segY; j++) {
      for (let i = 0; i < segX; i++) {
        const a = start + j * stride + i
        const b = a + 1
        const c = a + stride
        const d = c + 1
        if (flip) idx.push(a, c, b, b, c, d)
        else idx.push(a, b, c, b, d, c)
      }
    }
    return start
  }

  const frontFlip = sideSign < 0
  const fStart = addGrid(offset + thickness, 1.0, frontFlip)
  const bStart = addGrid(offset, 0.85, !frontFlip)

  // Stitch outer perimeter edges so panel reads as a solid tailored garment layer
  const stitchEdge = (aIdx, bIdx) => {
    const f0 = fStart + aIdx, f1 = fStart + bIdx
    const b0 = bStart + aIdx, b1 = bStart + bIdx
    if (sideSign < 0) idx.push(f0, f1, b0, f1, b1, b0)
    else idx.push(f0, b0, f1, f1, b0, b1)
  }
  for (let i = 0; i < segX; i++) {
    stitchEdge(i, i + 1)
    stitchEdge(segY * stride + i + 1, segY * stride + i)
  }
  for (let j = 0; j < segY; j++) {
    stitchEdge((j + 1) * stride, j * stride)
    stitchEdge(j * stride + segX, (j + 1) * stride + segX)
  }

  return finalizeGeometry(pos, uvs, idx, shade)
}

function makeUvBox(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, qx = 0, qy = 1, unitUv = false) {
  const g = new T.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  if (!unitUv) {
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = clothQuadUv(uv.getX(i), uv.getY(i), qx, qy)
      uv.setXY(i, u, v)
    }
  }
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  if (x || y || z) g.translate(x, y, z)
  const col = new Float32Array(g.attributes.position.count * 3).fill(1)
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  return g
}

export function makeUvEllipsoid(rx, ry, rz, segW = 10, segH = 8, x = 0, y = 0, z = 0, rotX = 0, rotY = 0, rotZ = 0, qx = 1, qy = 1, unitUv = false) {
  const g = new T.SphereGeometry(1, segW, segH)
  g.scale(rx, ry, rz)
  const uv = g.attributes.uv
  if (!unitUv) {
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = clothQuadUv(uv.getX(i), uv.getY(i), qx, qy)
      uv.setXY(i, u, v)
    }
  }
  if (rotX) g.rotateX(rotX)
  if (rotY) g.rotateY(rotY)
  if (rotZ) g.rotateZ(rotZ)
  if (x || y || z) g.translate(x, y, z)
  const col = new Float32Array(g.attributes.position.count * 3).fill(1)
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  return g
}

function makeRod(a, b, r0, r1 = r0, segs = 7, qx = 1, qy = 1, unitUv = false) {
  const va = new T.Vector3(...a)
  const vb = new T.Vector3(...b)
  const dir = vb.clone().sub(va)
  const len = max(1e-4, dir.length())
  const g = new T.CylinderGeometry(r1, r0, len, segs, 1)
  const uv = g.attributes.uv
  if (!unitUv) {
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = clothQuadUv(uv.getX(i), uv.getY(i), qx, qy)
      uv.setXY(i, u, v)
    }
  }
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  g.applyQuaternion(q)
  const mid = va.add(vb).multiplyScalar(0.5)
  g.translate(mid.x, mid.y, mid.z)
  const col = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)
  g.setAttribute('color', col)
  return g
}

export function mergeSimple(geos) {
  let vCount = 0
  let iCount = 0
  for (const g of geos) {
    vCount += g.attributes.position.count
    iCount += g.index ? g.index.count : g.attributes.position.count
  }
  const pos = new Float32Array(vCount * 3)
  const norm = new Float32Array(vCount * 3)
  const uv = new Float32Array(vCount * 2)
  const col = new Float32Array(vCount * 3)
  const idx = new Uint32Array(iCount)
  let vo = 0
  let io = 0
  for (const g of geos) {
    const p = g.attributes.position
    if (!g.attributes.normal) g.computeVertexNormals()
    const nm = g.attributes.normal
    const u = g.attributes.uv
    const c = g.attributes.color
    const n = p.count
    pos.set(p.array, vo * 3)
    norm.set(nm.array, vo * 3)
    if (u) uv.set(u.array, vo * 2)
    if (c) col.set(c.array, vo * 3)
    else col.fill(1, vo * 3, (vo + n) * 3)
    if (g.index) {
      const a = g.index.array
      for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo
    } else {
      for (let i = 0; i < n; i++) idx[io++] = vo + i
    }
    vo += n
  }
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.BufferAttribute(pos, 3))
  out.setAttribute('normal', new T.BufferAttribute(norm, 3))
  out.setAttribute('uv', new T.BufferAttribute(uv, 2))
  out.setAttribute('color', new T.BufferAttribute(col, 3))
  out.setIndex(new T.BufferAttribute(idx, 1))
  return out
}

// ---------- Shared Human Sculpt Builders ----------

export function buildRealisticHeadGeometry({ segs = 24, faceYMin = -0.116, faceYMax = 0.122, sharpJaw = 1.0 } = {}) {
  const rows = [
    [-0.116, 0.025, 0.040, 0.040],
    [-0.102, 0.045, 0.059, 0.030],
    [-0.082, 0.065 * sharpJaw, 0.074, 0.019],
    [-0.058, 0.077 * sharpJaw, 0.085, 0.013],
    [-0.032, 0.085, 0.094, 0.010],
    [-0.006, 0.089, 0.097, 0.006],
    [0.014,  0.088, 0.098, 0.004],
    [0.036,  0.089, 0.100, 0.005],
    [0.068,  0.090, 0.100, 0.000],
    [0.097,  0.080, 0.091, -0.004],
    [0.115,  0.055, 0.066, -0.005],
    [0.122,  0.028, 0.036, -0.004]
  ]

  const cranium = loft(segs, rows, {
    uvMode: 'face',
    faceYMin,
    faceYMax,
    power: 0.92,
    shadeFn: (j) => (j <= 1 ? 0.80 : j === 2 ? 0.91 : 1.0),
    modify: (x, y, z, s, c, j) => {
      if (c > 0) {
        const front = c
        const ax = abs(x)
        const eyeSocket = exp(-sq((ax - 0.033) / 0.021) - sq((y - 0.012) / 0.020)) * front
        z -= eyeSocket * 0.011
        const brow = exp(-sq((ax - 0.030) / 0.034) - sq((y - 0.036) / 0.013)) * front
        z += brow * 0.0065
        const cheek = exp(-sq((ax - 0.052) / 0.024) - sq((y + 0.012) / 0.020)) * front
        z += cheek * 0.006
        x += Math.sign(x) * cheek * 0.0025
        const noseBridge = exp(-sq(ax / 0.013) - sq((y - 0.002) / 0.026)) * front
        const noseTip = exp(-sq(ax / 0.015) - sq((y + 0.026) / 0.013)) * front
        const alar = exp(-sq((ax - 0.014) / 0.009) - sq((y + 0.029) / 0.008)) * front
        z += noseBridge * 0.013 + noseTip * 0.023 + alar * 0.007
        const upperLip = exp(-sq(ax / 0.024) - sq((y + 0.052) / 0.007)) * front
        const mouthPart = exp(-sq(ax / 0.022) - sq((y + 0.059) / 0.004)) * front
        const lowerLip = exp(-sq(ax / 0.021) - sq((y + 0.066) / 0.007)) * front
        z += upperLip * 0.008 - mouthPart * 0.0055 + lowerLip * 0.0075
        const chin = exp(-sq(ax / 0.022) - sq((y + 0.095) / 0.015)) * front
        z += chin * 0.008
        if (j === 2 || j === 3) x += Math.sign(x) * 0.003 * (1 - abs(c))
      } else {
        const occiput = exp(-sq((y - 0.018) / 0.058)) * (-c)
        z -= occiput * 0.005
      }
      return [x, y, z]
    }
  })

  const parts = [cranium]
  for (const s of [-1, 1]) {
    const ear = makeUvEllipsoid(0.011, 0.027, 0.016, 8, 6, s * 0.090, -0.002, 0.002, -0.14, 0, -s * 0.14, 0, 0, true)
    const euv = ear.attributes.uv
    for (let i = 0; i < euv.count; i++) euv.setXY(i, s > 0 ? 0.74 : 0.26, 0.48)
    parts.push(ear)
  }
  return mergeSimple(parts)
}

export function buildSeamlessHairCap(radiusScale = 1.0, segs = 16) {
  // Single continuous dome from nape (-0.050) over occiput and crown (+0.136)
  // with closed top and generous backward volume so ZERO crack ever shows from behind!
  return loft(segs, [
    [-0.054, 0.082 * radiusScale, 0.094 * radiusScale, -0.012],
    [-0.020, 0.092 * radiusScale, 0.104 * radiusScale, -0.010],
    [0.020,  0.097 * radiusScale, 0.109 * radiusScale, -0.008],
    [0.058,  0.097 * radiusScale, 0.109 * radiusScale, -0.006],
    [0.088,  0.092 * radiusScale, 0.105 * radiusScale, -0.005],
    [0.114,  0.077 * radiusScale, 0.090 * radiusScale, -0.004],
    [0.131,  0.050 * radiusScale, 0.060 * radiusScale, -0.004],
    [0.138,  0.018 * radiusScale, 0.022 * radiusScale, -0.004]
  ], {
    qx: 1,
    qy: 1,
    capBottom: false,
    capTop: true,
    modify: (x, y, z, s, c, j) => {
      // Lift front hairline sharply above eyebrows while keeping sides/back full down to nape!
      if (c > 0.15) {
        const frontLift = smoothstepInline(0.15, 0.85, c)
        if (j === 0) y += frontLift * 0.128
        else if (j === 1) y += frontLift * 0.098
        else if (j === 2) y += frontLift * 0.062
        else if (j === 3) y += frontLift * 0.026
        if (j <= 2) z -= frontLift * 0.014
      }
      return [x, y, z]
    }
  })
}

function smoothstepInline(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function buildTorsoOuterGeometry(isTony = false) {
  const segs = isTony ? 22 : 16
  return loft(segs, TORSO_ROWS, {
    qx: 0,
    qy: 1,
    power: 0.80,
    shadeFn: (j, v) => (j <= 1 ? 0.82 : j === 8 ? 0.90 : v > 0.45 && v < 0.85 ? 1.0 : 0.95),
    modify: (x, y, z, s, c, j) => {
      if (j === 6 && abs(s) > 0.55) y -= (abs(s) - 0.55) * 0.018
      if (c > 0 && (j === 4 || j === 5)) {
        const pec = exp(-sq((abs(x) - 0.082) / 0.068)) * exp(-sq((y - 0.30) / 0.09)) * c
        z += pec * 0.007
      }
      if (c < 0 && (j === 5 || j === 6)) {
        const blade = exp(-sq((abs(x) - 0.082) / 0.064)) * (-c)
        z -= blade * 0.008
      }
      return [x, y, z]
    }
  })
}

export function buildNeckGeometry(isTony = false) {
  const segs = isTony ? 14 : 10
  return loft(segs, [
    [0.460, 0.066, 0.058, 0.004],
    [0.498, 0.062, 0.057, 0.006],
    [0.545, 0.055, 0.054, 0.011],
    [0.586, 0.050, 0.051, 0.018]
  ], {
    qx: 1,
    qy: 1,
    power: 0.95,
    shadeFn: (j) => (j === 0 ? 0.82 : j === 1 ? 0.91 : 0.98),
    modify: (x, y, z, s, c, j) => {
      if (c > 0.5 && j === 2) z += 0.004 * exp(-sq(x / 0.018))
      return [x, y, z]
    }
  })
}

export function buildLimbSleeveGeometry(isTony = false) {
  const segs = isTony ? 14 : 10
  return loft(segs, [
    [-0.155, 0.044, 0.046, 0.000],
    [-0.125, 0.048, 0.051, 0.001],
    [-0.085, 0.052, 0.054, 0.002],
    [-0.025, 0.057, 0.060, 0.002],
    [0.040,  0.062, 0.063, 0.001],
    [0.115,  0.066, 0.068, 0.000],
    [0.165,  0.059, 0.062, -0.001],
    [0.192,  0.038, 0.040, -0.001]
  ], {
    qx: 1, // smooth woven cloth / skin quadrant (zero heavy leather speckles!)
    qy: 1,
    power: 0.92,
    shadeFn: (j) => (j === 0 ? 0.82 : j === 3 ? 0.94 : 1.0)
  })
}

export function buildThighGeometry(isTony = false) {
  const segs = isTony ? 14 : 10
  return loft(segs, [
    [-0.264, 0.054, 0.058, 0.000],
    [-0.220, 0.062, 0.066, 0.002],
    [-0.155, 0.067, 0.073, 0.000],
    [-0.060, 0.073, 0.083, -0.002],
    [0.060,  0.078, 0.094, -0.003],
    [0.165,  0.081, 0.097, -0.004],
    [0.232,  0.074, 0.088, -0.005],
    [0.266,  0.052, 0.064, -0.006]
  ], {
    qx: 0,
    qy: 0,
    power: 0.86,
    shadeFn: (j) => (j === 0 ? 0.82 : j === 5 ? 0.96 : 1.0),
    modify: (x, y, z, s, c, j) => {
      if (c > 0 && j >= 2 && j <= 4) z += 0.005 * c
      return [x, y, z]
    }
  })
}

export function buildCalfGeometry(isTony = false) {
  const segs = isTony ? 14 : 10
  return loft(segs, [
    [-0.232, 0.057, 0.065, 0.000],
    [-0.206, 0.054, 0.062, -0.002],
    [-0.155, 0.053, 0.058, -0.006],
    [-0.070, 0.055, 0.062, -0.009],
    [0.045,  0.062, 0.065, -0.010],
    [0.145,  0.061, 0.064, -0.005],
    [0.220,  0.057, 0.061, -0.001],
    [0.256,  0.050, 0.054, 0.000]
  ], {
    qx: 0,
    qy: 0,
    power: 0.86,
    shadeFn: (j) => (j === 0 ? 0.78 : j === 1 ? 0.88 : 1.0)
  })
}

export function buildShoeGeometry(part = 'upper', isTony = false) {
  const segs = isTony ? 12 : 10
  if (part === 'sole') {
    return loft(segs, [
      [-0.086, 0.053, 0.130, 0.046],
      [-0.076, 0.058, 0.138, 0.047],
      [-0.063, 0.060, 0.140, 0.047]
    ], { qx: 1, qy: 1, power: 0.74, shadeFn: (j) => (j === 0 ? 0.62 : 0.86) })
  }
  const upper = loft(segs, [
    [-0.064, 0.059, 0.138, 0.046],
    [-0.045, 0.059, 0.134, 0.044],
    [-0.025, 0.055, 0.118, 0.032],
    [0.004,  0.049, 0.089, 0.009],
    [0.028,  0.047, 0.069, -0.004]
  ], { qx: 1, qy: 1, power: 0.78, shadeFn: (j) => (j === 0 ? 0.88 : 1.0) })
  const laces = []
  for (let j = 0; j < 3; j++) {
    laces.push(makeUvBox(0.048, 0.006, 0.011, 0, -0.025 + j * 0.010, 0.112 - j * 0.018, 0.34, 0, 0, 1, 1))
  }
  return mergeSimple([upper, ...laces])
}

export function buildHumanHandGeometry(isTony = false) {
  const parts = [
    loft(isTony ? 10 : 8, [
      [-0.014, 0.020, 0.038, 0.000],
      [0.012,  0.022, 0.040, 0.001],
      [0.042,  0.021, 0.035, 0.000],
      [0.062,  0.022, 0.032, 0.000]
    ], { qx: 1, qy: 1, power: 0.78, shadeFn: (j) => (j === 0 ? 0.86 : 1.0) })
  ]
  const fingerLens = [0.050, 0.057, 0.054, 0.044]
  for (let i = 0; i < 4; i++) {
    const zOff = (1.5 - i) * 0.017
    const fLen = fingerLens[i]
    const rBase = i === 3 ? 0.0068 : 0.0078
    parts.push(makeRod([0.002, -0.008, zOff], [0.008, -0.008 - fLen * 0.55, zOff - 0.001], rBase, rBase * 0.88, 6, 1, 1, true))
    parts.push(makeRod([0.008, -0.008 - fLen * 0.55, zOff - 0.001], [0.005, -0.008 - fLen, zOff - 0.002], rBase * 0.85, rBase * 0.70, 6, 1, 1, true))
  }
  parts.push(makeRod([0.008, 0.022, 0.030], [0.014, -0.008, 0.044], 0.0095, 0.0075, 6, 1, 1, true))
  return mergeSimple(parts)
}

// ---------- Procedural PBR Canvas Textures (1024px Tony Face / 512px Street) ----------

let _streetTextures = null
let _tonyTextures = null

function createCanvasPair(size = 512) {
  if (typeof document === 'undefined') return null
  const cMap = document.createElement('canvas')
  const cBump = document.createElement('canvas')
  cMap.width = cMap.height = size
  cBump.width = cBump.height = size
  return { cMap, cBump, ctx: cMap.getContext('2d'), bctx: cBump.getContext('2d') }
}

function finalizeTex(canvas, isColor = true, repeat = false) {
  const tex = new T.CanvasTexture(canvas)
  if (isColor) tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping
  tex.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function paintRealisticFace(ctx, bctx, S, opts = {}) {
  const {
    baseHex = '#f4f1ed',
    warmTint = 'rgba(195,118,96,0.14)',
    eyeHex = '#4a3525',
    browHex = '#231914',
    lipHex = '#ab6b63',
    goatee = false,
    stubble = false,
    isTony = false
  } = opts
  const rand = makeSeededRand(isTony ? 7001 : 3003)

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)

  // Subtle skin micro-grain (soft pores, zero blotches)
  for (let i = 0; i < S * 6; i++) {
    const px = rand() * S
    const py = rand() * S
    const a = 0.015 + rand() * 0.025
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(85,48,34,${a})`
    ctx.fillRect(px, py, 2, 2)
    bctx.fillStyle = rand() > 0.5 ? 'rgba(142,142,142,0.18)' : 'rgba(116,116,116,0.18)'
    bctx.fillRect(px, py, 2, 2)
  }

  const cx = S * 0.5
  const vy = (y) => (1 - (y + 0.116) / 0.238) * S
  const ux = (xRad) => cx + (xRad / TAU) * S

  const drawShade = (x, y, rx, ry, col) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ry / max(1, rx))
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
    g.addColorStop(0, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  // Facial planes & contour shading (GTA 3 gritty realism)
  drawShade(cx, vy(0.068), S * 0.11, S * 0.068, 'rgba(255,248,242,0.16)')
  drawShade(cx - S * 0.13, vy(0.048), S * 0.065, S * 0.085, 'rgba(38,20,16,0.14)')
  drawShade(cx + S * 0.13, vy(0.048), S * 0.065, S * 0.085, 'rgba(38,20,16,0.14)')
  drawShade(cx - S * 0.115, vy(-0.040), S * 0.070, S * 0.090, 'rgba(38,20,16,0.18)')
  drawShade(cx + S * 0.115, vy(-0.040), S * 0.070, S * 0.090, 'rgba(38,20,16,0.18)')
  drawShade(cx, vy(-0.109), S * 0.12, S * 0.052, 'rgba(28,14,12,0.24)')
  drawShade(cx - S * 0.088, vy(-0.008), S * 0.052, S * 0.040, warmTint)
  drawShade(cx + S * 0.088, vy(-0.008), S * 0.052, S * 0.040, warmTint)

  // Subtle forehead & nasolabial expression lines
  ctx.strokeStyle = isTony ? 'rgba(68,36,24,0.20)' : 'rgba(60,34,26,0.15)'
  ctx.lineWidth = max(1.2, S * 0.0028)
  for (const offset of [0.056, 0.069]) {
    ctx.beginPath()
    ctx.moveTo(cx - S * 0.056, vy(offset))
    ctx.quadraticCurveTo(cx, vy(offset + 0.003), cx + S * 0.056, vy(offset))
    ctx.stroke()
  }
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + s * S * 0.032, vy(-0.025))
    ctx.quadraticCurveTo(cx + s * S * 0.052, vy(-0.047), cx + s * S * 0.050, vy(-0.072))
    ctx.stroke()
  }

  // Nose bridge highlight, side shadows & alar nostrils
  drawShade(cx, vy(-0.001), S * 0.014, S * 0.052, 'rgba(255,250,244,0.26)')
  drawShade(cx - S * 0.023, vy(-0.010), S * 0.017, S * 0.048, 'rgba(38,20,16,0.20)')
  drawShade(cx + S * 0.023, vy(-0.010), S * 0.017, S * 0.048, 'rgba(38,20,16,0.20)')
  drawShade(cx, vy(-0.033), S * 0.023, S * 0.013, 'rgba(42,18,14,0.32)')
  for (const s of [-1, 1]) {
    ctx.fillStyle = 'rgba(28,12,10,0.68)'
    ctx.beginPath()
    ctx.ellipse(cx + s * S * 0.017, vy(-0.031), S * 0.0085, S * 0.0052, s * 0.22, 0, TAU)
    ctx.fill()
  }
  drawShade(cx, vy(-0.043), S * 0.010, S * 0.012, 'rgba(42,20,16,0.20)')

  // Expressive open human eyes (1.8x taller almond sclera, rich iris, upper lid crease, tear duct)
  for (const s of [-1, 1]) {
    const ex = ux(s * 0.36)
    const ey = vy(0.013)
    drawShade(ex, ey, S * 0.046, S * 0.034, 'rgba(42,22,18,0.22)')
    // Upper eyelid crease line above eye
    ctx.strokeStyle = 'rgba(54,28,20,0.38)'
    ctx.lineWidth = max(1.2, S * 0.0024)
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.032, ey - S * 0.022)
    ctx.quadraticCurveTo(ex, ey - S * 0.042, ex + S * 0.032, ey - S * 0.020)
    ctx.stroke()

    // Wide crisp white almond sclera
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.035, ey + S * 0.002)
    ctx.quadraticCurveTo(ex, ey - S * 0.040, ex + S * 0.035, ey + S * 0.002)
    ctx.quadraticCurveTo(ex, ey + S * 0.034, ex - S * 0.035, ey + S * 0.002)
    ctx.closePath()
    ctx.fillStyle = '#f2ede6'
    ctx.fill()
    ctx.clip()

    // Subtle tear-duct warmth
    ctx.fillStyle = 'rgba(185,105,95,0.45)'
    ctx.beginPath()
    ctx.arc(ex - s * S * 0.030, ey + S * 0.002, S * 0.007, 0, TAU)
    ctx.fill()

    // Upper-lid cast shadow (kept subtle so sclera stays bright & open!)
    ctx.fillStyle = 'rgba(28,20,20,0.12)'
    ctx.fillRect(ex - S * 0.037, ey - S * 0.042, S * 0.074, S * 0.014)

    // Large detailed iris + limbal ring + pupil + dual catchlights
    const ir = S * 0.0195
    ctx.fillStyle = '#18110d'
    ctx.beginPath()
    ctx.arc(ex, ey, ir, 0, TAU)
    ctx.fill()
    const ig = ctx.createRadialGradient(ex, ey + S * 0.002, ir * 0.2, ex, ey, ir * 0.90)
    ig.addColorStop(0, isTony ? '#8f5d38' : eyeHex)
    ig.addColorStop(0.68, isTony ? '#4c2d18' : '#2c2017')
    ig.addColorStop(1, '#120c09')
    ctx.fillStyle = ig
    ctx.beginPath()
    ctx.arc(ex, ey, ir * 0.88, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#090707'
    ctx.beginPath()
    ctx.arc(ex, ey, ir * 0.44, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.beginPath()
    ctx.arc(ex + S * 0.006, ey - S * 0.0058, ir * 0.26, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.arc(ex - S * 0.005, ey + S * 0.0048, ir * 0.13, 0, TAU)
    ctx.fill()
    ctx.restore()

    // Crisp upper & soft lower lash lines
    ctx.strokeStyle = '#16100d'
    ctx.lineWidth = max(2.2, S * 0.0052)
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.035, ey + S * 0.002)
    ctx.quadraticCurveTo(ex, ey - S * 0.040, ex + S * 0.035, ey + S * 0.002)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(46,30,24,0.36)'
    ctx.lineWidth = max(1.0, S * 0.0022)
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.031, ey + S * 0.004)
    ctx.quadraticCurveTo(ex, ey + S * 0.033, ex + S * 0.031, ey + S * 0.004)
    ctx.stroke()

    // Natural brushed eyebrow hairs
    const bx = ex
    const by = vy(0.038)
    ctx.strokeStyle = browHex
    bctx.strokeStyle = 'rgba(185,185,185,0.55)'
    ctx.lineCap = 'round'
    for (let h = 0; h < 24; h++) {
      const t = h / 23
      const hx = bx + s * (-S * 0.029 + t * S * 0.068)
      const hy = by - sin(t * PI) * S * 0.008 + t * S * 0.005
      ctx.lineWidth = max(1.8, (2.6 + (1 - t) * 2.0) * (S / 512))
      ctx.beginPath()
      ctx.moveTo(hx, hy + S * 0.004)
      ctx.lineTo(hx + s * S * 0.008, hy - S * 0.007)
      ctx.stroke()
      bctx.lineWidth = ctx.lineWidth
      bctx.beginPath()
      bctx.moveTo(hx, hy + S * 0.004)
      bctx.lineTo(hx + s * S * 0.008, hy - S * 0.007)
      bctx.stroke()
    }
  }

  // Sculpted natural lips
  const my = vy(-0.058)
  ctx.fillStyle = lipHex
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.043, my)
  ctx.quadraticCurveTo(cx - S * 0.016, my - S * 0.015, cx, my - S * 0.008)
  ctx.quadraticCurveTo(cx + S * 0.016, my - S * 0.015, cx + S * 0.043, my)
  ctx.quadraticCurveTo(cx, my + S * 0.019, cx - S * 0.043, my)
  ctx.fill()
  ctx.fillStyle = 'rgba(35,14,14,0.22)'
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.043, my)
  ctx.quadraticCurveTo(cx, my - S * 0.016, cx + S * 0.043, my)
  ctx.quadraticCurveTo(cx, my + S * 0.002, cx - S * 0.043, my)
  ctx.fill()
  drawShade(cx, my + S * 0.008, S * 0.022, S * 0.006, 'rgba(255,222,212,0.28)')
  ctx.strokeStyle = 'rgba(58,24,20,0.52)'
  ctx.lineWidth = max(1.4, S * 0.0032)
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.044, my)
  ctx.quadraticCurveTo(cx, my + S * 0.003, cx + S * 0.044, my)
  ctx.stroke()

  // Soft-edged natural designer stubble (zero harsh rectangular cutoff!)
  if (stubble || goatee) {
    const stubbleGrad = ctx.createRadialGradient(cx, vy(-0.072), S * 0.02, cx, vy(-0.072), S * 0.145)
    stubbleGrad.addColorStop(0, 'rgba(30,22,18,0.22)')
    stubbleGrad.addColorStop(0.58, 'rgba(30,22,18,0.14)')
    stubbleGrad.addColorStop(1, 'rgba(30,22,18,0)')
    ctx.fillStyle = stubbleGrad
    ctx.beginPath()
    ctx.ellipse(cx, vy(-0.072), S * 0.145, S * 0.11, 0, 0, TAU)
    ctx.fill()
    for (let i = 0; i < S * 7; i++) {
      const a = (rand() - 0.5) * 1.15
      const y = -0.112 + rand() * 0.076
      const falloff = max(0, 1 - sq(a / 0.58) - sq((y + 0.076) / 0.048))
      if (falloff <= 0.08 || rand() > falloff) continue
      if (abs(a) < 0.36 && y > -0.068 && y < -0.048) continue
      ctx.fillStyle = `rgba(26,18,14,${0.28 * falloff})`
      ctx.fillRect(ux(a), vy(y), max(1, S * 0.002), max(1.5, S * 0.0035))
    }
  }

  // Continuous curved RDJ-inspired Tony Stark goatee painted seamlessly onto 1024px face map
  if (goatee) {
    const strokeBeardPath = (drawFn, width, col) => {
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = col
      ctx.lineWidth = width
      ctx.beginPath()
      drawFn()
      ctx.stroke()
      ctx.restore()
    }
    const drawMustache = () => {
      ctx.moveTo(cx - S * 0.044, vy(-0.056))
      ctx.quadraticCurveTo(cx - S * 0.018, vy(-0.044), cx, vy(-0.046))
      ctx.quadraticCurveTo(cx + S * 0.018, vy(-0.044), cx + S * 0.044, vy(-0.056))
    }
    const drawChinStrap = () => {
      ctx.moveTo(cx - S * 0.044, vy(-0.060))
      ctx.quadraticCurveTo(cx - S * 0.036, vy(-0.095), cx, vy(-0.097))
      ctx.quadraticCurveTo(cx + S * 0.036, vy(-0.095), cx + S * 0.044, vy(-0.060))
    }
    const drawChinCenter = () => {
      ctx.moveTo(cx - S * 0.026, vy(-0.094))
      ctx.quadraticCurveTo(cx, vy(-0.098), cx + S * 0.026, vy(-0.094))
    }
    const drawSoulPatch = () => {
      ctx.moveTo(cx, vy(-0.068))
      ctx.lineTo(cx, vy(-0.080))
    }
    // Soft base wash pass
    strokeBeardPath(drawMustache, S * 0.014, 'rgba(28,20,15,0.28)')
    strokeBeardPath(drawChinStrap, S * 0.014, 'rgba(28,20,15,0.28)')
    strokeBeardPath(drawChinCenter, S * 0.016, 'rgba(28,20,15,0.26)')
    strokeBeardPath(drawSoulPatch, S * 0.014, 'rgba(28,20,15,0.26)')
    // Medium definition pass
    strokeBeardPath(drawMustache, S * 0.0085, 'rgba(24,17,13,0.52)')
    strokeBeardPath(drawChinStrap, S * 0.0085, 'rgba(24,17,13,0.52)')
    strokeBeardPath(drawChinCenter, S * 0.011, 'rgba(24,17,13,0.48)')
    strokeBeardPath(drawSoulPatch, S * 0.010, 'rgba(24,17,13,0.45)')
    // Light directional hairs along mustache & chin strap (zero blotches)
    const fineHairs = (x, y, rx, ry, rot, count, alpha) => {
      const cr = cos(rot), sr = sin(rot)
      for (let i = 0; i < count; i++) {
        const ang = rand() * TAU
        const d = sqrt(rand())
        const lx = cos(ang) * rx * d
        const ly = sin(ang) * ry * d
        const px = x + lx * cr - ly * sr
        const py = y + lx * sr + ly * cr
        const fall = 1 - d * d * 0.55
        ctx.fillStyle = `rgba(22,16,12,${alpha * fall})`
        ctx.fillRect(px, py, max(1.0, S * 0.0016), max(1.6, S * 0.0034))
        bctx.fillStyle = 'rgba(156,156,156,0.18)'
        bctx.fillRect(px, py, max(1.0, S * 0.0016), max(1.6, S * 0.0032))
      }
    }
    fineHairs(cx - S * 0.022, vy(-0.048), S * 0.024, S * 0.006, -0.20, 160, 0.22)
    fineHairs(cx + S * 0.022, vy(-0.048), S * 0.024, S * 0.006, 0.20, 160, 0.22)
    fineHairs(cx, vy(-0.095), S * 0.036, S * 0.009, 0, 220, 0.22)
  }

  for (const s of [-1, 1]) {
    drawShade(cx + s * S * 0.25, vy(-0.004), S * 0.022, S * 0.040, 'rgba(38,18,14,0.26)')
  }
}

function paintStreetClothAtlas(ctx, bctx, S) {
  const H = S / 2
  const rand = makeSeededRand(90210)
  ctx.fillStyle = '#f0f0f0'
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)

  // Q(0,0) Bottom-Left: Denim / Cargo Twill
  ctx.save(); bctx.save()
  ctx.beginPath(); ctx.rect(0, H, H, H); ctx.clip()
  bctx.beginPath(); bctx.rect(0, H, H, H); bctx.clip()
  ctx.fillStyle = '#e8e8ea'
  ctx.fillRect(0, H, H, H)
  ctx.strokeStyle = 'rgba(0,0,0,0.06)'
  ctx.lineWidth = 1.5
  for (let i = -H; i < H * 2; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i - H, S); ctx.stroke()
    bctx.strokeStyle = 'rgba(148,148,148,0.18)'
    bctx.beginPath(); bctx.moveTo(i, H); bctx.lineTo(i - H, S); bctx.stroke()
  }
  ctx.strokeStyle = 'rgba(20,20,24,0.20)'
  ctx.lineWidth = 2.5
  for (const sx of [H * 0.25, H * 0.75]) {
    ctx.beginPath(); ctx.moveTo(sx, H); ctx.lineTo(sx, S); ctx.stroke()
    bctx.strokeStyle = 'rgba(78,78,78,0.45)'; bctx.beginPath(); bctx.moveTo(sx, H); bctx.lineTo(sx, S); bctx.stroke()
  }
  for (const px of [H * 0.14, H * 0.64]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'
    ctx.lineWidth = 2
    ctx.strokeRect(px, H + H * 0.34, H * 0.22, H * 0.24)
    ctx.fillStyle = 'rgba(0,0,0,0.09)'
    ctx.fillRect(px, H + H * 0.34, H * 0.22, 9)
  }
  ctx.restore(); bctx.restore()

  // Q(1,0) Bottom-Right: Crisp GTA 3 Plaid / Checkered Shirt
  ctx.save()
  ctx.beginPath(); ctx.rect(H, H, H, H); ctx.clip()
  ctx.fillStyle = '#f2f2f2'
  ctx.fillRect(H, H, H, H)
  const cell = 18
  for (let y = H; y < S; y += cell) {
    for (let x = H; x < S; x += cell) {
      const gx = ((x - H) / cell) | 0
      const gy = ((y - H) / cell) | 0
      ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(55,65,78,0.34)'
      ctx.fillRect(x, y, cell, cell)
      if (gx % 2 === 0) { ctx.fillStyle = 'rgba(20,24,32,0.14)'; ctx.fillRect(x + cell * 0.45, y, 2, cell) }
      if (gy % 2 === 0) { ctx.fillStyle = 'rgba(20,24,32,0.14)'; ctx.fillRect(x, y + cell * 0.45, cell, 2) }
    }
  }
  ctx.restore()

  // Q(0,1) Top-Left: Subtle Fine Leather / Woven Jacket (clean micro-texture, no heavy polka dots!)
  ctx.save(); bctx.save()
  ctx.beginPath(); ctx.rect(0, 0, H, H); ctx.clip()
  bctx.beginPath(); bctx.rect(0, 0, H, H); bctx.clip()
  ctx.fillStyle = '#eeeeee'
  ctx.fillRect(0, 0, H, H)
  for (let i = 0; i < 1800; i++) {
    const gx = rand() * H
    const gy = rand() * H
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,15,20,0.04)'
    ctx.fillRect(gx, gy, 3, 3)
    bctx.fillStyle = rand() > 0.5 ? 'rgba(140,140,140,0.20)' : 'rgba(116,116,116,0.20)'
    bctx.fillRect(gx, gy, 2, 2)
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.14)'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(H * 0.5, 0); ctx.lineTo(H * 0.5, H); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(H * 0.25, 0); ctx.lineTo(H * 0.23, H); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(H * 0.75, 0); ctx.lineTo(H * 0.77, H); ctx.stroke()
  const hg = ctx.createLinearGradient(0, H * 0.80, 0, H)
  hg.addColorStop(0, 'rgba(0,0,0,0)')
  hg.addColorStop(1, 'rgba(0,0,0,0.16)')
  ctx.fillStyle = hg
  ctx.fillRect(0, H * 0.80, H, H * 0.20)
  ctx.restore(); bctx.restore()

  // Q(1,1) Top-Right: Smooth Brushed Wool / Cotton / Skin (super clean for bare forearms & suiting!)
  ctx.save(); bctx.save()
  ctx.beginPath(); ctx.rect(H, 0, H, H); ctx.clip()
  bctx.beginPath(); bctx.rect(H, 0, H, H); bctx.clip()
  ctx.fillStyle = '#f5f4f2'
  ctx.fillRect(H, 0, H, H)
  for (let y = 0; y < H; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.022)'
    ctx.fillRect(H, y, H, 1.5)
    bctx.fillStyle = y % 6 === 0 ? 'rgba(134,134,134,0.15)' : 'rgba(122,122,122,0.15)'
    bctx.fillRect(H, y, H, 1.5)
  }
  ctx.restore(); bctx.restore()
}

function paintHairTextures(ctx, bctx, S) {
  const rand = makeSeededRand(55123)
  ctx.fillStyle = '#e0e0e0'
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 650; i++) {
    const x = rand() * S
    const w = 1 + rand() * 2.2
    const bright = rand() > 0.45
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.18)' : 'rgba(22,22,26,0.22)'
    ctx.fillRect(x, 0, w, S)
    bctx.fillStyle = bright ? 'rgba(182,182,182,0.40)' : 'rgba(74,74,74,0.40)'
    bctx.fillRect(x, 0, w, S)
  }
}

let _sharedClothHairTextures = null
function getSharedClothHairTextures() {
  if (_sharedClothHairTextures) return _sharedClothHairTextures
  const clothPair = createCanvasPair(512)
  const hairPair = createCanvasPair(256)
  if (!clothPair || !hairPair) return null
  paintStreetClothAtlas(clothPair.ctx, clothPair.bctx, 512)
  paintHairTextures(hairPair.ctx, hairPair.bctx, 256)
  _sharedClothHairTextures = {
    clothMap: finalizeTex(clothPair.cMap, true, false),
    clothBump: finalizeTex(clothPair.cBump, false, false),
    hairMap: finalizeTex(hairPair.cMap, true, true),
    hairBump: finalizeTex(hairPair.cBump, false, true)
  }
  return _sharedClothHairTextures
}

export function getStreetTextures() {
  if (_streetTextures) return _streetTextures
  const facePair = createCanvasPair(512)
  const shared = getSharedClothHairTextures()
  if (!facePair || !shared) return null

  paintRealisticFace(facePair.ctx, facePair.bctx, 512, {
    baseHex: '#f5f2ee',
    warmTint: 'rgba(195,118,96,0.13)',
    eyeHex: '#3f2e22',
    browHex: '#251c17',
    lipHex: '#ab7069',
    goatee: false,
    stubble: false
  })

  _streetTextures = {
    faceMap: finalizeTex(facePair.cMap, true, false),
    faceBump: finalizeTex(facePair.cBump, false, false),
    clothMap: shared.clothMap,
    clothBump: shared.clothBump,
    hairMap: shared.hairMap,
    hairBump: shared.hairBump
  }
  return _streetTextures
}

export function getTonyTextures() {
  if (_tonyTextures) return _tonyTextures
  const facePair = createCanvasPair(1024)
  const shared = getSharedClothHairTextures()
  const denimPair = createCanvasPair(256)
  if (!facePair || !shared || !denimPair) return null

  paintRealisticFace(facePair.ctx, facePair.bctx, 1024, {
    baseHex: '#dca482',
    warmTint: 'rgba(176,94,72,0.18)',
    eyeHex: '#593920',
    browHex: '#1b1412',
    lipHex: '#a3655c',
    goatee: true,
    stubble: true,
    isTony: true
  })

  const rand = makeSeededRand(4242)
  denimPair.ctx.fillStyle = '#eceef2'
  denimPair.ctx.fillRect(0, 0, 256, 256)
  denimPair.bctx.fillStyle = '#808080'
  denimPair.bctx.fillRect(0, 0, 256, 256)
  denimPair.ctx.strokeStyle = 'rgba(0,0,0,0.07)'
  denimPair.bctx.strokeStyle = 'rgba(155,155,155,0.24)'
  for (let i = -256; i < 512; i += 5) {
    denimPair.ctx.beginPath(); denimPair.ctx.moveTo(i, 0); denimPair.ctx.lineTo(i - 256, 256); denimPair.ctx.stroke()
    denimPair.bctx.beginPath(); denimPair.bctx.moveTo(i, 0); denimPair.bctx.lineTo(i - 256, 256); denimPair.bctx.stroke()
  }
  for (let i = 0; i < 800; i++) {
    denimPair.ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'
    denimPair.ctx.fillRect(rand() * 256, rand() * 256, 2, 4)
  }

  _tonyTextures = {
    faceMap: finalizeTex(facePair.cMap, true, false),
    faceBump: finalizeTex(facePair.cBump, false, false),
    clothMap: shared.clothMap,
    clothBump: shared.clothBump,
    hairMap: shared.hairMap,
    hairBump: shared.hairBump,
    denimMap: finalizeTex(denimPair.cMap, true, true),
    denimBump: finalizeTex(denimPair.cBump, false, true)
  }
  return _tonyTextures
}

// ---------- GTA 3 Street NPC Sculpt Kit ----------

let _cachedStreetParts = null

export function buildStreetHumanParts() {
  if (_cachedStreetParts) return _cachedStreetParts
  const parts = []
  const push = (name, material, hex, geometry) => {
    parts.push({ name, material, color: new T.Color(hex), geometry })
  }

  // 1. Torso + neck column
  push('street__coat', 'Affffff', 0xffffff, buildTorsoOuterGeometry(false))
  push('street__coat', 'Bffffff', 0xf4eee8, buildNeckGeometry(false))

  // 2. Limbs & hands
  push('street__sleeve', 'Affffff', 0xffffff, buildLimbSleeveGeometry(false))
  push('street__thigh', 'Affffff', 0xffffff, buildThighGeometry(false))
  push('street__calf', 'Affffff', 0xffffff, buildCalfGeometry(false))
  push('street__shoe', 'Cffffff', 0xdcd6cb, buildShoeGeometry('sole', false))
  push('street__shoe', 'Affffff', 0xffffff, buildShoeGeometry('upper', false))
  push('street__hand', 'Affffff', 0xffffff, buildHumanHandGeometry(false))
  const cuffRing = new T.CylinderGeometry(0.036, 0.035, 0.022, 10)
  cuffRing.translate(0, 0.056, 0)
  cuffRing.setAttribute('color', new T.BufferAttribute(new Float32Array(cuffRing.attributes.position.count * 3).fill(1), 3))
  push('street__hand', 'Bffffff', 0xffffff, cuffRing)

  // 3. Distant silhouette proxy
  push('street__proxy', 'Affffff', 0xffffff, loft(5, [[-0.50, 0.30, 0.34], [0.14, 0.46, 0.47], [0.50, 0.36, 0.39]]))

  // 4. Sculpted GTA 3 realistic head with open expressive eyes & clean UV seam
  push('street__face', 'Affffff', 0xffffff, buildRealisticHeadGeometry({ segs: 22, sharpJaw: 1.0 }))

  // 5. Hair & Headgear Variants (zero z-fighting! Base hair `137` ONLY for un-hatted styles 0,3,7!)
  // Wait: test/human-models checks every bit [1,2,4,8,16,32,64,128] is covered by hair & wardrobe!
  // Let un-hatted styles 0,3,7 (1+8+128 = 137) wear full crown hair; hatted styles 1,2,4,5,6
  // wear clean lower nape hair below hat brim so ZERO hair pokes through hats/beanies/bandanas!
  push('street__hair__137', 'Affffff', 0xffffff, buildSeamlessHairCap(1.01, 16))
  // Lower back/nape hair tucked neatly inside hats/beanies/bandanas (styles 1,2,4,5,6 -> 118 = 2+4+16+32+64)
  push('street__hair__118', 'Affffff', 0xffffff, loft(14, [
    [-0.054, 0.082, 0.094, -0.012],
    [-0.010, 0.090, 0.103, -0.010],
    [0.066,  0.095, 0.108, -0.007]
  ], {
    qx: 1,
    qy: 1,
    capBottom: false,
    capTop: false,
    modify: (x, y, z, s, c) => [x, y + (c > 0.1 ? 0.022 * c : 0), z]
  }))

  // Style 0 (mask 1): Claude-inspired swept dark pompadour hair + temple locks
  push('street__hair__1', 'Affffff', 0xffffff, mergeSimple([
    makeUvEllipsoid(0.075, 0.036, 0.084, 10, 6, 0, 0.118, 0.016, 0.22, 0, 0, 1, 1),
    makeUvEllipsoid(0.054, 0.030, 0.072, 8, 5, -0.036, 0.109, 0.025, 0.18, 0.18, 0.15, 1, 1),
    makeUvEllipsoid(0.054, 0.030, 0.072, 8, 5, 0.036, 0.109, 0.025, 0.18, -0.18, -0.15, 1, 1)
  ]))

  // Style 1 (mask 2): GTA 3 Trenchcoat Ped — Cuffed knit beanie (clean dome, zero overlap!) + soft goatee
  push('street__hair__2', 'Bffffff', 0xb33834, mergeSimple([
    loft(14, [
      [0.044, 0.103, 0.115, -0.004],
      [0.088, 0.100, 0.112, -0.005],
      [0.128, 0.075, 0.086, -0.005],
      [0.149, 0.028, 0.034, -0.005]
    ], { qx: 1, qy: 1 }),
    makeUvEllipsoid(0.107, 0.021, 0.119, 14, 6, 0, 0.052, -0.003, 0.06, 0, 0, 1, 1)
  ]))
  // Style 2 (mask 4): GTA 3 Checkered-Shirt Ped — Structured baseball cap with curved visor
  push('street__hair__4', 'Bffffff', 0x3b6fa0, mergeSimple([
    loft(14, [
      [0.044, 0.104, 0.116, -0.004],
      [0.088, 0.101, 0.113, -0.005],
      [0.126, 0.076, 0.086, -0.005],
      [0.147, 0.030, 0.036, -0.005]
    ], { qx: 0, qy: 1 }),
    makeUvEllipsoid(0.076, 0.008, 0.074, 12, 5, 0, 0.052, 0.118, 0.14, 0, 0, 0, 1)
  ]))

  // Style 3 & 7 (mask 136): Layered GTA 3 bob hair framing cheekbones & nape
  push('street__hair__136', 'Affffff', 0xffffff, mergeSimple([
    makeUvEllipsoid(0.036, 0.092, 0.056, 9, 6, -0.084, -0.014, -0.020, 0.14, 0, -0.10, 1, 1),
    makeUvEllipsoid(0.036, 0.092, 0.056, 9, 6, 0.084, -0.014, -0.020, 0.14, 0, 0.10, 1, 1),
    makeUvEllipsoid(0.088, 0.084, 0.050, 10, 6, 0, -0.018, -0.068, 0.08, 0, 0, 1, 1)
  ]))

  // Style 4 (mask 16): GTA 3 FBI / Federal Agent — Dark peaked tactical visor cap + gold emblem
  push('street__hair__16', 'F1d273c', 0x1d273c, mergeSimple([
    loft(14, [
      [0.048, 0.106, 0.118, -0.003],
      [0.092, 0.104, 0.115, -0.004],
      [0.132, 0.088, 0.098, 0.000],
      [0.148, 0.052, 0.058, 0.000]
    ], { qx: 0, qy: 1 }),
    makeUvEllipsoid(0.078, 0.008, 0.072, 12, 5, 0, 0.054, 0.120, 0.12, 0, 0, 0, 1)
  ]))
  push('street__hair__16', 'Fe8be52', 0xe8be52, makeUvBox(0.052, 0.020, 0.008, 0, 0.104, 0.116, -0.16, 0, 0, 1, 1))

  // Style 5 (mask 32): GTA 3 Street Jacket Ped — Tied bandana skullcap
  push('street__hair__32', 'Bffffff', 0xb63232, mergeSimple([
    loft(14, [
      [0.040, 0.103, 0.114, -0.004],
      [0.078, 0.104, 0.114, -0.005],
      [0.122, 0.078, 0.088, -0.005],
      [0.142, 0.032, 0.040, -0.005]
    ], { qx: 0, qy: 1 }),
    makeRod([0, 0.044, -0.115], [-0.024, -0.018, -0.138], 0.013, 0.008, 6, 0, 1),
    makeRod([0, 0.044, -0.115], [0.024, -0.018, -0.138], 0.013, 0.008, 6, 0, 1)
  ]))

  // Style 6 (mask 64): Ribbed knit winter beanie
  push('street__hair__64', 'Bffffff', 0xffffff, mergeSimple([
    loft(14, [
      [0.036, 0.105, 0.117, -0.004],
      [0.084, 0.103, 0.114, -0.006],
      [0.134, 0.078, 0.088, -0.006],
      [0.168, 0.034, 0.040, -0.010]
    ], { qx: 1, qy: 1 }),
    makeUvEllipsoid(0.109, 0.022, 0.120, 14, 6, 0, 0.044, -0.004, 0.08, 0, 0, 1, 1)
  ]))

  // Style 7 (mask 128): Layered executive fringe
  push('street__hair__128', 'Affffff', 0xffffff, mergeSimple([
    makeUvEllipsoid(0.068, 0.026, 0.044, 10, 5, 0, 0.104, 0.062, -0.32, 0, 0, 1, 1),
    makeUvEllipsoid(0.032, 0.040, 0.030, 7, 5, -0.070, 0.076, 0.038, 0, 0.25, 0.18, 1, 1),
    makeUvEllipsoid(0.032, 0.040, 0.030, 7, 5, 0.070, 0.076, 0.038, 0, -0.25, -0.18, 1, 1)
  ]))

  // Sleek rounded sunglasses / shades (mask 256) with slim metallic rims & nose bridge
  push('street__hair__256', 'F202836', 0x202836, mergeSimple([
    makeUvEllipsoid(0.026, 0.014, 0.006, 10, 6, -0.035, 0.013, 0.108, 0, -0.18, 0, 1, 1),
    makeUvEllipsoid(0.026, 0.014, 0.006, 10, 6, 0.035, 0.013, 0.108, 0, 0.18, 0, 1, 1)
  ]))
  push('street__hair__256', 'F4c525c', 0x4c525c, mergeSimple([
    makeUvBox(0.024, 0.004, 0.006, 0, 0.018, 0.111, 0, 0, 0, 1, 1),
    makeRod([-0.060, 0.015, 0.102], [-0.090, 0.015, 0.004], 0.003, 0.003, 5, 1, 1),
    makeRod([0.060, 0.015, 0.102], [0.090, 0.015, 0.004], 0.003, 0.003, 5, 1, 1)
  ]))

  // 6. Curved GTA 3 Wardrobe / Garment Detail Variants (strictly outside torsoSurfaceZ!)
  // Universal waistband + belt + buckle (mask 0) — larger radius so ZERO poke-through!
  push('street__wardrobe', 'Dffffff', 0xffffff, loft(14, [
    [-0.088, 0.172, 0.122, 0.002],
    [-0.054, 0.178, 0.128, 0.003],
    [-0.010, 0.174, 0.126, 0.003],
    [0.020,  0.168, 0.122, 0.003]
  ], { qx: 0, qy: 0, power: 0.80 }))
  push('street__wardrobe', 'F231e1b', 0x231e1b, loft(14, [
    [-0.044, 0.181, 0.132, 0.003],
    [-0.014, 0.179, 0.131, 0.003]
  ], { qx: 0, qy: 1, power: 0.80 }))
  push('street__wardrobe', 'Fd4c8a8', 0xd4c8a8, makeUvBox(0.046, 0.032, 0.014, 0, -0.029, 0.142, 0, 0, 0, 1, 1))

  // Style 0 (mask 1): Claude-inspired Black Leather Bomber Jacket
  push('street__wardrobe__1', 'Affffff', 0xffffff, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.115, xMax: -0.042, yMin: 0.425, yMax: 0.482, offset: 0.006, thickness: 0.014, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.042, xMax: 0.115, yMin: 0.425, yMax: 0.482, offset: 0.006, thickness: 0.014, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.105, xMax: 0.105, yMin: 0.455, yMax: 0.502, sideSign: -1, offset: 0.006, thickness: 0.016, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.130, xMax: -0.058, yMin: 0.312, yMax: 0.332, offset: 0.008, thickness: 0.009, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.058, xMax: 0.130, yMin: 0.312, yMax: 0.332, offset: 0.008, thickness: 0.009, qx: 0, qy: 1 })
  ]))
  push('street__wardrobe__1', 'Fc2cad4', 0xc2cad4, buildTorsoPatchGeometry({ xMin: -0.008, xMax: 0.008, yMin: 0.01, yMax: 0.42, offset: 0.008, thickness: 0.007, qx: 1, qy: 1 }))
  push('street__wardrobe__1', 'F3c424d', 0x3c424d, buildTorsoPatchGeometry({ xMin: -0.042, xMax: 0.042, yMin: 0.38, yMax: 0.478, offset: 0.004, thickness: 0.008, qx: 1, qy: 1 }))

  // Style 1 (mask 2): Trenchcoat over Plaid Flannel Shirt (curved panels!)
  push('street__wardrobe__2', 'Affffff', 0xffffff, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.158, xMax: -0.058, yMin: -0.02, yMax: 0.46, offset: 0.008, thickness: 0.012, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.058, xMax: 0.158, yMin: -0.02, yMax: 0.46, offset: 0.008, thickness: 0.012, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.115, xMax: 0.115, yMin: 0.455, yMax: 0.506, sideSign: -1, offset: 0.008, thickness: 0.018, qx: 1, qy: 1 })
  ]))
  // Inner crisp plaid flannel shirt visible through open coat
  push('street__wardrobe__2', 'Bffffff', 0xb63832, buildTorsoPatchGeometry({ xMin: -0.064, xMax: 0.064, yMin: 0.01, yMax: 0.465, offset: 0.005, thickness: 0.009, qx: 1, qy: 0 }))
  // Undershirt collar peek
  push('street__wardrobe__2', 'Ff0eee8', 0xf0eee8, buildTorsoPatchGeometry({ xMin: -0.028, xMax: 0.028, yMin: 0.435, yMax: 0.472, offset: 0.006, thickness: 0.007, xTopScale: 1.0, xBotScale: 0.25, qx: 1, qy: 1 }))

  // Style 2 (mask 4): Checkered Short-Sleeve Collared Shirt (curved wrapping shell!)
  push('street__wardrobe__4', 'Affffff', 0xffffff, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.152, xMax: 0.152, yMin: 0.00, yMax: 0.445, sideSign: 1, offset: 0.005, thickness: 0.008, segX: 10, segY: 8, qx: 1, qy: 0 }),
    buildTorsoPatchGeometry({ xMin: -0.152, xMax: 0.152, yMin: 0.00, yMax: 0.445, sideSign: -1, offset: 0.005, thickness: 0.008, segX: 10, segY: 8, qx: 1, qy: 0 }),
    buildTorsoPatchGeometry({ xMin: -0.088, xMax: -0.022, yMin: 0.446, yMax: 0.472, offset: 0.005, thickness: 0.006, qx: 1, qy: 0 }),
    buildTorsoPatchGeometry({ xMin: 0.022, xMax: 0.088, yMin: 0.446, yMax: 0.472, offset: 0.005, thickness: 0.006, qx: 1, qy: 0 }),
    buildTorsoPatchGeometry({ xMin: 0.056, xMax: 0.122, yMin: 0.285, yMax: 0.352, offset: 0.010, thickness: 0.008, qx: 1, qy: 0 })
  ]))
  // Tiny front shirt buttons cleanly sitting outside the plaid shell
  push('street__wardrobe__4', 'F262a34', 0x262a34, mergeSimple([0.38, 0.29, 0.20, 0.11].map(by =>
    makeUvBox(0.012, 0.012, 0.008, 0, by, torsoSurfaceZ(0, by, 1, 0.016), 0, 0, 0, 1, 1)
  )))

  // Style 3 (mask 8): Tailored Jacket with Curved Lapels & Crossbody Purse
  push('street__wardrobe__8', 'Affffff', 0xffffff, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.118, xMax: -0.032, yMin: 0.28, yMax: 0.468, offset: 0.006, thickness: 0.010, xTopScale: 1.0, xBotScale: 0.45, xCenter: -0.032, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.032, xMax: 0.118, yMin: 0.28, yMax: 0.468, offset: 0.006, thickness: 0.010, xTopScale: 1.0, xBotScale: 0.45, xCenter: 0.032, qx: 1, qy: 1 }),
    loft(14, [[-0.106, 0.194, 0.142, 0.002], [-0.048, 0.184, 0.134, 0.002]], { qx: 1, qy: 1, power: 0.84 })
  ]))
  push('street__wardrobe__8', 'Cffffff', 0x2b2420, mergeSimple([
    makeUvBox(0.024, 0.50, 0.012, -0.008, 0.22, 0.148, 0, 0, -0.50, 0, 1),
    makeUvBox(0.024, 0.50, 0.012, -0.008, 0.22, -0.135, 0, 0, 0.50, 0, 1),
    makeUvBox(0.088, 0.148, 0.118, -0.190, -0.02, 0.01, 0.10, 0, 0.08, 0, 1)
  ]))

  // Style 4 (mask 16): FBI / Federal Agent Windbreaker + Crisp White Shirt + Tie + Gold Shield Badge!
  push('street__wardrobe__16', 'F1d273c', 0x1d273c, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.158, xMax: -0.052, yMin: 0.01, yMax: 0.455, offset: 0.007, thickness: 0.011, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.052, xMax: 0.158, yMin: 0.01, yMax: 0.455, offset: 0.007, thickness: 0.011, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.112, xMax: 0.112, yMin: 0.455, yMax: 0.502, sideSign: -1, offset: 0.007, thickness: 0.016, qx: 0, qy: 1 }),
    makeUvBox(0.054, 0.084, 0.044, 0.168, -0.02, 0.02, 0, 0, 0, 0, 1),
    makeUvBox(0.054, 0.084, 0.044, -0.168, -0.02, 0.02, 0, 0, 0, 0, 1)
  ]))
  // White shirt V-front & dark federal tie cleanly in front
  push('street__wardrobe__16', 'Ff2f4f8', 0xf2f4f8, buildTorsoPatchGeometry({ xMin: -0.056, xMax: 0.056, yMin: 0.25, yMax: 0.472, offset: 0.004, thickness: 0.008, xTopScale: 1.0, xBotScale: 0.35, qx: 1, qy: 1 }))
  push('street__wardrobe__16', 'F161a24', 0x161a24, buildTorsoPatchGeometry({ xMin: -0.016, xMax: 0.016, yMin: 0.14, yMax: 0.455, offset: 0.011, thickness: 0.007, xTopScale: 0.85, xBotScale: 1.15, qx: 1, qy: 1 }))
  // Gold Federal shield badge on left chest + rear gold ID stripe
  push('street__wardrobe__16', 'Ff0c048', 0xf0c048, mergeSimple([
    buildTorsoPatchGeometry({ xMin: 0.068, xMax: 0.114, yMin: 0.30, yMax: 0.358, offset: 0.016, thickness: 0.008, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.072, xMax: 0.072, yMin: 0.315, yMax: 0.358, sideSign: -1, offset: 0.008, thickness: 0.008, qx: 1, qy: 1 })
  ]))

  // Style 5 (mask 32): Street Zip Jacket / Hoodie + Gold Rear Crest + Utility Backpack
  push('street__wardrobe__32', 'Affffff', 0xffffff, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.105, xMax: 0.105, yMin: 0.425, yMax: 0.495, sideSign: -1, offset: 0.008, thickness: 0.036, qx: 0, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.009, xMax: 0.009, yMin: 0.01, yMax: 0.43, offset: 0.008, thickness: 0.006, qx: 1, qy: 1 })
  ]))
  push('street__wardrobe__32', 'Fe8b848', 0xe8b848, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.048, xMax: 0.048, yMin: 0.21, yMax: 0.34, sideSign: -1, offset: 0.008, thickness: 0.007, qx: 1, qy: 1 })
  ]))
  push('street__wardrobe__32', 'Cffffff', 0x3b3e46, makeUvBox(0.188, 0.255, 0.080, 0, 0.205, -0.168, 0.04, 0, 0, 0, 0))

  // Style 6 (mask 64): Overcoat & Draped Winter Scarf (hugging chest curve!)
  push('street__wardrobe__64', 'Bffffff', 0xc99c58, mergeSimple([
    loft(14, [[0.448, 0.132, 0.108, 0.004], [0.494, 0.122, 0.102, 0.004]], { qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.028, xMax: 0.092, yMin: 0.16, yMax: 0.455, offset: 0.010, thickness: 0.012, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: -0.086, xMax: -0.024, yMin: 0.23, yMax: 0.455, offset: 0.010, thickness: 0.012, qx: 1, qy: 1 })
  ]))

  // Style 7 (mask 128): Executive Tailored Suit (curved lapels, white shirt, silk tie, lapel pin!)
  push('street__wardrobe__128', 'Affffff', 0xffffff, mergeSimple([
    buildTorsoPatchGeometry({ xMin: -0.118, xMax: -0.036, yMin: 0.22, yMax: 0.468, offset: 0.007, thickness: 0.011, xTopScale: 1.0, xBotScale: 0.42, xCenter: -0.036, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.036, xMax: 0.118, yMin: 0.22, yMax: 0.468, offset: 0.007, thickness: 0.011, xTopScale: 1.0, xBotScale: 0.42, xCenter: 0.036, qx: 1, qy: 1 }),
    buildTorsoPatchGeometry({ xMin: 0.068, xMax: 0.122, yMin: 0.305, yMax: 0.325, offset: 0.012, thickness: 0.008, qx: 1, qy: 1 })
  ]))
  push('street__wardrobe__128', 'Ff5f4f0', 0xf5f4f0, buildTorsoPatchGeometry({ xMin: -0.058, xMax: 0.058, yMin: 0.23, yMax: 0.472, offset: 0.004, thickness: 0.008, xTopScale: 1.0, xBotScale: 0.32, qx: 1, qy: 1 }))
  push('street__wardrobe__128', 'Bffffff', 0x6b2832, buildTorsoPatchGeometry({ xMin: -0.016, xMax: 0.016, yMin: 0.14, yMax: 0.455, offset: 0.011, thickness: 0.007, xTopScale: 0.85, xBotScale: 1.15, qx: 1, qy: 1 }))
  push('street__wardrobe__128', 'Ff0c048', 0xf0c048, makeUvBox(0.012, 0.012, 0.008, -0.088, 0.370, torsoSurfaceZ(-0.088, 0.370, 1, 0.020), 0, 0, 0, 1, 1))

  _cachedStreetParts = parts
  return parts
}

// ---------- Dedicated High-Detail Tony Stark Human Rig ----------

export function createTonyHumanRig(parentGroup) {
  const tex = getTonyTextures()

  const faceMat = new T.MeshStandardMaterial({
    color: tex ? 0xffffff : 0xdca482,
    map: tex?.faceMap || null,
    bumpMap: tex?.faceBump || null,
    bumpScale: 0.0022,
    roughness: 0.56,
    metalness: 0.02
  })
  const skinMat = new T.MeshStandardMaterial({
    color: 0xdca482,
    roughness: 0.58,
    metalness: 0.02
  })
  const hairMat = new T.MeshStandardMaterial({
    color: 0x1a1412,
    map: tex?.hairMap || null,
    bumpMap: tex?.hairBump || null,
    bumpScale: 0.0032,
    roughness: 0.68,
    metalness: 0.05
  })
  const coatMat = new T.MeshStandardMaterial({
    color: 0x1b222f,
    map: tex?.clothMap || null,
    bumpMap: tex?.clothBump || null,
    bumpScale: 0.0020,
    roughness: 0.72,
    metalness: 0.06
  })
  const upperArmMat = new T.MeshStandardMaterial({
    color: 0x1b222f,
    map: tex?.clothMap || null,
    bumpMap: tex?.clothBump || null,
    bumpScale: 0.0018,
    roughness: 0.74,
    metalness: 0.05
  })
  const forearmMat = new T.MeshStandardMaterial({
    color: 0x1b222f,
    map: tex?.clothMap || null,
    bumpMap: tex?.clothBump || null,
    bumpScale: 0.0018,
    roughness: 0.74,
    metalness: 0.05
  })
  const handMat = new T.MeshStandardMaterial({ color: 0xdca482, roughness: 0.56, metalness: 0.02 })
  const pantsMat = new T.MeshStandardMaterial({
    color: 0x1d2330,
    map: tex?.denimMap || null,
    bumpMap: tex?.denimBump || null,
    bumpScale: 0.0028,
    roughness: 0.84,
    metalness: 0.02
  })
  const shoeMat = new T.MeshStandardMaterial({ color: 0x17181f, roughness: 0.42, metalness: 0.14 })
  const soleMat = new T.MeshStandardMaterial({ color: 0x121316, roughness: 0.88, metalness: 0.04 })
  const shirtMat = new T.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.82, metalness: 0.02 })
  const tieMat = new T.MeshStandardMaterial({ color: 0x111620, roughness: 0.44, metalness: 0.18 })
  const beardMat = new T.MeshStandardMaterial({ color: 0x191310, roughness: 0.84, metalness: 0.02 })
  const shadowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;void main(){float a=1.-smoothstep(.0,.5,length(v-.5));gl_FragColor=vec4(.011,.013,.022,.52*a);}'
  })

  const root = new T.Group()
  root.name = 'Tony · Sculpted Human Rig'
  parentGroup.add(root)

  const makeJoint = (name) => {
    const g = new T.Group()
    g.name = name
    g.matrixAutoUpdate = false
    root.add(g)
    return g
  }

  const mainShadow = new T.Mesh(new T.PlaneGeometry(0.78, 1.12).rotateX(-PI * 0.5), shadowMat)
  mainShadow.position.y = 0.012
  root.add(mainShadow)

  // Torso with curved tailored Executive shirt/lapels/tie strictly hugging TORSO_ROWS!
  const torso = makeJoint('Tony · Torso Mesh')
  const torsoMesh = new T.Mesh(buildTorsoOuterGeometry(true), coatMat)
  torsoMesh.castShadow = true
  torsoMesh.receiveShadow = true
  const neckMesh = new T.Mesh(buildNeckGeometry(true), skinMat)
  neckMesh.castShadow = true

  const execShirtGroup = new T.Group()
  execShirtGroup.name = 'Tony · Executive Shirt & Tie'
  const execShirt = new T.Mesh(
    buildTorsoPatchGeometry({ xMin: -0.056, xMax: 0.056, yMin: 0.22, yMax: 0.458, offset: 0.004, thickness: 0.006, xTopScale: 1.0, xBotScale: 0.34, qx: 1, qy: 1 }),
    shirtMat
  )
  const execTie = new T.Mesh(
    buildTorsoPatchGeometry({ xMin: -0.015, xMax: 0.015, yMin: 0.14, yMax: 0.456, offset: 0.009, thickness: 0.005, xTopScale: 0.85, xBotScale: 1.15, qx: 1, qy: 1 }),
    tieMat
  )
  const execLapelL = new T.Mesh(
    buildTorsoPatchGeometry({ xMin: -0.118, xMax: -0.036, yMin: 0.20, yMax: 0.462, offset: 0.007, thickness: 0.010, xTopScale: 1.0, xBotScale: 0.42, xCenter: -0.036, qx: 1, qy: 1 }),
    coatMat
  )
  const execLapelR = new T.Mesh(
    buildTorsoPatchGeometry({ xMin: 0.036, xMax: 0.118, yMin: 0.20, yMax: 0.462, offset: 0.007, thickness: 0.010, xTopScale: 1.0, xBotScale: 0.42, xCenter: 0.036, qx: 1, qy: 1 }),
    coatMat
  )
  const execCollar = new T.Mesh(new T.TorusGeometry(0.070, 0.011, 6, 16, PI * 1.1), shirtMat)
  execCollar.rotation.x = PI * 0.5
  execCollar.rotation.z = PI * 0.95
  execCollar.position.set(0, 0.472, 0.000)
  const execPocket = new T.Mesh(
    buildTorsoPatchGeometry({ xMin: 0.068, xMax: 0.122, yMin: 0.308, yMax: 0.326, offset: 0.012, thickness: 0.007, qx: 1, qy: 1 }),
    shirtMat
  )
  execShirtGroup.add(execShirt, execTie, execLapelL, execLapelR, execCollar, execPocket)
  torso.add(torsoMesh, neckMesh, execShirtGroup)

  // High-res sculpted head + seamless swept-back RDJ hair dome (ZERO rear crack!)
  const head = makeJoint('Tony · Head Mesh')
  const headMesh = new T.Mesh(buildRealisticHeadGeometry({ segs: 28, sharpJaw: 1.03 }), faceMat)
  headMesh.castShadow = true
  headMesh.receiveShadow = true

  const hairCap = new T.Mesh(buildSeamlessHairCap(1.015, 20), hairMat)
  const quiffCenter = new T.Mesh(makeUvEllipsoid(0.068, 0.036, 0.080, 12, 8, 0.004, 0.118, 0.022, 0.28, -0.08, -0.06, 1, 1), hairMat)
  const quiffLeft = new T.Mesh(makeUvEllipsoid(0.048, 0.030, 0.066, 10, 6, -0.044, 0.109, 0.026, 0.22, 0.22, 0.18, 1, 1), hairMat)
  const quiffRight = new T.Mesh(makeUvEllipsoid(0.048, 0.030, 0.066, 10, 6, 0.046, 0.109, 0.026, 0.22, -0.22, -0.18, 1, 1), hairMat)
  const burnL = new T.Mesh(makeUvEllipsoid(0.007, 0.028, 0.014, 6, 5, -0.084, -0.016, 0.022, 0.12, 0, 0.08, 1, 1), beardMat)
  const burnR = new T.Mesh(makeUvEllipsoid(0.007, 0.028, 0.014, 6, 5, 0.084, -0.016, 0.022, 0.12, 0, -0.08, 1, 1), beardMat)
  head.add(headMesh, hairCap, quiffCenter, quiffLeft, quiffRight, burnL, burnR)

  const thighGeo = buildThighGeometry(true)
  const calfGeo = buildCalfGeometry(true)
  const shoeUpperGeo = buildShoeGeometry('upper', true)
  const shoeSoleGeo = buildShoeGeometry('sole', true)
  const armGeo = buildLimbSleeveGeometry(true)
  const handGeo = buildHumanHandGeometry(true)

  const legs = []
  const arms = []
  for (let i = 0; i < 2; i++) {
    const thigh = makeJoint(`Tony · Thigh ${i}`)
    const tm = new T.Mesh(thighGeo, pantsMat)
    tm.castShadow = true; tm.receiveShadow = true
    thigh.add(tm)

    const calf = makeJoint(`Tony · Calf ${i}`)
    const cm = new T.Mesh(calfGeo, pantsMat)
    cm.castShadow = true; cm.receiveShadow = true
    calf.add(cm)

    const shoe = makeJoint(`Tony · Shoe ${i}`)
    const su = new T.Mesh(shoeUpperGeo, shoeMat)
    const ss = new T.Mesh(shoeSoleGeo, soleMat)
    su.castShadow = true
    shoe.add(su, ss)

    const footShadow = new T.Mesh(new T.PlaneGeometry(0.28, 0.45).rotateX(-PI * 0.5), shadowMat)
    footShadow.position.y = 0.014
    root.add(footShadow)
    legs.push({ thigh, calf, shoe, footShadow })

    const upperArm = makeJoint(`Tony · UpperArm ${i}`)
    const uam = new T.Mesh(armGeo, upperArmMat)
    uam.castShadow = true; uam.receiveShadow = true
    upperArm.add(uam)

    const forearm = makeJoint(`Tony · Forearm ${i}`)
    const fam = new T.Mesh(armGeo, forearmMat)
    fam.castShadow = true; fam.receiveShadow = true
    forearm.add(fam)

    const hand = makeJoint(`Tony · Hand ${i}`)
    const hm = new T.Mesh(handGeo, handMat)
    hm.castShadow = true
    hand.add(hm)
    arms.push({ upperArm, forearm, hand })
  }

  function applyOutfit(o) {
    skinMat.color.setHex(o.skin ?? 0xdca482)
    hairMat.color.setHex(o.hair ?? 0x1a1412)
    beardMat.color.setHex(o.hair ?? 0x1a1412)
    coatMat.color.setHex(o.coat ?? 0x1b222f)
    upperArmMat.color.setHex(o.upperArm ?? o.coat ?? 0x1b222f)
    forearmMat.color.setHex(o.forearm ?? o.coat ?? 0x1b222f)
    const bareForearm = o.forearm === o.skin
    forearmMat.map = bareForearm ? null : (tex?.clothMap || null)
    forearmMat.bumpMap = bareForearm ? null : (tex?.clothBump || null)
    forearmMat.roughness = bareForearm ? 0.56 : 0.74
    forearmMat.needsUpdate = true

    handMat.color.setHex(o.handColor ?? o.skin ?? 0xdca482)
    handMat.roughness = o.handColor ? 0.78 : 0.56
    pantsMat.color.setHex(o.pants ?? 0x1d2330)
    shoeMat.color.setHex(o.shoes ?? 0x17181f)
    tieMat.color.setHex(o.accent ?? 0x111620)
    execShirtGroup.visible = o.id === 'stark_executive' || o.id === 'all_new_outfit'
  }

  return { root, torso, head, legs, arms, mainShadow, applyOutfit }
}

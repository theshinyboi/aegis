import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  buildCalfGeometry,
  buildHumanHandGeometry,
  buildNeckGeometry,
  buildRealisticHeadGeometry,
  buildSeamlessHairCap,
  buildShoeGeometry,
  buildThighGeometry,
  buildTorsoOuterGeometry,
  buildTorsoPatchGeometry,
  loft,
  makeSeededRand,
  makeUvEllipsoid,
  mergeSimple
} from './human-models.js'

const { sin, cos, max, min, abs, sqrt, PI } = Math
const TAU = 2 * PI
const clamp = (x, a, b) => max(a, min(b, x))

function batchStaticMeshes(meshes, mat) {
  const parts = []
  for (const m of meshes) {
    m.updateMatrix()
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    g.applyMatrix4(m.matrix)
    if (!g.attributes.normal) g.computeVertexNormals()
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    }
    parts.push(g)
  }
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  if (!merged) return null
  merged.computeBoundingSphere()
  return new T.Mesh(merged, mat)
}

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

let _mechanicTextures = null

function paintMechanicFace(ctx, bctx, S) {
  const rand = makeSeededRand(201305)
  ctx.fillStyle = '#d79c7b'
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)

  // Fine natural skin grain + subtle pores
  for (let i = 0; i < S * 7; i++) {
    const px = rand() * S
    const py = rand() * S
    const a = 0.015 + rand() * 0.025
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,244,232,${a})` : `rgba(88,48,34,${a})`
    ctx.fillRect(px, py, 2, 2)
    bctx.fillStyle = rand() > 0.5 ? 'rgba(140,140,140,0.16)' : 'rgba(116,116,116,0.16)'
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

  // Sculpted planes & intense RDJ Mechanic brow/cheekbone shadows
  drawShade(cx, vy(0.068), S * 0.105, S * 0.060, 'rgba(255,240,226,0.18)')
  drawShade(cx - S * 0.125, vy(0.044), S * 0.065, S * 0.088, 'rgba(42,22,16,0.16)')
  drawShade(cx + S * 0.125, vy(0.044), S * 0.065, S * 0.088, 'rgba(42,22,16,0.16)')
  drawShade(cx - S * 0.105, vy(-0.042), S * 0.066, S * 0.088, 'rgba(42,22,18,0.20)')
  drawShade(cx + S * 0.105, vy(-0.042), S * 0.066, S * 0.088, 'rgba(42,22,18,0.20)')
  drawShade(cx, vy(-0.108), S * 0.125, S * 0.050, 'rgba(28,15,12,0.28)')
  drawShade(cx - S * 0.082, vy(-0.008), S * 0.048, S * 0.036, 'rgba(176,94,72,0.20)')
  drawShade(cx + S * 0.082, vy(-0.008), S * 0.048, S * 0.036, 'rgba(176,94,72,0.20)')

  // Subtle brow furrow & forehead lines matching focused expression
  ctx.strokeStyle = 'rgba(72,38,24,0.24)'
  ctx.lineWidth = max(1.4, S * 0.0028)
  for (const offset of [0.055, 0.067]) {
    ctx.beginPath()
    ctx.moveTo(cx - S * 0.052, vy(offset))
    ctx.quadraticCurveTo(cx, vy(offset + 0.004), cx + S * 0.052, vy(offset))
    ctx.stroke()
  }
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + s * S * 0.011, vy(0.031))
    ctx.quadraticCurveTo(cx + s * S * 0.014, vy(0.042), cx + s * S * 0.008, vy(0.048))
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx + s * S * 0.030, vy(-0.025))
    ctx.quadraticCurveTo(cx + s * S * 0.050, vy(-0.048), cx + s * S * 0.048, vy(-0.072))
    ctx.stroke()
  }

  // Nose bridge highlight, contours & alar nostrils
  drawShade(cx, vy(0.001), S * 0.013, S * 0.054, 'rgba(255,244,234,0.28)')
  drawShade(cx - S * 0.022, vy(-0.010), S * 0.016, S * 0.048, 'rgba(42,20,16,0.22)')
  drawShade(cx + S * 0.022, vy(-0.010), S * 0.016, S * 0.048, 'rgba(42,20,16,0.22)')
  drawShade(cx, vy(-0.033), S * 0.023, S * 0.013, 'rgba(42,18,14,0.34)')
  for (const s of [-1, 1]) {
    ctx.fillStyle = 'rgba(28,12,10,0.72)'
    ctx.beginPath()
    ctx.ellipse(cx + s * S * 0.017, vy(-0.031), S * 0.0085, S * 0.0052, s * 0.22, 0, TAU)
    ctx.fill()
  }

  // Open expressive dark warm-brown eyes + upper lid crease + under-eye realism
  for (const s of [-1, 1]) {
    const ex = ux(s * 0.36)
    const ey = vy(0.013)
    drawShade(ex, ey, S * 0.048, S * 0.036, 'rgba(48,24,18,0.26)')
    drawShade(ex, ey + S * 0.030, S * 0.032, S * 0.010, 'rgba(92,54,46,0.18)')

    ctx.strokeStyle = 'rgba(54,28,20,0.44)'
    ctx.lineWidth = max(1.3, S * 0.0025)
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.032, ey - S * 0.022)
    ctx.quadraticCurveTo(ex, ey - S * 0.042, ex + S * 0.032, ey - S * 0.020)
    ctx.stroke()

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.035, ey + S * 0.002)
    ctx.quadraticCurveTo(ex, ey - S * 0.040, ex + S * 0.035, ey + S * 0.002)
    ctx.quadraticCurveTo(ex, ey + S * 0.034, ex - S * 0.035, ey + S * 0.002)
    ctx.closePath()
    ctx.fillStyle = '#f2ede6'
    ctx.fill()
    ctx.clip()

    ctx.fillStyle = 'rgba(185,105,95,0.46)'
    ctx.beginPath()
    ctx.arc(ex - s * S * 0.030, ey + S * 0.002, S * 0.007, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(28,18,18,0.14)'
    ctx.fillRect(ex - S * 0.037, ey - S * 0.042, S * 0.074, S * 0.014)

    const ir = S * 0.020
    ctx.fillStyle = '#18100c'
    ctx.beginPath()
    ctx.arc(ex, ey, ir, 0, TAU)
    ctx.fill()
    const ig = ctx.createRadialGradient(ex, ey + S * 0.002, ir * 0.2, ex, ey, ir * 0.90)
    ig.addColorStop(0, '#855331')
    ig.addColorStop(0.62, '#472814')
    ig.addColorStop(1, '#120b08')
    ctx.fillStyle = ig
    ctx.beginPath()
    ctx.arc(ex, ey, ir * 0.88, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#080606'
    ctx.beginPath()
    ctx.arc(ex, ey, ir * 0.44, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.96)'
    ctx.beginPath()
    ctx.arc(ex + S * 0.006, ey - S * 0.006, ir * 0.26, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.arc(ex - S * 0.005, ey + S * 0.005, ir * 0.13, 0, TAU)
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = '#16100d'
    ctx.lineWidth = max(2.2, S * 0.0052)
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.035, ey + S * 0.002)
    ctx.quadraticCurveTo(ex, ey - S * 0.040, ex + S * 0.035, ey + S * 0.002)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(46,30,24,0.38)'
    ctx.lineWidth = max(1.0, S * 0.0022)
    ctx.beginPath()
    ctx.moveTo(ex - S * 0.031, ey + S * 0.004)
    ctx.quadraticCurveTo(ex, ey + S * 0.033, ex + S * 0.031, ey + S * 0.004)
    ctx.stroke()

    // Expressive dark espresso eyebrows slightly pinched inward, fuller natural density
    const bx = ex
    const by = vy(0.035)
    ctx.strokeStyle = '#1b120e'
    bctx.strokeStyle = 'rgba(190,190,190,0.56)'
    ctx.lineCap = 'round'
    for (let h = 0; h < 34; h++) {
      const t = h / 33
      const hx = bx + s * (-S * 0.031 + t * S * 0.072)
      const hy = by - sin(t * PI) * S * 0.0085 + (1 - t) * S * 0.0055
      ctx.lineWidth = max(2.2, (3.2 + (1 - t) * 2.4) * (S / 512))
      ctx.beginPath()
      ctx.moveTo(hx, hy + S * 0.005)
      ctx.lineTo(hx + s * S * 0.009, hy - S * 0.0065)
      ctx.stroke()
      bctx.lineWidth = ctx.lineWidth
      bctx.beginPath()
      bctx.moveTo(hx, hy + S * 0.005)
      bctx.lineTo(hx + s * S * 0.009, hy - S * 0.0065)
      bctx.stroke()
    }
  }

  // Slightly parted natural lips matching reference expression
  const my = vy(-0.058)
  ctx.fillStyle = '#9c5d54'
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.043, my)
  ctx.quadraticCurveTo(cx - S * 0.016, my - S * 0.014, cx, my - S * 0.008)
  ctx.quadraticCurveTo(cx + S * 0.016, my - S * 0.014, cx + S * 0.043, my)
  ctx.quadraticCurveTo(cx, my + S * 0.020, cx - S * 0.043, my)
  ctx.fill()
  // Soft inner lip parting shadow
  ctx.fillStyle = 'rgba(42,16,14,0.40)'
  ctx.beginPath()
  ctx.ellipse(cx, my + S * 0.001, S * 0.020, S * 0.0038, 0, 0, TAU)
  ctx.fill()
  drawShade(cx, my + S * 0.009, S * 0.022, S * 0.006, 'rgba(255,222,212,0.24)')
  ctx.strokeStyle = 'rgba(54,22,18,0.38)'
  ctx.lineWidth = max(1.2, S * 0.0026)
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.043, my)
  ctx.quadraticCurveTo(cx, my + S * 0.002, cx + S * 0.043, my)
  ctx.stroke()

  // Subtle jaw stubble shadow (keeps cheeks clean like the IM3 reference)
  const jawGrad = ctx.createRadialGradient(cx, vy(-0.088), S * 0.015, cx, vy(-0.088), S * 0.135)
  jawGrad.addColorStop(0, 'rgba(28,20,16,0.22)')
  jawGrad.addColorStop(0.65, 'rgba(28,20,16,0.10)')
  jawGrad.addColorStop(1, 'rgba(28,20,16,0)')
  ctx.fillStyle = jawGrad
  ctx.beginPath()
  ctx.ellipse(cx, vy(-0.088), S * 0.135, S * 0.088, 0, 0, TAU)
  ctx.fill()

  // Signature RDJ IM3 Mechanic goatee built from soft feathered strokes + hair grain (less outliney)
  const strokeBeard = (fn, w, col) => {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.beginPath()
    fn()
    ctx.stroke()
    ctx.restore()
  }
  const drawMustache = () => {
    ctx.moveTo(cx - S * 0.045, vy(-0.056))
    ctx.quadraticCurveTo(cx - S * 0.018, vy(-0.042), cx, vy(-0.045))
    ctx.quadraticCurveTo(cx + S * 0.018, vy(-0.042), cx + S * 0.045, vy(-0.056))
  }
  const drawChinCurve = () => {
    ctx.moveTo(cx - S * 0.044, vy(-0.060))
    ctx.quadraticCurveTo(cx - S * 0.036, vy(-0.095), cx, vy(-0.097))
    ctx.quadraticCurveTo(cx + S * 0.036, vy(-0.095), cx + S * 0.044, vy(-0.060))
  }
  const drawChinCenter = () => {
    ctx.moveTo(cx - S * 0.026, vy(-0.095))
    ctx.quadraticCurveTo(cx, vy(-0.099), cx + S * 0.026, vy(-0.095))
  }
  const drawSoul = () => {
    ctx.moveTo(cx, vy(-0.069))
    ctx.lineTo(cx, vy(-0.082))
  }
  // Soft skin-underlay stubble halo
  strokeBeard(drawMustache, S * 0.017, 'rgba(30,20,16,0.18)')
  strokeBeard(drawChinCurve, S * 0.017, 'rgba(30,20,16,0.16)')
  strokeBeard(drawChinCenter, S * 0.021, 'rgba(30,20,16,0.20)')
  strokeBeard(drawSoul, S * 0.016, 'rgba(30,20,16,0.18)')
  // Mid beard body
  strokeBeard(drawMustache, S * 0.0085, 'rgba(24,16,12,0.42)')
  strokeBeard(drawChinCurve, S * 0.0072, 'rgba(24,16,12,0.34)')
  strokeBeard(drawChinCenter, S * 0.011, 'rgba(24,16,12,0.40)')
  strokeBeard(drawSoul, S * 0.0095, 'rgba(24,16,12,0.38)')

  for (let i = 0; i < 680; i++) {
    const a = (rand() - 0.5) * 0.92
    const y = i < 300 ? (-0.050 + rand() * 0.011) : (-0.102 + rand() * 0.016)
    if (i < 300 && abs(a) > 0.30) continue
    ctx.fillStyle = `rgba(22,16,12,${0.16 + rand() * 0.22})`
    ctx.fillRect(ux(a), vy(y), max(1, S * 0.0014), max(1.6, S * 0.0034))
  }
  for (let i = 0; i < 240; i++) {
    const t = rand()
    const ang = PI * (0.14 + t * 0.72)
    const rx = cx + cos(ang) * S * 0.043 + (rand() - 0.5) * S * 0.008
    const ry = vy(-0.060) + sin(ang) * S * 0.072 + (rand() - 0.5) * S * 0.008
    ctx.fillStyle = `rgba(22,15,12,${0.15 + rand() * 0.20})`
    ctx.fillRect(rx, ry, max(1, S * 0.0015), max(1.5, S * 0.003))
  }
}

function paintThermalKnit(ctx, bctx, S) {
  const rand = makeSeededRand(44001)
  // Soft washed charcoal cotton base matching the Hot Toys IM3 Mechanic thermal
  ctx.fillStyle = '#252323'
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)

  // Very fine micro-waffle thermal weave written via ImageData (identical look, ~20x faster)
  const cell = 3
  const cImg = ctx.getImageData(0, 0, S, S)
  const bImg = bctx.getImageData(0, 0, S, S)
  const cd = cImg.data, bd = bImg.data
  const blendPx = (data, x, y, r, g, b, a) => {
    if (x >= S || y >= S || a <= 0) return
    const o = (y * S + x) * 4
    const ia = 1 - a
    data[o] = data[o] * ia + r * a
    data[o + 1] = data[o + 1] * ia + g * a
    data[o + 2] = data[o + 2] * ia + b * a
  }
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const jitter = (rand() - 0.5) * 0.03
      blendPx(cd, x, y, 12, 11, 12, 0.13 + jitter)
      blendPx(cd, x + 1, y + 1, 62, 59, 57, 0.08 + jitter)
      blendPx(bd, x, y, 104, 104, 104, 0.34)
      for (let dy = 1; dy <= 2; dy++) {
        for (let dx = 1; dx <= 2; dx++) blendPx(bd, x + dx, y + dy, 154, 154, 154, 0.28)
      }
    }
  }
  ctx.putImageData(cImg, 0, 0)
  bctx.putImageData(bImg, 0, 0)
  // Soft cotton heather slub fibers across weave
  for (let i = 0; i < 4200; i++) {
    const px = rand() * S
    const py = rand() * S
    const light = rand() > 0.48
    ctx.fillStyle = light ? 'rgba(92,88,84,0.08)' : 'rgba(8,7,8,0.10)'
    ctx.fillRect(px, py, 1 + rand() * 4, 1)
  }
  // Subtle washed vintage shading
  const wash = ctx.createLinearGradient(0, 0, 0, S)
  wash.addColorStop(0, 'rgba(68,62,59,0.14)')
  wash.addColorStop(0.45, 'rgba(26,24,24,0.04)')
  wash.addColorStop(1, 'rgba(8,7,8,0.22)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, S, S)
}

// Faithful 512×512 procedural distressed ochre gas-mask / biohazard aviator helmet print.
// Positioned slightly toward viewer's left (-X on canvas) & tilted slightly so the glowing
// sternum Arc Reactor shines right through the helmet's viewer-right goggle eye lens.
function paintGasMaskChestGraphic(ctx, S) {
  const rand = makeSeededRand(88130)
  ctx.clearRect(0, 0, S, S)

  ctx.save()
  // Shift helmet center left so rotated right goggle lens aligns dead center behind sternum (0.50, 0.318)
  const cx = S * 0.445
  const cy = S * 0.50
  ctx.translate(cx, cy)
  ctx.rotate(-0.06)
  ctx.translate(-cx, -cy)

  const topY = S * 0.11

  // Distressed vintage gold-ochre helmet silhouette
  const grad = ctx.createLinearGradient(0, topY, 0, S * 0.89)
  grad.addColorStop(0, '#c29f58')
  grad.addColorStop(0.48, '#a08142')
  grad.addColorStop(1, '#6f572a')

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(cx, topY)
  ctx.bezierCurveTo(cx + S * 0.27, topY + S * 0.02, cx + S * 0.33, S * 0.33, cx + S * 0.30, S * 0.54)
  ctx.bezierCurveTo(cx + S * 0.26, S * 0.70, cx + S * 0.13, S * 0.83, cx - S * 0.03, S * 0.89)
  ctx.bezierCurveTo(cx - S * 0.17, S * 0.82, cx - S * 0.27, S * 0.67, cx - S * 0.30, S * 0.51)
  ctx.bezierCurveTo(cx - S * 0.32, S * 0.29, cx - S * 0.23, topY + S * 0.03, cx, topY)
  ctx.closePath()
  ctx.fill()

  // Clip weathered shading & internal gas-mask cutouts strictly inside helmet silhouette
  ctx.save()
  ctx.clip()

  // Side shading / dark ink screenprint vignette
  const sideGrad = ctx.createLinearGradient(cx - S * 0.32, 0, cx + S * 0.32, 0)
  sideGrad.addColorStop(0, 'rgba(18,14,12,0.56)')
  sideGrad.addColorStop(0.24, 'rgba(18,14,12,0.10)')
  sideGrad.addColorStop(0.76, 'rgba(18,14,12,0.12)')
  sideGrad.addColorStop(1, 'rgba(18,14,12,0.58)')
  ctx.fillStyle = sideGrad
  ctx.fillRect(0, 0, S, S)

  // Center crown ridge & upper forehead visor straps
  ctx.strokeStyle = '#181513'
  ctx.lineWidth = S * 0.013
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.01, topY)
  ctx.quadraticCurveTo(cx + S * 0.02, S * 0.26, cx + S * 0.005, S * 0.44)
  ctx.stroke()

  ctx.strokeStyle = '#1b1715'
  ctx.lineWidth = S * 0.016
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.30, S * 0.27)
  ctx.quadraticCurveTo(cx, S * 0.22, cx + S * 0.31, S * 0.29)
  ctx.stroke()

  // Biohazard-inspired emblem badge on top brow
  const ex = cx - S * 0.02, ey = S * 0.19, er = S * 0.029
  ctx.strokeStyle = '#181514'
  ctx.lineWidth = S * 0.0085
  ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.stroke()
  for (let k = 0; k < 3; k++) {
    const a = k * TAU / 3 - PI * 0.5
    ctx.beginPath()
    ctx.arc(ex + cos(a) * er * 0.46, ey + sin(a) * er * 0.46, er * 0.36, 0, TAU)
    ctx.stroke()
  }

  // Dark goggle frames / visor openings (viewer-right goggle aligns behind sternum Arc Reactor)
  ctx.fillStyle = '#141211'
  ctx.beginPath()
  ctx.ellipse(cx - S * 0.125, S * 0.385, S * 0.088, S * 0.078, -0.20, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx + S * 0.065, S * 0.322, S * 0.108, S * 0.094, 0.14, 0, TAU)
  ctx.fill()
  // Bright ochre specular rim around goggles
  ctx.strokeStyle = '#cbb06e'
  ctx.lineWidth = S * 0.008
  ctx.beginPath()
  ctx.ellipse(cx - S * 0.125, S * 0.385, S * 0.096, S * 0.086, -0.20, PI * 0.7, PI * 1.8)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(cx + S * 0.065, S * 0.322, S * 0.116, S * 0.102, 0.14, -PI * 0.4, PI * 0.7)
  ctx.stroke()

  // Lower helmet respirator mask curves & cheekbones
  ctx.strokeStyle = '#161312'
  ctx.lineWidth = S * 0.018
  ctx.beginPath()
  ctx.moveTo(cx - S * 0.30, S * 0.34)
  ctx.quadraticCurveTo(cx - S * 0.15, S * 0.56, cx - S * 0.04, S * 0.88)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx + S * 0.31, S * 0.38)
  ctx.quadraticCurveTo(cx + S * 0.19, S * 0.62, cx + S * 0.04, S * 0.84)
  ctx.stroke()

  // Ear-side circular vent ring on right temple
  ctx.fillStyle = '#1a1614'
  ctx.beginPath()
  ctx.ellipse(cx + S * 0.255, S * 0.48, S * 0.038, S * 0.056, 0.25, 0, TAU)
  ctx.fill()

  // Twin circular black respirator filter canisters at lower jaw
  ctx.fillStyle = '#141211'
  ctx.beginPath()
  ctx.ellipse(cx - S * 0.045, S * 0.61, S * 0.098, S * 0.112, -0.15, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx + S * 0.175, S * 0.585, S * 0.080, S * 0.096, 0.16, 0, TAU)
  ctx.fill()

  // Ribbed ochre louver detail across main filter canister
  ctx.strokeStyle = '#6b5732'
  ctx.lineWidth = S * 0.0075
  for (let r = -2; r <= 2; r++) {
    ctx.beginPath()
    ctx.arc(cx - S * 0.045, S * 0.61, S * (0.040 + abs(r) * 0.014), -0.5, 1.55)
    ctx.stroke()
  }

  // Side intake tubing strokes on jaw
  ctx.strokeStyle = '#141211'
  ctx.lineWidth = S * 0.012
  for (let k = 0; k < 4; k++) {
    const yy = S * (0.58 + k * 0.052)
    ctx.beginPath()
    ctx.moveTo(cx - S * 0.27, yy)
    ctx.quadraticCurveTo(cx - S * 0.20, yy + S * 0.025, cx - S * 0.14, yy + S * 0.01)
    ctx.stroke()
  }

  // Heavy screenprint ink distress cracks & dark slashes
  ctx.fillStyle = '#191614'
  for (let i = 0; i < 18; i++) {
    const sx = cx - S * 0.28 + rand() * S * 0.56
    const sy = S * 0.12 + rand() * S * 0.72
    ctx.fillRect(sx, sy, 1.5 + rand() * 5, 8 + rand() * 34)
  }
  // Subtle dark grit speckles inside yellow ink
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = `rgba(20,17,15,${0.20 + rand() * 0.35})`
    ctx.fillRect(cx - S * 0.32 + rand() * S * 0.64, topY + rand() * S * 0.78, 1 + rand() * 2.5, 1 + rand() * 3.5)
  }
  ctx.restore() // end clip
  ctx.restore() // end rotate

  // Knock out weathered transparent distressing speckles so waffle thermal shows through!
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 2400; i++) {
    const rx = rand() * S
    const ry = rand() * S
    const biasBottom = ry > S * 0.62 ? 0.85 : 0.32
    if (rand() > biasBottom) continue
    ctx.fillStyle = `rgba(0,0,0,${0.28 + rand() * 0.55})`
    ctx.fillRect(rx, ry, 1 + rand() * 2.8, 1.5 + rand() * 6.5)
  }
  // Ensure clean transparent outer border so alpha-tested patch never shows a seam edge
  ctx.clearRect(0, 0, S, 4)
  ctx.clearRect(0, S - 4, S, 4)
  ctx.clearRect(0, 0, 4, S)
  ctx.clearRect(S - 4, 0, 4, S)
  ctx.restore()
}

function paintHairStrandMap(ctx, bctx, S) {
  const rand = makeSeededRand(99231)
  ctx.fillStyle = '#c8bab0'
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 780; i++) {
    const x = rand() * S
    const w = 1 + rand() * 2.0
    const bright = rand() > 0.45
    ctx.fillStyle = bright ? 'rgba(255,244,234,0.16)' : 'rgba(20,14,12,0.28)'
    ctx.fillRect(x, 0, w, S)
    bctx.fillStyle = bright ? 'rgba(176,176,176,0.34)' : 'rgba(82,82,82,0.34)'
    bctx.fillRect(x, 0, w, S)
  }
}

function paintDarkDenim(ctx, bctx, S) {
  const rand = makeSeededRand(71234)
  ctx.fillStyle = '#1b1c20'
  ctx.fillRect(0, 0, S, S)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, S, S)
  // Subtle micro-denim grain without loud diagonal corduroy stripes
  for (let i = 0; i < 3600; i++) {
    const px = rand() * S
    const py = rand() * S
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.024)' : 'rgba(0,0,0,0.055)'
    ctx.fillRect(px, py, 1.5, 2.5)
    bctx.fillStyle = rand() > 0.5 ? 'rgba(146,146,146,0.18)' : 'rgba(110,110,110,0.18)'
    bctx.fillRect(px, py, 1.5, 2)
  }
  const fade = ctx.createLinearGradient(0, 0, 0, S)
  fade.addColorStop(0, 'rgba(46,48,54,0.14)')
  fade.addColorStop(0.55, 'rgba(20,21,24,0.02)')
  fade.addColorStop(1, 'rgba(8,9,11,0.16)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, S, S)
}

function paintArcGlow(ctx, S) {
  ctx.clearRect(0, 0, S, S)
  const c = S * 0.5
  const g = ctx.createRadialGradient(c, c, S * 0.06, c, c, c)
  g.addColorStop(0.0, 'rgba(180,248,255,0.95)')
  g.addColorStop(0.28, 'rgba(72,210,255,0.62)')
  g.addColorStop(0.55, 'rgba(28,155,245,0.24)')
  g.addColorStop(0.82, 'rgba(14,96,195,0.06)')
  g.addColorStop(1.0, 'rgba(0,60,150,0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
}

function getMechanicTextures() {
  if (_mechanicTextures) return _mechanicTextures
  const facePair = createCanvasPair(1024)
  const thermalPair = createCanvasPair(512)
  const hairPair = createCanvasPair(256)
  const denimPair = createCanvasPair(256)
  if (!facePair || !thermalPair || !hairPair || !denimPair) return null

  const decalCanvas = document.createElement('canvas')
  decalCanvas.width = decalCanvas.height = 512
  paintGasMaskChestGraphic(decalCanvas.getContext('2d'), 512)

  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 128
  paintArcGlow(glowCanvas.getContext('2d'), 128)

  paintMechanicFace(facePair.ctx, facePair.bctx, 1024)
  paintThermalKnit(thermalPair.ctx, thermalPair.bctx, 512)
  paintHairStrandMap(hairPair.ctx, hairPair.bctx, 256)
  paintDarkDenim(denimPair.ctx, denimPair.bctx, 256)

  _mechanicTextures = {
    faceMap: finalizeTex(facePair.cMap, true, false),
    faceBump: finalizeTex(facePair.cBump, false, false),
    thermalMap: finalizeTex(thermalPair.cMap, true, true),
    thermalBump: finalizeTex(thermalPair.cBump, false, true),
    decalMap: finalizeTex(decalCanvas, true, false),
    arcGlowMap: finalizeTex(glowCanvas, true, false),
    hairMap: finalizeTex(hairPair.cMap, true, true),
    hairBump: finalizeTex(hairPair.cBump, false, true),
    denimMap: finalizeTex(denimPair.cMap, true, true),
    denimBump: finalizeTex(denimPair.cBump, false, true)
  }
  return _mechanicTextures
}

function buildMechanicArcReactor(tex) {
  const arc = new T.Group()
  arc.name = 'Tony · Mechanic Arc Reactor'

  const bezelMat = new T.MeshStandardMaterial({ color: 0x354252, metalness: 0.9, roughness: 0.22 })
  const spokeMat = new T.MeshStandardMaterial({ color: 0x162436, metalness: 0.85, roughness: 0.26 })
  const coreMat = new T.MeshBasicMaterial({ color: 0x6ae6ff })
  const innerMat = new T.MeshBasicMaterial({ color: 0xf0fcff })

  // Soft radial-falloff additive glow halo (no hard circle edge!)
  const glowMat = new T.MeshBasicMaterial({
    color: 0x72dcff,
    map: tex?.arcGlowMap || null,
    transparent: true,
    opacity: tex?.arcGlowMap ? 0.90 : 0.24,
    blending: T.AdditiveBlending,
    depthWrite: false
  })
  const glowDisc = new T.Mesh(new T.PlaneGeometry(0.165, 0.165), glowMat)
  glowDisc.position.set(0, 0, 0.0015)
  arc.add(glowDisc)

  const bezel = new T.Mesh(new T.CylinderGeometry(0.041, 0.044, 0.006, 24), bezelMat)
  bezel.rotation.x = PI * 0.5
  bezel.position.set(0, 0, 0.002)

  const core = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.007, 24), coreMat)
  core.rotation.x = PI * 0.5
  core.position.set(0, 0, 0.0025)

  const centerRing = new T.Mesh(new T.TorusGeometry(0.017, 0.0036, 8, 24), innerMat)
  centerRing.position.set(0, 0, 0.0065)

  const outerCoilRing = new T.Mesh(new T.TorusGeometry(0.031, 0.0028, 6, 24), bezelMat)
  outerCoilRing.position.set(0, 0, 0.0062)

  const bezelBatch = batchStaticMeshes([bezel, outerCoilRing], bezelMat)
  if (bezelBatch) {
    bezel.geometry.dispose(); outerCoilRing.geometry.dispose()
    arc.add(bezelBatch, core, centerRing)
  } else {
    arc.add(bezel, outerCoilRing, core, centerRing)
  }

  // 10 radial metallic segment dividers matching the IM3 Arc Reactor geometry
  const spokes = []
  const spokeGeo = new T.BoxGeometry(0.0040, 0.016, 0.003)
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * TAU
    const spoke = new T.Mesh(spokeGeo, spokeMat)
    spoke.position.set(cos(ang) * 0.025, sin(ang) * 0.025, 0.0062)
    spoke.rotation.z = ang + PI * 0.5
    spokes.push(spoke)
  }
  const spokeBatch = batchStaticMeshes(spokes, spokeMat)
  if (spokeBatch) {
    spokeGeo.dispose()
    arc.add(spokeBatch)
  } else {
    arc.add(...spokes)
  }

  // Flush against center sternum right ahead of gasMaskPatch over viewer-right goggle lens
  arc.position.set(0.0, 0.336, 0.1435)
  return arc
}

function buildMechanicUpperSleeveGeometry() {
  // Smoothly tapered deltoid cap that blends into the torso shoulder slope without boxy pads
  return loft(14, [
    [-0.148, 0.050, 0.052, 0.000],
    [-0.088, 0.054, 0.056, 0.001],
    [-0.015, 0.058, 0.060, 0.002],
    [0.058,  0.060, 0.062, 0.001],
    [0.118,  0.057, 0.059, 0.000],
    [0.156,  0.047, 0.049, -0.001],
    [0.178,  0.030, 0.032, -0.001]
  ], {
    qx: 0,
    qy: 1,
    power: 0.94,
    shadeFn: (j) => (j === 0 ? 0.86 : j >= 5 ? 0.94 : 1.0)
  })
}

function buildPushedUpForearmGeometry() {
  // Upper forearm wears bunched 3/4 thermal sleeve folds (built separately),
  // lower forearm is bare tanned muscular skin running from y=+0.085 down to wrist y=-0.148
  return loft(14, [
    [-0.148, 0.035, 0.038, 0.000],
    [-0.085, 0.044, 0.046, 0.000],
    [-0.008, 0.052, 0.054, 0.000],
    [0.085,  0.057, 0.059, 0.000],
    [0.148,  0.054, 0.055, 0.000]
  ], { qx: 1, qy: 1, shadeFn: (j) => (j === 0 ? 0.90 : 1.0) })
}

function buildGatheredSleeveCuffGeometry() {
  // Softly bunched asymmetric 3/4 pushed-up sleeve folds leaving bare tanned forearms exposed
  const folds = [
    loft(14, [
      [0.058, 0.060, 0.061, 0.000],
      [0.078, 0.063, 0.064, 0.001],
      [0.095, 0.059, 0.060, -0.001]
    ], {
      qx: 0, qy: 1,
      modify: (x, y, z, s, c) => [x, y + 0.004 * s, z]
    }),
    loft(14, [
      [0.092, 0.060, 0.062, -0.001],
      [0.118, 0.064, 0.065, 0.001],
      [0.140, 0.059, 0.061, 0.000]
    ], {
      qx: 0, qy: 1,
      modify: (x, y, z, s, c) => [x, y - 0.003 * c, z]
    }),
    loft(14, [
      [0.136, 0.060, 0.061, 0.000],
      [0.160, 0.063, 0.064, -0.001],
      [0.180, 0.057, 0.059, 0.000]
    ], { qx: 0, qy: 1 })
  ]
  return mergeSimple(folds)
}

function buildWristCuff(sideSign) {
  const cuff = new T.Group()
  cuff.name = `Tony · Mechanic Wrist Cuff ${sideSign > 0 ? 'R' : 'L'}`
  const gunmetalMat = new T.MeshStandardMaterial({ color: 0x262a32, metalness: 0.88, roughness: 0.24 })
  const silverMat = new T.MeshStandardMaterial({ color: 0xc2cbd4, metalness: 0.92, roughness: 0.18 })

  const band = new T.Mesh(new T.TorusGeometry(0.039, 0.0046, 8, 18), gunmetalMat)
  band.rotation.x = PI * 0.5
  band.scale.set(0.99, 1.05, 1)
  band.position.set(0, -0.114, 0)

  const trim = new T.Mesh(new T.TorusGeometry(0.0395, 0.0024, 6, 18), silverMat)
  trim.rotation.x = PI * 0.5
  trim.scale.set(0.99, 1.05, 1)
  trim.position.set(0, -0.108, 0)

  const clasp = new T.Mesh(new T.BoxGeometry(0.013, 0.015, 0.009), silverMat)
  clasp.position.set(sideSign * 0.038, -0.111, 0.010)

  const silverBatch = batchStaticMeshes([trim, clasp], silverMat)
  trim.geometry.dispose(); clasp.geometry.dispose()
  if (silverBatch) cuff.add(band, silverBatch)
  else cuff.add(band, trim, clasp)
  return cuff
}

/**
 * Dedicated sculpted Tony Stark "IM3 · Mechanic Thermal" model inspired by the
 * attached Hot Toys reference: washed charcoal waffle-knit crewneck with distressed
 * ochre gas-mask graphic, glowing 10-segment circular Arc Reactor shining through,
 * pushed-up 3/4 sleeves with gathered fabric folds, bare tanned muscular forearms,
 * twin low-profile gunmetal wrist cuffs, voluminous combed-back espresso hair,
 * 1024px RDJ Mechanic face texture, dark charcoal denim & matte workshop boots.
 */
export function createTonyMechanicModel(parentGroup) {
  const tex = getMechanicTextures()

  const faceMat = new T.MeshStandardMaterial({
    color: tex ? 0xffffff : 0xd79c7b,
    map: tex?.faceMap || null,
    bumpMap: tex?.faceBump || null,
    bumpScale: 0.0022,
    roughness: 0.55,
    metalness: 0.02
  })
  const skinMat = new T.MeshStandardMaterial({
    color: 0xcf9574,
    roughness: 0.54,
    metalness: 0.02
  })
  const hairMat = new T.MeshStandardMaterial({
    color: 0x211712,
    map: tex?.hairMap || null,
    bumpMap: tex?.hairBump || null,
    bumpScale: 0.0028,
    roughness: 0.80,
    metalness: 0.03
  })
  const thermalMat = new T.MeshStandardMaterial({
    color: tex ? 0xffffff : 0x252323,
    map: tex?.thermalMap || null,
    bumpMap: tex?.thermalBump || null,
    bumpScale: 0.0026,
    roughness: 0.92,
    metalness: 0.02
  })
  const collarMat = new T.MeshStandardMaterial({
    color: 0x1d1b1b,
    roughness: 0.92,
    metalness: 0.02
  })
  const decalMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: tex?.decalMap || null,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.90,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  const denimMat = new T.MeshStandardMaterial({
    color: tex ? 0xffffff : 0x1d1e22,
    map: tex?.denimMap || null,
    bumpMap: tex?.denimBump || null,
    bumpScale: 0.0028,
    roughness: 0.86,
    metalness: 0.03
  })
  const shoeMat = new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.48, metalness: 0.12 })
  const soleMat = new T.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.90, metalness: 0.04 })
  const burnMat = new T.MeshStandardMaterial({ color: 0x1d1512, roughness: 0.82, metalness: 0.02 })
  const shadowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;void main(){float a=1.-smoothstep(.0,.5,length(v-.5));gl_FragColor=vec4(.011,.013,.022,.52*a);}'
  })

  const root = new T.Group()
  root.name = 'Tony · IM3 Mechanic Model'
  root.visible = false
  parentGroup.add(root)

  const makeJoint = (name) => {
    const g = new T.Group()
    g.name = name
    g.matrixAutoUpdate = false
    root.add(g)
    return g
  }

  const mainShadow = new T.Mesh(new T.PlaneGeometry(0.78, 1.12).rotateX(-PI * 0.5), shadowMat)
  mainShadow.matrixAutoUpdate = false
  mainShadow.position.y = 0.012
  root.add(mainShadow)

  // Athletic thermal crewneck torso + distressed gas-mask print + glowing segmented Arc Reactor
  const torso = makeJoint('Tony Mechanic · Torso')
  const torsoMesh = new T.Mesh(buildTorsoOuterGeometry(true), thermalMat)
  torsoMesh.castShadow = true
  torsoMesh.receiveShadow = true
  const neckMesh = new T.Mesh(buildNeckGeometry(true), skinMat)
  neckMesh.castShadow = true

  // Ribbed circular crewneck collar hugging neck base
  const crewCollar = new T.Mesh(new T.TorusGeometry(0.082, 0.015, 8, 22), collarMat)
  crewCollar.rotation.x = PI * 0.5 + 0.08
  crewCollar.scale.set(1.02, 0.90, 1)
  crewCollar.position.set(0, 0.486, 0.004)

  // Bottom thermal hem trim
  const waistHem = new T.Mesh(loft(20, [
    [-0.072, 0.168, 0.120, 0.003],
    [-0.036, 0.174, 0.125, 0.003]
  ], { qx: 0, qy: 1, power: 0.80 }), collarMat)

  const collarBatch = batchStaticMeshes([crewCollar, waistHem], collarMat)
  crewCollar.geometry.dispose(); waistHem.geometry.dispose()

  // Curved distressed gas-mask graphic patch wrapping chest & upper abdomen
  const gasMaskPatch = new T.Mesh(
    buildTorsoPatchGeometry({
      xMin: -0.138,
      xMax: 0.138,
      yMin: 0.088,
      yMax: 0.448,
      sideSign: 1,
      offset: 0.003,
      thickness: 0.001,
      segX: 12,
      segY: 10,
      unitUv: true
    }),
    decalMat
  )
  gasMaskPatch.name = 'Tony · Mechanic Gas Mask Print'

  const arcReactor = buildMechanicArcReactor(tex)
  if (collarBatch) torso.add(torsoMesh, neckMesh, collarBatch, gasMaskPatch, arcReactor)
  else torso.add(torsoMesh, neckMesh, crewCollar, waistHem, gasMaskPatch, arcReactor)

  // Dedicated high-res RDJ head + voluminous combed-back espresso hair
  const head = makeJoint('Tony Mechanic · Head')
  const headMesh = new T.Mesh(buildRealisticHeadGeometry({ segs: 28, sharpJaw: 1.03 }), faceMat)
  headMesh.castShadow = true
  headMesh.receiveShadow = true

  const hairCap = new T.Mesh(buildSeamlessHairCap(1.012, 22), hairMat)
  // Smooth tapered swept-back volume blending into temples without a protruding shelf
  const sweepTop = new T.Mesh(makeUvEllipsoid(0.058, 0.032, 0.078, 14, 8, 0.002, 0.118, 0.008, 0.34, -0.05, -0.04, 1, 1), hairMat)
  const sweepLeft = new T.Mesh(makeUvEllipsoid(0.038, 0.026, 0.072, 10, 6, -0.040, 0.106, 0.004, 0.28, 0.24, 0.28, 1, 1), hairMat)
  const sweepRight = new T.Mesh(makeUvEllipsoid(0.038, 0.026, 0.072, 10, 6, 0.042, 0.106, 0.004, 0.28, -0.24, -0.28, 1, 1), hairMat)
  const sweepCrown = new T.Mesh(makeUvEllipsoid(0.062, 0.028, 0.062, 10, 6, 0, 0.112, -0.038, -0.20, 0, 0, 1, 1), hairMat)
  const burnL = new T.Mesh(makeUvEllipsoid(0.0065, 0.026, 0.013, 6, 5, -0.084, -0.016, 0.022, 0.12, 0, 0.08, 1, 1), burnMat)
  const burnR = new T.Mesh(makeUvEllipsoid(0.0065, 0.026, 0.013, 6, 5, 0.084, -0.016, 0.022, 0.12, 0, -0.08, 1, 1), burnMat)
  const hairParts = [hairCap, sweepTop, sweepLeft, sweepRight, sweepCrown]
  const hairBatch = batchStaticMeshes(hairParts, hairMat)
  for (const hp of hairParts) hp.geometry.dispose()
  const burnBatch = batchStaticMeshes([burnL, burnR], burnMat)
  burnL.geometry.dispose(); burnR.geometry.dispose()
  head.add(headMesh)
  if (hairBatch) head.add(hairBatch)
  else head.add(...hairParts)
  if (burnBatch) head.add(burnBatch)
  else head.add(burnL, burnR)

  const thighGeo = buildThighGeometry(true)
  const calfGeo = buildCalfGeometry(true)
  const shoeUpperGeo = buildShoeGeometry('upper', true)
  const shoeSoleGeo = buildShoeGeometry('sole', true)
  const upperArmGeo = buildMechanicUpperSleeveGeometry()
  const forearmGeo = buildPushedUpForearmGeometry()
  const cuffFoldsGeo = buildGatheredSleeveCuffGeometry()
  const handGeo = buildHumanHandGeometry(true)

  const legs = []
  const arms = []
  const dirs = [-1, 1]
  for (let i = 0; i < 2; i++) {
    const s = dirs[i]
    const thigh = makeJoint(`Tony Mechanic · Thigh ${i}`)
    const tm = new T.Mesh(thighGeo, denimMat)
    tm.castShadow = true; tm.receiveShadow = true
    thigh.add(tm)

    const calf = makeJoint(`Tony Mechanic · Calf ${i}`)
    const cm = new T.Mesh(calfGeo, denimMat)
    cm.castShadow = true; cm.receiveShadow = true
    calf.add(cm)

    const shoe = makeJoint(`Tony Mechanic · Shoe ${i}`)
    const su = new T.Mesh(shoeUpperGeo, shoeMat)
    const ss = new T.Mesh(shoeSoleGeo, soleMat)
    su.castShadow = true
    shoe.add(su, ss)

    const footShadow = new T.Mesh(new T.PlaneGeometry(0.28, 0.45).rotateX(-PI * 0.5), shadowMat)
    footShadow.matrixAutoUpdate = false
    footShadow.position.y = 0.014
    root.add(footShadow)
    legs.push({ thigh, calf, shoe, footShadow })

    const upperArm = makeJoint(`Tony Mechanic · UpperArm ${i}`)
    const uam = new T.Mesh(upperArmGeo, thermalMat)
    uam.castShadow = true; uam.receiveShadow = true
    upperArm.add(uam)

    const forearm = makeJoint(`Tony Mechanic · Forearm ${i}`)
    const skinForearm = new T.Mesh(forearmGeo, skinMat)
    skinForearm.castShadow = true; skinForearm.receiveShadow = true
    const gatheredSleeve = new T.Mesh(cuffFoldsGeo, thermalMat)
    gatheredSleeve.castShadow = true
    const wristCuff = buildWristCuff(s)
    forearm.add(skinForearm, gatheredSleeve, wristCuff)

    const hand = makeJoint(`Tony Mechanic · Hand ${i}`)
    const hm = new T.Mesh(handGeo, skinMat)
    hm.castShadow = true
    hand.add(hm)
    arms.push({ upperArm, forearm, hand })
  }

  const rootMat = new T.Matrix4(), trunk = new T.Matrix4(), headMat = new T.Matrix4(), ankle = new T.Matrix4()
  const local = new T.Matrix4()
  const v = new T.Vector3(), sc = new T.Vector3(), orient = new T.Quaternion(), eu = new T.Euler()

  function joint(m, parentMat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    orient.setFromEuler(eu.set(rx, ry, rz, 'YXZ'))
    local.compose(v.set(x, y, z), orient, sc.set(sx, sy, sz))
    m.multiplyMatrices(parentMat, local)
  }
  function setObjTransform(obj, parentMat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    joint(obj.matrix, parentMat, x, y, z, rx, ry, rz, sx, sy, sz)
    obj.matrixWorldNeedsUpdate = true
  }

  function pose({ phase = 0, weight = 0, run = 0, time = 0, bodyYaw = PI, lookYaw = 0, lookPitch = 0, turnRate = 0, callArm = 0 } = {}) {
    const scale = 1.01, width = 1.0
    const stride = 1.38 + 1.15 * run
    const stepAngle = TAU * phase
    const wave = sin(stepAngle + 0.18) * weight
    const strike = cos((phase - 0.125) * TAU * 2)
    const idle = 1 - weight
    const breath = idle * sin(2.3 * time)
    const hip = 0.916 - 0.048 * run + 0.026 * strike * weight + 0.056 * idle + 0.007 * breath
    const bend = 0.04 + 0.19 * run * weight + 0.024 * strike * weight - 0.028 * idle + 0.012 * breath
    const sway = 0.016 * sin(stepAngle) * weight + 0.012 * idle * sin(time * 0.9)
    const headTurn = clamp(lookYaw, -0.72, 0.72) - 0.14 * wave
    const nod = clamp(-bend * 0.6 + lookPitch * 0.35 + 0.015 * sin(time * 0.95), -0.42, 0.38)

    orient.setFromEuler(eu.set(0, bodyYaw, 0))
    rootMat.compose(v.set(0, 0, 0), orient, sc.setScalar(scale))
    setObjTransform(mainShadow, rootMat, 0, 0.012, 0, 1, 1, 1)
    joint(trunk, rootMat, sway, hip, 0, bend, 0.18 * wave, -0.032 * wave - clamp(turnRate * 0.08, -0.14, 0.14))
    setObjTransform(torso, trunk, 0, 0, 0, width, 1, 1)

    joint(headMat, trunk, 0, 0.655, 0.029, nod, headTurn, 0.02 * wave)
    setObjTransform(head, headMat, 0, 0, 0, 0.99, 1, 1)

    const stance = 0.514 - 0.279 * run
    for (let idx = 0; idx < dirs.length; idx++) {
      const s = dirs[idx]
      const step = (phase + (s > 0 ? 0.5 : 0)) % 1
      const swing = max(0, (step - stance) / (1 - stance))
      const lift = sin(PI * swing)
      const reach = step < stance ? 0.5 * stance - step : -0.5 * stance * cos(swing * PI) - 0.042 * sin(TAU * swing)
      const footZ = reach * stride * weight
      const footY = 0.089 + weight * lift * lift * (0.128 + 0.19 * run) * (0.92 + 0.4 * cos(PI * swing))
      const footAngle = lift * (0.44 + 0.46 * run) * weight
      const lx = s * 0.082 * width, dy = hip - footY
      const dist = max(0.05, sqrt(dy * dy + footZ * footZ))
      const rise = sqrt(max(0, 0.448 * 0.448 - 0.25 * dist * dist)) / dist
      const kneeY = (hip + footY) * 0.5 + footZ * rise, kneeZ = footZ * 0.5 + dy * rise
      const legSet = legs[idx]
      setObjTransform(legSet.thigh, rootMat, lx, (hip + kneeY) * 0.5, kneeZ * 0.5, width, 1, 1, Math.atan2(-kneeZ, hip - kneeY), 0, 0)
      setObjTransform(legSet.calf, rootMat, lx, (kneeY + footY) * 0.5, (kneeZ + footZ) * 0.5, width, 1, 1, Math.atan2(kneeZ - footZ, kneeY - footY), 0, 0)
      joint(ankle, rootMat, lx, footY, footZ, footAngle, 0.065 * s)
      legSet.shoe.matrix.copy(ankle)
      legSet.shoe.matrixWorldNeedsUpdate = true
      setObjTransform(legSet.footShadow, rootMat, lx, 0.014, footZ + 0.028, 1 - 0.65 * lift * weight, 1, 1 - 0.65 * lift * weight)

      const cycle = cos(TAU * (step + 0.25 - 0.5 * stance)) * weight
      const reachOut = s > 0 ? callArm : 0
      let angle = 0.11 + run * 0.28 + (0.38 + 0.52 * run) * cycle
      let lower = angle - 0.34 - 0.92 * run * weight
      angle += (-1.48 - angle) * reachOut
      lower += (-1.56 - lower) * reachOut
      const spread = s * (0.105 + 0.18 * reachOut), cross = 0
      const shoulderY = 0.398
      const shoulder = s * (0.164 * width + 0.008)
      const upper = 0.293 * cos(spread), fore = 0.247 * cos(cross)
      const elbowX = shoulder + 0.293 * sin(spread)
      const elbowY = shoulderY - upper * cos(angle), elbowZ = -upper * sin(angle)
      const wristX = elbowX + 0.247 * sin(cross)
      const wristY = elbowY - fore * cos(lower), wristZ = elbowZ - fore * sin(lower)
      const handX = wristX + 0.057 * sin(cross), handY = wristY - 0.057 * cos(cross) * cos(lower)
      const handZ = wristZ - 0.057 * cos(cross) * sin(lower)

      const armSet = arms[idx]
      setObjTransform(armSet.upperArm, trunk, (shoulder + elbowX) * 0.5, (shoulderY + elbowY) * 0.5, elbowZ * 0.5, 1, 1, 1, angle, 0, spread)
      setObjTransform(armSet.forearm, trunk, (elbowX + wristX) * 0.5, (elbowY + wristY) * 0.5, (elbowZ + wristZ) * 0.5, 0.86, 0.86, 0.86, lower, 0, cross)
      setObjTransform(armSet.hand, trunk, handX, handY, handZ, 1, 1 - 0.18 * run * weight, 1, lower + 0.071, 0, cross)
    }
  }

  return { root, torso, head, legs, arms, arcReactor, pose }
}

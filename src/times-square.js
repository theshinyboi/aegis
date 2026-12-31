import * as THREE from 'three'

export const TIMES_SQUARE_CENTER = { x: -260, z: 248, width: 76, depth: 76 }

function makeRng(seed = 0x517cc1b7) {
  let s = (seed >>> 0) || 1
  return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296)
}

function fillRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

// Procedural 2048x1024 8-panel NYC commercial billboard atlas (4 columns x 2 rows)
// plus matching emissive mask so night scenes glow vividly without greyed mud.
function createAdAtlasTextures() {
  if (typeof document === 'undefined') {
    const empty = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    empty.needsUpdate = true
    return { map: empty, emissiveMap: empty }
  }
  const W = 2048, H = 1024, cw = 512, ch = 512
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')

  const eCanvas = document.createElement('canvas')
  eCanvas.width = W; eCanvas.height = H
  const eCtx = eCanvas.getContext('2d')

  const panels = [
    // 0: STARK INDUSTRIES CLEAN ARC ENERGY
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#071422'); g.addColorStop(1, '#0d2b45')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.strokeStyle = 'rgba(84, 215, 255, 0.16)'; c.lineWidth = 2
      for (let i = 32; i < w; i += 48) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke() }
      for (let j = 32; j < h; j += 48) { c.beginPath(); c.moveTo(0, j); c.lineTo(w, j); c.stroke() }
      const cx = w * 0.72, cy = h * 0.48
      const rg = c.createRadialGradient(cx, cy, 8, cx, cy, 128)
      rg.addColorStop(0, '#e9fbff'); rg.addColorStop(0.28, '#55d8ff'); rg.addColorStop(1, 'rgba(32,140,220,0)')
      c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, 130, 0, Math.PI * 2); c.fill()
      c.strokeStyle = '#9ef3ff'; c.lineWidth = 10
      c.beginPath(); c.arc(cx, cy, 78, 0, Math.PI * 2); c.stroke()
      c.beginPath(); c.moveTo(cx - 46, cy - 26); c.lineTo(cx + 46, cy - 26); c.lineTo(cx, cy + 52); c.closePath(); c.stroke()
      c.fillStyle = '#e8f7ff'; c.font = '800 48px "Plus Jakarta Sans", sans-serif'; c.fillText('STARK', 36, 140)
      c.fillStyle = '#5ee3ff'; c.font = '700 28px "Plus Jakarta Sans", sans-serif'; c.fillText('INDUSTRIES', 38, 178)
      c.fillStyle = '#ffffff'; c.font = '700 32px "Plus Jakarta Sans", sans-serif'; c.fillText('CLEAN ARC', 36, 290)
      c.fillText('ENERGY FOR NYC', 36, 330)
      c.fillStyle = '#8fd8f2'; c.font = '600 20px "JetBrains Mono", monospace'; c.fillText('ZERO EMISSION GRID · 2026', 36, 430)
    },
    // 1: BROADWAY · THE PHANTOM & HAMILTON MARQUEE
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#2a060c'); g.addColorStop(0.55, '#660c1b'); g.addColorStop(1, '#1a0407')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.strokeStyle = '#f2c15a'; c.lineWidth = 10; c.strokeRect(18, 18, w - 36, h - 36)
      for (let i = 28; i <= w - 28; i += 32) {
        c.fillStyle = '#ffe59c'; c.beginPath(); c.arc(i, 36, 5, 0, Math.PI * 2); c.arc(i, h - 36, 5, 0, Math.PI * 2); c.fill()
      }
      c.textAlign = 'center'
      c.fillStyle = '#f8d078'; c.font = '700 26px Georgia, serif'; c.fillText('SHUBERT ALLEY · BROADWAY', w / 2, 108)
      c.fillStyle = '#fff5dc'; c.font = '900 62px Georgia, serif'; c.fillText('MIDNIGHT', w / 2, 224)
      c.fillStyle = '#ffcf66'; c.font = '900 54px Georgia, serif'; c.fillText('OVERTURE', w / 2, 292)
      c.fillStyle = '#ff9d7a'; c.font = '700 26px "Plus Jakarta Sans", sans-serif'; c.fillText('TONIGHT AT 8:00 PM · LIVE ORCHESTRA', w / 2, 386)
      c.fillStyle = '#ffd97a'; c.fillRect(110, 418, w - 220, 44)
      c.fillStyle = '#33080e'; c.font = '800 24px "Plus Jakarta Sans", sans-serif'; c.fillText('TKTS TICKETS AVAILABLE', w / 2, 448)
      c.textAlign = 'left'
    },
    // 2: COCA-COLA CLASSIC
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#c40014'); g.addColorStop(0.55, '#e80a22'); g.addColorStop(1, '#99000d')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      // Dynamic white ribbon wave
      c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 22
      c.beginPath(); c.moveTo(-20, h * 0.68); c.bezierCurveTo(w * 0.28, h * 0.42, w * 0.68, h * 0.92, w + 20, h * 0.56); c.stroke()
      c.strokeStyle = 'rgba(255,215,215,0.45)'; c.lineWidth = 8
      c.beginPath(); c.moveTo(-20, h * 0.76); c.bezierCurveTo(w * 0.3, h * 0.52, w * 0.7, h * 0.98, w + 20, h * 0.64); c.stroke()
      // Subtle effervescent bubbles
      for (const [bx, by, br] of [[92, 110, 14], [430, 130, 18], [405, 92, 8], [130, 390, 11], [380, 405, 15]]) {
        c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill()
      }
      c.textAlign = 'center'
      c.fillStyle = '#ffffff'; c.font = 'italic 700 84px Georgia, serif'; c.fillText('Coca-Cola', w / 2, 232)
      c.fillStyle = 'rgba(255,244,244,0.92)'; c.font = '700 22px "Plus Jakarta Sans", sans-serif'
      c.fillText('REAL MAGIC · NEW YORK', w / 2, 434)
      c.textAlign = 'left'
    },
    // 3: METRO DAILY BREAKING NEWS TICKER
    (c, w, h) => {
      c.fillStyle = '#111622'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#d92626'; c.fillRect(0, 0, w, 126)
      c.fillStyle = '#ffffff'; c.font = '900 52px "Oswald", sans-serif'; c.fillText('NY METRO LIVE', 34, 82)
      c.fillStyle = '#f7c948'; c.fillRect(34, 152, 198, 42)
      c.fillStyle = '#111622'; c.font = '800 24px "Plus Jakarta Sans", sans-serif'; c.fillText('BREAKING ALERT', 44, 181)
      c.fillStyle = '#f2f6ff'; c.font = '800 38px "Plus Jakarta Sans", sans-serif'
      c.fillText('STARK TOWER EXPANSION', 34, 256)
      c.fillText('LIGHTS UP EAST RIVER', 34, 306)
      c.fillStyle = '#9db4d8'; c.font = '600 24px "Plus Jakarta Sans", sans-serif'; c.fillText('MIDTOWN TRAFFIC CLEAR · SKY PATROL ACTIVE', 34, 376)
      c.fillStyle = '#202d44'; c.fillRect(0, 426, w, 86)
      c.fillStyle = '#5ee3ff'; c.font = '700 26px "JetBrains Mono", monospace'; c.fillText('DOW ▲ +1.84%   TEMP 64°F   NYC 24/7', 34, 478)
    },
    // 4: ZARA EDITORIAL FASHION
    (c, w, h) => {
      c.fillStyle = '#f4f0e9'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#141414'; c.fillRect(28, 28, w - 56, h - 56)
      c.fillStyle = '#ebe5dc'; c.fillRect(36, 36, w - 72, h - 72)
      c.fillStyle = '#1a1a1a'
      c.fillRect(58, 290, 396, 146)
      c.textAlign = 'center'
      c.fillStyle = '#111111'; c.font = '700 132px Georgia, serif'; c.fillText('ZARA', w / 2, 224)
      c.fillStyle = '#f4f0e9'; c.font = '600 24px "Plus Jakarta Sans", sans-serif'; c.fillText('AUTUMN / WINTER · SOHO', w / 2, 354)
      c.fillStyle = '#bfb8ad'; c.font = '500 18px "JetBrains Mono", monospace'; c.fillText('500 BROADWAY · FLAGSHIP', w / 2, 396)
      c.textAlign = 'left'
    },
    // 5: NIKE KINETIC
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#0a0b0e'); g.addColorStop(0.62, '#181c24'); g.addColorStop(1, '#ff5318')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ff6824'
      c.beginPath(); c.moveTo(300, 0); c.lineTo(512, 0); c.lineTo(512, 512); c.lineTo(185, 512); c.closePath(); c.fill()
      // Iconic stylized swoosh arc
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.moveTo(92, 336)
      c.quadraticCurveTo(132, 412, 268, 356)
      c.lineTo(446, 286)
      c.quadraticCurveTo(222, 344, 152, 326)
      c.quadraticCurveTo(118, 316, 134, 288)
      c.closePath()
      c.fill()
      c.fillStyle = '#ffffff'; c.font = '900 72px "Oswald", sans-serif'; c.fillText('NIKE', 42, 118)
      c.fillStyle = '#ffe5d6'; c.font = '800 44px "Oswald", sans-serif'; c.fillText('JUST DO IT.', 42, 198)
      c.fillStyle = '#111419'; c.fillRect(42, 416, 232, 48)
      c.fillStyle = '#ffffff'; c.font = '800 20px "Plus Jakarta Sans", sans-serif'; c.fillText('AIR MAX · NYC 2026', 62, 448)
    },
    // 6: APPLE TITANIUM MONOLITH
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#0b0c10'); g.addColorStop(0.5, '#191d24'); g.addColorStop(1, '#090a0d')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      const glow = c.createRadialGradient(w * 0.5, h * 0.62, 18, w * 0.5, h * 0.62, 190)
      glow.addColorStop(0, 'rgba(155,190,230,0.28)'); glow.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = glow; c.fillRect(0, 0, w, h)
      // Minimalist titanium device frame
      c.fillStyle = '#383d46'; fillRoundedRect(c, 192, 232, 128, 224, 22); c.fill()
      c.fillStyle = '#101318'; fillRoundedRect(c, 200, 240, 112, 208, 16); c.fill()
      c.fillStyle = '#525b68'; c.beginPath(); c.arc(228, 268, 12, 0, Math.PI * 2); c.arc(228, 298, 12, 0, Math.PI * 2); c.arc(254, 283, 12, 0, Math.PI * 2); c.fill()
      c.textAlign = 'center'
      c.fillStyle = '#f5f7fa'; c.font = '700 62px "Plus Jakarta Sans", sans-serif'; c.fillText('iPhone Pro', w / 2, 118)
      c.fillStyle = '#aeb6c4'; c.font = '500 28px "Plus Jakarta Sans", sans-serif'; c.fillText('Forged in Titanium.', w / 2, 168)
      c.fillStyle = '#6e7785'; c.font = '600 18px "JetBrains Mono", monospace'; c.fillText('APPLE · FIFTH AVENUE', w / 2, 484)
      c.textAlign = 'left'
    },
    // 7: SAMSUNG GALAXY ULTRA
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#041236'); g.addColorStop(0.55, '#0c3082'); g.addColorStop(1, '#1868db')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.strokeStyle = 'rgba(110,220,255,0.34)'; c.lineWidth = 4
      c.beginPath(); c.arc(w * 0.78, h * 0.56, 155, 0, Math.PI * 2); c.stroke()
      c.beginPath(); c.arc(w * 0.78, h * 0.56, 108, 0, Math.PI * 2); c.stroke()
      c.fillStyle = '#ffffff'; c.font = '900 48px "Plus Jakarta Sans", sans-serif'; c.fillText('SAMSUNG', 38, 114)
      c.fillStyle = '#7be6ff'; c.font = '800 56px "Plus Jakarta Sans", sans-serif'; c.fillText('Galaxy', 38, 224)
      c.fillStyle = '#ffffff'; c.font = '700 44px "Plus Jakarta Sans", sans-serif'; c.fillText('S26 ULTRA', 38, 282)
      c.fillStyle = '#c8e4ff'; c.font = '600 22px "Plus Jakarta Sans", sans-serif'; c.fillText('TIMES SQUARE SHOWCASE', 38, 392)
      c.fillStyle = '#5ee3ff'; c.fillRect(38, 418, 210, 8)
    }
  ]

  panels.forEach((draw, idx) => {
    const col = idx % 4, row = Math.floor(idx / 4)
    const ox = col * cw, oy = row * ch
    ctx.save()
    ctx.translate(ox, oy)
    ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.clip()
    draw(ctx, cw, ch)
    ctx.restore()

    // Emissive twin matches panel illumination cleanly with softened white balance
    eCtx.save()
    eCtx.translate(ox, oy)
    eCtx.beginPath(); eCtx.rect(0, 0, cw, ch); eCtx.clip()
    draw(eCtx, cw, ch)
    eCtx.fillStyle = 'rgba(0,0,0,0.34)'
    eCtx.fillRect(0, 0, cw, ch)
    eCtx.restore()
  })

  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const emissiveMap = new THREE.CanvasTexture(eCanvas)
  emissiveMap.colorSpace = THREE.SRGBColorSpace
  emissiveMap.anisotropy = 4
  return { map, emissiveMap }
}

/**
 * Pure planner selecting flush exterior wall billboards for Manhattan skyscrapers.
 * Every placement clamps cleanly inside the building's base tier [yMin..yMax]
 * and stays within [uCenter - w/2 .. uCenter + w/2] so zero billboards float
 * past building corners or into upper setbacks.
 */
export function planWallBillboards(towers = [], opts = {}) {
  const maxCount = opts.maxCount ?? 84
  const placements = []
  if (!Array.isArray(towers) || !towers.length) return placements

  // Quick spatial lookup to prevent mounting onto an interior alley blocked < 12m away
  const hasAdjacentBlocker = (owner, fx, fz, nx, nz) => {
    const probeX = fx + nx * 7, probeZ = fz + nz * 7
    for (let i = 0; i < towers.length; i++) {
      const o = towers[i]
      if (!o || o === owner) continue
      const b = o.layers?.[0]?.b
      const minX = b ? b[0] : (o.x - o.w * 0.5)
      const maxX = b ? b[3] : (o.x + o.w * 0.5)
      const minZ = b ? b[2] : (o.z - o.d * 0.5)
      const maxZ = b ? b[5] : (o.z + o.d * 0.5)
      if (probeX >= minX - 4 && probeX <= maxX + 4 && probeZ >= minZ - 4 && probeZ <= maxZ + 4) {
        return true
      }
    }
    return false
  }

  // Prefer prominent downtown/midtown & avenue-facing skyscrapers first
  const candidates = towers
    .filter(t => {
      if (!t || t.hotel || t.astoria) return false
      if (Math.abs(t.x - TIMES_SQUARE_CENTER.x) < 42 && Math.abs(t.z - TIMES_SQUARE_CENTER.z) < 42) return false
      const b0 = t.layers?.[0]?.b
      const tierH = b0 ? (b0[4] - b0[1]) : (t.floors >= 16 ? Math.floor(t.floors * 0.18) * 4 : (t.floors || 4) * 4)
      if (tierH < 18) return false
      return Math.abs(t.x) <= 620 && t.z >= -620 && t.z <= 660
    })
    .sort((a, b) => {
      const da = Math.hypot(a.x + 80, a.z - 180)
      const db = Math.hypot(b.x + 80, b.z - 180)
      return (da - b.floors * 5) - (db - a.floors * 5)
    })

  const rng = makeRng(0x3a4d91c)

  for (const t of candidates) {
    if (placements.length >= maxCount) break
    const b0 = t.layers?.[0]?.b
    const minX = b0 ? b0[0] : (t.x - t.w * 0.5)
    const minY = b0 ? b0[1] : 0
    const minZ = b0 ? b0[2] : (t.z - t.d * 0.5)
    const maxX = b0 ? b0[3] : (t.x + t.w * 0.5)
    const maxY = b0 ? b0[4] : ((t.floors || 6) * 4)
    const maxZ = b0 ? b0[5] : (t.z + t.d * 0.5)
    const spanX = maxX - minX, spanZ = maxZ - minZ, tierH = maxY - minY
    if (tierH < 18 || Math.min(spanX, spanZ) < 16) continue

    const nearTS = Math.hypot(t.x - TIMES_SQUARE_CENTER.x, t.z - TIMES_SQUARE_CENTER.z) < 195
    // Face indices: 0 = +X, 1 = -X, 2 = +Z, 3 = -Z
    const faces = [
      { f: 0, nx: 1, nz: 0, yaw: Math.PI * 0.5, cx: maxX, cz: (minZ + maxZ) * 0.5, wallW: spanZ },
      { f: 1, nx: -1, nz: 0, yaw: -Math.PI * 0.5, cx: minX, cz: (minZ + maxZ) * 0.5, wallW: spanZ },
      { f: 2, nx: 0, nz: 1, yaw: 0, cx: (minX + maxX) * 0.5, cz: maxZ, wallW: spanX },
      { f: 3, nx: 0, nz: -1, yaw: Math.PI, cx: (minX + maxX) * 0.5, cz: minZ, wallW: spanX }
    ]

    let placedOnBuilding = 0
    const maxPerBuilding = nearTS ? 2 : 1
    for (const face of faces) {
      if (placedOnBuilding >= maxPerBuilding || placements.length >= maxCount) break
      if (face.wallW < 18) continue
      if (rng() > (nearTS ? 0.82 : 0.44)) continue
      if (hasAdjacentBlocker(t, face.cx, face.cz, face.nx, face.nz)) continue

      const maxBillW = face.wallW * 0.58
      const usableH = tierH - 11.5 // keep bottom >= 8.5m and top <= maxY - 3m
      if (usableH < 6.2) continue

      const targetW = Math.min(maxBillW, 11 + rng() * 11)
      const targetH = Math.min(usableH * 0.72, Math.max(6.2, targetW * (0.48 + rng() * 0.24)), 13.5)
      if (targetW < 8.5 || targetH < 5.6) continue

      const lowY = minY + 8.5 + targetH * 0.5
      const highY = maxY - 3.2 - targetH * 0.5
      if (highY < lowY) continue
      const y = lowY + Math.min(1, 0.25 + rng() * 0.55) * (highY - lowY)

      // Offset slightly along horizontal axis if wide wall allows, keeping strictly inside wall corners
      const maxShift = Math.max(0, (face.wallW - targetW) * 0.5 - 2.2)
      const shift = (rng() - 0.5) * 2 * Math.min(maxShift, 3.5)
      const tx = -face.nz, tz = face.nx
      const flushOut = 0.44

      placements.push({
        buildingId: t.id ?? 0,
        face: face.f,
        x: face.cx + tx * shift + face.nx * flushOut,
        y,
        z: face.cz + tz * shift + face.nz * flushOut,
        nx: face.nx,
        nz: face.nz,
        yaw: face.yaw,
        width: targetW,
        height: targetH,
        panel: Math.floor(rng() * 8)
      })
      placedOnBuilding++
    }
  }

  return placements
}

/**
 * Pure structural support check deciding whether a wall-mounted billboard
 * has lost the building wall behind it (full collapse or >= 35% of backing cells gone).
 */
export function isBillboardUnsupported(billboard, tower) {
  if (!billboard || !tower || !tower.grid) return false
  const grid = tower.grid
  if (tower.blocks && tower.blocks.length === 0) return true
  const { nx, nz, stepX, stepZ, base, back, floors } = tower
  if (!nx || !nz || !stepX || !stepZ || !floors) return false

  const hw = (billboard.width || 10) * 0.5
  const hh = (billboard.height || 6) * 0.5
  const f0 = Math.max(0, Math.floor((billboard.y - hh) / 4))
  const f1 = Math.min(floors - 1, Math.floor((billboard.y + hh) / 4))
  if (f1 < f0) return true

  let i0, i1, k0, k1
  if (billboard.face === 0) {
    i0 = i1 = nx - 1
    k0 = Math.max(0, Math.floor((billboard.z - hw - back) / stepZ))
    k1 = Math.min(nz - 1, Math.floor((billboard.z + hw - back) / stepZ))
  } else if (billboard.face === 1) {
    i0 = i1 = 0
    k0 = Math.max(0, Math.floor((billboard.z - hw - back) / stepZ))
    k1 = Math.min(nz - 1, Math.floor((billboard.z + hw - back) / stepZ))
  } else if (billboard.face === 2) {
    k0 = k1 = nz - 1
    i0 = Math.max(0, Math.floor((billboard.x - hw - base) / stepX))
    i1 = Math.min(nx - 1, Math.floor((billboard.x + hw - base) / stepX))
  } else {
    k0 = k1 = 0
    i0 = Math.max(0, Math.floor((billboard.x - hw - base) / stepX))
    i1 = Math.min(nx - 1, Math.floor((billboard.x + hw - base) / stepX))
  }

  let total = 0
  let missing = 0
  const plane = nx * nz
  for (let f = f0; f <= f1; f++) {
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        total++
        if (!grid[f * plane + k * nx + i]) missing++
      }
    }
  }
  if (total === 0) return true
  return missing / total >= 0.35
}

function addPlaneQuad(arrays, cx, cy, cz, yaw, w, h, u0, v0, u1, v1) {
  const hw = w * 0.5, hh = h * 0.5
  const c = Math.cos(yaw), s = Math.sin(yaw)
  // Local +Z faces outward along (sin(yaw), 0, cos(yaw)), local +X = (cos(yaw), 0, -sin(yaw))
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh]
  ]
  const start = arrays.pos.length / 3
  for (const [lx, ly] of corners) {
    arrays.pos.push(cx + lx * c, cy + ly, cz - lx * s)
    arrays.norm.push(s, 0, c)
  }
  arrays.uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
  arrays.idx.push(start, start + 1, start + 2, start + 2, start + 3, start)
}

export function createTimesSquare(scene, { lots = [], towers = [], group: parentGroup = null } = {}) {
  const group = new THREE.Group()
  group.name = 'Times Square & NYC Wall Billboards'
  scene.add(group)

  const { map: adMap, emissiveMap: adEmissiveMap } = createAdAtlasTextures()
  const billboardMat = new THREE.MeshStandardMaterial({
    map: adMap,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: adEmissiveMap,
    emissiveIntensity: 1.05,
    roughness: 0.34,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  })

  // 1. Exterior Wall-Mounted Real NYC Ad Billboards across Manhattan skyscrapers
  const sourceTowers = towers.length ? towers : lots.map(l => ({
    ...l,
    layers: [{ b: [l.x - l.w * 0.5, 0, l.z - l.d * 0.5, l.x + l.w * 0.5, (l.floors >= 16 ? Math.floor(l.floors * 0.18) : l.floors) * 4, l.z + l.d * 0.5] }]
  }))
  const wallBills = planWallBillboards(sourceTowers)
  let billMesh = null, billGeo = null, origPositions = null
  let frameMesh = null, frameGeo = null, frameMat = null, origFrameMatrices = null
  let hoodMesh = null, hoodGeo = null, hoodMat = null, origHoodMatrices = null
  const brokenFlags = new Uint8Array(wallBills.length)
  const fallingPanels = []
  let brokenCount = 0

  if (wallBills.length) {
    const faceArrays = { pos: [], norm: [], uv: [], idx: [] }
    frameGeo = new THREE.BoxGeometry(1, 1, 1)
    frameMat = new THREE.MeshStandardMaterial({
      color: 0x1a212b,
      metalness: 0.72,
      roughness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2
    })
    // 4 hollow perimeter bezel bars + 1 recessed rear backplate per billboard so ZERO frame geometry overlaps the ad plane
    frameMesh = new THREE.InstancedMesh(frameGeo, frameMat, wallBills.length * 5)
    frameMesh.name = 'NYC Wall Ad Billboard Frames'
    hoodGeo = new THREE.BoxGeometry(1, 1, 1)
    hoodMat = new THREE.MeshBasicMaterial({ color: 0xffe9be })
    hoodMesh = new THREE.InstancedMesh(hoodGeo, hoodMat, wallBills.length)

    const mat4 = new THREE.Matrix4()
    const quat = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const vPos = new THREE.Vector3()
    const vScale = new THREE.Vector3()
    const bezelW = 0.32
    const bezelDepth = 0.28
    const backDepth = 0.08
    let fi = 0

    wallBills.forEach((b, i) => {
      const col = b.panel % 4, row = Math.floor(b.panel / 4)
      const u0 = col * 0.25 + 0.004, u1 = (col + 1) * 0.25 - 0.004
      // Canvas image Y top=0 flips in WebGL UV (v=1 top, v=0 bottom).
      // Mount ad plane at b + n*0.08 (0.52m off wall), leaving a 0.20m clear gap in front of the recessed backplate
      // (ends at b - n*0.12) and clearing building mullions/cornices (<= 0.24m).
      const v1 = 1 - row * 0.5 - 0.006, v0 = 1 - (row + 1) * 0.5 + 0.006
      addPlaneQuad(faceArrays, b.x + b.nx * 0.08, b.y, b.z + b.nz * 0.08, b.yaw, b.width, b.height, u0, v0, u1, v1)

      quat.setFromEuler(euler.set(0, b.yaw, 0))
      const tx = Math.cos(b.yaw), tz = -Math.sin(b.yaw)
      const bzX = b.x - b.nx * 0.02, bzZ = b.z - b.nz * 0.02

      // Top bezel bar
      vPos.set(bzX, b.y + b.height * 0.5 + bezelW * 0.5, bzZ)
      vScale.set(b.width + bezelW * 2, bezelW, bezelDepth)
      mat4.compose(vPos, quat, vScale)
      frameMesh.setMatrixAt(fi++, mat4)

      // Bottom bezel bar
      vPos.set(bzX, b.y - b.height * 0.5 - bezelW * 0.5, bzZ)
      vScale.set(b.width + bezelW * 2, bezelW, bezelDepth)
      mat4.compose(vPos, quat, vScale)
      frameMesh.setMatrixAt(fi++, mat4)

      // Left bezel bar
      vPos.set(bzX - tx * (b.width * 0.5 + bezelW * 0.5), b.y, bzZ - tz * (b.width * 0.5 + bezelW * 0.5))
      vScale.set(bezelW, b.height, bezelDepth)
      mat4.compose(vPos, quat, vScale)
      frameMesh.setMatrixAt(fi++, mat4)

      // Right bezel bar
      vPos.set(bzX + tx * (b.width * 0.5 + bezelW * 0.5), b.y, bzZ + tz * (b.width * 0.5 + bezelW * 0.5))
      vScale.set(bezelW, b.height, bezelDepth)
      mat4.compose(vPos, quat, vScale)
      frameMesh.setMatrixAt(fi++, mat4)

      // Recessed rear backplate (spans b - n*0.20 .. b - n*0.12, safely behind ad at b + n*0.08)
      vPos.set(b.x - b.nx * 0.16, b.y, b.z - b.nz * 0.16)
      vScale.set(b.width + 0.04, b.height + 0.04, backDepth)
      mat4.compose(vPos, quat, vScale)
      frameMesh.setMatrixAt(fi++, mat4)

      // Overhead marquee light hood strictly above top bezel bar
      vPos.set(b.x + b.nx * 0.16, b.y + b.height * 0.5 + bezelW + 0.08, b.z + b.nz * 0.16)
      vScale.set(b.width * 0.88, 0.14, 0.42)
      mat4.compose(vPos, quat, vScale)
      hoodMesh.setMatrixAt(i, mat4)
    })
    frameMesh.instanceMatrix.needsUpdate = true
    hoodMesh.instanceMatrix.needsUpdate = true
    origFrameMatrices = new Float32Array(frameMesh.instanceMatrix.array)
    origHoodMatrices = new Float32Array(hoodMesh.instanceMatrix.array)

    billGeo = new THREE.BufferGeometry()
    billGeo.setAttribute('position', new THREE.Float32BufferAttribute(faceArrays.pos, 3))
    billGeo.setAttribute('normal', new THREE.Float32BufferAttribute(faceArrays.norm, 3))
    billGeo.setAttribute('uv', new THREE.Float32BufferAttribute(faceArrays.uv, 2))
    billGeo.setIndex(faceArrays.idx)
    origPositions = new Float32Array(billGeo.attributes.position.array)
    billMesh = new THREE.Mesh(billGeo, billboardMat)
    billMesh.name = 'NYC Wall Ad Billboards'
    billMesh.castShadow = false
    billMesh.receiveShadow = true
    group.add(billMesh, frameMesh, hoodMesh)
  }

  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0)
  const impactVec = new THREE.Vector3()
  const normalTmp = new THREE.Vector3()

  function removeFallingPanel(idx) {
    const p = fallingPanels[idx]
    if (!p) return
    group.remove(p.mesh)
    p.adGeo?.dispose()
    p.backGeo?.dispose()
    fallingPanels.splice(idx, 1)
  }

  function spawnFallingPanel(b, dir = null) {
    if (!frameMat || !billboardMat) return
    if (fallingPanels.length >= 16) removeFallingPanel(0)
    const panelGroup = new THREE.Group()
    panelGroup.position.set(b.x, b.y, b.z)
    panelGroup.rotation.set(0, b.yaw, 0)

    const col = b.panel % 4, row = Math.floor(b.panel / 4)
    const u0 = col * 0.25 + 0.004, u1 = (col + 1) * 0.25 - 0.004
    const v1 = 1 - row * 0.5 - 0.006, v0 = 1 - (row + 1) * 0.5 + 0.006
    const adArrays = { pos: [], norm: [], uv: [], idx: [] }
    addPlaneQuad(adArrays, 0, 0, 0.12, 0, b.width, b.height, u0, v0, u1, v1)
    const adGeo = new THREE.BufferGeometry()
    adGeo.setAttribute('position', new THREE.Float32BufferAttribute(adArrays.pos, 3))
    adGeo.setAttribute('normal', new THREE.Float32BufferAttribute(adArrays.norm, 3))
    adGeo.setAttribute('uv', new THREE.Float32BufferAttribute(adArrays.uv, 2))
    adGeo.setIndex(adArrays.idx)
    const adFace = new THREE.Mesh(adGeo, billboardMat)

    const backGeo = new THREE.BoxGeometry(b.width + 0.5, b.height + 0.5, 0.22)
    const backSlab = new THREE.Mesh(backGeo, frameMat)
    panelGroup.add(backSlab, adFace)
    group.add(panelGroup)

    const push = 4.5 + (b.panel % 3) * 1.4
    const vx = b.nx * push + (dir?.x || 0) * 3.5
    const vz = b.nz * push + (dir?.z || 0) * 3.5
    const vy = 2.0 + Math.min(3.5, Math.abs(dir?.y || 0) * 2.5)
    fallingPanels.push({
      mesh: panelGroup,
      adGeo,
      backGeo,
      vx, vy, vz,
      wx: (b.panel % 2 ? 1 : -1) * 1.15,
      wy: (b.face % 2 ? -1 : 1) * 0.55,
      wz: ((b.buildingId % 2) ? 1 : -1) * 0.85,
      age: 0
    })
  }

  function breakBillboardIndex(i, { fx = null, sound = null, dir = null } = {}) {
    if (i < 0 || i >= wallBills.length || brokenFlags[i]) return false
    brokenFlags[i] = 1
    brokenCount++
    const b = wallBills[i]

    if (billGeo) {
      const posAttr = billGeo.attributes.position
      const arr = posAttr.array
      for (let v = i * 4; v < i * 4 + 4; v++) {
        arr[v * 3] = 0
        arr[v * 3 + 1] = -9999
        arr[v * 3 + 2] = 0
      }
      posAttr.needsUpdate = true
    }
    if (frameMesh) {
      for (let k = 0; k < 5; k++) frameMesh.setMatrixAt(i * 5 + k, zeroMat)
      frameMesh.instanceMatrix.needsUpdate = true
    }
    if (hoodMesh) {
      hoodMesh.setMatrixAt(i, zeroMat)
      hoodMesh.instanceMatrix.needsUpdate = true
    }
    spawnFallingPanel(b, dir)

    impactVec.set(b.x, b.y, b.z)
    normalTmp.set(b.nx, 0.25, b.nz).normalize()
    fx?.flash?.(impactVec, 0xffe4a0, 2.2, 0.16)
    fx?.hit?.(impactVec, normalTmp, 1.35)
    sound?.impact?.(false)
    return true
  }

  function breakForBuilding(buildingId, opts = {}) {
    if (buildingId == null) return 0
    let count = 0
    for (let i = 0; i < wallBills.length; i++) {
      if (!brokenFlags[i] && wallBills[i].buildingId === buildingId) {
        if (breakBillboardIndex(i, opts)) count++
      }
    }
    return count
  }

  function breakAt(point, radius = 0, opts = {}) {
    if (!point || !(radius > 0)) return 0
    let count = 0
    const pad = radius + 1.5
    for (let i = 0; i < wallBills.length; i++) {
      if (brokenFlags[i]) continue
      const b = wallBills[i]
      const dx = point.x - b.x
      const dy = point.y - b.y
      const dz = point.z - b.z
      const reach = Math.hypot(b.width * 0.5, b.height * 0.5) + pad
      if (dx * dx + dy * dy + dz * dz <= reach * reach) {
        // Project onto billboard local plane to avoid clipping adjacent buildings
        const tx = Math.cos(b.yaw), tz = -Math.sin(b.yaw)
        const along = Math.abs(dx * tx + dz * tz)
        const out = Math.abs(dx * b.nx + dz * b.nz)
        if (along <= b.width * 0.5 + pad && Math.abs(dy) <= b.height * 0.5 + pad && out <= pad + 1.2) {
          if (breakBillboardIndex(i, opts)) count++
        }
      }
    }
    return count
  }

  function syncWithBuildings(targetTowers, opts = {}) {
    if (!targetTowers?.length) return 0
    const map = new Map()
    for (const t of targetTowers) if (t && t.id != null) map.set(t.id, t)
    let count = 0
    for (let i = 0; i < wallBills.length; i++) {
      if (brokenFlags[i]) continue
      const t = map.get(wallBills[i].buildingId)
      if (t && isBillboardUnsupported(wallBills[i], t)) {
        if (breakBillboardIndex(i, opts)) count++
      }
    }
    return count
  }

  function reset() {
    while (fallingPanels.length) removeFallingPanel(fallingPanels.length - 1)
    brokenFlags.fill(0)
    brokenCount = 0
    if (billGeo && origPositions) {
      billGeo.attributes.position.array.set(origPositions)
      billGeo.attributes.position.needsUpdate = true
    }
    if (frameMesh && origFrameMatrices) {
      frameMesh.instanceMatrix.array.set(origFrameMatrices)
      frameMesh.instanceMatrix.needsUpdate = true
    }
    if (hoodMesh && origHoodMatrices) {
      hoodMesh.instanceMatrix.array.set(origHoodMatrices)
      hoodMesh.instanceMatrix.needsUpdate = true
    }
  }

  // 2. Times Square Plaza at (-260, 0, 248) replacing former park
  const tsX = TIMES_SQUARE_CENTER.x, tsZ = TIMES_SQUARE_CENTER.z
  const tsRoot = new THREE.Group()
  tsRoot.name = 'Times Square Plaza'
  tsRoot.position.set(tsX, 0, tsZ)
  group.add(tsRoot)

  const solidHulls = [] // local XZ bounds & height for physics groundAt / ray
  const registerSolid = (lx, ly, lz, w, h, d) => {
    solidHulls.push({
      minX: tsX + lx - w * 0.5, maxX: tsX + lx + w * 0.5,
      minY: ly - h * 0.5, maxY: ly + h * 0.5,
      minZ: tsZ + lz - d * 0.5, maxZ: tsZ + lz + d * 0.5
    })
  }

  // Illuminated dark granite Broadway Plaza paving deck
  const plazaTex = (() => {
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')
    g.fillStyle = '#2b2e36'; g.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 32) {
      for (let x = 0; x < 512; x += 32) {
        g.fillStyle = ((x + y) / 32) % 2 ? '#343844' : '#262932'
        g.fillRect(x + 1, y + 1, 30, 30)
      }
    }
    // Red pedestrian corridor band & bronze Broadway star inlays
    g.fillStyle = 'rgba(176, 36, 46, 0.42)'; g.fillRect(190, 0, 132, 512)
    g.strokeStyle = '#d4a656'; g.lineWidth = 4
    g.strokeRect(192, 6, 128, 500)
    g.fillStyle = '#3c4252'
    for (let sy = 48; sy < 480; sy += 96) {
      g.fillRect(228, sy, 56, 14)
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  })()

  const plazaDeck = new THREE.Mesh(
    new THREE.BoxGeometry(76, 0.14, 76),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: plazaTex, roughness: 0.52, metalness: 0.14 })
  )
  plazaDeck.position.set(0, 0.06, 0)
  plazaDeck.receiveShadow = true
  tsRoot.add(plazaDeck)

  // Glowing Times Square Crimson TKTS Red Bleachers (north-center plaza)
  const tktsRedMat = new THREE.MeshStandardMaterial({
    color: 0xb61626, emissive: 0x9c1020, emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.18
  })
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: 0x8ce8ff, emissive: 0x1e6080, emissiveIntensity: 0.25, transparent: true, opacity: 0.46, roughness: 0.12, metalness: 0.2
  })
  const tktsSteps = 10
  const stepGeo = new THREE.BoxGeometry(19, 0.44, 1.35)
  const riserGeo = new THREE.BoxGeometry(18.6, 0.08, 0.06)
  const riserMat = new THREE.MeshBasicMaterial({ color: 0xffc7c7 })
  const railGeo = new THREE.BoxGeometry(0.18, 1.25, 13.5)
  for (let i = 0; i < tktsSteps; i++) {
    const stepY = 0.24 + i * 0.44
    const stepZ = -13.5 - i * 0.58
    const stepMesh = new THREE.Mesh(stepGeo, tktsRedMat)
    stepMesh.position.set(0, stepY, stepZ)
    stepMesh.castShadow = stepMesh.receiveShadow = true
    tsRoot.add(stepMesh)
    registerSolid(0, stepY, stepZ, 19, 0.44, 1.35)
    // Crisp glowing white riser strip
    const riser = new THREE.Mesh(riserGeo, riserMat)
    riser.position.set(0, stepY + 0.16, stepZ + 0.68)
    tsRoot.add(riser)
  }
  const tktsBacking = new THREE.Mesh(new THREE.BoxGeometry(19, 4.4, 5.2), new THREE.MeshStandardMaterial({ color: 0x74101c, roughness: 0.42 }))
  tktsBacking.position.set(0, 2.2, -21.2)
  tktsBacking.castShadow = tktsBacking.receiveShadow = true
  tsRoot.add(tktsBacking)
  registerSolid(0, 2.2, -21.2, 19, 4.4, 5.2)
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, glassRailMat)
    rail.position.set(s * 9.55, 2.9, -17.5)
    rail.rotation.x = -0.35
    tsRoot.add(rail)
  }
  // Glowing TKTS sign above booth rear
  const tktsSign = new THREE.Mesh(new THREE.BoxGeometry(12, 1.5, 0.3), new THREE.MeshBasicMaterial({ color: 0xff3b4d }))
  tktsSign.position.set(0, 4.9, -23.6)
  tsRoot.add(tktsSign)

  // One Times Square Megascreen Tower (south sector z = +16 local)
  const darkTowerMat = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    metalness: 0.72,
    roughness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2
  })
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x455264, metalness: 0.85, roughness: 0.24 })
  const otsH = 74
  const otsBody = new THREE.Mesh(new THREE.BoxGeometry(15.6, otsH, 14.2), darkTowerMat)
  otsBody.position.set(0, otsH * 0.5, 16)
  otsBody.castShadow = otsBody.receiveShadow = true
  tsRoot.add(otsBody)
  registerSolid(0, otsH * 0.5, 16, 15.6, otsH, 14.2)

  // Wrap stacked LED megascreens on all 4 facades of One Times Square
  const otsScreens = { pos: [], norm: [], uv: [], idx: [] }
  const screenSpecs = [
    { y: 11, h: 12, panel: 1 },
    { y: 24.5, h: 12, panel: 0 },
    { y: 38.5, h: 12.5, panel: 3 },
    { y: 52.5, h: 11.5, panel: 7 },
    { y: 65, h: 10, panel: 4 }
  ]
  for (let si = 0; si < screenSpecs.length; si++) {
    const sp = screenSpecs[si]
    const faceDefs = [
      { x: 0, z: 16 - 7.42, yaw: Math.PI, w: 14.2, p: (sp.panel + 0) % 8 },
      { x: 0, z: 16 + 7.42, yaw: 0, w: 14.2, p: (sp.panel + 2) % 8 },
      { x: 8.12, z: 16, yaw: Math.PI * 0.5, w: 12.8, p: (sp.panel + 4) % 8 },
      { x: -8.12, z: 16, yaw: -Math.PI * 0.5, w: 12.8, p: (sp.panel + 6) % 8 }
    ]
    for (const fd of faceDefs) {
      const col = fd.p % 4, row = Math.floor(fd.p / 4)
      const u0 = col * 0.25 + 0.004, u1 = (col + 1) * 0.25 - 0.004
      const v1 = 1 - row * 0.5 - 0.006, v0 = 1 - (row + 1) * 0.5 + 0.006
      addPlaneQuad(otsScreens, fd.x, sp.y, fd.z, fd.yaw, fd.w, sp.h, u0, v0, u1, v1)
    }
  }
  const otsScreenGeo = new THREE.BufferGeometry()
  otsScreenGeo.setAttribute('position', new THREE.Float32BufferAttribute(otsScreens.pos, 3))
  otsScreenGeo.setAttribute('normal', new THREE.Float32BufferAttribute(otsScreens.norm, 3))
  otsScreenGeo.setAttribute('uv', new THREE.Float32BufferAttribute(otsScreens.uv, 2))
  otsScreenGeo.setIndex(otsScreens.idx)
  tsRoot.add(new THREE.Mesh(otsScreenGeo, billboardMat))

  // Animated LED news zipper band wrapping around One Times Square at y = 5.4m
  const tickerMat = new THREE.MeshBasicMaterial({ color: 0xffd152 })
  const tickerBand = new THREE.Mesh(new THREE.BoxGeometry(16.1, 1.35, 14.7), tickerMat)
  tickerBand.position.set(0, 5.4, 16)
  tsRoot.add(tickerBand)

  // Times Square New Year's Ball Drop Lattice Spire (y = 74 -> 98m)
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 22, 8), steelMat)
  spireBase.position.set(0, otsH + 11, 16)
  tsRoot.add(spireBase)
  registerSolid(0, otsH + 11, 16, 3.6, 22, 3.6)

  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0x6ce8ff, emissiveIntensity: 2.2, metalness: 0.4, roughness: 0.1
  })
  const crystalBall = new THREE.Mesh(new THREE.IcosahedronGeometry(3.1, 1), ballMat)
  crystalBall.position.set(0, otsH + 18, 16)
  tsRoot.add(crystalBall)

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd275 })
  const ballRing = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.22, 8, 28), ringMat)
  ballRing.rotation.x = Math.PI * 0.5
  ballRing.position.set(0, otsH + 18, 16)
  tsRoot.add(ballRing)

  // East & West Broadway Theater Wing Facades + Marquees framing the Plaza
  const theaterArrays = { pos: [], norm: [], uv: [], idx: [] }
  const wingGeo = new THREE.BoxGeometry(14, 26, 54)
  const canopyGeo = new THREE.BoxGeometry(4.2, 1.8, 13.5)
  const trimStripGeo = new THREE.BoxGeometry(4.35, 0.24, 13.65)
  const trimStripMat = new THREE.MeshBasicMaterial({ color: 0xffe49c })
  for (const side of [-1, 1]) {
    const wx = side * 29.5
    const thH = 26
    const wing = new THREE.Mesh(wingGeo, darkTowerMat)
    wing.position.set(wx, thH * 0.5, -2)
    wing.castShadow = wing.receiveShadow = true
    tsRoot.add(wing)
    registerSolid(wx, thH * 0.5, -2, 14, thH, 54)

    // Glowing marquee canopies facing the inner plaza
    const marqMat = new THREE.MeshStandardMaterial({
      color: side < 0 ? 0xa11622 : 0x103c68,
      emissive: side < 0 ? 0x620c14 : 0x0b2a4a,
      emissiveIntensity: 0.9,
      roughness: 0.25
    })
    for (const mz of [-14, 10]) {
      const canopy = new THREE.Mesh(canopyGeo, marqMat)
      canopy.position.set(wx - side * 8.6, 5.2, mz)
      tsRoot.add(canopy)
      const trimStrip = new THREE.Mesh(trimStripGeo, trimStripMat)
      trimStrip.position.set(wx - side * 8.6, 6.1, mz)
      tsRoot.add(trimStrip)
    }

    // Large theater LED banners overlooking the square
    const yaw = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5
    const faceX = wx - side * 7.32
    for (let k = 0; k < 2; k++) {
      const p = side < 0 ? (k === 0 ? 1 : 5) : (k === 0 ? 7 : 2)
      const col = p % 4, row = Math.floor(p / 4)
      const u0 = col * 0.25 + 0.004, u1 = (col + 1) * 0.25 - 0.004
      const v1 = 1 - row * 0.5 - 0.006, v0 = 1 - (row + 1) * 0.5 + 0.006
      addPlaneQuad(theaterArrays, faceX, 15.5, -14 + k * 24, yaw, 19, 10.5, u0, v0, u1, v1)
    }
  }
  const theaterScreenGeo = new THREE.BufferGeometry()
  theaterScreenGeo.setAttribute('position', new THREE.Float32BufferAttribute(theaterArrays.pos, 3))
  theaterScreenGeo.setAttribute('normal', new THREE.Float32BufferAttribute(theaterArrays.norm, 3))
  theaterScreenGeo.setAttribute('uv', new THREE.Float32BufferAttribute(theaterArrays.uv, 2))
  theaterScreenGeo.setIndex(theaterArrays.idx)
  tsRoot.add(new THREE.Mesh(theaterScreenGeo, billboardMat))

  // Illuminated plaza light pylons
  const pylonGeo = new THREE.CylinderGeometry(0.18, 0.26, 7.6, 8)
  const globeGeo = new THREE.SphereGeometry(0.45, 8, 8)
  const pylonBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 })
  for (const [px, pz] of [[-13, 2], [13, 2], [-13, -8], [13, -8], [-11, -30], [11, -30]]) {
    const post = new THREE.Mesh(pylonGeo, steelMat)
    post.position.set(px, 3.8, pz)
    tsRoot.add(post)
    const globe = new THREE.Mesh(globeGeo, pylonBulbMat)
    globe.position.set(px, 7.75, pz)
    tsRoot.add(globe)
  }

  let phase = 0
  const hitPoint = new THREE.Vector3()
  const castRay = new THREE.Ray()
  const box = new THREE.Box3()
  const normalVec = new THREE.Vector3()

  function update(dt) {
    if (dt <= 0) return
    phase += dt
    const pulse = 0.92 + 0.22 * Math.sin(phase * 2.1)
    ballMat.emissiveIntensity = 1.6 + 0.85 * Math.sin(phase * 2.8)
    ballRing.rotation.z = phase * 0.45
    billboardMat.emissiveIntensity = pulse
    const h = (0.11 + 0.04 * Math.sin(phase * 1.4) + 1) % 1
    tickerMat.color.setHSL(h, 0.88, 0.62)
    for (let i = fallingPanels.length - 1; i >= 0; i--) {
      const p = fallingPanels[i]
      p.age += dt
      p.vy -= 24 * dt
      p.mesh.position.x += p.vx * dt
      p.mesh.position.y += p.vy * dt
      p.mesh.position.z += p.vz * dt
      p.mesh.rotation.x += p.wx * dt
      p.mesh.rotation.y += p.wy * dt
      p.mesh.rotation.z += p.wz * dt
      if (p.age > 3.2 || p.mesh.position.y < -2) {
        removeFallingPanel(i)
      }
    }
  }

  function groundAt(x, z, y = 0) {
    if (Math.abs(x - tsX) > 40 || Math.abs(z - tsZ) > 40) return null
    let best = 0.13
    for (let i = 0; i < solidHulls.length; i++) {
      const h = solidHulls[i]
      if (x >= h.minX && x <= h.maxX && z >= h.minZ && z <= h.maxZ && y >= h.maxY - 1.5 && y <= h.maxY + 2.5) {
        if (h.maxY > best) best = h.maxY
      }
    }
    return best
  }

  function ray(origin, dir, maxDist, radius = 0) {
    if (Math.abs(origin.x - tsX) > maxDist + 44 + radius || Math.abs(origin.z - tsZ) > maxDist + 44 + radius) {
      return null
    }
    castRay.set(origin, dir)
    let best = null, bestD = maxDist
    for (let i = 0; i < solidHulls.length; i++) {
      const h = solidHulls[i]
      box.min.set(h.minX - radius, h.minY - radius, h.minZ - radius)
      box.max.set(h.maxX + radius, h.maxY + radius, h.maxZ + radius)
      if (!castRay.intersectBox(box, hitPoint)) continue
      const d = hitPoint.distanceTo(origin)
      if (d > bestD) continue
      normalVec.set(0, 0, 0)
      if (Math.abs(hitPoint.y - box.max.y) < 1e-4) normalVec.y = 1
      else if (Math.abs(hitPoint.y - box.min.y) < 1e-4) normalVec.y = -1
      else if (Math.abs(hitPoint.x - box.max.x) < 1e-4) normalVec.x = 1
      else if (Math.abs(hitPoint.x - box.min.x) < 1e-4) normalVec.x = -1
      else if (Math.abs(hitPoint.z - box.max.z) < 1e-4) normalVec.z = 1
      else normalVec.z = -1
      if (normalVec.dot(dir) >= 0) continue
      bestD = d
      best = { distance: d, point: hitPoint.clone(), normal: normalVec.clone(), id: -91000 - i }
    }
    return best
  }

  return {
    group,
    billboardCount: wallBills.length,
    get brokenCount() { return brokenCount },
    get activeBillboardCount() { return wallBills.length - brokenCount },
    center: TIMES_SQUARE_CENTER,
    update,
    groundAt,
    ray,
    breakForBuilding,
    breakAt,
    syncWithBuildings,
    reset,
    setVisible(v) { group.visible = !!v },
    dispose() {
      reset()
      billGeo?.dispose()
      frameGeo?.dispose(); frameMat?.dispose()
      hoodGeo?.dispose(); hoodMat?.dispose()
      adMap.dispose(); adEmissiveMap.dispose(); billboardMat.dispose()
      if (plazaTex) plazaTex.dispose()
      scene.remove(group)
    }
  }
}

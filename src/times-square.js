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
    // 2: CHRONO LUXURY WATCHES · FIFTH AVENUE
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#04261a'); g.addColorStop(1, '#0c4a35')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.strokeStyle = '#d9b466'; c.lineWidth = 5; c.strokeRect(20, 20, w - 40, h - 40)
      const wx = w * 0.72, wy = h * 0.52
      c.fillStyle = '#d7b46a'; c.beginPath(); c.arc(wx, wy, 112, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#0b2d21'; c.beginPath(); c.arc(wx, wy, 94, 0, Math.PI * 2); c.fill()
      c.strokeStyle = '#f5d98f'; c.lineWidth = 4
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        c.beginPath(); c.moveTo(wx + Math.cos(a) * 74, wy + Math.sin(a) * 74)
        c.lineTo(wx + Math.cos(a) * 88, wy + Math.sin(a) * 88); c.stroke()
      }
      c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 32, wy - 48); c.moveTo(wx, wy); c.lineTo(wx - 44, wy - 14); c.stroke()
      c.fillStyle = '#f5d78c'; c.font = '700 38px Georgia, serif'; c.fillText('GENÈVE', 42, 146)
      c.fillStyle = '#ffffff'; c.font = '800 44px Georgia, serif'; c.fillText('AETERNUM', 42, 204)
      c.fillStyle = '#bde5d4'; c.font = '600 22px "Plus Jakarta Sans", sans-serif'; c.fillText('FIFTH AVENUE FLAGSHIP', 42, 300)
      c.fillText('PERPETUAL CALIBRE 89', 42, 336)
      c.fillStyle = '#e7c375'; c.font = '700 20px "JetBrains Mono", monospace'; c.fillText('725 FIFTH AVE · MANHATTAN', 42, 434)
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
    // 4: STUDIO PRO AUDIO · SONIC 3D
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#090b10'); g.addColorStop(1, '#1b1736')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      for (let i = 0; i < 24; i++) {
        const bx = 36 + i * 19, bh = 38 + Math.abs(Math.sin(i * 0.52)) * 130
        c.fillStyle = i % 2 ? '#59d7ff' : '#8b6cff'
        c.fillRect(bx, h - 76 - bh, 12, bh)
      }
      c.fillStyle = '#ffffff'; c.font = '900 54px "Plus Jakarta Sans", sans-serif'; c.fillText('SONIC STUDIO', 34, 118)
      c.fillStyle = '#5ee3ff'; c.font = '700 30px "Plus Jakarta Sans", sans-serif'; c.fillText('SPATIAL ACOUSTICS PRO', 34, 166)
      c.fillStyle = '#cbd6f0'; c.font = '600 24px "Plus Jakarta Sans", sans-serif'; c.fillText('HEAR EVERY CITY FREQUENCY', 34, 232)
    },
    // 5: APEX ATHLETICS NYC MARATHON
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#161b24'); g.addColorStop(0.6, '#273042'); g.addColorStop(1, '#e85325')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ff6a2b'
      c.beginPath(); c.moveTo(310, 0); c.lineTo(512, 0); c.lineTo(512, 512); c.lineTo(190, 512); c.closePath(); c.fill()
      c.fillStyle = '#ffffff'; c.font = '900 58px "Oswald", sans-serif'; c.fillText('OUTRUN', 34, 134)
      c.fillText('THE SKYLINE', 34, 198)
      c.fillStyle = '#ffe3cf'; c.font = '700 26px "Plus Jakarta Sans", sans-serif'; c.fillText('APEX CARBON RACER IV', 34, 268)
      c.fillStyle = '#111622'; c.fillRect(34, 386, 224, 54)
      c.fillStyle = '#ffffff'; c.font = '800 22px "Plus Jakarta Sans", sans-serif'; c.fillText('MANHATTAN RUN', 50, 421)
    },
    // 6: SOHO ESPRESSO & ROASTERY
    (c, w, h) => {
      c.fillStyle = '#f2e8d7'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#2d1c14'; c.fillRect(22, 22, w - 44, h - 44)
      const gx = w * 0.72, gy = h * 0.56
      c.fillStyle = '#f5ead6'; c.beginPath(); c.arc(gx, gy, 102, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#7c4526'; c.beginPath(); c.arc(gx, gy, 80, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#d49e6a'; c.beginPath(); c.arc(gx - 12, gy - 12, 42, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#f5e7cf'; c.font = '800 44px Georgia, serif'; c.fillText('SOHO', 46, 136)
      c.fillStyle = '#e5a96b'; c.font = '800 46px Georgia, serif'; c.fillText('ROASTERS', 46, 192)
      c.fillStyle = '#d8c2a6'; c.font = '600 22px "Plus Jakarta Sans", sans-serif'; c.fillText('SINGLE ORIGIN ESPRESSO', 46, 266)
      c.fillText('OPEN 6AM – MIDNIGHT', 46, 302)
      c.fillStyle = '#f5d2a4'; c.font = '700 20px "JetBrains Mono", monospace'; c.fillText('SPRING ST · NEW YORK', 46, 434)
    },
    // 7: PIXEL ARCADE / TIMES SQUARE EXPO
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#0b1840'); g.addColorStop(1, '#1253a4')
      c.fillStyle = g; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ff3864'; fillRoundedRect(c, 36, 40, w - 72, 92, 16); c.fill()
      c.fillStyle = '#ffffff'; c.font = '900 44px "Plus Jakarta Sans", sans-serif'; c.fillText('TIMES SQUARE', 64, 101)
      c.fillStyle = '#4ff0ff'; c.font = '800 50px "Plus Jakarta Sans", sans-serif'; c.fillText('ARCADE EXPO', 36, 226)
      c.fillStyle = '#ffe066'; c.font = '700 28px "Plus Jakarta Sans", sans-serif'; c.fillText('42ND ST & BROADWAY', 36, 286)
      for (let i = 0; i < 6; i++) {
        c.fillStyle = ['#4ff0ff', '#ffe066', '#ff5983', '#6effa0', '#4ff0ff', '#ffe066'][i]
        c.fillRect(36 + i * 74, 344, 56, 56)
      }
      c.fillStyle = '#d8ebff'; c.font = '700 22px "JetBrains Mono", monospace'; c.fillText('VR · SIMULATORS · LIVE TOURNAMENT', 36, 456)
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
      const flushOut = 0.16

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
    metalness: 0.08
  })

  // 1. Exterior Wall-Mounted Real NYC Ad Billboards across Manhattan skyscrapers
  const sourceTowers = towers.length ? towers : lots.map(l => ({
    ...l,
    layers: [{ b: [l.x - l.w * 0.5, 0, l.z - l.d * 0.5, l.x + l.w * 0.5, (l.floors >= 16 ? Math.floor(l.floors * 0.18) : l.floors) * 4, l.z + l.d * 0.5] }]
  }))
  const wallBills = planWallBillboards(sourceTowers)
  if (wallBills.length) {
    const faceArrays = { pos: [], norm: [], uv: [], idx: [] }
    const frameGeo = new THREE.BoxGeometry(1, 1, 1)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a212b, metalness: 0.72, roughness: 0.34 })
    const frameMesh = new THREE.InstancedMesh(frameGeo, frameMat, wallBills.length)
    const hoodGeo = new THREE.BoxGeometry(1, 1, 1)
    const hoodMat = new THREE.MeshBasicMaterial({ color: 0xffe9be })
    const hoodMesh = new THREE.InstancedMesh(hoodGeo, hoodMat, wallBills.length)

    const mat4 = new THREE.Matrix4()
    const quat = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const vPos = new THREE.Vector3()
    const vScale = new THREE.Vector3()

    wallBills.forEach((b, i) => {
      const col = b.panel % 4, row = Math.floor(b.panel / 4)
      const u0 = col * 0.25 + 0.004, u1 = (col + 1) * 0.25 - 0.004
      // Canvas image Y top=0 flips in WebGL UV (v=1 top, v=0 bottom)
      const v1 = 1 - row * 0.5 - 0.006, v0 = 1 - (row + 1) * 0.5 + 0.006
      addPlaneQuad(faceArrays, b.x + b.nx * 0.09, b.y, b.z + b.nz * 0.09, b.yaw, b.width, b.height, u0, v0, u1, v1)

      quat.setFromEuler(euler.set(0, b.yaw, 0))
      vPos.set(b.x - b.nx * 0.02, b.y, b.z - b.nz * 0.02)
      vScale.set(b.width + 0.6, b.height + 0.6, 0.22)
      mat4.compose(vPos, quat, vScale)
      frameMesh.setMatrixAt(i, mat4)

      vPos.set(b.x + b.nx * 0.24, b.y + b.height * 0.5 + 0.22, b.z + b.nz * 0.24)
      vScale.set(b.width * 0.88, 0.14, 0.42)
      mat4.compose(vPos, quat, vScale)
      hoodMesh.setMatrixAt(i, mat4)
    })

    const billGeo = new THREE.BufferGeometry()
    billGeo.setAttribute('position', new THREE.Float32BufferAttribute(faceArrays.pos, 3))
    billGeo.setAttribute('normal', new THREE.Float32BufferAttribute(faceArrays.norm, 3))
    billGeo.setAttribute('uv', new THREE.Float32BufferAttribute(faceArrays.uv, 2))
    billGeo.setIndex(faceArrays.idx)
    const billMesh = new THREE.Mesh(billGeo, billboardMat)
    billMesh.name = 'NYC Wall Ad Billboards'
    billMesh.castShadow = false
    billMesh.receiveShadow = true
    group.add(billMesh, frameMesh, hoodMesh)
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
  for (let i = 0; i < tktsSteps; i++) {
    const stepD = 15.2 - i * 1.15
    const stepY = 0.24 + i * 0.44
    const stepZ = -13.5 - i * 0.58
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(19, 0.44, 1.35), tktsRedMat)
    stepMesh.position.set(0, stepY, stepZ)
    stepMesh.castShadow = stepMesh.receiveShadow = true
    tsRoot.add(stepMesh)
    registerSolid(0, stepY, stepZ, 19, 0.44, 1.35)
    // Crisp glowing white riser strip
    const riser = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.08, 0.06), new THREE.MeshBasicMaterial({ color: 0xffc7c7 }))
    riser.position.set(0, stepY + 0.16, stepZ + 0.68)
    tsRoot.add(riser)
  }
  const tktsBacking = new THREE.Mesh(new THREE.BoxGeometry(19, 4.4, 5.2), new THREE.MeshStandardMaterial({ color: 0x74101c, roughness: 0.42 }))
  tktsBacking.position.set(0, 2.2, -21.2)
  tktsBacking.castShadow = tktsBacking.receiveShadow = true
  tsRoot.add(tktsBacking)
  registerSolid(0, 2.2, -21.2, 19, 4.4, 5.2)
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 13.5), glassRailMat)
    rail.position.set(s * 9.55, 2.9, -17.5)
    rail.rotation.x = -0.35
    tsRoot.add(rail)
  }
  // Glowing TKTS sign above booth rear
  const tktsSign = new THREE.Mesh(new THREE.BoxGeometry(12, 1.5, 0.3), new THREE.MeshBasicMaterial({ color: 0xff3b4d }))
  tktsSign.position.set(0, 4.9, -23.6)
  tsRoot.add(tktsSign)

  // One Times Square Megascreen Tower (south sector z = +16 local)
  const darkTowerMat = new THREE.MeshStandardMaterial({ color: 0x161c26, metalness: 0.72, roughness: 0.28 })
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
      { x: 0, z: 16 - 7.18, yaw: Math.PI, w: 14.2, p: (sp.panel + 0) % 8 },
      { x: 0, z: 16 + 7.18, yaw: 0, w: 14.2, p: (sp.panel + 2) % 8 },
      { x: 7.88, z: 16, yaw: Math.PI * 0.5, w: 12.8, p: (sp.panel + 4) % 8 },
      { x: -7.88, z: 16, yaw: -Math.PI * 0.5, w: 12.8, p: (sp.panel + 6) % 8 }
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
  for (const side of [-1, 1]) {
    const wx = side * 29.5
    const thH = 26
    const wing = new THREE.Mesh(new THREE.BoxGeometry(14, thH, 54), darkTowerMat)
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
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 13.5), marqMat)
      canopy.position.set(wx - side * 8.6, 5.2, mz)
      tsRoot.add(canopy)
      const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.24, 13.65), new THREE.MeshBasicMaterial({ color: 0xffe49c }))
      trimStrip.position.set(wx - side * 8.6, 6.1, mz)
      tsRoot.add(trimStrip)
    }

    // Large theater LED banners overlooking the square
    const yaw = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5
    const faceX = wx - side * 7.08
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
    center: TIMES_SQUARE_CENTER,
    update,
    groundAt,
    ray,
    setVisible(v) { group.visible = !!v },
    dispose() {
      adMap.dispose(); adEmissiveMap.dispose(); billboardMat.dispose()
      if (plazaTex) plazaTex.dispose()
      scene.remove(group)
    }
  }
}

import * as T from 'three'

// Sub-level B1 Stark Tower Garage & Hall of Armor inspired by Tony Stark's
// sloped-concrete workshop (industrial dome pendants, circular steel-grate
// armor platform, Dum-E robotic arms, angled clerestory coastal daylight
// windows, parked supercars, dual cyan holo monitors, illuminated 7-bay Hall
// of Armor displaying REAL cloned armor models, and South Flight Exit Bay).
// Placed cleanly underground beneath Stark Tower (x=52, z=0, y=-42) so it
// never overlaps the Manhattan skyscraper exterior, STARK sign, or harbor.
export const STARK_GARAGE = {
  x: 52,
  y: -42,
  z: 0,
  halfW: 21,
  halfD: 15.5,
  tunnelLen: 72,
  exitEndZ: 15.5 + 72,
  ceilingH: 9.8,
  gantryLocalX: 0,
  gantryLocalZ: 1.8,
  elevatorLocalX: -15.5,
  elevatorLocalZ: -10.5,
  exitLocalX: 0,
  exitLocalZ: 13.8
}

export const STARK_GARAGE_GANTRY_POS = {
  x: STARK_GARAGE.x + STARK_GARAGE.gantryLocalX,
  y: STARK_GARAGE.y,
  z: STARK_GARAGE.z + STARK_GARAGE.gantryLocalZ
}

export const STARK_TOWER_FLOORS = [
  {id: 'penthouse', code: 'PH', label: 'Penthouse Deck', meta: '188 m · Balcony launch, lab & bar'},
  {id: 'hangar', code: 'HG', label: 'Launch Hangar', meta: '146 m · Enclosed launch pad runway to city'},
  {id: 'garage', code: 'B1', label: 'Garage & Hall of Armor', meta: 'Sub-level · Suit gantry, forge, supercars & exit tunnel'},
  {id: 'lobby', code: 'L', label: 'Plaza Lobby', meta: 'Ground · Manhattan street access'}
]

export const STARK_GARAGE_STATIONS = [
  {id: 'elevator', x: STARK_GARAGE.elevatorLocalX, z: STARK_GARAGE.elevatorLocalZ, r: 4.0, prompt: '[G] Stark Elevator · Choose Floor (PH / HG / B1 / L)'},
  {id: 'exit', x: STARK_GARAGE.exitLocalX, z: STARK_GARAGE.exitLocalZ, r: 4.8, prompt: '[G] Launch Pad Tunnel · Boost Through Pad to Exit to Manhattan'},
  {id: 'forge', x: -7.8, z: -2.2, r: 3.6, prompt: '[G] Suit Forge Holo-Screen · Craft & Tune Armor'},
  {id: 'hall', x: 0, z: -10.2, r: 4.2, prompt: '[G] Hall of Armor · Enter Showcase Gallery'},
  {id: 'bench', x: 7.4, z: -2.0, r: 3.5, prompt: '[G] Diagnostic Rig · Full Repair & Overcharge'},
  {id: 'tech', x: -8.2, z: 6.2, r: 3.4, prompt: '[G] Stark Tech Terminal · Upgrade Systems'},
  {id: 'cars', x: 12.0, z: 2.5, r: 4.2, prompt: '[G] Supercar Bay · Test-Drive on Grand Prix Circuit'}
]

// Default 7 iconic armor indices shown inside the glowing Hall of Armor bays
// (Titan/Classic, Mark 50, Mark 85, Starboost, Stealth, Silver Centurion, Model 51)
export const HALL_DISPLAY_SUITS = [0, 27, 30, 31, 33, 34, 35]

export function findGarageStation(localX, localZ) {
  let best = null
  let bestDistSq = Infinity
  for (const st of STARK_GARAGE_STATIONS) {
    const dx = localX - st.x
    const dz = localZ - st.z
    const d2 = dx * dx + dz * dz
    if (d2 <= st.r * st.r && d2 < bestDistSq) {
      best = st
      bestDistSq = d2
    }
  }
  return best
}

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function seeded(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Crisp 512px architectural board-formed concrete (albedo + bump map, 4x faster upload)
function makeConcreteMaps() {
  const c = makeCanvas(512, 512)
  const b = makeCanvas(512, 512)
  if (!c || !b) return {map: null, bumpMap: null}
  const ctx = c.getContext('2d')
  const bctx = b.getContext('2d')
  const rng = seeded(4117)

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512)
  baseGrad.addColorStop(0, '#968773')
  baseGrad.addColorStop(0.5, '#a89a85')
  baseGrad.addColorStop(0.86, '#928370')
  baseGrad.addColorStop(1, '#716556')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, 512, 512)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, 512, 512)

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const shade = Math.round((rng() - 0.5) * 18)
      ctx.fillStyle = shade >= 0 ? `rgba(255,244,225,${shade / 260})` : `rgba(42,34,26,${-shade / 220})`
      ctx.fillRect(col * 128 + 1, row * 128 + 1, 126, 126)
    }
  }

  for (let i = 0; i < 3600; i++) {
    const x = rng() * 512
    const y = rng() * 512
    const s = 1 + rng() * 2.2
    const dark = rng() > 0.45
    const a = 0.03 + rng() * 0.065
    ctx.fillStyle = dark ? `rgba(45,36,26,${a})` : `rgba(255,246,232,${a * 0.72})`
    ctx.fillRect(x, y, s, s)
    bctx.fillStyle = dark ? `rgba(45,45,45,${a * 1.4})` : `rgba(215,215,215,${a * 1.2})`
    bctx.fillRect(x, y, s, s)
  }

  for (let y = 0; y < 512; y += 16) {
    const a = 0.025 + rng() * 0.03
    ctx.fillStyle = `rgba(52,42,32,${a})`
    ctx.fillRect(0, y, 512, 1)
    bctx.fillStyle = 'rgba(55,55,55,0.35)'
    bctx.fillRect(0, y, 512, 1)
  }

  ctx.strokeStyle = 'rgba(38,31,24,0.55)'
  ctx.lineWidth = 2.5
  bctx.strokeStyle = '#202020'
  bctx.lineWidth = 3.5
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke()
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, 512); bctx.stroke()
    bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(512, p); bctx.stroke()
  }

  ctx.strokeStyle = 'rgba(255,244,226,0.18)'
  ctx.lineWidth = 1.2
  for (let p = 0; p < 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p + 2, 0); ctx.lineTo(p + 2, 512); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p + 2); ctx.lineTo(512, p + 2); ctx.stroke()
  }

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      for (const ox of [24, 104]) {
        for (const oy of [24, 104]) {
          const hx = col * 128 + ox
          const hy = row * 128 + oy
          const drip = ctx.createLinearGradient(hx, hy, hx, hy + 16)
          drip.addColorStop(0, 'rgba(38,31,24,0.3)')
          drip.addColorStop(1, 'rgba(38,31,24,0)')
          ctx.fillStyle = drip
          ctx.fillRect(hx - 1, hy, 2, 16)
          ctx.fillStyle = 'rgba(32,26,20,0.75)'
          ctx.beginPath(); ctx.arc(hx, hy, 2.8, 0, Math.PI * 2); ctx.fill()
          bctx.fillStyle = '#181818'
          bctx.beginPath(); bctx.arc(hx, hy, 3, 0, Math.PI * 2); bctx.fill()
        }
      }
    }
  }

  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(3, 2)
  map.colorSpace = T.SRGBColorSpace
  const bumpMap = new T.CanvasTexture(b)
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping
  bumpMap.repeat.set(3, 2)
  return {map, bumpMap}
}

// Crisp 512px troweled garage concrete floor (expansion joints, subtle sheen variation)
function makeFloorMaps() {
  const c = makeCanvas(512, 512)
  const b = makeCanvas(512, 512)
  if (!c || !b) return {map: null, bumpMap: null}
  const ctx = c.getContext('2d')
  const bctx = b.getContext('2d')
  const rng = seeded(8821)

  ctx.fillStyle = '#50545b'
  ctx.fillRect(0, 0, 512, 512)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, 512, 512)

  for (let i = 0; i < 28; i++) {
    const cx = rng() * 512
    const cy = rng() * 512
    const r = 20 + rng() * 64
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r)
    const light = rng() > 0.48
    grad.addColorStop(0, light ? 'rgba(130,138,148,0.16)' : 'rgba(22,25,30,0.2)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
  }

  for (let i = 0; i < 3800; i++) {
    const x = rng() * 512
    const y = rng() * 512
    const a = 0.03 + rng() * 0.06
    const dark = rng() > 0.5
    ctx.fillStyle = dark ? `rgba(20,22,26,${a})` : `rgba(220,225,232,${a * 0.65})`
    ctx.fillRect(x, y, 1.5, 1.5)
    bctx.fillStyle = dark ? `rgba(55,55,55,${a * 1.4})` : `rgba(195,195,195,${a * 1.2})`
    bctx.fillRect(x, y, 1.5, 1.5)
  }

  ctx.strokeStyle = 'rgba(18,20,24,0.72)'
  ctx.lineWidth = 2.5
  bctx.strokeStyle = '#181818'
  bctx.lineWidth = 3.5
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke()
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, 512); bctx.stroke()
    bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(512, p); bctx.stroke()
  }

  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(4, 3)
  map.colorSpace = T.SRGBColorSpace
  const bumpMap = new T.CanvasTexture(b)
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping
  bumpMap.repeat.set(4, 3)
  return {map, bumpMap}
}

function makeGrateTex() {
  const c = makeCanvas(512, 512)
  if (!c) return null
  const ctx = c.getContext('2d')
  const cx = 256, cy = 256
  ctx.fillStyle = '#141a22'
  ctx.fillRect(0, 0, 512, 512)

  ctx.strokeStyle = '#2d3745'
  ctx.lineWidth = 12
  ctx.beginPath(); ctx.arc(cx, cy, 244, 0, Math.PI * 2); ctx.stroke()

  ctx.strokeStyle = '#404e60'
  ctx.lineWidth = 4
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72)
    ctx.lineTo(cx + Math.cos(a) * 242, cy + Math.sin(a) * 242)
    ctx.stroke()
  }

  for (let r = 84; r <= 236; r += 16) {
    ctx.strokeStyle = r % 32 === 0 ? '#5c6e82' : '#263242'
    ctx.lineWidth = r % 32 === 0 ? 3.5 : 2.2
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
  }

  ctx.strokeStyle = '#66e8ff'
  ctx.lineWidth = 2.5
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2 + 0.08
    ctx.beginPath(); ctx.arc(cx, cy, 222, a0, a0 + 0.24); ctx.stroke()
  }

  const grad = ctx.createRadialGradient(cx, cy, 9, cx, cy, 81)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.45, '#b6f6ff')
  grad.addColorStop(0.75, '#34b4e0')
  grad.addColorStop(1, '#0b131e')
  ctx.fillStyle = grad
  ctx.beginPath(); ctx.arc(cx, cy, 81, 0, Math.PI * 2); ctx.fill()

  ctx.strokeStyle = '#182430'
  ctx.lineWidth = 3.5
  for (let x = cx - 70; x <= cx + 70; x += 11) {
    ctx.beginPath(); ctx.moveTo(x, cy - 75); ctx.lineTo(x, cy + 75); ctx.stroke()
  }
  ctx.strokeStyle = '#e8fbff'
  ctx.lineWidth = 4.5
  ctx.beginPath(); ctx.arc(cx, cy, 79, 0, Math.PI * 2); ctx.stroke()

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function makeHazardStripeTex() {
  const c = makeCanvas(256, 64)
  if (!c) return null
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#1b1f25'
  ctx.fillRect(0, 0, 256, 64)
  ctx.fillStyle = '#e6ad2a'
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 64)
    ctx.lineTo(x + 22, 64)
    ctx.lineTo(x + 54, 0)
    ctx.lineTo(x + 32, 0)
    ctx.closePath()
    ctx.fill()
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(4, 1)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function makeCoastalWindowTex(withSkyline = false) {
  const c = makeCanvas(1024, 512)
  if (!c) return null
  const ctx = c.getContext('2d')
  // Deep daylight Rayleigh gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 355)
  sky.addColorStop(0, '#215ea8')
  sky.addColorStop(0.42, '#5e9fd9')
  sky.addColorStop(0.76, '#b7d7f0')
  sky.addColorStop(1, '#eaf2f9')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1024, 355)

  // Warm atmospheric solar glow (upper right)
  const sun = ctx.createRadialGradient(780, 108, 6, 780, 108, 280)
  sun.addColorStop(0, 'rgba(255,250,232,0.92)')
  sun.addColorStop(0.28, 'rgba(255,235,190,0.42)')
  sun.addColorStop(0.65, 'rgba(255,224,170,0.12)')
  sun.addColorStop(1, 'rgba(255,224,170,0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, 1024, 355)

  // Soft layered atmospheric cloud wisps (radial gradients — no hard oval cutouts)
  const drawCloudBank = (cx, cy, w, h, alpha) => {
    for (let i = 0; i < 9; i++) {
      const ox = ((i - 4) / 4) * w * 0.42 + Math.sin(i * 2.3 + cx * 0.01) * w * 0.09
      const oy = Math.cos(i * 1.7 + cy * 0.02) * h * 0.24 - (i % 2 ? h * 0.1 : 0)
      const r = h * (0.68 + ((i * 37) % 10) * 0.05)
      const g = ctx.createRadialGradient(cx + ox, cy + oy - r * 0.2, r * 0.08, cx + ox, cy + oy, r)
      g.addColorStop(0, `rgba(255,255,255,${alpha})`)
      g.addColorStop(0.55, `rgba(232,240,250,${alpha * 0.62})`)
      g.addColorStop(1, 'rgba(205,222,242,0)')
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill()
    }
  }
  drawCloudBank(210, 125, 290, 62, 0.56)
  drawCloudBank(540, 92, 340, 56, 0.46)
  drawCloudBank(820, 168, 250, 48, 0.42)
  drawCloudBank(390, 212, 220, 38, 0.34)

  // Distant atmospheric harbor horizon
  const sea = ctx.createLinearGradient(0, 345, 0, 512)
  sea.addColorStop(0, '#5a8ab0')
  sea.addColorStop(0.18, '#38688c')
  sea.addColorStop(1, '#183750')
  ctx.fillStyle = sea
  ctx.fillRect(0, 345, 1024, 167)

  // Subtle sunlit water shimmer ripples
  for (let y = 352; y < 508; y += 5) {
    const t = (y - 345) / 167
    const w = 18 + t * 88
    ctx.fillStyle = `rgba(230,244,255,${0.14 - t * 0.08})`
    for (let x = 0; x < 1024; x += w * 1.45) {
      const off = (y * 13) % 90
      ctx.fillRect(x + off * 0.4, y, w * 0.55, 1.8)
    }
  }

  if (withSkyline) {
    // Distant hazy Manhattan skyscraper silhouettes along the bright horizon
    const towers = [
      [18, 130, 54], [76, 178, 42], [122, 118, 62], [190, 212, 48],
      [244, 152, 58], [308, 102, 46], [360, 174, 52], [418, 240, 44],
      [468, 166, 60], [534, 128, 48], [588, 206, 56], [650, 148, 44],
      [702, 188, 64], [774, 116, 48], [830, 164, 58], [894, 132, 50], [952, 178, 70]
    ]
    for (let i = 0; i < towers.length; i++) {
      const [bx, bh, bw] = towers[i]
      const by = 355 - bh
      const shade = 112 + (i % 4) * 14
      const g = ctx.createLinearGradient(bx, by, bx + bw, 355)
      g.addColorStop(0, `rgba(${shade + 22},${shade + 38},${shade + 60},0.62)`)
      g.addColorStop(1, `rgba(${shade + 56},${shade + 72},${shade + 92},0.34)`)
      ctx.fillStyle = g
      ctx.fillRect(bx, by, bw, bh)
      // Subtle sunlit glass rim
      ctx.fillStyle = 'rgba(240,248,255,0.22)'
      ctx.fillRect(bx + bw - 4, by, 4, bh)
      // Faint horizontal curtain-wall mullions
      ctx.fillStyle = 'rgba(255,255,255,0.1)'
      for (let wy = by + 10; wy < 350; wy += 12) ctx.fillRect(bx + 4, wy, bw - 8, 1.5)
    }
    // Lower atmospheric mist band unifying skyline & exit threshold
    const mist = ctx.createLinearGradient(0, 290, 0, 415)
    mist.addColorStop(0, 'rgba(218,234,248,0)')
    mist.addColorStop(0.55, 'rgba(220,236,250,0.48)')
    mist.addColorStop(1, 'rgba(186,214,238,0.12)')
    ctx.fillStyle = mist
    ctx.fillRect(0, 290, 1024, 125)
  }

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeHoloScreenTex(title, subtitle, mode = 'blueprint') {
  const c = makeCanvas(768, 480)
  if (!c) return null
  const ctx = c.getContext('2d')
  const bg = ctx.createLinearGradient(0, 0, 0, 480)
  bg.addColorStop(0, 'rgba(6,30,52,0.94)')
  bg.addColorStop(1, 'rgba(3,14,28,0.97)')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 768, 480)

  ctx.strokeStyle = 'rgba(92,226,255,0.13)'
  ctx.lineWidth = 1.5
  for (let x = 0; x < 768; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 480); ctx.stroke() }
  for (let y = 0; y < 480; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(768, y); ctx.stroke() }

  ctx.strokeStyle = '#62eaff'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, 748, 460)

  ctx.fillStyle = 'rgba(72,216,255,0.2)'
  ctx.fillRect(14, 14, 740, 62)
  ctx.fillStyle = '#dcfaff'
  ctx.font = '800 32px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText(title, 30, 56)
  ctx.fillStyle = '#7ce4ff'
  ctx.font = '700 18px ui-monospace, monospace'
  ctx.fillText(subtitle, 30, 106)

  ctx.save()
  ctx.translate(230, 290)
  ctx.strokeStyle = '#6ceeff'
  ctx.lineWidth = 3.5
  for (const r of [64, 104, 132]) {
    ctx.globalAlpha = r === 104 ? 0.9 : 0.42
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.globalAlpha = 1
  if (mode === 'armor') {
    ctx.fillStyle = 'rgba(108,238,255,0.18)'
    ctx.beginPath(); ctx.moveTo(0, -102); ctx.lineTo(54, -50); ctx.lineTo(48, 56); ctx.lineTo(0, 92); ctx.lineTo(-48, 56); ctx.lineTo(-54, -50); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#eaffff'
    ctx.fillRect(-30, -18, 24, 10)
    ctx.fillRect(6, -18, 24, 10)
    ctx.beginPath(); ctx.arc(0, 36, 15, 0, Math.PI * 2); ctx.stroke()
  } else {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 66, Math.sin(a) * 66); ctx.lineTo(Math.cos(a) * 100, Math.sin(a) * 100); ctx.stroke()
    }
    ctx.fillStyle = '#d8fcff'
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(32, 26); ctx.lineTo(-32, 26); ctx.closePath(); ctx.fill()
  }
  ctx.restore()

  const metrics = mode === 'armor'
    ? [['THRUST', 0.92], ['SHIELD', 0.85], ['REPULSOR', 0.89], ['THERMAL', 0.74]]
    : [['OUTPUT', 0.96], ['ALLOY', 0.83], ['STABILITY', 0.91], ['SYNC', 0.79]]
  ctx.font = '700 18px ui-monospace, monospace'
  metrics.forEach(([label, pct], i) => {
    const y = 176 + i * 66
    ctx.fillStyle = '#a6ecff'
    ctx.fillText(label, 428, y)
    ctx.fillStyle = 'rgba(102,232,255,0.2)'
    ctx.fillRect(428, y + 12, 290, 18)
    ctx.fillStyle = i % 2 === 0 ? '#66e8ff' : '#ffc85a'
    ctx.fillRect(428, y + 12, Math.round(290 * pct), 18)
  })
  ctx.fillStyle = '#ffc85a'
  ctx.font = '800 19px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText('PRESS [G] TO INTERACT', 428, 444)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function makeSignTex(text, sub, accent = '#66e8ff') {
  const c = makeCanvas(768, 160)
  if (!c) return null
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#070e18'
  ctx.fillRect(0, 0, 768, 160)
  ctx.strokeStyle = accent
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 756, 148)
  ctx.fillStyle = '#eefaff'
  ctx.font = '800 50px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(text, 384, 78)
  ctx.fillStyle = accent
  ctx.font = '700 22px ui-monospace, monospace'
  ctx.fillText(sub, 384, 122)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function buildSupercar(bodyColor, accentColor, mats) {
  const g = new T.Group()
  const paint = new T.MeshStandardMaterial({color: bodyColor, metalness: 0.82, roughness: 0.18})
  // Grounded soft contact shadow plate
  const shadowPlate = new T.Mesh(new T.PlaneGeometry(2.6, 5.2), mats.contactShadow)
  shadowPlate.rotation.x = -Math.PI / 2; shadowPlate.position.y = 0.02
  const lower = new T.Mesh(new T.BoxGeometry(2.12, 0.52, 4.72), paint)
  lower.position.y = 0.54
  const splitter = new T.Mesh(new T.BoxGeometry(2.18, 0.09, 4.86), mats.darkSteel)
  splitter.position.y = 0.28
  const hood = new T.Mesh(new T.BoxGeometry(1.94, 0.22, 1.6), paint)
  hood.position.set(0, 0.82, 1.38); hood.rotation.x = 0.15
  const intakeL = new T.Mesh(new T.BoxGeometry(0.16, 0.3, 1.15), mats.darkSteel)
  intakeL.position.set(-1.04, 0.54, -0.35)
  const intakeR = intakeL.clone(); intakeR.position.x = 1.04
  const cabin = new T.Mesh(new T.BoxGeometry(1.66, 0.52, 2.05), mats.carGlass)
  cabin.position.set(0, 1.04, -0.15)
  const roof = new T.Mesh(new T.BoxGeometry(1.5, 0.09, 1.38), paint)
  roof.position.set(0, 1.32, -0.22)
  const wing = new T.Mesh(new T.BoxGeometry(1.92, 0.08, 0.36), mats.darkSteel)
  wing.position.set(0, 1.1, -2.2)
  const wingStrutL = new T.Mesh(new T.BoxGeometry(0.08, 0.32, 0.2), mats.darkSteel)
  wingStrutL.position.set(-0.55, 0.92, -2.18)
  const wingStrutR = wingStrutL.clone(); wingStrutR.position.x = 0.55
  const headL = new T.Mesh(new T.BoxGeometry(0.48, 0.08, 0.08), mats.lampWhite)
  headL.position.set(-0.62, 0.72, 2.37)
  const headR = headL.clone(); headR.position.x = 0.62
  const tail = new T.Mesh(new T.BoxGeometry(1.78, 0.09, 0.06), new T.MeshBasicMaterial({color: accentColor}))
  tail.position.set(0, 0.76, -2.37)
  const wheelGeo = new T.CylinderGeometry(0.37, 0.37, 0.3, 18)
  wheelGeo.rotateZ(Math.PI / 2)
  const rimGeo = new T.CylinderGeometry(0.22, 0.22, 0.32, 12)
  rimGeo.rotateZ(Math.PI / 2)
  for (const wx of [-1.05, 1.05]) {
    for (const wz of [-1.45, 1.45]) {
      const tire = new T.Mesh(wheelGeo, mats.rubber)
      tire.position.set(wx, 0.37, wz)
      const rim = new T.Mesh(rimGeo, mats.chrome)
      rim.position.set(wx, 0.37, wz)
      g.add(tire, rim)
    }
  }
  g.add(shadowPlate, lower, splitter, hood, intakeL, intakeR, cabin, roof, wing, wingStrutL, wingStrutR, headL, headR, tail)
  return g
}

function buildFallbackArmor(primaryHex, edgeHex, coreHex, mats) {
  const g = new T.Group()
  const primary = new T.MeshStandardMaterial({color: primaryHex, metalness: 0.78, roughness: 0.24})
  const edge = new T.MeshStandardMaterial({color: edgeHex, metalness: 0.85, roughness: 0.22})
  const core = new T.MeshBasicMaterial({color: coreHex})
  for (const sx of [-0.19, 0.19]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.22, 0.92, 0.24), primary)
    leg.position.set(sx, 0.48, 0)
    const knee = new T.Mesh(new T.BoxGeometry(0.24, 0.14, 0.27), edge)
    knee.position.set(sx, 0.56, 0.02)
    g.add(leg, knee)
  }
  const torso = new T.Mesh(new T.BoxGeometry(0.62, 0.68, 0.34), primary)
  torso.position.set(0, 1.28, 0)
  const chestPlate = new T.Mesh(new T.BoxGeometry(0.68, 0.32, 0.38), edge)
  chestPlate.position.set(0, 1.44, 0.02)
  const arc = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.06, 12), core)
  arc.rotation.x = Math.PI / 2; arc.position.set(0, 1.44, 0.21)
  for (const sx of [-0.42, 0.42]) {
    const pauldron = new T.Mesh(new T.BoxGeometry(0.28, 0.22, 0.32), edge)
    pauldron.position.set(sx, 1.54, 0)
    const arm = new T.Mesh(new T.BoxGeometry(0.18, 0.68, 0.2), primary)
    arm.position.set(sx * 1.06, 1.14, 0)
    const palm = new T.Mesh(new T.SphereGeometry(0.055, 8, 8), core)
    palm.position.set(sx * 1.06, 0.78, 0.06)
    g.add(pauldron, arm, palm)
  }
  const helm = new T.Mesh(new T.BoxGeometry(0.3, 0.34, 0.32), primary)
  helm.position.set(0, 1.84, 0.02)
  const face = new T.Mesh(new T.BoxGeometry(0.24, 0.24, 0.06), edge)
  face.position.set(0, 1.84, 0.17)
  const eyes = new T.Mesh(new T.BoxGeometry(0.2, 0.045, 0.04), mats.lampWhite)
  eyes.position.set(0, 1.88, 0.2)
  g.add(torso, chestPlate, arc, helm, face, eyes)
  return g
}

function buildRobotArm(mats) {
  const base = new T.Group()
  const plinth = new T.Mesh(new T.CylinderGeometry(0.58, 0.74, 0.44, 18), mats.darkSteel)
  plinth.position.y = 0.22
  const bolts = new T.Mesh(new T.TorusGeometry(0.62, 0.04, 6, 16), mats.chrome)
  bolts.rotation.x = Math.PI / 2; bolts.position.y = 0.44
  const collar = new T.Mesh(new T.CylinderGeometry(0.42, 0.48, 0.28, 16), mats.hazardYellow)
  collar.position.y = 0.56
  const pivot = new T.Group(); pivot.position.y = 0.7
  const lower = new T.Mesh(new T.BoxGeometry(0.34, 1.6, 0.38), mats.darkSteel)
  lower.position.y = 0.78
  const piston = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.2, 8), mats.chrome)
  piston.position.set(0, 0.85, -0.26)
  const elbow = new T.Group(); elbow.position.y = 1.54
  const joint = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.46, 14), mats.hazardYellow)
  joint.rotation.z = Math.PI / 2
  const upper = new T.Mesh(new T.BoxGeometry(0.22, 0.26, 1.5), mats.chrome)
  upper.position.z = 0.7
  const claw = new T.Mesh(new T.BoxGeometry(0.38, 0.28, 0.32), mats.darkSteel)
  claw.position.z = 1.46
  const tipLight = new T.Mesh(new T.SphereGeometry(0.06, 8, 8), mats.cyanGlow)
  tipLight.position.set(0, 0, 1.62)
  elbow.add(joint, upper, claw, tipLight)
  pivot.add(lower, piston, elbow)
  base.add(plinth, bolts, collar, pivot)
  return {base, pivot, elbow}
}

export function createStarkGarage(scene) {
  const {x: gx, y: gy, z: gz, halfW, halfD, ceilingH} = STARK_GARAGE
  const root = new T.Group()
  root.name = 'Stark Tower B1 Garage & Hall of Armor'
  root.position.set(gx, gy, gz)
  root.visible = false
  scene.add(root)

  const wallMaps = makeConcreteMaps()
  const floorMaps = makeFloorMaps()
  const grateTex = makeGrateTex()
  const coastalTex = makeCoastalWindowTex(false)
  const exitPortalTex = makeCoastalWindowTex(true)
  const forgeScreenTex = makeHoloScreenTex('SUIT FORGE · MK-SYS', 'CHRONOVIUM & ALLOY BENCH', 'blueprint')
  const techScreenTex = makeHoloScreenTex('STARK DIAGNOSTICS', 'ARMOR TELEMETRY & OUTPUT', 'armor')
  const hallSignTex = makeSignTex('HALL OF ARMOR', 'SUB-LEVEL B1  ·  STARK WORKSHOP', '#66e8ff')
  const exitSignTex = makeSignTex('CITY EXIT · FLIGHT BAY', 'FLY OR PRESS [G] TO LAUNCH', '#ffc85a')
  const elevSignTex = makeSignTex('STARK ELEVATOR', 'PH · B1 · LOBBY  [G]', '#66e8ff')
  const hazardTex = makeHazardStripeTex()

  const mats = {
    concrete: new T.MeshStandardMaterial({
      color: 0xb6a893,
      map: wallMaps.map,
      bumpMap: wallMaps.bumpMap,
      bumpScale: 0.08,
      roughness: 0.91,
      metalness: 0.03,
      side: T.DoubleSide
    }),
    floor: new T.MeshStandardMaterial({
      color: 0x6e737a,
      map: floorMaps.map,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.045,
      roughness: 0.87,
      metalness: 0.08
    }),
    darkSteel: new T.MeshStandardMaterial({color: 0x1e2630, roughness: 0.36, metalness: 0.8}),
    chrome: new T.MeshStandardMaterial({color: 0xb4c0ce, roughness: 0.22, metalness: 0.9}),
    hazardYellow: new T.MeshStandardMaterial({color: 0xe3a829, roughness: 0.34, metalness: 0.52}),
    hazardStripe: hazardTex ? new T.MeshStandardMaterial({map: hazardTex, roughness: 0.65, metalness: 0.12}) : new T.MeshStandardMaterial({color: 0xe3a829, roughness: 0.65}),
    toolboxRed: new T.MeshStandardMaterial({color: 0xb22226, roughness: 0.34, metalness: 0.6}),
    oliveCrate: new T.MeshStandardMaterial({color: 0x4b563c, roughness: 0.78, metalness: 0.08}),
    rubber: new T.MeshStandardMaterial({color: 0x16181c, roughness: 0.92, metalness: 0.04}),
    carGlass: new T.MeshStandardMaterial({color: 0x142638, roughness: 0.1, metalness: 0.72}),
    contactShadow: new T.MeshBasicMaterial({color: 0x05070a, transparent: true, opacity: 0.52, depthWrite: false}),
    cyanGlow: new T.MeshBasicMaterial({color: 0x6ceeff}),
    lampWhite: new T.MeshBasicMaterial({color: 0xfff5e2}),
    warmWash: new T.MeshBasicMaterial({color: 0xffd7a1}),
    glassPane: new T.MeshBasicMaterial({color: 0x99dcff, transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide}),
    grate: new T.MeshStandardMaterial({color: 0xffffff, map: grateTex, roughness: 0.38, metalness: 0.78}),
    coastal: coastalTex ? new T.MeshBasicMaterial({map: coastalTex, side: T.DoubleSide}) : new T.MeshBasicMaterial({color: 0x8cc2ec, side: T.DoubleSide}),
    exitPortal: exitPortalTex ? new T.MeshBasicMaterial({map: exitPortalTex, side: T.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}) : new T.MeshBasicMaterial({color: 0x8cc2ec, side: T.FrontSide}),
    forgeScreen: forgeScreenTex ? new T.MeshBasicMaterial({map: forgeScreenTex, transparent: true, opacity: 0.96, side: T.DoubleSide}) : new T.MeshBasicMaterial({color: 0x49d8ff, side: T.DoubleSide}),
    techScreen: techScreenTex ? new T.MeshBasicMaterial({map: techScreenTex, transparent: true, opacity: 0.96, side: T.DoubleSide}) : new T.MeshBasicMaterial({color: 0x49d8ff, side: T.DoubleSide})
  }

  // Optimized 2-PointLight + Hemisphere lighting rig (crisp & ~2x faster inside B1 Garage!)
  const hemi = new T.HemisphereLight(0xebf5ff, 0x8d7256, 1.85)
  const keyWarm = new T.PointLight(0xffe1b5, 42, 62, 0.55)
  keyWarm.position.set(6.5, ceilingH - 1.3, 3.0)
  keyWarm.userData.noCull = true
  const hallCool = new T.PointLight(0x88efff, 40, 46, 0.6)
  hallCool.position.set(0, 4.6, -8.5)
  hallCool.userData.noCull = true
  root.add(hemi, keyWarm, hallCool)

  // Floor & flat concrete ceiling with structural coffer beams
  const floorMesh = new T.Mesh(new T.BoxGeometry(halfW * 2 + 4, 0.6, halfD * 2 + 4), mats.floor)
  floorMesh.position.y = -0.3; root.add(floorMesh)
  const ceilMesh = new T.Mesh(new T.BoxGeometry(halfW * 2 + 2, 0.6, halfD * 2 + 2), mats.concrete)
  ceilMesh.position.y = ceilingH + 0.3; root.add(ceilMesh)

  // Glowing recessed floor power channels connecting center gantry -> workbenches & exit
  for (const [cx, cz, cw, cd] of [
    [-4.8, 0.2, 5.2, 0.16],
    [4.6, 0.2, 5.2, 0.16],
    [0, 8.2, 0.22, 8.8],
    [0, -5.8, 0.22, 6.2]
  ]) {
    const strip = new T.Mesh(new T.BoxGeometry(cw, 0.025, cd), mats.cyanGlow)
    strip.position.set(cx, 0.015, cz); root.add(strip)
  }

  // Sloped brutalist concrete side walls (West & East) with heavy I-beam ribs & amber floor uplights
  const slopeTilt = 0.28
  for (const side of [-1, 1]) {
    const wall = new T.Mesh(new T.BoxGeometry(0.9, ceilingH + 1.6, halfD * 2 + 2), mats.concrete)
    wall.position.set(side * (halfW - 1.15), ceilingH * 0.5, 0)
    wall.rotation.z = side * slopeTilt
    root.add(wall)

    for (let rz = -12.4; rz <= 12.6; rz += 6.2) {
      const rib = new T.Mesh(new T.BoxGeometry(0.82, ceilingH + 1.3, 0.58), mats.darkSteel)
      rib.position.set(side * (halfW - 1.72), ceilingH * 0.5, rz)
      rib.rotation.z = side * slopeTilt
      root.add(rib)
      // Base gusset & subtle wall-wash uplight strip
      const gusset = new T.Mesh(new T.BoxGeometry(1.15, 0.65, 0.8), mats.darkSteel)
      gusset.position.set(side * (halfW - 2.95), 0.32, rz); root.add(gusset)
      const uplight = new T.Mesh(new T.BoxGeometry(0.18, 0.08, 1.3), mats.warmWash)
      uplight.position.set(side * (halfW - 2.65), 0.05, rz); root.add(uplight)
    }
  }

  // North concrete end wall + South concrete end wall split around 11.4m x 5.8m Launch Pad Tunnel mouth
  const northWall = new T.Mesh(new T.BoxGeometry(halfW * 2 + 2, ceilingH + 1, 0.8), mats.concrete)
  northWall.position.set(0, ceilingH * 0.5, -halfD - 0.3); root.add(northWall)
  const wingW = halfW + 1 - 5.7
  for (const side of [-1, 1]) {
    const southWing = new T.Mesh(new T.BoxGeometry(wingW, ceilingH + 1, 0.8), mats.concrete)
    southWing.position.set(side * (5.7 + wingW * 0.5), ceilingH * 0.5, halfD + 0.3)
    root.add(southWing)
  }
  const lintelH = ceilingH + 1 - 5.8
  const southLintel = new T.Mesh(new T.BoxGeometry(11.4, lintelH, 0.8), mats.concrete)
  southLintel.position.set(0, 5.8 + lintelH * 0.5, halfD + 0.3); root.add(southLintel)

  // Ceiling transverse dark-steel I-beams + industrial dome pendant lamps (zero heavy overdraw cones)
  for (let bz = -11.5; bz <= 12; bz += 5.8) {
    const beam = new T.Mesh(new T.BoxGeometry(halfW * 2 - 2, 0.68, 0.58), mats.darkSteel)
    beam.position.set(0, ceilingH - 0.34, bz); root.add(beam)
    for (const lx of [-10, 0, 10]) {
      const cord = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 1.38, 6), mats.darkSteel)
      cord.position.set(lx, ceilingH - 1.0, bz); root.add(cord)
      const shade = new T.Mesh(new T.ConeGeometry(0.48, 0.36, 12, 1, true), mats.darkSteel)
      shade.position.set(lx, ceilingH - 1.72, bz); root.add(shade)
      const bulb = new T.Mesh(new T.SphereGeometry(0.19, 8, 8), mats.lampWhite)
      bulb.position.set(lx, ceilingH - 1.82, bz); root.add(bulb)
      const rim = new T.Mesh(new T.TorusGeometry(0.48, 0.025, 6, 16), mats.warmWash)
      rim.rotation.x = Math.PI / 2; rim.position.set(lx, ceilingH - 1.9, bz); root.add(rim)
    }
  }
  // Overhead gantry crane bridge rail + yellow hoist trolley spanning center platform
  const craneRail = new T.Mesh(new T.BoxGeometry(16.5, 0.38, 0.42), mats.hazardYellow)
  craneRail.position.set(0, ceilingH - 1.25, STARK_GARAGE.gantryLocalZ); root.add(craneRail)
  const hoist = new T.Mesh(new T.BoxGeometry(1.4, 0.55, 0.72), mats.darkSteel)
  hoist.position.set(0, ceilingH - 1.68, STARK_GARAGE.gantryLocalZ); root.add(hoist)
  for (const hx of [-7.8, 7.8]) {
    const bracket = new T.Mesh(new T.BoxGeometry(0.42, 0.9, 0.56), mats.darkSteel)
    bracket.position.set(hx, ceilingH - 0.85, STARK_GARAGE.gantryLocalZ); root.add(bracket)
  }

  // Overhead exhaust duct running along West ceiling edge to circular louver vents
  const duct = new T.Mesh(new T.CylinderGeometry(0.48, 0.48, 22, 14), mats.chrome)
  duct.rotation.x = Math.PI / 2
  duct.position.set(-halfW + 3.6, 7.6, 0); root.add(duct)

  // WEST WALL: Circular black ventilation louvers, fluorescent shop lights, storage racks & welding gear
  const cosSlope = Math.cos(slopeTilt)
  const sinSlope = Math.sin(slopeTilt)
  const westPoint = (dx, y, z) => {
    const dy = y - ceilingH * 0.5
    return [-halfW + 1.15 + dx * cosSlope + dy * sinSlope, ceilingH * 0.5 - dx * sinSlope + dy * cosSlope, z]
  }
  for (const vz of [-3.1, 3.1]) {
    const ventGroup = new T.Group()
    ventGroup.position.set(...westPoint(0.56, 5.8, vz))
    ventGroup.rotation.z = -slopeTilt
    const rim = new T.Mesh(new T.TorusGeometry(1.18, 0.1, 8, 22), mats.chrome)
    rim.rotation.y = Math.PI / 2
    const louver = new T.Mesh(new T.CylinderGeometry(1.12, 1.12, 0.18, 20), mats.darkSteel)
    louver.rotation.z = Math.PI / 2
    ventGroup.add(rim, louver)
    root.add(ventGroup)
  }
  const shopLight = new T.Mesh(new T.BoxGeometry(0.32, 0.16, 17), mats.lampWhite)
  shopLight.position.set(-halfW + 3.8, 3.65, 0); root.add(shopLight)
  for (const rz of [-1.8, 2.8, 7.6]) {
    const rack = new T.Group(); rack.position.set(-halfW + 4.0, 0, rz)
    const shelfA = new T.Mesh(new T.BoxGeometry(1.35, 0.08, 3.25), mats.chrome); shelfA.position.y = 0.62
    const shelfB = shelfA.clone(); shelfB.position.y = 1.65
    const shelfC = shelfA.clone(); shelfC.position.y = 2.68
    for (const px of [-0.6, 0.6]) {
      for (const pz of [-1.52, 1.52]) {
        const post = new T.Mesh(new T.BoxGeometry(0.08, 2.8, 0.08), mats.darkSteel)
        post.position.set(px, 1.4, pz); rack.add(post)
      }
    }
    const crate1 = new T.Mesh(new T.BoxGeometry(0.95, 0.56, 1.25), mats.oliveCrate); crate1.position.set(0, 0.94, -0.7)
    const crate2 = new T.Mesh(new T.BoxGeometry(0.92, 0.52, 1.05), mats.hazardYellow); crate2.position.set(0, 1.95, 0.65)
    const crate3 = new T.Mesh(new T.BoxGeometry(0.85, 0.44, 0.92), mats.darkSteel); crate3.position.set(0, 2.94, -0.4)
    rack.add(shelfA, shelfB, shelfC, crate1, crate2, crate3)
    root.add(rack)
  }
  // Red welding tank & fire extinguisher stand
  const tank = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 1.4, 12), mats.toolboxRed)
  tank.position.set(-5.8, 0.7, 3.8); root.add(tank)
  const cap = new T.Mesh(new T.CylinderGeometry(0.08, 0.14, 0.22, 8), mats.chrome)
  cap.position.set(-5.8, 1.5, 3.8); root.add(cap)
  // Stacked Pelican equipment cases near west workbench
  const pCaseA = new T.Mesh(new T.BoxGeometry(1.15, 0.42, 0.78), mats.darkSteel)
  pCaseA.position.set(-11.4, 0.21, 1.4); root.add(pCaseA)
  const pCaseB = new T.Mesh(new T.BoxGeometry(0.95, 0.36, 0.68), mats.oliveCrate)
  pCaseB.position.set(-11.4, 0.6, 1.4); pCaseB.rotation.y = 0.14; root.add(pCaseB)
  const latch = new T.Mesh(new T.BoxGeometry(0.12, 0.1, 0.72), mats.hazardYellow)
  latch.position.set(-11.4, 0.6, 1.4); root.add(latch)
  // Wall-mounted red tool pegboard with flush chrome wrench bars
  const pegGroup = new T.Group()
  pegGroup.position.set(...westPoint(0.56, 2.35, -3.1))
  pegGroup.rotation.z = -slopeTilt
  const pegboard = new T.Mesh(new T.BoxGeometry(0.12, 1.85, 3.2), mats.toolboxRed)
  pegGroup.add(pegboard)
  for (const ty of [-0.5, -0.2, 0.1, 0.4]) {
    const bar = new T.Mesh(new T.BoxGeometry(0.08, 0.05, 2.65), mats.chrome)
    bar.position.set(0.09, ty, 0); pegGroup.add(bar)
  }
  root.add(pegGroup)

  // EAST WALL: Flush angled coastal daylight clerestory windows centered cleanly between steel ribs (-6.2, 0, +6.2, +12.4)
  const eastPoint = (dx, y, z) => {
    const dy = y - ceilingH * 0.5
    return [halfW - 1.15 + dx * cosSlope - dy * sinSlope, ceilingH * 0.5 + dx * sinSlope + dy * cosSlope, z]
  }
  const winW = 5.3
  const winH = 3.35
  const frameT = 0.18
  for (const wz of [-3.1, 3.1]) {
    const winGroup = new T.Group()
    winGroup.position.set(...eastPoint(-0.56, 5.1, wz))
    winGroup.rotation.z = slopeTilt

    // Dark recessed steel perimeter surround (hollow 4-bar frame so coastal sky stays unobstructed)
    const topBar = new T.Mesh(new T.BoxGeometry(0.26, frameT, winW + frameT * 2), mats.darkSteel)
    topBar.position.set(-0.08, winH * 0.5 + frameT * 0.5, 0)
    const botBar = new T.Mesh(new T.BoxGeometry(0.26, frameT, winW + frameT * 2), mats.darkSteel)
    botBar.position.set(-0.08, -winH * 0.5 - frameT * 0.5, 0)
    const leftBar = new T.Mesh(new T.BoxGeometry(0.26, winH, frameT), mats.darkSteel)
    leftBar.position.set(-0.08, 0, -winW * 0.5 - frameT * 0.5)
    const rightBar = new T.Mesh(new T.BoxGeometry(0.26, winH, frameT), mats.darkSteel)
    rightBar.position.set(-0.08, 0, winW * 0.5 + frameT * 0.5)
    winGroup.add(topBar, botBar, leftBar, rightBar)

    // Coastal daylight sky & harbor backdrop flush inside the window frame
    const backdrop = new T.Mesh(new T.PlaneGeometry(winW, winH), mats.coastal)
    backdrop.position.set(-0.01, 0, 0)
    backdrop.rotation.y = -Math.PI / 2
    winGroup.add(backdrop)

    // Vertical structural mullions + translucent glass pane cleanly forward of backdrop
    for (const mz of [-winW / 6, winW / 6]) {
      const m = new T.Mesh(new T.BoxGeometry(0.16, winH, 0.12), mats.darkSteel)
      m.position.set(-0.1, 0, mz)
      winGroup.add(m)
    }
    const glass = new T.Mesh(new T.PlaneGeometry(winW, winH), mats.glassPane)
    glass.position.set(-0.16, 0, 0)
    glass.rotation.y = -Math.PI / 2
    winGroup.add(glass)

    root.add(winGroup)
  }
  const chest = new T.Mesh(new T.BoxGeometry(1.18, 1.32, 2.5), mats.toolboxRed)
  chest.position.set(halfW - 4.0, 0.66, -7.8); root.add(chest)
  for (let dy = 0.28; dy <= 1.1; dy += 0.26) {
    const handle = new T.Mesh(new T.BoxGeometry(0.06, 0.04, 2.1), mats.chrome)
    handle.position.set(halfW - 4.62, dy, -7.8); root.add(handle)
  }
  const carSpecs = [
    {z: -2.2, color: 0xc2cbd6, accent: 0xff3b30, rot: -0.42},
    {z: 3.1, color: 0x164ea6, accent: 0x5cecff, rot: -0.38},
    {z: 8.2, color: 0xd9581e, accent: 0xffdd55, rot: -0.34}
  ]
  for (const cs of carSpecs) {
    const car = buildSupercar(cs.color, cs.accent, mats)
    car.position.set(12.2, 0, cs.z)
    car.rotation.y = Math.PI + cs.rot
    root.add(car)
  }

  // NORTH WALL CENTERPIECE: Illuminated 7-Bay Hall of Armor Alcove (ready for REAL cloned armor statues!)
  const alcove = new T.Group()
  alcove.position.set(0, 0, -halfD + 1.8)
  const alcoveBack = new T.Mesh(new T.BoxGeometry(18.8, 5.2, 0.4), mats.darkSteel)
  alcoveBack.position.set(0, 2.6, -1.65)
  const alcoveTop = new T.Mesh(new T.BoxGeometry(19.4, 0.65, 3.6), mats.darkSteel)
  alcoveTop.position.set(0, 5.2, 0)
  const alcoveLightBar = new T.Mesh(new T.BoxGeometry(18.2, 0.16, 0.48), mats.lampWhite)
  alcoveLightBar.position.set(0, 4.82, -0.45)
  const alcoveFloor = new T.Mesh(new T.BoxGeometry(19.4, 0.24, 3.6), mats.chrome)
  alcoveFloor.position.set(0, 0.12, 0)
  alcove.add(alcoveBack, alcoveTop, alcoveLightBar, alcoveFloor)

  const hallPalettes = [
    [0xbe0712, 0xd8b45c, 0x7ae2ff],
    [0xa51d28, 0xd7a94f, 0x55dfff],
    [0x9f1823, 0xf6d47d, 0x7be9ff],
    [0xeef2f7, 0x2a2f3a, 0x5be4ff],
    [0x1c2028, 0x3c4554, 0x2ec4e6],
    [0xa81722, 0xdce2ea, 0x66e6ff],
    [0xc91e28, 0xf0c154, 0x5cf2ff]
  ]
  const armorPods = []
  for (let i = 0; i < 7; i++) {
    const bx = (i - 3) * 2.48
    const pillar = new T.Mesh(new T.BoxGeometry(0.18, 4.8, 0.35), mats.chrome)
    pillar.position.set(bx - 1.24, 2.52, -0.08); alcove.add(pillar)
    const strip = new T.Mesh(new T.BoxGeometry(0.085, 4.45, 0.085), mats.cyanGlow)
    strip.position.set(bx - 1.24, 2.42, 0.1); alcove.add(strip)
    const podRing = new T.Mesh(new T.TorusGeometry(0.92, 0.05, 6, 22), mats.cyanGlow)
    podRing.rotation.x = Math.PI / 2; podRing.position.set(bx, 0.27, -0.6); alcove.add(podRing)
    const backGlow = new T.Mesh(new T.PlaneGeometry(2.12, 4.25), new T.MeshBasicMaterial({color: 0x3cc4f2, transparent: true, opacity: 0.34}))
    backGlow.position.set(bx, 2.42, -1.42); alcove.add(backGlow)
    // Vertical brushed-chrome ribs inside each alcove bay
    for (const rx of [-0.62, 0, 0.62]) {
      const bayRib = new T.Mesh(new T.BoxGeometry(0.06, 4.35, 0.08), mats.chrome)
      bayRib.position.set(bx + rx, 2.42, -1.48); alcove.add(bayRib)
    }
    const basePlinth = new T.Mesh(new T.CylinderGeometry(0.86, 0.96, 0.14, 18), mats.darkSteel)
    basePlinth.position.set(bx, 0.24, -0.62); alcove.add(basePlinth)
    const podSlot = new T.Group()
    podSlot.position.set(bx, 0.31, -0.62)
    const [c1, c2, c3] = hallPalettes[i]
    podSlot.add(buildFallbackArmor(c1, c2, c3, mats))
    alcove.add(podSlot)
    armorPods.push(podSlot)
  }
  // Upper observation mezzanine glass railing spanning above the Hall of Armor
  const mezFloor = new T.Mesh(new T.BoxGeometry(19.6, 0.24, 3.2), mats.darkSteel)
  mezFloor.position.set(0, 5.6, -0.2); alcove.add(mezFloor)
  const mezGlass = new T.Mesh(new T.PlaneGeometry(19.2, 1.15), mats.glassPane)
  mezGlass.position.set(0, 6.28, 1.25); alcove.add(mezGlass)
  const mezRail = new T.Mesh(new T.BoxGeometry(19.4, 0.08, 0.1), mats.chrome)
  mezRail.position.set(0, 6.86, 1.25); alcove.add(mezRail)
  for (let rx = -9.2; rx <= 9.2; rx += 3.06) {
    const stanchion = new T.Mesh(new T.BoxGeometry(0.07, 1.25, 0.07), mats.chrome)
    stanchion.position.set(rx, 6.26, 1.25); alcove.add(stanchion)
  }
  const endPillar = new T.Mesh(new T.BoxGeometry(0.18, 4.8, 0.35), mats.chrome)
  endPillar.position.set(3.5 * 2.48, 2.52, -0.08); alcove.add(endPillar)
  const endStrip = new T.Mesh(new T.BoxGeometry(0.085, 4.45, 0.085), mats.cyanGlow)
  endStrip.position.set(3.5 * 2.48, 2.42, 0.1); alcove.add(endStrip)

  if (hallSignTex) {
    const sign = new T.Mesh(new T.PlaneGeometry(7.8, 1.65), new T.MeshBasicMaterial({map: hallSignTex}))
    sign.position.set(0, 7.85, -1.25)
    alcove.add(sign)
  }
  root.add(alcove)

  // Replace fallback mannequins with REAL full-detail cloned Iron Man armors from the Hangar/Bay!
  let realArmorsLoaded = false
  let nextArmorPodIndex = 0
  function populateSingleArmorPod(i, statueFn, indices = HALL_DISPLAY_SUITS) {
    if (i < 0 || i >= armorPods.length || typeof statueFn !== 'function') return false
    const suitIndex = indices[i] ?? i
    const clone = statueFn(suitIndex)
    if (!clone) return false
    const slot = armorPods[i]
    while (slot.children.length) slot.remove(slot.children[0])
    // Wrap in holder rotated Math.PI so procedural rigs (-Z) and Mark 86 GLB clones (already PI inside cloneGroup)
    // both face +Z outward toward the player without overwriting clone.rotation.y!
    const holder = new T.Group()
    holder.rotation.y = Math.PI
    holder.add(clone)
    const box = new T.Box3().setFromObject(holder)
    const h = Math.max(0.5, box.max.y - box.min.y)
    const scale = 2.08 / h
    holder.scale.setScalar(scale)
    holder.updateMatrixWorld(true)
    const scaledBox = new T.Box3().setFromObject(holder)
    const cx = (scaledBox.min.x + scaledBox.max.x) * 0.5
    const cz = (scaledBox.min.z + scaledBox.max.z) * 0.5
    holder.position.set(-cx, -scaledBox.min.y, -cz)
    slot.add(holder)
    return true
  }
  function populateArmors(statueFn, indices = HALL_DISPLAY_SUITS) {
    if (typeof statueFn !== 'function') return 0
    let count = 0
    for (let i = 0; i < armorPods.length; i++) {
      if (populateSingleArmorPod(i, statueFn, indices)) count++
    }
    if (count > 0) {
      nextArmorPodIndex = armorPods.length
      realArmorsLoaded = true
    }
    return count
  }
  function stepPopulateArmors(statueFn, budget = 1, indices = HALL_DISPLAY_SUITS) {
    if (realArmorsLoaded || typeof statueFn !== 'function') return 0
    let built = 0
    while (nextArmorPodIndex < armorPods.length && built < budget) {
      const ok = populateSingleArmorPod(nextArmorPodIndex, statueFn, indices)
      if (!ok) return built
      nextArmorPodIndex++
      built++
    }
    if (nextArmorPodIndex >= armorPods.length) realArmorsLoaded = true
    return built
  }

  // CENTERPIECE: Recessed multi-tier circular steel-grated gantry platform
  const gantryDeck = new T.Group()
  gantryDeck.position.set(STARK_GARAGE.gantryLocalX, 0, STARK_GARAGE.gantryLocalZ)
  const grateDisc = new T.Mesh(new T.CylinderGeometry(4.55, 4.95, 0.16, 44), mats.grate)
  grateDisc.position.y = 0.08
  const outerRim = new T.Mesh(new T.TorusGeometry(4.62, 0.09, 8, 44), mats.darkSteel)
  outerRim.rotation.x = Math.PI / 2; outerRim.position.y = 0.16
  const glowRim = new T.Mesh(new T.TorusGeometry(1.75, 0.065, 8, 36), mats.cyanGlow)
  glowRim.rotation.x = Math.PI / 2; glowRim.position.y = 0.17
  gantryDeck.add(grateDisc, outerRim, glowRim)

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(new T.TorusGeometry(4.65, 0.042, 8, 22, Math.PI * 0.42), mats.chrome)
    rail.rotation.x = Math.PI / 2
    rail.rotation.z = side > 0 ? -Math.PI * 0.21 : Math.PI * 0.79
    rail.position.y = 1.08
    gantryDeck.add(rail)
    for (const a of [-0.62, 0, 0.62]) {
      const ang = (side > 0 ? 0 : Math.PI) + a
      const post = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 1.02, 8), mats.chrome)
      post.position.set(Math.cos(ang) * 4.65, 0.55, Math.sin(ang) * 4.65)
      gantryDeck.add(post)
    }
  }
  root.add(gantryDeck)

  // Two animated Dum-E / U articulated robotic arms flanking the gantry platform
  const robotArms = []
  for (const [ax, az, rot] of [[-5.2, 4.1, 2.2], [5.1, -1.6, -0.7]]) {
    const arm = buildRobotArm(mats)
    arm.base.position.set(ax, 0, az)
    arm.base.rotation.y = rot
    root.add(arm.base)
    robotArms.push({...arm, phase: ax * 0.4})
  }

  // INTERACTIVE STATION 1: Dual Tall-Pole Suit Forge Holographic Monitors (-7.8, 0, -2.2)
  const forgeDesk = new T.Group()
  forgeDesk.position.set(-7.8, 0, -2.2); forgeDesk.rotation.y = 0.52
  const pole = new T.Mesh(new T.CylinderGeometry(0.055, 0.072, 3.65, 10), mats.chrome)
  pole.position.y = 1.82
  const screenTop = new T.Mesh(new T.PlaneGeometry(2.72, 1.7), mats.forgeScreen)
  screenTop.position.set(0, 3.18, 0.1)
  const screenBot = new T.Mesh(new T.PlaneGeometry(2.3, 1.44), mats.techScreen)
  screenBot.position.set(0, 1.48, 0.1)
  const forgeBase = new T.Mesh(new T.CylinderGeometry(0.58, 0.68, 0.12, 16), mats.darkSteel)
  forgeBase.position.y = 0.06
  const forgeRing = new T.Mesh(new T.TorusGeometry(0.72, 0.038, 6, 24), mats.cyanGlow)
  forgeRing.rotation.x = Math.PI / 2; forgeRing.position.y = 0.08
  forgeDesk.add(pole, screenTop, screenBot, forgeBase, forgeRing)
  root.add(forgeDesk)

  // INTERACTIVE STATION 2: Stainless-Steel Diagnostic Workbench (7.4, 0, -2.0)
  const bench = new T.Group()
  bench.position.set(7.4, 0, -2.0); bench.rotation.y = -0.35
  const benchTop = new T.Mesh(new T.BoxGeometry(3.45, 0.12, 1.28), mats.chrome)
  benchTop.position.y = 0.96
  for (const lx of [-1.54, 1.54]) {
    for (const lz of [-0.52, 0.52]) {
      const leg = new T.Mesh(new T.BoxGeometry(0.08, 0.96, 0.08), mats.darkSteel)
      leg.position.set(lx, 0.48, lz); bench.add(leg)
    }
  }
  const benchShelf = new T.Mesh(new T.BoxGeometry(3.25, 0.06, 1.08), mats.darkSteel)
  benchShelf.position.y = 0.3
  const holoPad = new T.Mesh(new T.PlaneGeometry(2.15, 1.28), mats.techScreen)
  holoPad.position.set(0, 1.88, -0.3)
  const toolBox = new T.Mesh(new T.BoxGeometry(0.78, 0.38, 0.44), mats.toolboxRed)
  toolBox.position.set(-1.12, 1.22, 0)
  // Rolling mechanic stool beside workbench
  const stoolStem = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.54, 8), mats.chrome)
  stoolStem.position.set(0.7, 0.27, 1.05)
  const stoolSeat = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.09, 14), mats.rubber)
  stoolSeat.position.set(0.7, 0.56, 1.05)
  bench.add(benchTop, benchShelf, holoPad, toolBox, stoolStem, stoolSeat)
  root.add(bench)

  // INTERACTIVE STATION 3: Stark Tech Terminal (-8.2, 0, 6.2)
  const techTerm = new T.Group()
  techTerm.position.set(-8.2, 0, 6.2); techTerm.rotation.y = 0.85
  const techPed = new T.Mesh(new T.BoxGeometry(1.18, 1.08, 0.82), mats.darkSteel)
  techPed.position.y = 0.54
  const techMon = new T.Mesh(new T.PlaneGeometry(2.1, 1.28), mats.forgeScreen)
  techMon.position.set(0, 1.98, 0.05)
  const techGlow = new T.Mesh(new T.TorusGeometry(0.88, 0.036, 6, 24), mats.warmWash)
  techGlow.rotation.x = Math.PI / 2; techGlow.position.y = 0.06
  techTerm.add(techPed, techMon, techGlow)
  root.add(techTerm)

  // INTERACTIVE STATION 4: Hall of Armor Pedestal Console (0, 0, -10.2)
  const hallConsole = new T.Group()
  hallConsole.position.set(0, 0, -10.2)
  const hPed = new T.Mesh(new T.CylinderGeometry(0.52, 0.68, 1.12, 12), mats.darkSteel)
  hPed.position.y = 0.56
  const hTop = new T.Mesh(new T.PlaneGeometry(1.48, 0.74), mats.techScreen)
  hTop.position.set(0, 1.4, 0.15); hTop.rotation.x = -0.35
  const hRing = new T.Mesh(new T.TorusGeometry(0.98, 0.038, 6, 24), mats.cyanGlow)
  hRing.rotation.x = Math.PI / 2; hRing.position.y = 0.06
  hallConsole.add(hPed, hTop, hRing)
  root.add(hallConsole)

  // SOUTH WALL: LAUNCH PAD TUNNEL TO MANHATTAN (fly down the 72m launch pad tunnel -> teleport out at the far end!)
  const TUNNEL_LEN = STARK_GARAGE.tunnelLen
  const exitBay = new T.Group()
  exitBay.position.set(STARK_GARAGE.exitLocalX, 0, halfD - 0.15)
  // Mouth framing inside B1 Garage
  const archTop = new T.Mesh(new T.BoxGeometry(12.9, 0.68, 1.45), mats.darkSteel)
  archTop.position.set(0, 5.65, -0.45)
  const archSill = new T.Mesh(new T.BoxGeometry(12.6, 0.12, 1.05), mats.darkSteel)
  archSill.position.set(0, 0.06, -0.45)
  for (const sx of [-6.1, 6.1]) {
    const sidePillar = new T.Mesh(new T.BoxGeometry(0.72, 5.7, 1.45), mats.darkSteel)
    sidePillar.position.set(sx, 2.85, -0.45)
    const beaconStrip = new T.Mesh(new T.BoxGeometry(0.16, 4.9, 0.16), sx < 0 ? mats.cyanGlow : mats.warmWash)
    beaconStrip.position.set(sx - Math.sign(sx) * 0.38, 2.75, -1.05)
    exitBay.add(sidePillar, beaconStrip)
  }
  const exitStrip = new T.Mesh(new T.BoxGeometry(11.2, 0.06, 0.68), mats.hazardStripe)
  exitStrip.position.set(0, 0.035, -1.52)
  // Illuminated chevron launch arrows inside B1 Garage pointing into the Launch Pad Tunnel
  for (let i = 0; i < 3; i++) {
    const chev = new T.Mesh(new T.BoxGeometry(2.6 - i * 0.25, 0.03, 0.28), mats.warmWash)
    chev.position.set(0, 0.025, -2.55 - i * 1.45)
    exitBay.add(chev)
  }
  if (exitSignTex) {
    const eSign = new T.Mesh(new T.PlaneGeometry(7.2, 1.55), new T.MeshBasicMaterial({map: exitSignTex}))
    eSign.position.set(0, 6.75, -0.58); eSign.rotation.y = Math.PI
    exitBay.add(eSign)
  }

  // Runway-style 72m Launch Pad Tunnel shell, guide rails, side trusses, and canopy ribs
  const padDeckMat = new T.MeshStandardMaterial({color: 0x111726, metalness: 0.55, roughness: 0.42})
  const padRibMat = new T.MeshStandardMaterial({color: 0x0b121c, metalness: 0.62, roughness: 0.48})
  const padSteelMat = new T.MeshStandardMaterial({color: 0x4b5668, metalness: 0.78, roughness: 0.34})
  const padDeck = new T.Mesh(new T.BoxGeometry(11.6, 0.42, TUNNEL_LEN + 0.6), padDeckMat)
  padDeck.position.set(0, -0.21, TUNNEL_LEN * 0.5 + 0.15)
  const padRoof = new T.Mesh(new T.BoxGeometry(12.2, 0.56, TUNNEL_LEN + 0.6), padRibMat)
  padRoof.position.set(0, 6.28, TUNNEL_LEN * 0.5 + 0.15)
  exitBay.add(padDeck, padRoof)

  // Continuous side curtain walls & glowing runway launch rails
  const padWallGeo = new T.BoxGeometry(0.45, 6.2, TUNNEL_LEN + 0.6)
  const padRailGeo = new T.BoxGeometry(0.24, 0.04, TUNNEL_LEN)
  const padCenterStripGeo = new T.BoxGeometry(0.18, 0.03, TUNNEL_LEN)
  for (const sx of [-5.88, 5.88]) {
    const tWall = new T.Mesh(padWallGeo, padRibMat)
    tWall.position.set(sx, 3.1, TUNNEL_LEN * 0.5 + 0.15)
    exitBay.add(tWall)
  }
  for (const rx of [-2.45, 2.45]) {
    const rail = new T.Mesh(padRailGeo, padSteelMat)
    rail.position.set(rx, 0.02, TUNNEL_LEN * 0.5 + 0.15)
    const glowChannel = new T.Mesh(padCenterStripGeo, rx < 0 ? mats.cyanGlow : mats.warmWash)
    glowChannel.position.set(rx * 0.52, 0.025, TUNNEL_LEN * 0.5 + 0.15)
    exitBay.add(rail, glowChannel)
  }

  // Modular structural rib bays, diagonal truss braces, inspection beacons, and launch chevrons
  const baySpacing = 4.5
  const bayCount = Math.round(TUNNEL_LEN / baySpacing)
  const ribColGeo = new T.BoxGeometry(0.42, 6.1, 0.34)
  const ribBeamGeo = new T.BoxGeometry(11.6, 0.44, 0.34)
  const trussDiagGeo = new T.BoxGeometry(0.22, 4.1, 0.22)
  const sideLampGeo = new T.BoxGeometry(0.08, 1.45, 0.16)
  const roofLampGeo = new T.BoxGeometry(2.6, 0.08, 0.24)
  const floorChevGeo = new T.BoxGeometry(1.7, 0.028, 0.26)
  for (let i = 0; i < bayCount; i++) {
    const tz = (i + 0.5) * baySpacing + 0.15
    const rBeam = new T.Mesh(ribBeamGeo, mats.darkSteel)
    rBeam.position.set(0, 5.82, tz)
    const rLamp = new T.Mesh(roofLampGeo, i % 2 === 0 ? mats.lampWhite : mats.cyanGlow)
    rLamp.position.set(0, 5.56, tz)
    exitBay.add(rBeam, rLamp)
    for (const sx of [-1, 1]) {
      const col = new T.Mesh(ribColGeo, mats.darkSteel)
      col.position.set(sx * 5.48, 3.05, tz)
      const diag = new T.Mesh(trussDiagGeo, padSteelMat)
      diag.position.set(sx * 5.38, 3.05, tz + (i % 2 === 0 ? 0.9 : -0.9))
      diag.rotation.x = i % 2 === 0 ? 0.55 : -0.55
      const sideBeacon = new T.Mesh(sideLampGeo, sx < 0 ? mats.cyanGlow : mats.warmWash)
      sideBeacon.position.set(sx * 5.26, 2.85, tz)
      exitBay.add(col, diag, sideBeacon)
    }
    if (i % 2 === 0) {
      const cBar = new T.Mesh(floorChevGeo, i >= bayCount - 4 ? mats.warmWash : mats.cyanGlow)
      cBar.position.set(0, 0.025, tz)
      exitBay.add(cBar)
    }
  }

  // Far exit portal positioned cleanly at the outer end of the 72m Launch Pad Tunnel
  const portalEndZ = TUNNEL_LEN + 0.22
  const portalSky = new T.Mesh(new T.PlaneGeometry(11.6, 5.8), mats.exitPortal)
  portalSky.position.set(0, 2.9, portalEndZ); portalSky.rotation.y = Math.PI
  const portalBacking = new T.Mesh(new T.BoxGeometry(12.2, 6.2, 0.22), mats.darkSteel)
  portalBacking.position.set(0, 3.05, portalEndZ + 0.18)
  const farGateTop = new T.Mesh(new T.BoxGeometry(12.4, 0.65, 0.8), mats.darkSteel)
  farGateTop.position.set(0, 5.95, portalEndZ - 0.12)
  exitBay.add(portalBacking, portalSky, farGateTop, archTop, archSill, exitStrip)
  root.add(exitBay)

  // GLASS ELEVATOR VESTIBULE (-15.5, 0, -10.5)
  const elev = new T.Group()
  elev.position.set(STARK_GARAGE.elevatorLocalX, 0, STARK_GARAGE.elevatorLocalZ)
  const eFrame = new T.Mesh(new T.BoxGeometry(4.2, 4.4, 4.2), mats.glassPane)
  eFrame.position.y = 2.2
  for (const sx of [-2.05, 2.05]) {
    for (const sz of [-2.05, 2.05]) {
      const rail = new T.Mesh(new T.BoxGeometry(0.22, ceilingH, 0.22), mats.chrome)
      rail.position.set(sx, ceilingH * 0.5, sz)
      elev.add(rail)
    }
  }
  const eSeam = new T.Mesh(new T.BoxGeometry(0.08, 3.55, 0.08), mats.chrome)
  eSeam.position.set(0, 1.78, 2.1)
  const eRing = new T.Mesh(new T.TorusGeometry(1.92, 0.08, 8, 28), mats.cyanGlow)
  eRing.rotation.x = Math.PI / 2; eRing.position.y = 0.08
  const eHeader = new T.Mesh(new T.BoxGeometry(4.2, 0.55, 0.22), mats.darkSteel)
  eHeader.position.set(0, 3.65, 2.15)
  const eLight = new T.Mesh(new T.BoxGeometry(3.4, 0.18, 0.08), mats.cyanGlow)
  eLight.position.set(0, 3.65, 2.28)
  const ePanel = new T.Mesh(new T.BoxGeometry(0.32, 0.72, 0.1), mats.darkSteel)
  ePanel.position.set(2.26, 1.35, 2.02)
  const eLed = new T.Mesh(new T.BoxGeometry(0.14, 0.42, 0.04), mats.warmWash)
  eLed.position.set(2.26, 1.35, 2.08)
  if (elevSignTex) {
    const eSign = new T.Mesh(new T.PlaneGeometry(4.0, 0.85), new T.MeshBasicMaterial({map: elevSignTex}))
    eSign.position.set(0, 4.45, 2.18)
    elev.add(eSign)
  }
  elev.add(eFrame, eSeam, eRing, eHeader, eLight, ePanel, eLed)
  root.add(elev)

  // Elevator floor-selector DOM overlay (lazy, solid translucent surface)
  let elevUI = null
  let elevOpen = false
  let elevCallback = null
  let elevCloseCallback = null
  let elevBusyUntil = 0

  function ensureElevatorUI() {
    if (elevUI || typeof document === 'undefined') return elevUI
    const styleId = 'stark-elevator-styles'
    if (!document.getElementById(styleId)) {
      const st = document.createElement('style')
      st.id = styleId
      st.textContent = `
.se-modal{
  position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) skewX(-3deg);
  width:min(380px,90vw);z-index:88;display:none;flex-direction:column;gap:8px;
  padding:18px;border-radius:2px;
  background:linear-gradient(148deg,rgba(7,36,70,.94),rgba(3,16,36,.96));
  border:1.5px solid rgba(92,240,255,.72);
  border-left:6px solid #38ecff;
  box-shadow:inset 0 1px 0 rgba(215,252,255,.45),0 0 36px rgba(0,165,255,.35),8px 8px 0 rgba(1,14,32,.84);
  color:#ecfbff;font-family:'JetBrains Mono',ui-monospace,monospace;
}
.se-modal.is-open{display:flex}
.se-kicker{font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#38ecff}
.se-title{font-size:18px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px;text-shadow:0 0 14px rgba(56,236,255,.55)}
.se-btn{
  appearance:none;cursor:pointer;text-align:left;width:100%;
  display:flex;align-items:center;gap:12px;
  padding:11px 12px;border-radius:2px;
  background:rgba(6,32,62,.84);border:1px solid rgba(92,240,255,.32);
  color:#ecfbff;font-family:'JetBrains Mono',ui-monospace,monospace;
  transition:border-color .12s ease,background-color .12s ease;
}
.se-btn:hover{background:rgba(24,78,124,.92);border-color:#8bf8ff}
.se-btn.is-current{border-color:#ffd26a;background:rgba(26,52,72,.94)}
.se-code{
  width:38px;height:38px;border-radius:2px;flex:none;
  display:grid;place-items:center;font:800 13px/1 'JetBrains Mono',ui-monospace,monospace;
  background:#0a3556;border:1.5px solid #38ecff;color:#ecfbff;
}
.se-btn.is-current .se-code{background:#4d3812;border-color:#ffd26a;color:#ffe7a6}
.se-name{font-size:13px;font-weight:800}
.se-meta{font-size:10.5px;color:#9fdbf0;margin-top:2px}
.se-close{
  appearance:none;cursor:pointer;margin-top:2px;padding:9px;border-radius:2px;
  background:rgba(56,236,255,.14);border:1px solid rgba(92,240,255,.52);
  color:#ecfbff;font:700 11px/1 'JetBrains Mono',ui-monospace,monospace;
  letter-spacing:.1em;text-transform:uppercase;
}
.se-close:hover{background:rgba(56,236,255,.3);border-color:#8bf8ff}
`
      document.head.appendChild(st)
    }
    const modal = document.createElement('div')
    modal.className = 'se-modal'
    modal.dataset.starkElevator = '1'
    modal.addEventListener('pointerdown', e => e.stopPropagation())
    modal.addEventListener('mousedown', e => e.stopPropagation())
    modal.addEventListener('click', e => e.stopPropagation())
    modal.addEventListener('wheel', e => e.stopPropagation(), {passive: true})
    const kicker = document.createElement('div'); kicker.className = 'se-kicker'; kicker.textContent = 'Stark Tower · Glass Elevator'
    const title = document.createElement('div'); title.className = 'se-title'; title.textContent = 'Select Floor'
    modal.append(kicker, title)
    const buttons = {}
    STARK_TOWER_FLOORS.forEach((f, idx) => {
      const btn = document.createElement('button')
      btn.type = 'button'; btn.className = 'se-btn'; btn.dataset.floor = f.id
      const code = document.createElement('span'); code.className = 'se-code'; code.textContent = f.code
      const wrap = document.createElement('div')
      const name = document.createElement('div'); name.className = 'se-name'; name.textContent = `${idx + 1}. ${f.label}`
      const meta = document.createElement('div'); meta.className = 'se-meta'; meta.textContent = f.meta
      wrap.append(name, meta)
      btn.append(code, wrap)
      btn.onclick = e => {
        e.stopPropagation()
        if (Date.now() < elevBusyUntil) return
        elevBusyUntil = Date.now() + 260
        const cb = elevCallback
        closeElevator(false)
        cb?.(f.id)
      }
      buttons[f.id] = btn
      modal.appendChild(btn)
    })
    const close = document.createElement('button')
    close.type = 'button'; close.className = 'se-close'; close.textContent = 'Cancel [Esc]'
    close.onclick = e => {
      e.stopPropagation()
      closeElevator(true)
    }
    modal.appendChild(close)
    document.body.appendChild(modal)
    elevUI = {modal, buttons}
    return elevUI
  }

  let elevFloor = null

  function openElevator(currentFloor, onSelect, {onReleaseLock, onClose} = {}) {
    if (Date.now() < elevBusyUntil) return false
    elevBusyUntil = 0
    elevCallback = typeof onSelect === 'function' ? onSelect : null
    elevCloseCallback = onClose || null
    elevFloor = currentFloor || 'garage'
    elevOpen = true
    onReleaseLock?.()
    const panel = ensureElevatorUI()
    if (panel) {
      for (const f of STARK_TOWER_FLOORS) {
        panel.buttons[f.id]?.classList.toggle('is-current', f.id === currentFloor)
      }
      panel.modal.classList.add('is-open')
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.()
      }
    }
    return true
  }

  function closeElevator(reclaimLock = false) {
    if (!elevOpen) return
    elevOpen = false
    elevFloor = null
    elevCallback = null
    elevUI?.modal?.classList.remove('is-open')
    const cb = elevCloseCallback
    elevCloseCallback = null
    elevBusyUntil = Date.now() + 180
    if (reclaimLock) cb?.()
  }

  const EXIT_END_Z = STARK_GARAGE.exitEndZ

  function isInside(pos) {
    if (!pos) return false
    if (pos.y >= -16 || pos.y <= -55) return false
    const inMain = Math.abs(pos.x - gx) <= halfW + 4 && Math.abs(pos.z - gz) <= halfD + 4
    const inTunnel = Math.abs(pos.x - gx) <= 9.5 && pos.z >= gz + halfD - 2 && pos.z <= gz + EXIT_END_Z + 4
    return inMain || inTunnel
  }

  function atExitBay(pos) {
    if (!isInside(pos)) return false
    return Math.abs(pos.x - gx) < 6.4 && pos.z >= gz + EXIT_END_Z - 3.5
  }

  function separate(pos, vel, r = 0.45) {
    if (!isInside(pos)) return false
    let hit = false
    if (pos.z > gz + halfD - 0.8) {
      const tMinX = gx - 5.2 + r
      const tMaxX = gx + 5.2 - r
      if (pos.x < tMinX) { pos.x = tMinX; if (vel && vel.x < 0) vel.x = 0; hit = true }
      if (pos.x > tMaxX) { pos.x = tMaxX; if (vel && vel.x > 0) vel.x = 0; hit = true }
      const tMaxY = gy + 5.7 - r
      if (pos.y > tMaxY) { pos.y = tMaxY; if (vel && vel.y > 0) vel.y = 0; hit = true }
      return hit
    }
    const maxX = gx + halfW - 3.0 - r
    const minX = gx - halfW + 3.0 + r
    const maxZ = gz + halfD - 0.8 - r
    const minZ = gz - halfD + 3.2 + r
    if (pos.x < minX) { pos.x = minX; if (vel && vel.x < 0) vel.x = 0; hit = true }
    if (pos.x > maxX) { pos.x = maxX; if (vel && vel.x > 0) vel.x = 0; hit = true }
    if (pos.z < minZ) { pos.z = minZ; if (vel && vel.z < 0) vel.z = 0; hit = true }
    // Allow pushing into South Launch Pad Tunnel archway
    const inExitOpening = Math.abs(pos.x - gx) < 5.4 && pos.y < gy + 5.7
    if (!inExitOpening && pos.z > maxZ) { pos.z = maxZ; if (vel && vel.z > 0) vel.z = 0; hit = true }
    return hit
  }

  function update(dt, time, playerPos, active = true) {
    const show = active && isInside(playerPos)
    root.visible = show
    if (!show) {
      if (elevOpen && elevFloor === 'garage') closeElevator(false)
      return false
    }
    for (const a of robotArms) {
      a.pivot.rotation.y = Math.sin(time * 0.65 + a.phase) * 0.35
      a.elbow.rotation.x = -0.18 + Math.sin(time * 1.15 + a.phase) * 0.18
    }
    glowRim.scale.setScalar(1 + 0.02 * Math.sin(time * 3.0))
    return true
  }

  function groundAt(x, z, y) {
    if (y > -16) return null
    if (Math.abs(x - gx) <= halfW + 1 && Math.abs(z - gz) <= halfD + 2.5) {
      return gy
    }
    if (Math.abs(x - gx) <= 6.2 && z >= gz + halfD && z <= gz + EXIT_END_Z + 2) {
      return gy
    }
    return null
  }

  function prompt(playerPos) {
    if (!isInside(playerPos)) return null
    const st = findGarageStation(playerPos.x - gx, playerPos.z - gz)
    return st ? st.prompt : null
  }

  function interact(playerPos, handlers = {}) {
    if (!isInside(playerPos)) return false
    const st = findGarageStation(playerPos.x - gx, playerPos.z - gz)
    if (!st) return false
    if (st.id === 'elevator') {
      openElevator('garage', handlers.onFloorSelect, {
        onReleaseLock: handlers.onReleaseLock,
        onClose: handlers.onCloseOverlay
      })
      return true
    }
    if (st.id === 'exit') {
      handlers.launchExit?.()
      return true
    }
    if (st.id === 'forge') {
      handlers.onReleaseLock?.()
      handlers.openForge?.()
      return true
    }
    if (st.id === 'hall') {
      handlers.onReleaseLock?.()
      handlers.openHall?.()
      return true
    }
    if (st.id === 'bench') {
      handlers.heal?.(100)
      handlers.setPower?.(1)
      handlers.notify?.('DIAGNOSTIC RIG   /   Armor 100% · Arc Power Overcharged!', 2.0)
      return true
    }
    if (st.id === 'tech') {
      handlers.onReleaseLock?.()
      handlers.openTech?.()
      return true
    }
    if (st.id === 'cars') {
      handlers.launchCars?.()
      return true
    }
    return false
  }

  return {
    root,
    update,
    separate,
    groundAt,
    isInside,
    atExitBay,
    populateArmors,
    stepPopulateArmors,
    prompt,
    interact,
    openElevator,
    closeElevator,
    get realArmorsLoaded() { return realArmorsLoaded },
    get armorPodCount() { return armorPods.length },
    get isElevatorOpen() { return elevOpen },
    get spawnPos() { return new T.Vector3(gx - 11.2, gy + 0.05, gz - 7.8) },
    get gantryPos() { return new T.Vector3(STARK_GARAGE_GANTRY_POS.x, STARK_GARAGE_GANTRY_POS.y, STARK_GARAGE_GANTRY_POS.z) }
  }
}

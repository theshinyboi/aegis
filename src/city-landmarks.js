import * as T from 'three'

const V = T.Vector3

/**
 * Configuration for Manhattan river bridge steel truss undersides.
 * (Elevated metro viaducts / commuter trains and skyscraper rooftop prop overlays are removed.)
 */
export const CITY_LANDMARKS_CONFIG = {
  hasBuildingProps: false,
  hasMetro: false,
  hasViaducts: false,
  hasBridgeTrusses: true,
  viaducts: {
    corridors: [],
    deckBottomY: 12.5,
    deckThickness: 1.75,
    deckWidth: 11.4,
    columnOffsetZ: 8.9,
    columnSpacingX: 52,
    columnHalfSize: 0.72,
    stationXs: [],
    trainCarsPerConsist: 0,
    trainsPerViaduct: 0,
    trainSpeedMs: 0
  },
  bridges: {
    // Matches Jericho's 3 iconic river bridges (main deck at y=15m, river at y=-5.02m -> ~18m unobstructed clearance!)
    bridgeXs: [-416, 0, 416],
    deckY: 15.0,
    trussBottomY: 12.9,       // Exposed diagonal steel cross-bracing bottom chord (leaves 17.9m above water!)
    waterY: -5.02,
    channelHalfZ: 68,         // Open unobstructed river span z in [-68, +68]
    bankPierZ: 74             // Heavy weathered concrete bank piers at z = +/-74
  }
}

export function buildViaductColliders() {
  return []
}

export function buildBridgeClearanceProfile(cfg = CITY_LANDMARKS_CONFIG.bridges) {
  return {
    bridgeXs: [...cfg.bridgeXs],
    deckY: cfg.deckY,
    trussBottomY: cfg.trussBottomY,
    waterY: cfg.waterY,
    verticalClearanceMeters: cfg.trussBottomY - cfg.waterY,
    openChannelHalfZ: cfg.channelHalfZ
  }
}

export function raycastSplitColliders() {
  return null
}

function buildInstancedPool(geometry, material, records, name) {
  const count = Math.max(1, records.length)
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.name = name
  mesh.frustumCulled = false
  const m = new T.Matrix4()
  const p = new V()
  const q = new T.Quaternion()
  const s = new V()
  const e = new T.Euler(0, 0, 0, 'YXZ')
  const col = new T.Color()

  if (records.length === 0) {
    s.set(0, 0, 0)
    m.compose(p.set(0, -9999, 0), q, s)
    mesh.setMatrixAt(0, m)
    mesh.count = 0
  } else {
    for (let i = 0; i < records.length; i++) {
      const r = records[i]
      p.set(r.x, r.y, r.z)
      e.set(r.rx || 0, r.ry || 0, r.rz || 0, 'YXZ')
      q.setFromEuler(e)
      s.set(r.sx, r.sy, r.sz)
      m.compose(p, q, s)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, col.setHex(r.color ?? 0xffffff))
    }
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  return { mesh, count: records.length }
}

/**
 * Creates Jericho's upgraded Steel Truss River Bridges (exposed underside diagonal
 * cross-bracing & I-beams, weathered concrete bank piers, warm amber/sodium under-deck lights).
 * Elevated metro viaducts and commuter trains have been removed.
 */
export function createCityLandmarks(scene, _cityData = {}, config = CITY_LANDMARKS_CONFIG) {
  const root = new T.Group()
  root.name = 'City Landmarks · River Bridge Steel Trusses'
  scene.add(root)

  const disposables = { geos: [], mats: [] }
  const trackGeo = g => { disposables.geos.push(g); return g }
  const trackMat = m => { disposables.mats.push(m); return m }

  const darkSteelMat = trackMat(new T.MeshStandardMaterial({ name: 'Structural Bridge Truss Steel', roughness: 0.56, metalness: 0.48 }))
  darkSteelMat.userData.reflectivity = 0.25
  const concreteMat = trackMat(new T.MeshStandardMaterial({ name: 'Weathered Pier Concrete', roughness: 0.90, metalness: 0.02 }))
  concreteMat.userData.reflectivity = 0
  const amberGlowMat = trackMat(new T.MeshBasicMaterial({ name: 'Under-Bridge Sodium Light', color: 0xffb14a, toneMapped: false }))
  amberGlowMat.userData.skipSsr = true

  const unitBox = trackGeo(new T.BoxGeometry(1, 1, 1))

  const _ba = new V(), _bb = new V(), _bd = new V(), _up = new V(0, 1, 0), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ')
  function pushBeam(list, x1, y1, z1, x2, y2, z2, thickness, color) {
    _ba.set(x1, y1, z1); _bb.set(x2, y2, z2)
    _bd.subVectors(_bb, _ba)
    const len = _bd.length()
    if (len < 0.01) return
    _q.setFromUnitVectors(_up, _bd.divideScalar(len))
    _e.setFromQuaternion(_q, 'YXZ')
    list.push({
      x: (x1 + x2) * 0.5, y: (y1 + y2) * 0.5, z: (z1 + z2) * 0.5,
      sx: thickness, sy: len, sz: thickness,
      rx: _e.x, ry: _e.y, rz: _e.z,
      color
    })
  }

  // =========================================================================
  // UNDER-PASSABLE STEEL TRUSS RIVER BRIDGES
  // =========================================================================
  const bCfg = config.bridges
  const bridgeSteel = []
  const bridgeConcrete = []
  const bridgeUnderLights = []

  for (const bx of bCfg.bridgeXs) {
    const paintHex = bx === 0 ? 0x9b3e2b : bx < 0 ? 0x3b5972 : 0x396c6b
    const yTop = bCfg.deckY - 1.1
    const yBot = bCfg.trussBottomY
    const bayLen = 11.2
    const zStart = -bCfg.channelHalfZ
    const zEnd = bCfg.channelHalfZ

    for (const lx of [-8.8, -3.2, 3.2, 8.8]) {
      bridgeSteel.push({ x: bx + lx, y: yBot, z: 0, sx: 0.48, sy: 0.56, sz: bCfg.channelHalfZ * 2, color: paintHex })
      bridgeSteel.push({ x: bx + lx, y: yTop, z: 0, sx: 0.42, sy: 0.42, sz: bCfg.channelHalfZ * 2, color: 0x354350 })
    }

    for (let z = zStart; z < zEnd - 1; z += bayLen) {
      const zNext = Math.min(zEnd, z + bayLen)
      const zMid = (z + zNext) * 0.5
      bridgeSteel.push({ x: bx, y: yBot + 0.15, z: z, sx: 18.6, sy: 0.48, sz: 0.44, color: paintHex })
      pushBeam(bridgeSteel, bx - 8.6, yBot, z, bx + 8.6, yBot, zNext, 0.28, 0x394957)
      pushBeam(bridgeSteel, bx + 8.6, yBot, z, bx - 8.6, yBot, zNext, 0.28, 0x394957)
      for (const sx of [-8.8, 8.8]) {
        pushBeam(bridgeSteel, bx + sx, yBot, z, bx + sx, yTop, zMid, 0.26, paintHex)
        pushBeam(bridgeSteel, bx + sx, yTop, zMid, bx + sx, yBot, zNext, 0.26, paintHex)
      }
      if (Math.round((z - zStart) / bayLen) % 2 === 0) {
        for (const sx of [-6.4, 6.4]) {
          bridgeUnderLights.push({ x: bx + sx, y: yBot - 0.18, z: zMid, sx: 1.5, sy: 0.22, sz: 0.55, color: 0xffb14a })
        }
      }
    }

    for (const s of [-1, 1]) {
      const pz = s * bCfg.bankPierZ
      for (const sx of [-8.8, 8.8]) {
        bridgeConcrete.push({ x: bx + sx, y: 4.5, z: pz, sx: 4.2, sy: 19.2, sz: 5.4, color: 0x7e7a72 })
        bridgeConcrete.push({ x: bx + sx, y: -3.2, z: pz, sx: 5.1, sy: 4.2, sz: 6.4, color: 0x5c5a55 })
        bridgeConcrete.push({ x: bx + sx, y: 13.6, z: pz, sx: 4.8, sy: 1.1, sz: 5.9, color: 0x999389 })
      }
      bridgeConcrete.push({ x: bx, y: 12.2, z: pz, sx: 17.6, sy: 2.2, sz: 3.4, color: 0x87827a })
    }
  }

  const steelPool = buildInstancedPool(unitBox, darkSteelMat, bridgeSteel, 'Landmarks / Bridge Steel Trusses')
  const concretePool = buildInstancedPool(unitBox, concreteMat, bridgeConcrete, 'Landmarks / Bridge Concrete Piers')
  const lightPool = buildInstancedPool(unitBox, amberGlowMat, bridgeUnderLights, 'Landmarks / Under-Bridge Sodium Lights')
  for (const m of [steelPool.mesh, concretePool.mesh, lightPool.mesh]) { m.matrixAutoUpdate = false; m.updateMatrix() }
  root.add(steelPool.mesh, concretePool.mesh, lightPool.mesh)

  function update(_dt, _camY = 0, activeMap = 'city') {
    root.visible = activeMap === 'city'
  }

  function hideForTower() {}
  function reset() {}
  function ray() { return null }

  function dispose() {
    scene.remove(root)
    for (const g of disposables.geos) g.dispose?.()
    for (const m of disposables.mats) m.dispose?.()
  }

  return {
    root,
    config,
    viaductColliders: [],
    hasBuildingProps: false,
    hasMetro: false,
    hasViaducts: false,
    hasBridgeTrusses: true,
    update,
    ray,
    hideForTower,
    reset,
    dispose
  }
}

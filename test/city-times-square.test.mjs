import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { computeCityLotFloors, TIMES_SQUARE_BLOCK } from '../src/city.js'
import { createTimesSquare, planWallBillboards, TIMES_SQUARE_CENTER } from '../src/times-square.js'
import { CEILING } from '../src/altitude36.js'

test('computeCityLotFloors raises Midtown skyline cleanly under CEILING and 510m map byte cap', () => {
  const midtownPeak = computeCityLotFloors(-260, 248, 0.9, 0.98)
  const financialPeak = computeCityLotFloors(40, -268, 0.95, 0.99)
  const outerBlock = computeCityLotFloors(-780, 760, 0.5, 0.5)

  assert.ok(midtownPeak >= 68, `Expected tall Midtown NYC skyscraper, got ${midtownPeak}`)
  assert.ok(financialPeak >= 72, `Expected tall Financial NYC skyscraper, got ${financialPeak}`)
  assert.ok(midtownPeak > outerBlock, 'Midtown peak should exceed outer neighborhood block')
  assert.ok(midtownPeak * 4 < CEILING, `Building height ${midtownPeak * 4}m must stay below CEILING ${CEILING}m`)
  assert.ok(financialPeak * 4 <= 510, 'Max tower height must stay inside Uint8 skyline map encoding (<= 510m)')
})

test('Times Square block sits at (-260, 248) replacing old park coordinates', () => {
  assert.equal(TIMES_SQUARE_BLOCK.x, -260)
  assert.equal(TIMES_SQUARE_BLOCK.z, 248)
  assert.equal(TIMES_SQUARE_CENTER.x, -260)
  assert.equal(TIMES_SQUARE_CENTER.z, 248)
})

test('planWallBillboards mounts flush billboards within wall width & tier-0 bounds and skips hotel/Times Square', () => {
  const syntheticTowers = [
    // Valid avenue-facing skyscraper
    {
      id: 1, x: -156, z: 144, w: 32, d: 32, floors: 48, style: 0, hotel: false, astoria: false,
      layers: [{ b: [-172, 0, 128, -140, 144, 160] }]
    },
    // Valid nearby downtown tower
    {
      id: 2, x: -52, z: 144, w: 48, d: 48, floors: 40, style: 4, hotel: false, astoria: false,
      layers: [{ b: [-76, 0, 120, -28, 128, 168] }]
    },
    // Hotel should be excluded
    {
      id: 3, x: 32, z: 248, w: 48, d: 64, floors: 10, style: 1, hotel: true, astoria: false,
      layers: [{ b: [8, 0, 216, 56, 40, 280] }]
    },
    // Short building cannot safely hold wall billboard
    {
      id: 4, x: 156, z: 144, w: 28, d: 28, floors: 4, style: 2, hotel: false, astoria: false,
      layers: [{ b: [142, 0, 130, 170, 16, 158] }]
    }
  ]

  const placed = planWallBillboards(syntheticTowers)
  assert.ok(placed.length >= 1, 'Expected at least one billboard placed on valid skyscrapers')
  for (const b of placed) {
    assert.notEqual(b.buildingId, 3, 'Hotel must not receive random ad billboards')
    assert.notEqual(b.buildingId, 4, 'Low-rise 16m building must not receive overhanging billboards')
    const owner = syntheticTowers.find(t => t.id === b.buildingId)
    const [minX, minY, minZ, maxX, maxY, maxZ] = owner.layers[0].b
    assert.ok(b.y - b.height * 0.5 >= minY + 8.4, 'Billboard bottom must clear ground storefronts')
    assert.ok(b.y + b.height * 0.5 <= maxY - 3.1, 'Billboard top must stay below tier-0 roof cornice')
    const span = (b.face === 0 || b.face === 1) ? (maxZ - minZ) : (maxX - minX)
    assert.ok(b.width <= span * 0.6, `Billboard width ${b.width} must stay inside wall width ${span}`)
  }
})

test('createTimesSquare builds hollow bezel frames and clears every ad plane from backplates and building walls', () => {
  const towers = [
    {
      id: 10, x: -156, z: 144, w: 32, d: 32, floors: 48, style: 0, hotel: false, astoria: false,
      layers: [{ b: [-172, 0, 128, -140, 144, 160] }]
    },
    {
      id: 11, x: -52, z: 144, w: 48, d: 48, floors: 40, style: 4, hotel: false, astoria: false,
      layers: [{ b: [-76, 0, 120, -28, 128, 168] }]
    }
  ]
  const planned = planWallBillboards(towers)
  assert.ok(planned.length >= 1, 'Expected at least one planned billboard')

  const scene = new THREE.Scene()
  const ts = createTimesSquare(scene, { towers })
  const billMesh = ts.group.getObjectByName('NYC Wall Ad Billboards')
  const frameMesh = ts.group.getObjectByName('NYC Wall Ad Billboard Frames')
  assert.ok(billMesh, 'Missing NYC Wall Ad Billboards mesh')
  assert.ok(frameMesh, 'Missing NYC Wall Ad Billboard Frames mesh')
  assert.equal(frameMesh.count, planned.length * 5, 'Each billboard should have 4 bezel bars + 1 rear backplate')
  assert.equal(billMesh.material.polygonOffset, true)
  assert.ok(billMesh.material.polygonOffsetFactor < 0, 'Ad material should bias forward with negative polygonOffsetFactor')
  assert.ok(frameMesh.material.polygonOffsetFactor > 0, 'Frame material should bias backward with positive polygonOffsetFactor')

  const posAttr = billMesh.geometry.getAttribute('position')
  const mat = new THREE.Matrix4()
  const p = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3()
  planned.forEach((b, i) => {
    // Check ad quad distance along outward normal from its own backplate (index i*5 + 4)
    const qx = posAttr.getX(i * 4)
    const qz = posAttr.getZ(i * 4)
    frameMesh.getMatrixAt(i * 5 + 4, mat)
    mat.decompose(p, q, s)
    const backplateFrontProj = (p.x * b.nx + p.z * b.nz) + s.z * 0.5
    const adProj = qx * b.nx + qz * b.nz
    const gap = adProj - backplateFrontProj
    assert.ok(gap >= 0.18, `Ad plane gap ${gap.toFixed(3)}m in front of backplate must be >= 0.18m`)

    // Confirm ad plane clears the building wall + facade mullions (>= 0.44m)
    const owner = towers.find(t => t.id === b.buildingId)
    const [minX, , minZ, maxX, , maxZ] = owner.layers[0].b
    const wallCoord = b.face === 0 ? maxX : b.face === 1 ? -minX : b.face === 2 ? maxZ : -minZ
    assert.ok(adProj - wallCoord >= 0.44, `Ad plane must clear building wall mullions by >= 0.44m (got ${(adProj - wallCoord).toFixed(3)}m)`)
  })
  ts.dispose()
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { computeCityLotFloors, TIMES_SQUARE_BLOCK } from '../src/city.js'
import { planWallBillboards, TIMES_SQUARE_CENTER } from '../src/times-square.js'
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

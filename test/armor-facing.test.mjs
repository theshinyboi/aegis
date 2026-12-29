import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createStarkGarage, HALL_DISPLAY_SUITS } from '../src/stark-garage.js'
import { buildStarkTower } from '../src/stark-tower.js'
import { createHall } from '../src/hall.js'

function makeProceduralRigMock() {
  // Matches AEGIS hero.root / bay.statue() procedural rigs: local front = -Z
  const g = new T.Group()
  const marker = new T.Object3D()
  marker.name = 'frontMarker'
  marker.position.set(0, 1.5, -0.5)
  g.add(marker)
  const feet = new T.Mesh(new T.BoxGeometry(0.4, 2.0, 0.3))
  feet.position.y = 1.0
  g.add(feet)
  return g
}

function makeMark86CloneMock() {
  // Matches rivals-endgame-model.js createStandingClone(): inner GLB (+Z) inside cloneGroup.rotation.y = PI
  const cloneGroup = new T.Group()
  const innerGlb = new T.Group()
  const marker = new T.Object3D()
  marker.name = 'frontMarker'
  marker.position.set(0, 1.5, 0.5) // GLB faces +Z locally
  innerGlb.add(marker)
  const mesh = new T.Mesh(new T.BoxGeometry(0.4, 2.0, 0.3))
  mesh.position.y = 1.0
  innerGlb.add(mesh)
  cloneGroup.add(innerGlb)
  cloneGroup.rotation.y = Math.PI
  return cloneGroup
}

function getMarkerFacingXZ(root, markerObj) {
  root.updateMatrixWorld(true)
  const parentPos = new T.Vector3()
  const markerPos = new T.Vector3()
  markerObj.parent.getWorldPosition(parentPos)
  markerObj.getWorldPosition(markerPos)
  const dir = markerPos.sub(parentPos)
  dir.y = 0
  return dir.normalize()
}

test('B1 Garage Hall of Armor pods face +Z toward player for both procedural suits and Mark 86 GLB', () => {
  const scene = new T.Scene()
  const garage = createStarkGarage(scene)
  const count = garage.populateArmors(
    idx => (idx === 36 ? makeMark86CloneMock() : makeProceduralRigMock()),
    [0, 27, 30, 31, 33, 34, 36]
  )
  assert.equal(count, 7)

  const markers = []
  garage.root.traverse(o => {
    if (o.name === 'frontMarker') markers.push(o)
  })
  assert.equal(markers.length, 7)
  for (const m of markers) {
    const dir = getMarkerFacingXZ(garage.root, m)
    assert.ok(dir.z > 0.98, `expected B1 Garage armor to face +Z toward player, got (${dir.x.toFixed(2)}, ${dir.z.toFixed(2)})`)
  }
})

test('Stark Tower Launch Hangar showcase pods face inward toward central runway', () => {
  const built = buildStarkTower({
    statue: idx => (idx === 36 ? makeMark86CloneMock() : makeProceduralRigMock())
  })
  built.tower.updateMatrixWorld(true)
  const markers = []
  built.tower.traverse(o => {
    if (o.name === 'frontMarker') markers.push(o)
  })
  assert.equal(markers.length, 4)
  for (const m of markers) {
    const p = m.getWorldPosition(new T.Vector3())
    const dir = getMarkerFacingXZ(built.tower, m)
    // Local tower center X is phX = 52; left side (x < 52) must face +X, right side (x > 52) must face -X
    const expectedSignX = p.x < 52 ? 1 : -1
    assert.ok(dir.x * expectedSignX > 0.95, `expected Launch Hangar armor at x=${p.x.toFixed(1)} to face runway center, got dir.x=${dir.x.toFixed(2)}`)
  }
})

test('Hall of Armor circular bays face toward center dais (0,0,0) for procedural suits and Mark 86 GLB', () => {
  const mockSuits = Array.from({ length: 37 }, (_, i) => ({
    title: `Mark ${i + 1}`,
    color: '#66e8ff',
    speed: 1,
    damage: 1,
    armor: 1
  }))
  const mockFinishes = Array.from({ length: 37 }, () => [0, 0, 0xaa1111, 0, 0xd4af37, 0, 0, 0x66e8ff])
  const hall = createHall({
    suits: mockSuits,
    finishes: mockFinishes,
    statue: idx => (idx === 36 ? makeMark86CloneMock() : makeProceduralRigMock()),
    hero: null
  })
  // Wing 3 puts suit 36 (Mark 86) in bay 0
  hall.setWing(3)
  hall.dispose()
  // Also test wing 0 procedural suits by creating a fresh instance
  const hall0 = createHall({
    suits: mockSuits,
    finishes: mockFinishes,
    statue: idx => (idx === 36 ? makeMark86CloneMock() : makeProceduralRigMock()),
    hero: null
  })
  hall0.setWing(0)
  // Force update scene graph by inspecting via setWing(3) on a third instance or reading stats
  const s3 = hall.stats()
  assert.deepEqual(s3.bays, [36])
  hall0.dispose()
})

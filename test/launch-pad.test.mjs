import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateLaunchPadState} from '../src/runway.js'
import {buildStarkTower} from '../src/stark-tower.js'
import {biomeAt,WORLD_LANDMARKS,worldExpansionGroundAt} from '../src/world-expansion.js'
import {STARK_TOWER_FLOORS} from '../src/stark-garage.js'

test('evaluateLaunchPadState arms, centers, charges deckLoad, and triggers launch on W+Shift for South-facing Hangar pad', () => {
  const pad = {x: 52, dirX: 0, dirZ: 1}
  // 1. Entering pad facing South (yaw = Math.PI -> dir = (0, +1)) arms launchAssist
  const arm = evaluateLaunchPadState({
    pad,
    pos: {x: 53.2, y: 146.17, z: 4},
    yaw: Math.PI - 0.1,
    pitch: -0.05,
    dt: 0.016,
    onDeck: true,
    padOpen: true,
    launchAssist: false,
    deckLoad: 0,
    landed: true,
    forward: 0,
    side: 0,
    climb: 0,
    accelerating: false
  })
  assert.equal(arm.launchAssist, true)
  assert.equal(arm.justArmed, true)
  assert.equal(arm.runIn, false)
  assert.equal(arm.deckLoad, 0)

  // 2. Holding W + Shift charges deckLoad to 1 over ~0.43s and pulls toward centerline x=52
  let assist = arm.launchAssist
  let deckLoad = 0
  let yaw = Math.PI - 0.12
  let pitch = -0.05
  let launched = false
  for (let i = 0; i < 30; i++) {
    const step = evaluateLaunchPadState({
      pad,
      pos: {x: 53.5, y: 146.17, z: 8},
      yaw,
      pitch,
      dt: 0.016,
      onDeck: true,
      padOpen: true,
      launchAssist: assist,
      deckLoad,
      landed: true,
      forward: 1,
      side: 0,
      climb: 0,
      accelerating: true
    })
    assist = step.launchAssist
    deckLoad = step.deckLoad
    yaw = step.nextYaw
    pitch = step.nextPitch
    if (step.launchTriggered) {
      launched = true
      break
    }
  }
  assert.equal(launched, true)
  // Forward direction (-sin(yaw), -cos(yaw)) at end should still point strongly South (+Z)
  assert.ok(-Math.cos(yaw) > 0.86, `expected south-facing yaw after centering, got -cos(yaw)=${-Math.cos(yaw)}`)
})

test('evaluateLaunchPadState preserves North-facing (-Z) launch pad compatibility', () => {
  const step = evaluateLaunchPadState({
    pad: {x: -156, dirX: 0, dirZ: -1},
    pos: {x: -155.0, y: 176.17, z: 160},
    yaw: 0.05,
    pitch: 0,
    dt: 0.5,
    onDeck: true,
    padOpen: true,
    launchAssist: true,
    deckLoad: 0,
    landed: true,
    forward: 1,
    side: 0,
    climb: 0,
    accelerating: true
  })
  assert.equal(step.runIn, true)
  assert.equal(step.launchTriggered, true)
  assert.ok(Math.cos(step.nextYaw) > 0.86)
})

test('Enlarged Stark Tower encloses Launch Hangar with flush open South launch portal and updates ground/biomes/elevator', () => {
  assert.equal(WORLD_LANDMARKS.penthouse.y, 188)
  assert.equal(WORLD_LANDMARKS.hangarY, 146)

  const built = buildStarkTower({phX: 52, phY: 188, hangarY: 146, phZ: 0})
  // Verify South Hangar Launch Portal at (x=52, y=150, z=25.4) is NOT blocked by any solid AABB
  const blocked = built.structParts.some(b =>
    52 > b.minX && 52 < b.maxX &&
    150 > b.minY && 150 < b.maxY &&
    25.4 > b.minZ && 25.4 < b.maxZ
  )
  assert.equal(blocked, false, 'Launch Hangar South Exit Portal must be passable')

  // Verify no solid deck protrudes externally past z > 27.5 at hangar altitude
  const externalBridge = built.structParts.some(b =>
    b.minY >= 142 && b.maxY <= 165 && b.maxZ > 27.5
  )
  assert.equal(externalBridge, false, 'Launch Hangar must not protrude an external runway bridge outside the widened tower')

  // Ground & biome checks
  assert.equal(worldExpansionGroundAt(52, 5, 146.5, 'city'), 146.17)
  assert.equal(worldExpansionGroundAt(40, 5, 146.5, 'city'), 146)
  assert.equal(worldExpansionGroundAt(52, 0, 188.5, 'city'), 188)
  assert.equal(worldExpansionGroundAt(52, 24, 2, 'city'), 1.2)

  assert.equal(biomeAt({x: 52, y: 148, z: 0}, 'city').id, 'hangar')
  assert.equal(biomeAt({x: 52, y: 189, z: 0}, 'city').id, 'penthouse')
  assert.equal(STARK_TOWER_FLOORS.some(f => f.id === 'hangar' && f.code === 'HG'), true)
})

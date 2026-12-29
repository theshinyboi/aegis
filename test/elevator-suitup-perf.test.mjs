import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createWorldExpansion } from '../src/world-expansion.js'
import { createPrehensileSuit } from '../src/prehensile.js'
import { assemblyDuration } from '../src/assembly.js'
import { NANOTECH_DURATION } from '../src/nanotech-suitup.js'
import { readFileSync } from 'node:fs'

const STARK_TOWER = { x: 52, z: 0, penthouseY: 156 }

test('Penthouse and Lobby Glass Elevator invokes onFloorSelect("garage") with lock handlers', () => {
  const scene = new T.Scene()
  const worldExp = createWorldExpansion(scene, {})
  const selected = []
  let lockReleased = 0
  let closed = 0

  // Capture what openElevator receives from Penthouse elevator station
  const origOpen = worldExp.garage.openElevator
  let captured = null
  worldExp.garage.openElevator = (floor, cb, opts) => {
    captured = { floor, cb, opts }
    return origOpen(floor, cb, opts)
  }

  const phElevPos = new T.Vector3(STARK_TOWER.x - 11.5, STARK_TOWER.penthouseY + 0.1, STARK_TOWER.z - 9.5)
  const okPh = worldExp.interact(phElevPos, {
    onFloorSelect: f => selected.push(f),
    onReleaseLock: () => { lockReleased++ },
    onCloseOverlay: () => { closed++ }
  })
  assert.equal(okPh, true, 'Penthouse elevator interaction should succeed')
  assert.equal(captured?.floor, 'penthouse')
  assert.equal(typeof captured?.cb, 'function', 'onFloorSelect callback must be wired')
  assert.equal(typeof captured?.opts?.onReleaseLock, 'function')
  assert.equal(typeof captured?.opts?.onClose, 'function')
  captured.cb('garage')
  assert.deepEqual(selected, ['garage'])
  assert.equal(lockReleased, 1)

  // Lobby elevator station
  captured = null
  worldExp.garage.closeElevator(false)
  const lobbyElevPos = new T.Vector3(STARK_TOWER.x - 11.5, 1.2, STARK_TOWER.z - 9.5)
  const okLobby = worldExp.interact(lobbyElevPos, {
    onFloorSelect: f => selected.push(f),
    onReleaseLock: () => { lockReleased++ },
    onCloseOverlay: () => { closed++ }
  })
  assert.equal(okLobby, true, 'Lobby elevator interaction should succeed')
  assert.equal(captured?.floor, 'lobby')
  assert.equal(typeof captured?.cb, 'function')
  captured.cb('garage')
  assert.deepEqual(selected, ['garage', 'garage'])
})

test('Garage incremental armor loader populates one pod per step without blocking', () => {
  const scene = new T.Scene()
  const worldExp = createWorldExpansion(scene, {})
  const totalPods = worldExp.garage.armorPodCount
  assert.equal(totalPods, 7)
  assert.equal(worldExp.garage.realArmorsLoaded, false)

  const makeFakeStatue = () => {
    const g = new T.Group()
    const m = new T.Mesh(new T.BoxGeometry(0.6, 2.0, 0.4), new T.MeshBasicMaterial())
    m.position.y = 1.0
    g.add(m)
    return g
  }

  const builtFirst = worldExp.garage.stepPopulateArmors(makeFakeStatue, 1)
  assert.equal(builtFirst, 1)
  assert.equal(worldExp.garage.realArmorsLoaded, false)

  for (let i = 1; i < totalPods; i++) {
    worldExp.garage.stepPopulateArmors(makeFakeStatue, 1)
  }
  assert.equal(worldExp.garage.realArmorsLoaded, true)
})

test('Tony Stark in-game suit-up drives real menu assembly for classic suits and nanotech wavefront for nanotech suits', () => {
  const scene = new T.Scene()
  const heroRoot = new T.Group()
  let closedAsm = 0
  let closedNano = 0
  const syncedSuits = []
  const completed = []
  const latched = []

  const hero = {
    root: heroRoot,
    setSuit: idx => syncedSuits.push(idx),
    assembly: { close: () => { closedAsm++ } },
    nanotechSuitUp: { close: () => { closedNano++ } }
  }
  const suits = [
    { title: 'Titan', color: 0x5cecff },
    { title: 'Mark 50', color: 0x62e8ff, nanotechSuitUp: true }
  ]
  const finishes = [[0, 0, 0xb81b25, 0, 0xdcb45a], [0, 0, 0xb81b25, 0, 0xdcb45a]]
  const land = { ground: () => 0 }
  const trace = () => null
  const sound = { click: () => {}, latch: n => latched.push(n), impact: () => {} }
  const prehensile = createPrehensileSuit(scene, {
    suits, finishes, statue: () => null, hero, land, trace,
    fx: {}, sound, notify: () => {}, voice: () => {},
    onSuitSync: idx => syncedSuits.push(idx),
    onComplete: (air, idx) => completed.push({ air, idx })
  })

  const pos = new T.Vector3(0, 0.02, 0)
  const vel = new T.Vector3()
  const pressed = () => false

  // 1) Classic mechanical suit (Titan)
  assert.equal(prehensile.stepOut({ suit: 0, pos, vel, yaw: 0, silent: true }), true)
  assert.equal(hero.root.visible, false)
  assert.equal(prehensile.callArmor(pos, 0, { suitIndex: 0 }), true)
  assert.equal(prehensile.calling, true)
  assert.equal(prehensile.suitUpMode, 'assembly')
  assert.equal(prehensile.suitUpDuration, assemblyDuration)
  assert.equal(hero.root.visible, true, 'Real hero armor must stay visible during Tony menu suit-up')

  // Advance mid-way and verify assemblyTime progresses and latches fire
  prehensile.update({ dt: 0.6, time: 0.6, pos, vel, yaw: 0, pitch: 0, pressed })
  assert.ok(prehensile.assemblyTime > 0.5 && prehensile.assemblyTime < assemblyDuration)
  assert.ok(latched.length >= 2, 'Classic menu latch ticks should fire during suit-up')

  // Finish classic suit-up
  for (let i = 0; i < 6; i++) {
    prehensile.update({ dt: 0.4, time: 1.0 + i * 0.4, pos, vel, yaw: 0, pitch: 0, pressed })
  }
  assert.equal(prehensile.active, false)
  assert.equal(prehensile.calling, false)
  assert.equal(hero.root.visible, true)
  assert.equal(completed.length, 1)
  assert.equal(completed[0].idx, 0)

  // 2) Nanotech suit (Mark 50)
  latched.length = 0
  assert.equal(prehensile.stepOut({ suit: 1, pos, vel, yaw: 0, silent: true }), true)
  assert.equal(prehensile.callArmor(pos, 0, { suitIndex: 1 }), true)
  assert.equal(prehensile.suitUpMode, 'nanotech')
  assert.equal(prehensile.suitUpDuration, NANOTECH_DURATION)
  assert.equal(hero.root.visible, true)
  prehensile.update({ dt: 0.9, time: 5.0, pos, vel, yaw: 0, pitch: 0, pressed })
  assert.ok(prehensile.assemblyTime > 0.8 && prehensile.assemblyTime < NANOTECH_DURATION)
  assert.ok(latched.length >= 3, 'Nanotech menu ticks should fire during suit-up')

  for (let i = 0; i < 5; i++) {
    prehensile.update({ dt: 0.4, time: 6.0 + i * 0.4, pos, vel, yaw: 0, pitch: 0, pressed })
  }
  assert.equal(prehensile.active, false)
  assert.equal(completed.length, 2)
  assert.equal(completed[1].idx, 1)
  assert.ok(closedAsm > 0 && closedNano > 0)
})

test('Anti-freeze render throttling and adaptive resolution hysteresis remain intact', () => {
  const mainSrc = readFileSync('src/main.js', 'utf8')
  const opticSrc = readFileSync('src/optic.js', 'utf8')
  const viewSrc = readFileSync('src/view.js', 'utf8')
  const optSrc = readFileSync('src/engine-opt.js', 'utf8')

  assert.match(mainSrc, /if\(since>=3\.0\)/, 'Adaptive resolution window should be >= 3.0s to prevent resize thrash')
  assert.match(mainSrc, /slowStreak>=2/, 'Adaptive downscale should require sustained slow windows')
  assert.match(opticSrc, /maskFrame%3===0/, 'Reflection mask should be rate-limited during flight')
  assert.match(opticSrc, /cloudFrame%3===0/, 'Volumetric clouds should be rate-limited during flight')
  assert.match(viewSrc, /Math\.abs\(s-ratio\)>=0\.04/, 'view.scale() should enforce a resize deadband')
  assert.match(optSrc, /frameCounter % 3 === 0/, 'Hi-Z occlusion rasterization should be throttled')
})

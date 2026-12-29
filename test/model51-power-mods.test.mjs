import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createPrehensileSuit } from '../src/prehensile.js'
import { createHero } from '../src/hero.js'
import { getModel51PowerModPalette, resolveModel51PowerModTargets } from '../src/model51-power-mods.js'

test('Tony Stark model hides instantly on frame 0 when suit-up starts (zero armor collision)', () => {
  const scene = new T.Scene()
  const hero = {
    root: new T.Group(),
    assembly: { close() {} },
    nanotechSuitUp: { close() {} },
    setSuit() {}
  }
  const land = { ground: () => 0 }
  const prehensile = createPrehensileSuit(scene, {
    land,
    hero,
    trace: () => null,
    suits: [{ title: 'Titan', color: 0x68e8ff }]
  })

  const pos = new T.Vector3(0, 0, 0)
  const vel = new T.Vector3(0, 0, 0)
  prehensile.stepOut({ suit: 0, pos, vel, yaw: 0, broken: true })
  assert.equal(prehensile.active, true)
  assert.equal(prehensile.tonyVisible, true, 'Tony Stark should be visible while walking out of armor')

  // Trigger suit-up (classic suit 0): Tony Stark must vanish IMMEDIATELY on frame 0
  prehensile.callArmor(pos, 0, { suitIndex: 0 })
  assert.equal(prehensile.calling, true)
  assert.equal(prehensile.tonyVisible, false, 'Tony Stark must hide instantly when suit-up starts')

  // Advance several frames during assembly: Tony Stark must remain hidden the entire time
  for (let i = 0; i < 6; i++) {
    prehensile.update({ dt: 0.1, time: i * 0.1, pos, vel, yaw: 0, pitch: 0, pressed: () => false })
    assert.equal(prehensile.tonyVisible, false, `Tony Stark must stay hidden at step ${i} of assembly`)
  }
})

test('resolveModel51PowerModTargets enables thruster booster only in thrusters mode and arm cannons only in weapons mode', () => {
  assert.deepEqual(resolveModel51PowerModTargets('balanced'), { thrusterTarget: 0, weaponTarget: 0 })
  assert.deepEqual(resolveModel51PowerModTargets('thrusters'), { thrusterTarget: 1, weaponTarget: 0 })
  assert.deepEqual(resolveModel51PowerModTargets('weapons'), { thrusterTarget: 0, weaponTarget: 1 })
  assert.deepEqual(resolveModel51PowerModTargets('shields'), { thrusterTarget: 0, weaponTarget: 0 })

  // Never show during hangar showcase, statue preview, or mid-assembly
  assert.deepEqual(resolveModel51PowerModTargets('thrusters', { showcase: true }), { thrusterTarget: 0, weaponTarget: 0 })
  assert.deepEqual(resolveModel51PowerModTargets('weapons', { statue: true }), { thrusterTarget: 0, weaponTarget: 0 })
  assert.deepEqual(resolveModel51PowerModTargets('weapons', { assembling: true }), { thrusterTarget: 0, weaponTarget: 0 })
})

test('getModel51PowerModPalette adapts colors dynamically for assault, samurai, and stealth armor modes', () => {
  const assault = getModel51PowerModPalette('assault')
  const samurai = getModel51PowerModPalette('samurai')
  const stealth = getModel51PowerModPalette('stealth')

  assert.notEqual(assault.shell, stealth.shell, 'Stealth shell must switch to dark obsidian')
  assert.notEqual(assault.shell, samurai.shell, 'Samurai shell must switch to imperial lacquer crimson')
  assert.notEqual(assault.energy, samurai.energy, 'Samurai energy must shift from cyan to forged gold')
  assert.notEqual(assault.energy, stealth.energy, 'Stealth energy must shift to ultraviolet')
  assert.notEqual(assault.chrome, stealth.chrome, 'Stealth titanium frame must darken to stealth gunmetal')
})

test('Model 51 (suit 35) deploys/retracts 3D leg thruster booster and twin arm cannons cleanly and recolors across armor modes', () => {
  const hero = createHero(new T.Scene())
  hero.setSuit(35)

  const findByName = name => {
    let found = null
    hero.root.traverse(o => { if (!found && o.name === name) found = o })
    return found
  }

  const megaBooster = findByName('Model 51 unified leg thruster booster')
  const legPodL = findByName('Model 51 leg thruster pod -1')
  const legPodR = findByName('Model 51 leg thruster pod 1')
  const cannonL = findByName('Model 51 forearm nano cannon -1')
  const cannonR = findByName('Model 51 forearm nano cannon 1')

  assert.ok(megaBooster, 'Unified leg thruster booster must be mounted on Model 51')
  assert.ok(legPodL && legPodR, 'Both calf thruster pods must be mounted on Model 51')
  assert.ok(cannonL && cannonR, 'Both left and right forearm nano-cannons must be mounted on Model 51')

  let t = 0
  const stepFrames = (state, count = 24) => {
    for (let i = 0; i < count; i++) {
      t += 1 / 30
      hero.update(1 / 30, { time: t, suit: 35, fly: 1, grounded: false, speed: 45, boost: 0.5, ...state })
    }
  }

  // 1) Balanced: all hidden
  stepFrames({ powerMode: 'balanced', model51Mode: 'assault', model51Skin: 'classic' })
  assert.equal(megaBooster.visible, false)
  assert.equal(legPodL.visible, false)
  assert.equal(cannonL.visible, false)
  assert.equal(cannonR.visible, false)

  // 2) Thrusters: leg thruster booster + calf pods visible, cannons hidden
  stepFrames({ powerMode: 'thrusters', model51Mode: 'assault', model51Skin: 'classic' })
  assert.equal(megaBooster.visible, true)
  assert.equal(legPodL.visible, true)
  assert.equal(legPodR.visible, true)
  assert.equal(cannonL.visible, false)
  assert.equal(cannonR.visible, false)

  // 3) Switch to Weapons: leg thruster retracts & disappears, BOTH arm cannons deploy!
  stepFrames({ powerMode: 'weapons', model51Mode: 'assault', model51Skin: 'classic' })
  assert.equal(megaBooster.visible, false, 'Leg booster must disappear when switching to weapons')
  assert.equal(legPodL.visible, false)
  assert.equal(cannonL.visible, true, 'Left forearm cannon must deploy in weapons mode')
  assert.equal(cannonR.visible, true, 'Right forearm cannon must deploy in weapons mode')

  // Capture assault shell color, then morph to Stealth and Samurai and verify color updates live!
  const firstCannonMesh = cannonL.children.find(c => c.children?.length)?.children?.[0]
  assert.ok(firstCannonMesh?.material?.color)
  const assaultHex = firstCannonMesh.material.color.getHex()

  stepFrames({ powerMode: 'weapons', model51Mode: 'stealth', model51Skin: 'hex_obsidian' }, 4)
  const stealthHex = firstCannonMesh.material.color.getHex()
  assert.notEqual(stealthHex, assaultHex, 'Cannon armor shell must recolor in Stealth mode')

  stepFrames({ powerMode: 'weapons', model51Mode: 'samurai', model51Skin: 'samurai_crimson' }, 4)
  const samuraiHex = firstCannonMesh.material.color.getHex()
  assert.notEqual(samuraiHex, stealthHex, 'Cannon armor shell must recolor in Samurai mode')

  // 4) Shields: all visual modifications disappear (keep normal shield effects only)
  stepFrames({ powerMode: 'shields', model51Mode: 'samurai', model51Skin: 'samurai_crimson' })
  assert.equal(megaBooster.visible, false)
  assert.equal(cannonL.visible, false)
  assert.equal(cannonR.visible, false)
})

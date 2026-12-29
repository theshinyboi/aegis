import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {
  isNanotechArmor,
  computeKillHeal,
  computeArmorTearState,
  computeKnockbackImpulse,
  computeThrowVelocity,
  stepRagdollPhysics,
  separateFromOrientedCar,
  separateFromBarrierSegment
} from '../src/combat-physics.js'
import {suits} from '../src/suits.js'
import {MAX_FLIGHT_SPEED} from '../src/flight-feel.js'
import {buildSkillList} from '../src/skill-wheel.js'

test('isNanotechArmor correctly distinguishes nanotech vs conventional alloy suits', () => {
  assert.equal(isNanotechArmor(suits.find(s => s.title === 'Mark 50')), true)
  assert.equal(isNanotechArmor(suits.find(s => s.title === 'Mark 85')), true)
  assert.equal(isNanotechArmor(suits.find(s => s.title === 'Model 51')), true)
  assert.equal(isNanotechArmor(suits.find(s => s.title === 'Mark 86')), true)
  assert.equal(isNanotechArmor(suits[0]), false, 'Titan must not passively regenerate HP')
  assert.equal(isNanotechArmor(suits.find(s => s.title === 'Starboost')), false)
  assert.equal(isNanotechArmor(suits.find(s => s.title === 'Silver Centurion')), false)
})

test('computeKillHeal rewards defeating enemies for combat sustain', () => {
  assert.equal(computeKillHeal('patrol'), 18)
  assert.equal(computeKillHeal('meridian'), 22)
  assert.equal(computeKillHeal('heavy'), 28)
  assert.equal(computeKillHeal('boss'), 45)
  assert.ok(computeKillHeal('unknown') > 0)
})

test('computeArmorTearState progressively detaches plates and restores them as HP recovers', () => {
  const full = computeArmorTearState(1)
  assert.equal(full.tier, 0)
  assert.equal(full.shoulderRightIntact, true)
  assert.equal(full.shoulderLeftIntact, true)
  assert.equal(full.forearmsIntact, true)
  assert.equal(full.chestGreavesIntact, true)

  const t75 = computeArmorTearState(0.75)
  assert.equal(t75.tier, 1)
  assert.equal(t75.shoulderRightIntact, false)
  assert.equal(t75.shoulderLeftIntact, true)

  const t55 = computeArmorTearState(0.55)
  assert.equal(t55.tier, 2)
  assert.equal(t55.shoulderLeftIntact, false)

  const t35 = computeArmorTearState(0.35)
  assert.equal(t35.tier, 3)
  assert.equal(t35.forearmsIntact, false)

  const t15 = computeArmorTearState(0.15)
  assert.equal(t15.tier, 4)
  assert.equal(t15.chestGreavesIntact, false)

  const restored = computeArmorTearState(0.95)
  assert.equal(restored.tier, 0, 'healing back up restores torn armor plates')
  assert.equal(restored.shoulderRightIntact, true)
})

test('computeKnockbackImpulse pushes harder with lift on heavy damage', () => {
  const light = computeKnockbackImpulse({amount: 10, isPlayer: true, heavy: false})
  const heavy = computeKnockbackImpulse({amount: 25, isPlayer: true, heavy: true})
  assert.ok(light.horiz > 0)
  assert.ok(heavy.horiz > light.horiz, 'heavier hit delivers stronger knockback')
  assert.ok(heavy.lift > light.lift, 'heavier hit gives stronger upward lift')
  assert.equal(heavy.ragdoll, true)
  const foeThrown = computeKnockbackImpulse({amount: 30, isPlayer: false, thrown: true})
  assert.equal(foeThrown.ragdoll, true)
  assert.ok(foeThrown.horiz >= 25)
})

test('computeThrowVelocity & stepRagdollPhysics launch, tumble, bounce, and settle', () => {
  const v = computeThrowVelocity({x: 0, y: 0.25, z: -1}, 34)
  assert.ok(v.z < -25 && v.y > 4.5)

  const body = {x: 0, y: 2, z: 0, vx: v.x, vy: v.y, vz: v.z, rx: 0, ry: 0, rz: 0, wx: 4, wy: 2, wz: 1}
  let bounced = false
  for (let i = 0; i < 240; i++) {
    const res = stepRagdollPhysics(body, 1 / 60, 0)
    if (res.bounced) bounced = true
  }
  assert.equal(bounced, true, 'ragdoll should bounce when striking the ground')
  assert.ok(body.y >= 0, 'ragdoll must not fall through ground')
  assert.ok(body.rx !== 0, 'ragdoll should visibly tumble')
})

test('separateFromOrientedCar & separateFromBarrierSegment push colliding entities outside solid geometry', () => {
  const pos = {x: 0.5, y: 0.5, z: 0.2}
  const vel = {x: -5, y: 0, z: -2}
  const car = {x: 0, y: 0, z: 0, heading: 0, width: 2.2, length: 5.6, height: 1.45}
  const hit = separateFromOrientedCar(pos, vel, 0.45, car)
  assert.equal(hit, true, 'player overlapping F1 car must be separated')
  assert.ok(Math.abs(pos.x) >= 1.54 || Math.abs(pos.z) >= 3.24)

  const bp = {x: 0, y: 0.5, z: 0.2}
  const bv = {x: 0, y: 0, z: -4}
  const bHit = separateFromBarrierSegment(bp, bv, 0.45, {x: -10, y: 0, z: 0}, {x: 10, y: 0, z: 0}, 2.0)
  assert.equal(bHit, true, 'player overlapping barrier segment must be pushed out')
  assert.ok(bp.z >= 0.86)
})

test('All 37 suits average ~200 km/h base cruise and never exceed 700 km/h max speed', () => {
  const avgCruiseKmh = suits.reduce((s, k) => s + k.cruise * 3.6, 0) / suits.length
  assert.ok(avgCruiseKmh >= 190 && avgCruiseKmh <= 210, `average base cruise should be ~200 km/h (got ${avgCruiseKmh.toFixed(1)})`)
  assert.equal(Math.round(MAX_FLIGHT_SPEED * 3.6), 700)
  for (const s of suits) {
    assert.ok(s.cruise * 3.6 >= 180 && s.cruise * 3.6 <= 220, `${s.title} cruise ${Math.round(s.cruise * 3.6)} km/h should be near 200 km/h`)
    assert.ok(s.boost <= MAX_FLIGHT_SPEED, `${s.title} boost must stay <= 700 km/h`)
  }
})

test('Wrist Laser is included in standard Skill Wheel and mounted on hero rig', () => {
  const list = buildSkillList(suits[0], {hulkbuster: false, inPatrol: true})
  assert.ok(list.some(s => s.id === 'wrist_laser'), 'standard suits should expose wrist_laser in Skill Wheel')
  const heroSrc = readFileSync(new URL('../src/hero.js', import.meta.url), 'utf8')
  assert.match(heroSrc, /wristLaserMuzzle/)
  assert.match(heroSrc, /setArmorTear/)
})

test('Billboards keep maxCount=84 with non-coplanar offset and brand ads', () => {
  const tsSrc = readFileSync(new URL('../src/times-square.js', import.meta.url), 'utf8')
  assert.match(tsSrc, /maxCount\s*=\s*opts\.maxCount\s*\?\?\s*84/)
  assert.match(tsSrc, /polygonOffset\s*:\s*true/)
  for (const brand of ['Coca-Cola', 'ZARA', 'NIKE', 'iPhone', 'SAMSUNG']) {
    assert.match(tsSrc, new RegExp(brand, 'i'), `billboard atlas should include ${brand}`)
  }
  assert.match(readFileSync(new URL('../src/hall.js', import.meta.url), 'utf8'), /PI\s*\+\s*baseRot/)
  const css = readFileSync(new URL('../src/update33.css', import.meta.url), 'utf8')
  assert.match(css, /body\.visor-fpv[\s\S]*#hud > \*:not\(#visorHud\)/)
})

test('Enemy grab and throw (KeyT / KeyE) is unblocked in main.js, pilot-actions.js, and incidents.js', () => {
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  const actionsSrc = readFileSync(new URL('../src/pilot-actions.js', import.meta.url), 'utf8')
  const incSrc = readFileSync(new URL('../src/incidents.js', import.meta.url), 'utf8')

  // main.js must never swallow physical KeyT presses via shouldBlockDirectSkillKey
  assert.match(mainSrc, /k\s*!==\s*'KeyT'\s*&&[\s\S]*?shouldBlockDirectSkillKey\(/)
  // main.js must NOT hijack KeyT into fireMultiTargetSalvo before actions.input runs
  assert.doesNotMatch(mainSrc, /if\s*\(k==='KeyT'&&flying&&!actions\.holding\)\s*\{\s*fireMultiTargetSalvo/)
  // main.js must route KeyE to actions.input when carrying a grabbed enemy or car
  assert.match(mainSrc, /if\s*\(k==='KeyE'&&actions\.holding\)\s*\{\s*actions\.input\('KeyE'/)
  // pilot-actions.js must release grabbedEnemy on KeyE instead of triggering car airdrop
  assert.match(actionsSrc, /if\s*\(grabbedEnemy\)\s*\{\s*incidents\.releaseEnemy\?\.\(grabbedEnemy\)/)
  // Expanded grab reach (>= 9m) and throw grace / mid-air bowling in incidents.js
  assert.match(actionsSrc, /const grabReach=kit\?\.hulkbuster\?10\.5:9\.0/)
  assert.match(incSrc, /function grabEnemy\(origin,heading,maxDist=9\.0\)/)
  assert.match(incSrc, /e\.throwGrace=\.12/)
  assert.match(incSrc, /bowled=other/)
})

test('Dodge is bound to Ctrl tap (ControlLeft / ControlRight) while keeping KeyL and descend intact', () => {
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  const actionsSrc = readFileSync(new URL('../src/pilot-actions.js', import.meta.url), 'utf8')
  const htmlSrc = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')

  assert.match(actionsSrc, /k==='KeyL'\|\|k==='ControlLeft'\|\|k==='ControlRight'/)
  assert.match(mainSrc, /if\(k==='ControlLeft'\|\|k==='ControlRight'\)/)
  assert.match(mainSrc, /if\(\(e\.code==='ControlLeft'\|\|e\.code==='ControlRight'\)&&ctrlTap\)/)
  assert.match(mainSrc, /pressed\('KeyC','ControlLeft'\)/)
  assert.match(htmlSrc, /<span>Ctrl \/ L<\/span>\s*Dodge/)
})

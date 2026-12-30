import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import {
  WRIST_LASER_DURATION,
  WRIST_LASER_COOLDOWN,
  WRIST_LASER_TICK_INTERVAL,
  createWristLaserState,
  resetWristLaserState,
  triggerWristLaser,
  stepWristLaser,
  createWristLaserFx
} from '../src/wrist-laser.js'

test('triggerWristLaser starts 2.2s firing window and 4.5s cooldown and rejects re-trigger', () => {
  const s = createWristLaserState()
  assert.equal(triggerWristLaser(s, { canFire: false }).triggered, false)
  assert.equal(s.active, false)

  const ok = triggerWristLaser(s, { canFire: true })
  assert.equal(ok.triggered, true)
  assert.equal(s.active, true)
  assert.equal(s.timeLeft, WRIST_LASER_DURATION)
  assert.equal(s.cooldown, WRIST_LASER_COOLDOWN)

  const busy = triggerWristLaser(s, { canFire: true })
  assert.equal(busy.triggered, false)
  assert.equal(busy.reason, 'busy')

  // After duration ends, cooldown prevents immediate re-trigger
  stepWristLaser(s, { dt: WRIST_LASER_DURATION + 0.05, canFire: true })
  assert.equal(s.active, false)
  assert.ok(s.cooldown > 2)
  const cd = triggerWristLaser(s, { canFire: true })
  assert.equal(cd.triggered, false)
  assert.equal(cd.reason, 'cooldown')
})

test('stepWristLaser emits periodic damage ticks, stops when canFire drops, and clears cooldown', () => {
  const s = createWristLaserState()
  triggerWristLaser(s, { canFire: true })

  let ticks = 0
  for (let i = 0; i < 40; i++) {
    const r = stepWristLaser(s, { dt: WRIST_LASER_TICK_INTERVAL * 0.5, canFire: true })
    if (r.shouldDamageTick) ticks++
  }
  assert.ok(ticks >= 18, `expected periodic cutting ticks, got ${ticks}`)
  assert.equal(s.active, true)

  const halted = stepWristLaser(s, { dt: 0.05, canFire: false })
  assert.equal(halted.active, false)
  assert.equal(s.timeLeft, 0)

  stepWristLaser(s, { dt: WRIST_LASER_COOLDOWN + 0.1, canFire: true })
  assert.equal(s.cooldown, 0)
  assert.equal(triggerWristLaser(s, { canFire: true }).triggered, true)

  resetWristLaserState(s, true)
  assert.equal(s.active, false)
  assert.equal(s.cooldown, 0)
})

test('createWristLaserFx shows and hides razor crimson conduit and core filament cleanly', () => {
  const scene = new Scene()
  const fx = createWristLaserFx(scene, null)
  assert.equal(fx.beam.visible, false)
  assert.equal(fx.coreBeam.visible, false)

  fx.update({
    origin: new Vector3(0.3, 1.5, -0.5),
    end: new Vector3(0.3, 1.5, -18),
    dir: new Vector3(0, 0, -1),
    time: 1.2,
    detail: 1
  })
  assert.equal(fx.beam.visible, true)
  assert.equal(fx.coreBeam.visible, true)
  assert.equal(fx.muzzleOrb.visible, true)
  assert.equal(fx.impactOrb.visible, true)

  fx.reset()
  assert.equal(fx.beam.visible, false)
  assert.equal(fx.coreBeam.visible, false)
  assert.equal(fx.muzzleOrb.visible, false)
  assert.equal(fx.impactOrb.visible, false)
})

test('main.js wires wrist_laser in Skill Wheel trigger, cooldown lookup, and hero pose flags', () => {
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(mainSrc, /if\s*\(\s*id\s*===\s*'wrist_laser'\s*\)\s*return\s+wristLaserState\.cooldown/)
  assert.match(mainSrc, /if\s*\(\s*id\s*===\s*'wrist_laser'\s*\)\s*\{[\s\S]*triggerWristLaser\(/)
  assert.match(mainSrc, /wristLaserEquipped/)
  assert.match(mainSrc, /wristLaserFiring/)
})

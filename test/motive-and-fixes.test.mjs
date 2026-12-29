import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  computeMotiveKinematics,
  computeMotiveLimbPose,
  computeMotiveFlapTarget
} from '../src/motive-motion.js'

function assertAllFinite(obj, label) {
  for (const [k, v] of Object.entries(obj)) {
    assert.equal(Number.isFinite(v), true, `${label}.${k} must be finite, got ${v}`)
  }
}

test('EA Motive hover kinematics produce athletic micro-stabilized poise and respond to strafe/vertical', () => {
  const kIdle = computeMotiveKinematics({ time: 1.2, hover: 1, grounded: 0, speed: 2 })
  assertAllFinite(kIdle, 'hoverIdle')
  assert.ok(kIdle.hWeight > 0.9)

  const leftIdle = computeMotiveLimbPose(kIdle, -1, { time: 1.2 })
  const rightIdle = computeMotiveLimbPose(kIdle, 1, { time: 1.2 })
  assertAllFinite(leftIdle, 'hoverLeft')
  assertAllFinite(rightIdle, 'hoverRight')

  // Asymmetrical Iron Man hover stance: lead right knee raised higher than left
  assert.ok(rightIdle.thighX > leftIdle.thighX, 'right lead thigh should be higher in hover')
  assert.ok(rightIdle.kneeX < leftIdle.kneeX, 'right lead knee should flex more in hover')
  // Palms out for micro-stabilization
  assert.ok(rightIdle.armZ > 0.08 && leftIdle.armZ < -0.08, 'arms should open slightly for palm stabilization')

  // Strafe & vertical response
  const kStrafeRight = computeMotiveKinematics({ time: 1.2, hover: 1, grounded: 0, strafe: 0.9, vertical: 0.7 })
  assert.ok(kStrafeRight.pivotRollDelta < kIdle.pivotRollDelta - 0.08, 'strafing right should bank body into strafe')
  assert.ok(kStrafeRight.pivotLiftY > kIdle.pivotLiftY, 'ascending vertically should lift hover posture')
})

test('EA Motive supersonic carving coordinates head look-into-turn, asymmetric arm ailerons, and dorsal aero-flaps', () => {
  const kCarve = computeMotiveKinematics({
    time: 2.5,
    speed: 68,
    boost: 0.9,
    prone: 1,
    bank: 0.85,
    grounded: 0
  })
  assertAllFinite(kCarve, 'carve')

  // Head tracks into turn apex (same sign as bank) and tilts up to see horizon while prone
  assert.ok(kCarve.headYawDelta > 0.15, 'head should look into the right turn apex')
  assert.ok(kCarve.headPitchDelta > 0.12, 'head should pitch up in prone supersonic flight')

  // Inside arm (right, s=+1 for bank > 0) tucks tighter; outside arm (left, s=-1) flares out as aileron trim
  const insideArm = computeMotiveLimbPose(kCarve, 1, { time: 2.5, boost: 0.9 })
  const outsideArm = computeMotiveLimbPose(kCarve, -1, { time: 2.5, boost: 0.9 })
  assert.ok(insideArm.armX < outsideArm.armX, 'inside arm should tuck further back than outside arm')
  assert.ok(Math.abs(outsideArm.armZ) > Math.abs(insideArm.armZ) || outsideArm.armZ < -insideArm.armZ, 'outside arm should flare wider for roll trim')

  // Dorsal aero-flaps deflect asymmetrically into bank
  const rightFlap = computeMotiveFlapTarget({ speed: 68, bank: 0.85, boost: 0.9, s: 1 })
  const leftFlap = computeMotiveFlapTarget({ speed: 68, bank: 0.85, boost: 0.9, s: -1 })
  assert.ok(rightFlap > leftFlap + 0.2, `inside dorsal flap (${rightFlap}) should deflect more than outside (${leftFlap})`)
})

test('EA Motive airbrake produces upright retro-thrust flare, forward braking arms, and full dorsal flap opening', () => {
  const kBrake = computeMotiveKinematics({
    time: 3.0,
    speed: 55,
    airbrake: 1,
    prone: 0.3,
    grounded: 0
  })
  assertAllFinite(kBrake, 'brake')
  assert.ok(kBrake.pivotPitchDelta > 0.25, 'airbrake must flare torso upright against momentum')
  assert.ok(kBrake.spinePitchDelta < -0.1, 'spine arches back into retro-thrust flare')

  const rightBrake = computeMotiveLimbPose(kBrake, 1, { time: 3.0 })
  assert.ok(rightBrake.armX > 0.4, 'arms should thrust forward for palm retro-braking')
  assert.ok(rightBrake.wristX > 0.4, 'palms should flare forward to catch airflow')

  const flapL = computeMotiveFlapTarget({ speed: 55, airbrake: 1, s: -1 })
  const flapR = computeMotiveFlapTarget({ speed: 55, airbrake: 1, s: 1 })
  assert.ok(flapL >= 0.9 && flapR >= 0.9, 'both dorsal airbrake flaps must open >= 0.9 during braking')
})

test('EA Motive dive, 3-point hero landing, and showcase neutralization behave cleanly with finite outputs', () => {
  const kDive = computeMotiveKinematics({ time: 4.1, speed: 80, dive: 1, grounded: 0 })
  const diveArm = computeMotiveLimbPose(kDive, 1, { time: 4.1 })
  assertAllFinite(kDive, 'dive')
  assertAllFinite(diveArm, 'diveArm')
  assert.ok(diveArm.armX < -0.15, 'dive should tuck arms back in spearhead profile')

  const kPlant = computeMotiveKinematics({ time: 5.0, grounded: 1, plant: 1 })
  const plantR = computeMotiveLimbPose(kPlant, 1, { time: 5.0, plant: 1 })
  const plantL = computeMotiveLimbPose(kPlant, -1, { time: 5.0, plant: 1 })
  assert.ok(plantR.armX > 0.1 && plantL.armX < -0.15, '3-point landing should drive right arm down and left arm back')

  const kShow = computeMotiveKinematics({ time: 1.0, hover: 1, prone: 1, airbrake: 1, grounded: 0, show: 1 })
  assert.equal(kShow.pivotPitchDelta, 0)
  assert.equal(kShow.pivotRollDelta, 0)
  assert.equal(kShow.headYawDelta, 0)
  assert.equal(kShow.freeAir, 0)
})

test('Facade wall-run and kick-off mechanics are completely removed from combat-advanced.js', () => {
  const src = readFileSync(new URL('../src/combat-advanced.js', import.meta.url), 'utf8')
  assert.equal(/FACADE WALL-RUN/i.test(src), false, 'FACADE WALL-RUN banner must be removed')
  assert.equal(/FACADE KICK-OFF/i.test(src), false, 'FACADE KICK-OFF banner must be removed')
  assert.equal(/wallRunTimer/.test(src), false, 'wallRunTimer state must be removed')
  assert.equal(/wallRunNormal/.test(src), false, 'wallRunNormal state must be removed')
})

test('Hangar overview CSS strictly hides .p5-stage and cancels its forwards animation lock', () => {
  const css = readFileSync(new URL('../src/update33.css', import.meta.url), 'utf8')
  const match = css.match(/body\[data-mode=home\]\.overview\s+\.p5-stage[^{]*\{([^}]+)\}/)
  assert.ok(match, 'expected overview .p5-stage rule in src/update33.css')
  const body = match[1]
  assert.match(body, /display:\s*none\s*!important/i)
  assert.match(body, /animation:\s*none\s*!important/i)
  assert.match(body, /opacity:\s*0\s*!important/i)
})

test('Big-A AEGIS Tower A is removed from Manhattan while Stark Tower is restored and active', () => {
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  const htmlSrc = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')
  const bldgSrc = readFileSync(new URL('../src/buildings.js', import.meta.url), 'utf8')
  const startBlock = mainSrc.slice(mainSrc.indexOf('function startFreeFlight()'), mainSrc.indexOf('function recallTower()'))
  assert.equal(startBlock.includes('startOnStarkTower'), true, 'Free Flight must spawn on Stark Tower Penthouse balcony')
  assert.equal(htmlSrc.includes('id="starkTowerBtn"'), true, 'Stark Penthouse button restored in Locations menu')
  assert.equal(bldgSrc.includes('const isDeck=()=>false;'), true, 'AEGIS Tower A (big A crown & tunnel runway) disabled in buildings.js')
  assert.equal(bldgSrc.includes('if(isAegisDeckLot(lot)){lot={...lot,floors:14,style:2}}'), true, 'Former big-A tower lot replaced with normal Manhattan mid-rise')
})

test('Startup & runtime freeze guards are wired in city.js, view.js, street.js, and main.js', () => {
  const citySrc = readFileSync(new URL('../src/city.js', import.meta.url), 'utf8')
  const viewSrc = readFileSync(new URL('../src/view.js', import.meta.url), 'utf8')
  const streetSrc = readFileSync(new URL('../src/street.js', import.meta.url), 'utf8')
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')

  const roadTexBlock = citySrc.slice(citySrc.indexOf('function roadTexture('), citySrc.indexOf('function leafTexture('))
  assert.equal(roadTexBlock.includes('getImageData('), false, 'roadTexture must not run multi-million pixel synchronous getImageData loop on startup')
  assert.ok(citySrc.includes('function skipLcg('), 'city.js uses O(log N) LCG skip to preserve exact canonical city seed')
  assert.ok(mainSrc.includes('Math.min(.067,raw)'), 'main.js caps dt to 67ms to prevent substep death spirals')
  assert.ok(mainSrc.includes('while(left>1e-6&&substeps++<4)'), 'main.js caps physics substeps per frame to 4')
  assert.ok(viewSrc.includes('time-lastShadow>=shadowInterval'), 'view.js enforces shadowInterval cooldown on movement shadow updates')
  assert.ok(viewSrc.includes('if(isSoftwareGl){') && viewSrc.includes('skipped:true'), 'view.js skips blocking warm() compile pass on software WebGL')
  assert.ok(streetSrc.includes('now-lastRainRef<125'), 'street.js throttles wet puddle reflection renders')
})


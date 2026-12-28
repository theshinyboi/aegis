import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  isNanotechSuitUp,
  NANOTECH_DURATION,
  NANOTECH_TICKS,
  computeNanotechWaveState
} from '../src/nanotech-suitup.js'
import {collectHiddenCompileRoots} from '../src/view.js'

test('isNanotechSuitUp matches Mark 50, Mark 85, Model 51/Mark 51, and Mark 86 only', () => {
  for (const name of ['Mark 50', 'Mark 85', 'Model 51', 'Mark 51', 'Mark 86', ' mark 85 ']) {
    assert.equal(isNanotechSuitUp(name), true, `${name} should use nanotech suit-up`)
    assert.equal(isNanotechSuitUp({title: name}), true, `{title: ${name}} should use nanotech suit-up`)
  }
  for (const other of ['Classic', 'Mark 47', 'Bleeding Edge', 'Starboost', 'Rescue', 'Stealth', 'Silver Centurion', 'Hulkbuster', '']) {
    assert.equal(isNanotechSuitUp(other), false, `${other} should keep classic suit-up`)
  }
})

test('computeNanotechWaveState expands smoothly from chest core to crown and boots', () => {
  const offBefore = computeNanotechWaveState(-1)
  assert.equal(offBefore.active, false)

  const offAfter = computeNanotechWaveState(NANOTECH_DURATION)
  assert.equal(offAfter.active, false)

  const start = computeNanotechWaveState(0.04)
  assert.equal(start.active, true)
  assert.ok(start.upperY >= 1.39 && start.upperY < 1.5, 'starts near chest core')
  assert.ok(start.lowerY <= 1.41 && start.lowerY > 1.3, 'starts near chest core')

  const mid = computeNanotechWaveState(NANOTECH_DURATION * 0.45)
  assert.ok(mid.upperY > start.upperY, 'upper wavefront rises toward helmet')
  assert.ok(mid.lowerY < start.lowerY, 'lower wavefront sweeps toward boots')
  assert.ok(mid.ringAlpha > 0.5, 'wavefront rings glow strongly mid-sweep')

  const end = computeNanotechWaveState(NANOTECH_DURATION * 0.92)
  assert.ok(end.upperY > 2.1, 'clears helmet crown')
  assert.ok(end.lowerY < 0, 'clears boot soles')

  assert.ok(NANOTECH_TICKS.length >= 8)
  for (let i = 1; i < NANOTECH_TICKS.length; i++) {
    assert.ok(NANOTECH_TICKS[i] > NANOTECH_TICKS[i - 1], 'ticks must be strictly ascending')
    assert.ok(NANOTECH_TICKS[i] < NANOTECH_DURATION, 'ticks must fire within duration')
  }
})

test('collectHiddenCompileRoots skips nodes marked noWarmReveal without affecting normal hidden meshes', () => {
  const normalHidden = {visible: false, isLight: false, children: []}
  const hbChild = {visible: false, isLight: false, children: []}
  const hbExcluded = {visible: false, isLight: false, userData: {noWarmReveal: true}, children: [hbChild]}
  const root = {visible: true, isLight: false, children: [normalHidden, hbExcluded]}

  const collected = collectHiddenCompileRoots([root])
  assert.deepEqual(collected, [normalHidden])
})

test('garage exit bay, waterfront promenade, wet asphalt, and hulkbuster flash guards are in place', () => {
  const garageSrc = fs.readFileSync('src/stark-garage.js', 'utf8')
  assert.match(garageSrc, /portalBacking/)
  assert.match(garageSrc, /portalSky\.position\.set\(0,\s*2\.7,\s*-0\.42\)/)
  assert.match(garageSrc, /withSkyline/)

  const citySrc = fs.readFileSync('src/city.js', 'utf8')
  assert.match(citySrc, /Waterfront granite promenade/)
  assert.match(citySrc, /Waterfront asphalt lane/)
  assert.doesNotMatch(citySrc, /put\(box,null,0,-\.04,s\*87\.5,1664,\.08,9,0x44474c\)/)

  const streetSrc = fs.readFileSync('src/street.js', 'utf8')
  assert.doesNotMatch(streetSrc, /\(stain-stain2\)\*5\./)
  assert.match(streetSrc, /mix\(\.82,1\.12,grain\)/)

  const veronicaSrc = fs.readFileSync('src/veronica.js', 'utf8')
  assert.match(veronicaSrc, /hbFrame\.userData\.noWarmReveal\s*=\s*true/)
})

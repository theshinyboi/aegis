import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_KEYBINDS, createKeybindManager, formatKeyLabel } from '../src/keybinds.js'
import { visorPersona, compassHeading } from '../src/jarvis-visor.js'
import { createProgression } from '../src/progression.js'
import { computeBenchmarkStats, readOptions } from '../src/settings32.js'
import { audio } from '../src/sound.js'
import { createAdaptiveMusic } from '../src/adaptive-music.js'
import { buildSkillList, pickSkillByOffset } from '../src/skill-wheel.js'

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v))
  }
}

test('keybinds separate airReversal (KeyZ) and radialWheel (Period) and migrate legacy KeyZ saves', () => {
  assert.equal(DEFAULT_KEYBINDS.airReversal.defaultCode, 'KeyZ')
  assert.equal(DEFAULT_KEYBINDS.radialWheel.defaultCode, 'Period')
  assert.equal(formatKeyLabel('Period'), '.')

  const store = memStorage({
    'aegis.keybinds.v1': JSON.stringify({ radialWheel: 'KeyZ' })
  })
  const mgr = createKeybindManager({ storage: store })
  assert.equal(mgr.binds.airReversal.code, 'KeyZ')
  assert.equal(mgr.binds.radialWheel.code, 'Period')
  assert.equal(mgr.matches('airReversal', { code: 'KeyZ' }), true)
  assert.equal(mgr.matches('radialWheel', { code: 'Period' }), true)
  assert.equal(mgr.matches('radialWheel', { code: 'KeyZ' }), false)
})

test('visorPersona supports explicit hulkbuster flag and compassHeading maps yaw=0 to North', () => {
  assert.equal(visorPersona({ title: 'Mark 50' }, 'fpv', true), 'VERONICA // EXO-LINK')
  assert.equal(visorPersona({ title: 'Mark 50' }, 'third', true), 'VERONICA // EXO-HUD')
  assert.equal(compassHeading(0).label, '000° N')
  assert.equal(compassHeading(-Math.PI / 2).label, '090° E')
})

test('progression exposes getMasteryBonuses with speedMult alias matching flightMult', () => {
  const prog = createProgression({
    storage: memStorage(),
    suits: [{ title: 'Mark 3' }, { title: 'Mark 50' }]
  })
  assert.equal(typeof prog.getMasteryBonuses, 'function')
  const base = prog.getMasteryBonuses('Mark 50')
  assert.equal(base.armorMult, 1)
  assert.equal(base.speedMult, base.flightMult)

  prog.award(200, 'events', 'Mark 50')
  const tier1 = prog.getMasteryBonuses('Mark 50')
  assert.ok(tier1.rechargeMult > 1, `expected tier 1 recharge boost, got ${tier1.rechargeMult}`)
  assert.equal(tier1.speedMult, tier1.flightMult)

  prog.recordSuitUsage(0, 140)
  const mark3 = prog.getMasteryBonuses(0)
  assert.ok(mark3.rechargeMult > 1, `expected numeric suit index 0 tier 1 boost, got ${mark3.rechargeMult}`)
  assert.equal(prog.getSuitMastery('Mark 3').xp, 140)
})

test('computeBenchmarkStats filters invalid samples and readOptions yields valid defaults', () => {
  assert.deepEqual(computeBenchmarkStats([]), { avgFps: 0, onePercentLowFps: 0, frames: 0 })
  const stats = computeBenchmarkStats([NaN, -1, 1000, 16, 16, 16, 20])
  assert.equal(stats.frames, 4)
  assert.ok(stats.avgFps >= 50 && stats.avgFps <= 63)
  assert.equal(stats.onePercentLowFps, 50)

  const opts = readOptions()
  assert.ok(opts.video && opts.audio && opts.controls)
  assert.ok(opts.audio.master >= 0 && opts.audio.master <= 1)
})

test('sound.playSynthTone and adaptiveMusic fail gracefully without AudioContext', () => {
  const s = audio()
  assert.equal(s.playSynthTone(440, 0.2, 0.02, 'sine', 'ui'), false)
  assert.equal(s.playSynthTone(440, 0.2, 0.02, 'sine', 'ambience', 0.05), false)

  const music = createAdaptiveMusic()
  music.setEnabled(false)
  music.setIntensity(1, 'boss')
  assert.doesNotThrow(() => music.update(0.1))
  music.setMuted(true)
  assert.doesNotThrow(() => music.update(0.1))
})

test('skill-wheel returns Hulkbuster list and respects deadzone', () => {
  const hbSkills = buildSkillList({ title: 'Mark 43' }, { hulkbuster: true })
  assert.ok(hbSkills.some(s => s.id === 'hb_clap'))
  assert.ok(hbSkills.some(s => s.id === 'hb_eject'))
  assert.equal(pickSkillByOffset(10, 10, hbSkills.length, 64), -1)
  assert.ok(pickSkillByOffset(0, -140, hbSkills.length, 64) >= 0)
})

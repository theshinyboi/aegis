import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  F1_GLB_TARGET_LENGTH,
  resolveF1GlbMaterialRole,
  computeF1GlbNormalization,
  getF1CarPalette
} from '../src/f1-car-glb.js'
import { createF1RaceState } from '../src/f1-logic.js'

describe('F1 GLB model helpers', () => {
  it('maps low_poly-f1.glb material names onto livery roles', () => {
    assert.equal(resolveF1GlbMaterialRole('BaseColor'), 'primary')
    assert.equal(resolveF1GlbMaterialRole('2ndColor'), 'accent')
    assert.equal(resolveF1GlbMaterialRole('3rdColor'), 'tertiary')
    assert.equal(resolveF1GlbMaterialRole('Bloody_Red'), 'tireRing')
    assert.equal(resolveF1GlbMaterialRole('Bloody Red'), 'tireRing')
    assert.equal(resolveF1GlbMaterialRole('Dark_Black'), 'carbon')
    assert.equal(resolveF1GlbMaterialRole('Dark Black'), 'carbon')
    assert.equal(resolveF1GlbMaterialRole('Mirror'), 'mirror')
    assert.equal(resolveF1GlbMaterialRole('UnknownMat'), 'carbon')
  })

  it('normalizes oversized raw GLB bounds to target car length and flush ground contact', () => {
    const min = [-2.574, -0.087, -5.098]
    const max = [2.575, 2.682, 7.055]
    const norm = computeF1GlbNormalization({ min, max, targetLength: F1_GLB_TARGET_LENGTH })
    const scaledLength = (max[2] - min[2]) * norm.scale
    const scaledMinY = min[1] * norm.scale + norm.offsetY
    const scaledCenterZ = ((min[2] + max[2]) * 0.5) * norm.scale + norm.offsetZ
    assert.ok(Math.abs(scaledLength - F1_GLB_TARGET_LENGTH) < 1e-6)
    assert.ok(Math.abs(scaledMinY) < 1e-6)
    assert.ok(Math.abs(scaledCenterZ) < 1e-6)
    assert.ok(norm.scale > 0.4 && norm.scale < 0.45)
  })

  it('provides distinct default colors for player and AI F1 grid cars', () => {
    const race = createF1RaceState({ checkpointCount: 14 })
    const playerPrimary = 0xc91b22
    const colors = [playerPrimary, ...race.aiCars.map(c => c.color)]
    assert.equal(new Set(colors).size, 4)
    const pal = getF1CarPalette({ primary: 0x0f8a57, accent: 0xe8f24a, tireRing: '#f4c44e' })
    assert.equal(pal.primary, 0x0f8a57)
    assert.equal(pal.accent, 0xe8f24a)
    assert.equal(pal.tireRing, '#f4c44e')
  })
})

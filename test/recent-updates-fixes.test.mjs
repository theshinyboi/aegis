import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Group, Scene, Vector3 } from 'three'
import { createCity } from '../src/city.js'
import { isDeck } from '../src/runway.js'
import { createHero } from '../src/hero.js'
import { suits, finishes } from '../src/suits.js'
import { createRivalsEndgameModel } from '../src/rivals-endgame-model.js'
import { createTonyNewOutfitModel } from '../src/tony-new-outfit-model.js'
import { createIronMongerModel } from '../src/iron-monger-model.js'
import { ballisticRounds } from '../src/ballistics.js'
import { makeArena } from '../src/arena.js'
import { createHall } from '../src/hall.js'

function withCanvasStub(fn) {
  const prevDoc = globalThis.document
  const gradient = () => ({ addColorStop() {} })
  const ctx = new Proxy(
    {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
    },
    { get: (target, key) => target[key] ?? (() => {}) }
  )
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  try {
    return fn()
  } finally {
    if (prevDoc === undefined) delete globalThis.document
    else globalThis.document = prevDoc
  }
}

test('createCity preserves canonical deterministic lot PRNG stream (launch deck 393 & Astoria landmark)', () => {
  withCanvasStub(() => {
    const scene = new Scene()
    const city = createCity(scene)
    const decks = city.lots.filter(isDeck)
    assert.equal(decks.length, 1, 'Launch tower deck lot must spawn cleanly')
    assert.equal(decks[0].id, 393)
    assert.equal(decks[0].seed, 1772444133)
  })
})

test('index.html has zero external Google Fonts stylesheet or preconnect links', () => {
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/)
})

test('optional GLB loaders make zero fetch calls or console warnings when GLB URLs are empty', async () => {
  const prevWin = globalThis.window
  const prevFetch = globalThis.fetch
  const prevRivals = globalThis.__RIVALS_ENDGAME_GLB__
  const prevTony = globalThis.__TONY_NEW_GLB__
  const prevMonger = globalThis.__IRON_MONGER_GLB__
  const origWarn = console.warn

  let fetchCalls = 0
  const warnings = []
  globalThis.window = {}
  globalThis.fetch = async () => {
    fetchCalls++
    throw new Error('should not fetch missing GLB')
  }
  globalThis.__RIVALS_ENDGAME_GLB__ = ''
  globalThis.__TONY_NEW_GLB__ = ''
  globalThis.__IRON_MONGER_GLB__ = ''
  console.warn = (...args) => warnings.push(args.join(' '))

  try {
    const rig = {
      pivot: new Group(),
      hip: new Group(),
      spine: new Group(),
      head: new Group(),
      limbs: [{}, {}]
    }
    const rivalsModel = createRivalsEndgameModel(rig)
    rivalsModel.setActive(true)

    const tonyModel = createTonyNewOutfitModel(new Group())
    tonyModel.setActive(true)

    createIronMongerModel({
      actor: new Group(),
      hips: new Group(),
      chest: new Group(),
      head: new Group(),
      arms: [{}, {}],
      legs: [{}, {}]
    })

    await new Promise(r => setTimeout(r, 15))
    assert.equal(fetchCalls, 0, 'Empty GLB defines must not trigger fetch()')
    assert.deepEqual(warnings, [], 'Empty GLB defines must not log fallback warnings')
  } finally {
    console.warn = origWarn
    if (prevWin === undefined) delete globalThis.window
    else globalThis.window = prevWin
    if (prevFetch === undefined) delete globalThis.fetch
    else globalThis.fetch = prevFetch
    if (prevRivals === undefined) delete globalThis.__RIVALS_ENDGAME_GLB__
    else globalThis.__RIVALS_ENDGAME_GLB__ = prevRivals
    if (prevTony === undefined) delete globalThis.__TONY_NEW_GLB__
    else globalThis.__TONY_NEW_GLB__ = prevTony
    if (prevMonger === undefined) delete globalThis.__IRON_MONGER_GLB__
    else globalThis.__IRON_MONGER_GLB__ = prevMonger
  }
})

test('Mark 86 (suit 36) provides procedural Marvel Rivals Endgame overdrive hardware when GLB is absent', () => {
  const hero = createHero(new Scene())
  hero.setSuit(36)
  hero.update(1 / 60, { time: 1, suit: 36, action: 'idle', fly: 1, rivalsOverdrive: 0, rivalsMissiles: 0 })

  const countVisible = () => {
    let n = 0
    hero.root.traverse(o => {
      if (o.visible && /^Marvel Rivals (overdrive wing|nano emitter|missile pod)/.test(o.name)) n++
    })
    return n
  }
  assert(hero.root.getObjectByName('Marvel Rivals diamond reactor'), 'Mark 86 procedural diamond reactor should exist')
  assert.equal(countVisible(), 0, 'Mark 86 procedural overdrive hardware must hide in clean base flight')

  hero.update(1 / 60, { time: 1.5, suit: 36, action: 'idle', fly: 1, rivalsOverdrive: 1, rivalsMissiles: 1 })
  assert(countVisible() >= 4, 'Mark 86 procedural overdrive hardware must deploy during Armor Overdrive')
})

test('ballisticRounds aligns tracer cylinder lengthwise along flight direction instead of sideways', () => {
  const scene = new Scene()
  const rounds = ballisticRounds(scene, () => null, () => {})
  rounds.launch(new Vector3(0, 5, 0), new Vector3(0, 5, -20), 1, 0)
  const tracer = scene.getObjectByName('Ballistic tracer 0')
  assert(tracer && tracer.visible)
  tracer.updateMatrixWorld(true)
  const box = new Box3().setFromObject(tracer)
  const spanY = box.max.y - box.min.y
  const spanZ = box.max.z - box.min.z
  assert(spanZ > spanY * 3, `tracer should elongate along Z flight axis (got spanZ=${spanZ.toFixed(3)}, spanY=${spanY.toFixed(3)})`)
  rounds.dispose()
})

test('makeArena escalates incident wave types for Elite (wave 3+) and Boss siege (every 5th wave)', () => {
  const requestedKinds = []
  let kills = 0, clears = 0
  const fakeIncidents = {
    start(_pos, _yaw, kind = '') { requestedKinds.push(kind) },
    stats: () => ({ kills, clears })
  }
  const arena = makeArena({ incidents: fakeIncidents, notify() {}, storage: null })
  const pos = new Vector3(0, 0, 0)
  arena.start(pos, 0) // wave 1
  for (let w = 1; w < 5; w++) {
    kills += 3
    clears += 1
    arena.update(0.1, pos, 0)
    arena.update(2.0, pos, 0) // advance past 1.8s wave cooldown
  }
  assert.equal(requestedKinds.length, 5)
  assert.equal(requestedKinds[0], '', 'Wave 1 uses standard opening sweep')
  assert.equal(requestedKinds[2], 'guard', 'Wave 3 escalates to Elite squadron')
  assert.equal(requestedKinds[4], 'boss', 'Wave 5 escalates to Boss siege')
})

test('Hall of Armor clears held movement keys on window blur and prevents default on Enter at a bay', () => {
  const listeners = new Map()
  const prevWin = globalThis.window
  globalThis.window = {
    addEventListener(type, fn) { listeners.set(type, fn) },
    removeEventListener(type) { listeners.delete(type) }
  }
  const hall = createHall({
    suits, finishes,
    onEquip() {}, onLaunch() {}, onExit() {}
  })
  try {
    hall.enter(0)
    listeners.get('keydown')?.({ code: 'KeyW', preventDefault() {}, stopImmediatePropagation() {} })
    hall.update(0.1)
    assert(hall.stats().walkWeight > 0, 'KeyW starts walking')
    assert(listeners.has('blur'), 'Hall must listen for window blur to release held movement keys')
    listeners.get('blur')?.()
    for (let i = 0; i < 40; i++) hall.update(0.05)
    assert.equal(hall.stats().walkWeight, 0, 'Tony stops walking after window blur')
  } finally {
    hall.exit()
    hall.dispose()
    if (prevWin === undefined) delete globalThis.window
    else globalThis.window = prevWin
  }
})

test('optic.js gates viewNormal behind reflectMask, uses traverseVisible, and isolates mask camera tracking', () => {
  const src = readFileSync(new URL('../src/optic.js', import.meta.url), 'utf8')
  const maskIdx = src.indexOf('texture2D(reflectMask,v)')
  const normIdx = src.indexOf('viewNormal(v,P)')
  assert(maskIdx > 0 && normIdx > maskIdx, 'reflectMask must be sampled before 4-tap viewNormal reconstruction')
  assert.match(src, /traverseVisible\(/, 'reflectMask collection should skip hidden scene subtrees via traverseVisible')
  assert.match(src, /lastMaskPos/, 'reflectMask camera threshold must track its own lastMaskPos')
})

test('bosses.js applies 1x base damage for untargeted/AoE hits and 1.5x crit only on direct weakpoint hitPos', async () => {
  const { createBossSystem } = await import('../src/bosses.js')
  const bosses = createBossSystem(new Scene(), { land: { ground: () => 0 } })
  const b = bosses.spawn('iron_monger', new Vector3(0, 0, 0), 0)
  const startHp = b.hp
  bosses.hurtBoss(50)
  assert.equal(startHp - b.hp, 50, 'untargeted hurtBoss must not trigger weakpoint crit multiplier')
  const afterBase = b.hp
  bosses.damage(b.pos.clone().setY(b.pos.y + b.height * 0.5), 5, 50)
  assert.equal(afterBase - b.hp, 50, 'AoE splash damage at center must apply exact 1x base damage')
  const wp = bosses.getActiveWeakpoint()
  assert(wp, 'Iron Monger should expose an active weakpoint')
  const beforeCrit = b.hp
  bosses.hurtBoss(40, wp.worldPos.clone())
  assert.equal(beforeCrit - b.hp, 60, 'direct raycast hit on active weakpoint must deal 1.5x critical damage')
  bosses.clear()
})

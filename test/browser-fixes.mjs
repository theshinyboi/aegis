import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const executable = [
  process.env.STEEL_BROWSER,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].find(p => p && existsSync(p))

if (!executable) throw new Error('No Chromium executable found')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.pack': 'application/octet-stream'
}

function serveWeb(rootDir) {
  const base = resolve(rootDir)
  const repoRoot = process.cwd()
  return new Promise((res, rej) => {
    const srv = createServer((req, resp) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0])
      let target
      if (clean === '/diagnostics.html') {
        target = resolve(repoRoot, 'test/diagnostics.html')
      } else if (clean.startsWith('/models/glb/') && clean.endsWith('.glb')) {
        target = resolve(repoRoot, normalize(clean).replace(/^([/\\])+/, ''))
        if (!target.startsWith(resolve(repoRoot, 'models/glb'))) {
          resp.writeHead(403); resp.end('Forbidden'); return
        }
      } else {
        const rel = normalize(clean).replace(/^([/\\])+/, '')
        target = resolve(base, rel || 'index.html')
        if (!target.startsWith(base)) {
          resp.writeHead(403); resp.end('Forbidden'); return
        }
      }
      if (!existsSync(target) || !statSync(target).isFile()) {
        resp.writeHead(404)
        resp.end('Not found')
        return
      }
      resp.writeHead(200, { 'Content-Type': MIME[extname(target)] || 'application/octet-stream' })
      createReadStream(target).pipe(resp)
    })
    srv.on('error', rej)
    srv.listen(0, '127.0.0.1', () => res({ srv, url: `http://127.0.0.1:${srv.address().port}/` }))
  })
}

async function settle(page, n = 4) {
  await page.evaluate(count => new Promise(res => {
    let i = 0
    const tick = () => (++i >= count ? res() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  }), n)
}

const browser = await chromium.launch({
  headless: true,
  executablePath: executable,
  args: [
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--autoplay-policy=no-user-gesture-required'
  ]
})

const { srv, url } = await serveWeb('dist/web')
try {
  // 1. Release web build check: loads cleanly, zero errors, no window.pilot leak
  const releasePage = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const relErrors = []
  releasePage.on('pageerror', e => relErrors.push(e.message))
  releasePage.on('console', m => {
    if (m.type() === 'error') relErrors.push(m.text())
  })
  releasePage.on('response', r => {
    if (r.status() >= 400) relErrors.push(`HTTP ${r.status()} ${r.url()}`)
  })
  await releasePage.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await releasePage.waitForFunction(() => !!document.querySelector('#start') && !document.querySelector('#start').textContent.includes('Loading'), null, { timeout: 60000 })
  await settle(releasePage, 4)
  const hasPilotInRelease = await releasePage.evaluate(() => typeof window.pilot !== 'undefined')
  assert.equal(hasPilotInRelease, false, 'window.pilot must not leak into release web build')
  assert.deepEqual(relErrors, [], `release web build errors: ${relErrors.join('; ')}`)
  await releasePage.close()

  // 2. Diagnostics build check: gameplay, UI, Hulkbuster, Web Audio, F1 programs, Arctic sky, occluders, and reset
  const diagPage = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const diagErrors = []
  diagPage.on('pageerror', e => diagErrors.push(e.message))
  diagPage.on('console', m => {
    const t = m.text()
    if (m.type() === 'error' || /THREE\.WebGLProgram|Shader Error|GL_INVALID_|GL_OUT_OF_MEMORY/.test(t)) {
      diagErrors.push(t)
    }
  })
  await diagPage.addInitScript(() => {
    try {
      localStorage.setItem('aegis.settings.32', JSON.stringify({
        video: { preset: 'medium', resolution: 75, shadows: 1, aa: 0, reflections: 1, clouds: 1, occlusion: true, bloom: true, adaptive: false, meter: false }
      }))
    } catch {}
  })
  await diagPage.goto(url + 'diagnostics.html', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await diagPage.waitForFunction(() => !!window.pilot, null, { timeout: 60000 })
  await settle(diagPage, 4)

  const check = await diagPage.evaluate(() => {
    const p = window.pilot
    p.play(false)
    p.step(0.016)
    const occCount = p.view.scene.userData.optimizer?.occlusion?.occluderCount ?? 0
    const mastery = p.progression?.getMasteryBonuses?.('Mark 50')
    const hasHeavyRay = typeof p.heavyUnits?.ray === 'function'
    const hasHeavyHeat = typeof p.heavyUnits?.addHeat === 'function'
    const radialDefault = p.keybinds?.binds?.radialWheel?.code
    const airRevDefault = p.keybinds?.binds?.airReversal?.code

    // Verify Period opens radial wheel cleanly
    p.radialWheel.open()
    const radialOpened = !!p.radialWheel.isOpen
    p.radialWheel.close()

    // Active Hulkbuster piloting, abilities, and eject
    p.setActiveMap('city')
    p.reset()
    p.setFly(true)
    p.pos.set(0, 42, 160)
    p.vel.set(0, 0, 0)
    p.look(0, -0.1)
    p.veronica.deployOrEject(p.pos)
    for (let i = 0; i < 30; i++) p.step(0.067)
    const hbActive = !!p.veronica.active
    const hbPhase = p.veronica.phase
    const hbHp = p.veronica.armorHp
    const hbHeroHidden = p.hero.pivot.visible === false
    const hbStance = document.getElementById('stance')?.textContent || ''
    const headingVec = p.vel.clone().set(0, 0, -1)
    const hbClap = p.veronica.thunderclap(p.pos, headingVec)
    const hbSlam = p.veronica.seismicSlam(p.pos, headingVec)
    const hbRam = p.veronica.jetRam(p.pos, p.vel, headingVec)
    const hbEjectRes = p.veronica.deployOrEject(p.pos)
    p.step(0.016)
    const hbEjected = !p.veronica.active && p.hero.pivot.visible === true

    // Live Web Audio graph check
    p.sound.init()
    p.sound.click()
    p.sound.shot(false, 0, 25)
    const toneUi = p.sound.playSynthTone(440, 0.12, 0.02, 'sine', 'ui', 0)
    const toneAmb = p.sound.playSynthTone(660, 0.12, 0.02, 'sine', 'ambience', 0.05)
    p.adaptiveMusic.setIntensity(0.9, 'boss')
    p.adaptiveMusic.setMuted(false)
    p.adaptiveMusic.update(0.35)
    p.adaptiveMusic.update(0.35)
    p.sound.setMuted(true)
    const toneMuted = p.sound.playSynthTone(440, 0.12, 0.02, 'sine', 'ui', 0)
    p.sound.setMuted(false)
    p.adaptiveMusic.setIntensity(0, 'patrol')
    p.adaptiveMusic.update(0.1)

    // Verify F1 shader program delta does not spike from garage
    p.visitGarage()
    p.step(0.016)
    const garagePrograms = p.view.renderer.info.programs?.length ?? 0
    p.visitGrandPrix(false)
    const f1StepMs = []
    for (let i = 0; i < 8; i++) {
      const t0 = performance.now()
      p.step(0.016)
      f1StepMs.push(Number((performance.now() - t0).toFixed(2)))
    }
    const f1Programs = p.view.renderer.info.programs?.length ?? 0

    // Verify Arctic mode keeps skybox visible
    p.visitArctic()
    p.step(0.016)
    const sky = p.view.scene.children.find(c => c.material?.userData?.isSkybox)
    const arcticSkyVisible = sky ? sky.visible : null

    // Verify reset clears state without errors
    p.setActiveMap('city')
    p.reset(true, false, false)
    p.step(0.016)
    const glitchEl = document.getElementById('ultronGlitch')
    const glitchHidden = glitchEl ? glitchEl.hidden : true

    return {
      occCount,
      hasMastery: !!(mastery && typeof mastery.armorMult === 'number' && typeof mastery.speedMult === 'number'),
      hasHeavyRay,
      hasHeavyHeat,
      radialDefault,
      airRevDefault,
      radialOpened,
      hb: { active: hbActive, phase: hbPhase, hp: hbHp, heroHidden: hbHeroHidden, stance: hbStance, clap: hbClap, slam: hbSlam, ram: hbRam, ejectRes: hbEjectRes, ejected: hbEjected },
      audio: { toneUi, toneAmb, toneMuted },
      f1: { garagePrograms, f1Programs, programDelta: f1Programs - garagePrograms, stepMs: f1StepMs },
      arcticSkyVisible,
      glitchHidden
    }
  })

  assert.ok(check.occCount > 0, `expected skyscraper occluders > 0, got ${check.occCount}`)
  assert.equal(check.hasMastery, true, 'progression.getMasteryBonuses missing or malformed')
  assert.equal(check.hasHeavyRay, true, 'heavyUnits.ray missing')
  assert.equal(check.hasHeavyHeat, true, 'heavyUnits.addHeat missing')
  assert.equal(check.radialDefault, 'Period')
  assert.equal(check.airRevDefault, 'KeyZ')
  assert.equal(check.radialOpened, true)
  assert.equal(check.hb.active, true, 'Hulkbuster must be active after 30x0.067s')
  assert.equal(check.hb.phase, 'active')
  assert.equal(check.hb.hp, 300)
  assert.equal(check.hb.heroHidden, true, 'hero.pivot must be hidden while piloting Hulkbuster')
  assert.ok(check.hb.stance.includes('HULKBUSTER'), `expected #stance to include HULKBUSTER, got ${check.hb.stance}`)
  assert.equal(check.hb.clap, true)
  assert.equal(check.hb.slam, true)
  assert.equal(check.hb.ram, true)
  assert.equal(check.hb.ejected, true, 'Hulkbuster eject must restore hero.pivot visibility')
  assert.equal(check.audio.toneUi, true)
  assert.equal(check.audio.toneAmb, true)
  assert.equal(check.audio.toneMuted, false)
  assert.ok(check.f1.programDelta <= 20, `F1 shader program spike from garage too high: ${check.f1.programDelta} (${check.f1.garagePrograms} -> ${check.f1.f1Programs})`)
  assert.equal(check.arcticSkyVisible, true, 'Arctic skybox must stay visible')
  assert.equal(check.glitchHidden, true, 'ultronGlitch must remain hidden after reset')
  assert.deepEqual(diagErrors, [], `diagnostics errors: ${diagErrors.join('; ')}`)
  await diagPage.close()

  // 3. Standalone offline dist/AEGIS.html over file:// check: zero pageerror/console.error
  const filePage = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const fileErrors = []
  filePage.on('pageerror', e => fileErrors.push(e.message))
  filePage.on('console', m => {
    const t = m.text()
    if (m.type() === 'error' || /THREE\.WebGLProgram|Shader Error|GL_INVALID_|GL_OUT_OF_MEMORY/.test(t)) {
      fileErrors.push(t)
    }
  })
  await filePage.goto(pathToFileURL(resolve('dist/AEGIS.html')).href, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await filePage.waitForFunction(() => !!document.querySelector('#start') && !document.querySelector('#start').textContent.includes('Loading'), null, { timeout: 60000 })
  await filePage.evaluate(() => document.getElementById('start').click())
  await settle(filePage, 4)
  assert.equal(await filePage.evaluate(() => typeof window.pilot !== 'undefined'), false, 'window.pilot must not leak into standalone dist/AEGIS.html')
  assert.deepEqual(fileErrors, [], `standalone file:// dist/AEGIS.html errors: ${fileErrors.join('; ')}`)
  await filePage.close()

  console.log('browser-fixes passed:', JSON.stringify(check))
} finally {
  await browser.close()
  srv.close()
}

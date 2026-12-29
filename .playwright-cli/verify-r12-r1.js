async (page) => {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + (e?.stack || e?.message || String(e))))
  page.on('console', m => {
    if (m.type() === 'error') {
      const txt = m.text()
      if (!txt.includes('WebSocket') && !txt.includes('favicon')) errors.push('console: ' + txt)
    }
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => {
    const s = document.querySelector('#start')
    return !!(s && !s.disabled)
  }, null, { timeout: 60000 })
  await page.waitForTimeout(500)

  // Cycle suit to Model 51 Prime so #powerBar is visible in HUD
  const selectedSuit = await page.evaluate(() => {
    const nextBtn = document.querySelector('#next')
    for (let i = 0; i < 40; i++) {
      const cur = (document.querySelector('#suitName')?.textContent || '').toLowerCase()
      if (cur.includes('51') || cur.includes('prime')) return cur
      nextBtn?.click()
    }
    return document.querySelector('#suitName')?.textContent || 'unknown'
  })

  // Start & verify #cityLoader appears
  const loaderPromise = page.waitForFunction(() => {
    const el = document.getElementById('cityLoader')
    return !!(el && !el.hidden)
  }, null, { timeout: 10000 }).then(() => true).catch(() => false)

  await page.evaluate(() => document.querySelector('#start')?.click())
  const sawCityLoader = await loaderPromise
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, { timeout: 60000 })
  await page.waitForTimeout(800)

  // 1) Open Tool Wheel [Z] & capture HUD + holographic Tool Wheel
  await page.keyboard.press('KeyZ')
  await page.waitForFunction(() => {
    const el = document.getElementById('radialWheelOverlay')
    return !!(el && !el.hidden && el.style.display !== 'none')
  }, null, { timeout: 15000 })
  await page.waitForTimeout(250)
  await page.screenshot({ path: '.playwright-cli/r12_r1_hud_wheel.png', timeout: 40000, animations: 'allow' })

  // Click B1 Garage from Tool Wheel
  const preGarage = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('#radialWheelOverlay [data-rw]'))
    const garageBtn = btns.find(b => b.textContent.includes('B1 Garage'))
    const powerBar = document.getElementById('powerBar')
    const hasSvgWedges = document.querySelectorAll('#radialWheelOverlay svg path').length
    const res = {
      hasSvgWedges,
      wheelBtns: btns.length,
      powerBarVisible: !!(powerBar && !powerBar.hidden && getComputedStyle(powerBar).display !== 'none'),
      hasBackdropOnPower: powerBar ? getComputedStyle(powerBar).backdropFilter : 'none',
      hasBackdropOnMeters: (() => {
        const m = document.querySelector('#bottom .meters.holo-hud')
        return m ? getComputedStyle(m).backdropFilter : 'none'
      })()
    }
    garageBtn?.click()
    return res
  })

  await page.waitForTimeout(1600)
  const garageDiag = await page.evaluate(() => {
    const p = window.pilot
    return {
      alt: document.getElementById('alt')?.textContent?.trim(),
      biome: document.getElementById('biomeTag')?.textContent?.trim(),
      stance: document.getElementById('stance')?.textContent?.trim(),
      status: document.getElementById('status')?.textContent?.trim(),
      hasPilot: !!p,
      pos: p?.pos ? [Number(p.pos.x.toFixed(2)), Number(p.pos.y.toFixed(2)), Number(p.pos.z.toFixed(2))] : null,
      prehensileActive: !!p?.prehensile?.active,
      heroVisible: !!p?.hero?.root?.visible,
      garageInside: p?.worldExp?.garage?.isInside?.(p.pos) ?? null,
      garageVisible: p?.worldExp?.garage?.root?.visible ?? null,
      armorsLoaded: p?.worldExp?.garage?.realArmorsLoaded ?? null,
      elevatorFloors: p?.worldExp?.garage?.floorIds || null
    }
  })
  await page.screenshot({ path: '.playwright-cli/r12_r1_garage.png', timeout: 40000, animations: 'allow' })

  // 2) Visit Stark Tower Launch Hangar, check pods & launch pad, screenshot before launch
  const hangarDiag = await page.evaluate(() => {
    const p = window.pilot
    if (!p?.visitHangar) return { missing: true }
    p.visitHangar()
    p.step?.(0.05)
    return {
      pos: [Number(p.pos.x.toFixed(2)), Number(p.pos.y.toFixed(2)), Number(p.pos.z.toFixed(2))],
      biome: document.getElementById('biomeTag')?.textContent?.trim(),
      launchAssist: p.state?.().launchAssist,
      alt: document.getElementById('alt')?.textContent?.trim()
    }
  })
  await page.waitForTimeout(800)
  await page.screenshot({ path: '.playwright-cli/r12_r1_hangar.png', timeout: 40000, animations: 'allow' })

  // 3) Hold W + Shift on Hangar launch pad to catapult out South portal, then position camera looking at Times Square + skyline
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(2200)
  await page.keyboard.up('KeyW')
  await page.keyboard.up('ShiftLeft')
  await page.waitForTimeout(300)
  const postLaunch = await page.evaluate(() => {
    const p = window.pilot
    const st = p?.state?.()
    const res = {
      alt: document.getElementById('alt')?.textContent?.trim(),
      km: document.getElementById('km')?.textContent?.trim(),
      flying: st?.flying,
      pos: st?.position?.map(n => Number(n.toFixed(1))),
      speed: st?.speed ? Number(st.speed.toFixed(1)) : 0
    }
    // Fly/frame Times Square plaza at (-260, 248) from southeast looking straight into illuminated media tower & skyline
    if (p?.pos && p?.look && p?.setFly) {
      p.setFly(true)
      p.vel.set(0, 0, 0)
      p.pos.set(-192, 42, 322)
      p.look(Math.atan2(68, 74), -0.06)
      p.step?.(0.05)
    }
    return res
  })
  await page.waitForTimeout(700)
  await page.screenshot({ path: '.playwright-cli/r12_r1_times_square.png', timeout: 40000, animations: 'allow' })

  return { selectedSuit, sawCityLoader, preGarage, garageDiag, hangarDiag, postLaunch, errors }
}

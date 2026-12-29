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
  await page.waitForTimeout(400)

  // Start into City & wait for play mode
  await page.evaluate(() => document.querySelector('#start')?.click())
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, { timeout: 60000 })
  await page.waitForTimeout(700)

  const openWheelAndClick = async (label) => {
    await page.keyboard.press('KeyZ')
    await page.waitForFunction(() => {
      const el = document.getElementById('radialWheelOverlay')
      return !!(el && !el.hidden && el.style.display !== 'none')
    }, null, { timeout: 15000 })
    await page.waitForTimeout(180)
    const clicked = await page.evaluate((lbl) => {
      const btns = Array.from(document.querySelectorAll('#radialWheelOverlay [data-rw]'))
      const target = btns.find(b => (b.textContent || '').includes(lbl))
      if (!target) return false
      target.click()
      return true
    }, label)
    return clicked
  }

  // 1) B1 Garage arrival facing North -> verify ALL 7 Hall of Armor pods face +Z & ALT updates immediately
  const clickedGarage = await openWheelAndClick('B1 Garage')
  await page.waitForTimeout(900)
  const garageHud = await page.evaluate(() => ({
    alt: document.getElementById('alt')?.textContent?.trim(),
    biome: document.getElementById('biomeTag')?.textContent?.trim(),
    status: document.getElementById('status')?.textContent?.trim()
  }))
  await page.screenshot({ path: '.playwright-cli/r12_r2_garage_pods.png', timeout: 40000, animations: 'allow' })

  // 2) Turn right (ArrowRight) to inspect the fixed East wall coastal daylight clerestory windows
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(1150)
  await page.keyboard.up('ArrowRight')
  await page.waitForTimeout(400)
  await page.screenshot({ path: '.playwright-cli/r12_r2_garage_windows.png', timeout: 40000, animations: 'allow' })

  // 3) Open liquid-glass holographic Skill Tab (Stark Tech)
  const clickedTech = await openWheelAndClick('Stark Tech')
  await page.waitForTimeout(450)
  const skillDiag = await page.evaluate(() => {
    const el = document.getElementById('progressionOverlay')
    return {
      visible: !!(el && !el.hidden && getComputedStyle(el).display !== 'none'),
      hasContent: (el?.textContent || '').trim().slice(0, 80)
    }
  })
  await page.screenshot({ path: '.playwright-cli/r12_r2_skill_tab.png', timeout: 40000, animations: 'allow' })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)

  // 4) Return to Manhattan exterior (enlarged Stark Tower + taller NYC skyline + billboards)
  const clickedCity = await openWheelAndClick('Manhattan')
  await page.waitForTimeout(1200)
  const cityHud = await page.evaluate(() => ({
    alt: document.getElementById('alt')?.textContent?.trim(),
    biome: document.getElementById('biomeTag')?.textContent?.trim()
  }))
  await page.screenshot({ path: '.playwright-cli/r12_r2_manhattan_skyline.png', timeout: 40000, animations: 'allow' })

  return { clickedGarage, garageHud, clickedTech, skillDiag, clickedCity, cityHud, errors }
}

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
    return !!(s && !s.disabled && document.body.dataset.charPack === 'ready')
  }, null, { timeout: 60000 })
  await page.waitForTimeout(400)

  const boot = await page.evaluate(() => ({
    charPack: document.body.dataset.charPack,
    tonyClaude: document.body.dataset.tonyClaude,
    gtaNpcCount: document.body.dataset.gtaNpcCount,
    hallOutfit: document.getElementById('hallOutfitCurrent')?.textContent?.trim()
  }))

  // 1) Launch Stark Tower Penthouse (Open-City Civilian Tony Stark: aegis_tony_claude.glb)
  await page.evaluate(() => document.getElementById('starkTowerBtn')?.click())
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, { timeout: 60000 })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: '.playwright-cli/char-r1-tony-penthouse.png', timeout: 45000, animations: 'allow' })

  // Walk Tony backward toward camera so front chest + glowing Mark 50 Arc Reactor are clearly visible
  await page.keyboard.down('KeyS')
  await page.waitForTimeout(650)
  await page.keyboard.up('KeyS')
  await page.waitForTimeout(400)
  await page.screenshot({ path: '.playwright-cli/char-r1-tony-walk.png', timeout: 45000, animations: 'allow' })

  // 2) Return to menu and launch City Patrol (street-level GTA III pedestrians + GTA III gang fighters)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await page.evaluate(() => document.getElementById('hangar')?.click())
  await page.waitForTimeout(500)
  await page.evaluate(() => document.getElementById('patrol')?.click())
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, { timeout: 60000 })
  await page.waitForTimeout(2200)
  await page.screenshot({ path: '.playwright-cli/char-r1-city-patrol.png', timeout: 45000, animations: 'allow' })

  return { boot, errors }
}

async (page) => {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + (e?.message || String(e))))
  page.on('console', m => {
    if (m.type() === 'error') {
      const txt = m.text()
      if (!txt.includes('WebSocket') && !txt.includes('favicon')) errors.push('console: ' + txt)
    }
  })

  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => {
    const s = document.querySelector('#start')
    return !!(s && !s.disabled)
  }, null, { timeout: 60000 })
  await page.waitForTimeout(800)

  // 1) Spawn as Tony Stark on Stark Tower Penthouse
  await page.evaluate(() => document.querySelector('#starkTowerBtn')?.click())
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && document.getElementById('stance')?.textContent?.trim() === 'TONY STARK', null, { timeout: 45000 })

  // 2) Press Enter -> triggers Tony Stark's integrated menu suit-up animation (Titan classic assembly)!
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.getElementById('stance')?.textContent?.trim() === 'SUIT-UP', null, { timeout: 30000 })
  // Wait 2.8s in software GL so the suit-up advances cleanly into mid-assembly with heroic front-3/4 camera!
  await page.waitForTimeout(2800)
  const suitUpMid = await page.evaluate(() => ({
    mode: document.body.dataset.mode,
    stance: document.getElementById('stance')?.textContent?.trim() || '',
    notify: document.getElementById('notify')?.textContent?.trim() || ''
  }))
  await page.screenshot({ path: '.playwright-cli/r10-tony-mid.png', timeout: 60000, animations: 'allow' })

  // Wait for suit-up to lock cleanly
  await page.waitForFunction(() => {
    const st = document.getElementById('stance')?.textContent?.trim()
    return !!st && st !== 'SUIT-UP' && st !== 'TONY STARK'
  }, null, { timeout: 45000 })
  const suitUpDone = await page.evaluate(() => ({
    mode: document.body.dataset.mode,
    stance: document.getElementById('stance')?.textContent?.trim() || ''
  }))

  // 3) Re-enter Penthouse via Ctrl+T and test Glass Elevator -> Click B1 Stark Garage!
  await page.keyboard.press('Control+KeyT')
  await page.waitForFunction(() => document.getElementById('stance')?.textContent?.trim() === 'TONY STARK', null, { timeout: 30000 })

  // Sprint toward Glass Elevator (-X via KeyD, -Z via KeyS when yaw=PI), polling KeyG
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('KeyD')
  await page.keyboard.down('KeyS')
  let modalOpen = false
  for (let i = 0; i < 45; i++) {
    await page.waitForTimeout(450)
    await page.keyboard.press('KeyG')
    await page.waitForTimeout(100)
    modalOpen = await page.evaluate(() => !!document.querySelector('.se-modal.is-open'))
    if (modalOpen) break
  }
  await page.keyboard.up('KeyS')
  await page.keyboard.up('KeyD')
  await page.keyboard.up('ShiftLeft')

  let clickedGarage = false
  if (modalOpen) {
    await page.click('.se-modal.is-open button[data-floor="garage"]')
    clickedGarage = true
    await page.waitForTimeout(3500)
  }

  const garageState = await page.evaluate(() => ({
    mode: document.body.dataset.mode,
    modalStillOpen: !!document.querySelector('.se-modal.is-open'),
    notify: document.getElementById('notify')?.textContent?.trim() || '',
    biome: document.getElementById('biomeTag')?.textContent?.trim() || '',
    alt: document.getElementById('alt')?.textContent?.trim() || '',
    stance: document.getElementById('stance')?.textContent?.trim() || ''
  }))
  await page.screenshot({ path: '.playwright-cli/r10-garage.png', timeout: 60000, animations: 'allow' })

  return { suitUpMid, suitUpDone, modalOpen, clickedGarage, garageState, errors }
}

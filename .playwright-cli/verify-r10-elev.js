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

  // Spawn as Tony Stark on Stark Tower Penthouse
  await page.evaluate(() => document.querySelector('#starkTowerBtn')?.click())
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && document.getElementById('stance')?.textContent?.trim() === 'TONY STARK', null, { timeout: 45000 })

  // Sprint Tony Stark straight to the Penthouse Glass Elevator (-X via KeyD, -Z via KeyS when yaw = PI)
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('KeyD')
  await page.keyboard.down('KeyS')
  let modalOpen = false
  let attempts = 0
  for (let i = 0; i < 65; i++) {
    attempts = i + 1
    await page.waitForTimeout(450)
    await page.keyboard.press('KeyG')
    await page.waitForTimeout(100)
    modalOpen = await page.evaluate(() => !!document.querySelector('.se-modal.is-open'))
    if (modalOpen) break
  }
  await page.keyboard.up('KeyS')
  await page.keyboard.up('KeyD')
  await page.keyboard.up('ShiftLeft')

  await page.screenshot({ path: '.playwright-cli/r10-elevator-modal.png', timeout: 60000, animations: 'allow' })

  // ACTUALLY CLICK the "2. B1 Stark Garage" button in the Glass Elevator UI!
  let clickedGarage = false
  if (modalOpen) {
    await page.click('.se-modal.is-open button[data-floor="garage"]')
    clickedGarage = true
    await page.waitForFunction(() => {
      const n = document.getElementById('notify')?.textContent || ''
      const alt = Number(document.getElementById('alt')?.textContent || '999')
      return n.includes('STARK GARAGE B1') || alt < 20
    }, null, { timeout: 25000 })
    await page.waitForTimeout(2500)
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

  return { attempts, modalOpen, clickedGarage, garageState, errors }
}

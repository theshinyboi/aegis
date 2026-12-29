async (page) => {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + (e?.stack || e?.message || String(e))))
  page.on('console', m => {
    if (m.type() === 'error') {
      const txt = m.text()
      if (!txt.includes('WebSocket') && !txt.includes('favicon')) errors.push('console: ' + txt)
    }
  })

  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'domcontentloaded', timeout: 45000 })
  await page.waitForFunction(() => {
    const s = document.querySelector('#start')
    return !!(s && !s.disabled)
  }, null, { timeout: 45000 })
  await page.waitForTimeout(400)

  await page.evaluate(() => document.querySelector('#start')?.click())
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, { timeout: 45000 })
  await page.waitForTimeout(800)

  // Open Tool Wheel [Z] -> click B1 Garage
  await page.keyboard.press('KeyZ')
  await page.waitForFunction(() => {
    const el = document.getElementById('radialWheelOverlay')
    return !!(el && !el.hidden && el.style.display !== 'none')
  }, null, { timeout: 15000 })
  await page.waitForTimeout(200)
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('#radialWheelOverlay [data-rw]'))
    btns.find(b => (b.textContent || '').includes('B1 Garage'))?.click()
  })
  await page.waitForTimeout(2600)
  await page.screenshot({ path: '.playwright-cli/r12_r4_garage_all7.png', timeout: 30000, animations: 'allow' })

  // Turn right (~100 deg) via ArrowRight held to face the East wall coastal daylight windows
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(2400)
  await page.keyboard.up('ArrowRight')
  await page.waitForTimeout(900)
  await page.screenshot({ path: '.playwright-cli/r12_r4_east_windows.png', timeout: 30000, animations: 'allow' })

  return {
    alt: await page.evaluate(() => document.getElementById('alt')?.textContent?.trim()),
    biome: await page.evaluate(() => document.getElementById('biomeTag')?.textContent?.trim()),
    errors
  }
}

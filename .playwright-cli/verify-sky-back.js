async (page) => {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const t = msg.text()
      if (!/favicon|WebSocket|hmr/i.test(t)) errors.push('console: ' + t)
    }
  })

  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForFunction(() => {
    const s = document.querySelector('#start')
    return s && !s.disabled
  }, null, { timeout: 45000 })
  await page.waitForTimeout(450)

  // Start City Patrol directly in downtown Manhattan airspace among skyscrapers
  await page.evaluate(() => document.querySelector('#patrol')?.click())
  await page.waitForTimeout(1800)
  await page.mouse.move(640, 360)
  await page.waitForTimeout(250)

  // Fly up & forward across downtown skyscrapers
  await page.keyboard.press('Digit6')
  await page.keyboard.down('Space')
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(1400)
  await page.keyboard.up('KeyW')
  await page.keyboard.up('Space')
  await page.waitForTimeout(300)

  const fwdSnap = await page.evaluate(() => ({
    stance: document.getElementById('stance')?.textContent?.trim() || '',
    speed: document.getElementById('speed')?.textContent?.trim() || '',
    alt: document.getElementById('alt')?.textContent?.trim() || ''
  }))
  await page.screenshot({ path: '.playwright-cli/r6-city-clouds.png', animations: 'allow' })

  // Hold KeyS for 2.2s in open city flight to test backward flight stability
  await page.keyboard.down('KeyS')
  const backwardSamples = []
  for (let s = 0; s < 6; s++) {
    await page.waitForTimeout(340)
    backwardSamples.push(await page.evaluate(() => ({
      stance: document.getElementById('stance')?.textContent?.trim() || '',
      speed: document.getElementById('speed')?.textContent?.trim() || '',
      alt: document.getElementById('alt')?.textContent?.trim() || ''
    })))
  }
  await page.screenshot({ path: '.playwright-cli/r6-backward-air.png', animations: 'allow' })
  await page.keyboard.up('KeyS')

  return { fwdSnap, backwardSamples, errors }
}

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

  // 1. Verify Cloud Detail = Full ('2') in Settings
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => /settings/i.test(b.getAttribute('aria-label') || b.textContent || ''))
    btn?.click()
  })
  await page.waitForTimeout(300)
  const cloudSetting = await page.evaluate(() => {
    const sel = Array.from(document.querySelectorAll('select')).find(s => /cloud/i.test(s.id + s.name + (s.closest('label')?.textContent || '') + (s.parentElement?.textContent || '')))
    if (sel) {
      sel.value = '2'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
      return sel.value
    }
    return 'not-found'
  })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  // 2. Select Model 51 reliably via #suitName
  let pickedSuit = { label: '', name: '' }
  for (let i = 0; i < 40; i++) {
    pickedSuit = await page.evaluate(() => ({
      label: document.getElementById('suitLabel')?.textContent?.trim() || '',
      name: document.getElementById('suitName')?.textContent?.trim() || ''
    }))
    if (/model\s*51/i.test(pickedSuit.name)) break
    await page.evaluate(() => document.querySelector('#prev')?.click())
    await page.waitForTimeout(180)
  }

  // 3. Start and press Backspace to spawn outdoors on Aegis Tower Gantry pad
  await page.evaluate(() => document.querySelector('#start')?.click())
  await page.waitForTimeout(1800)
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(900)
  await page.mouse.move(640, 360)
  await page.waitForTimeout(250)

  // 4. Verify Model 51 Balanced mode HUD shows REPULSOR / STANDARD immediately
  const m51BalancedHud = await page.evaluate(() => ({
    hidden: document.getElementById('model51Bar')?.hidden ?? null,
    mode: document.getElementById('model51Bar')?.dataset?.m51Mode || '',
    lmbName: document.getElementById('m51LmbName')?.textContent?.trim() || '',
    lmbState: document.getElementById('m51LmbState')?.textContent?.trim() || ''
  }))

  // 5. Switch Arc Power -> WEAPONS and verify IMMEDIATE HUD switch to TRI-PULSE / WEAPONS
  await page.evaluate(() => document.querySelector('[data-power-mode="weapons"]')?.click())
  const m51WeaponsHudImmediate = await page.evaluate(() => ({
    hidden: document.getElementById('model51Bar')?.hidden ?? null,
    mode: document.getElementById('model51Bar')?.dataset?.m51Mode || '',
    lmbName: document.getElementById('m51LmbName')?.textContent?.trim() || '',
    lmbState: document.getElementById('m51LmbState')?.textContent?.trim() || ''
  }))
  await page.mouse.down({ button: 'right' })
  await page.waitForTimeout(550)
  await page.mouse.down({ button: 'left' })
  await page.waitForTimeout(350)
  await page.screenshot({ path: '.playwright-cli/r5-m51-tripulse.png', animations: 'allow' })
  await page.mouse.up({ button: 'left' })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(400)

  // 6. Launch cleanly with Digit6 (ignite thrusters) + Space + KeyW out into open Manhattan skyline
  await page.keyboard.press('Digit6')
  await page.keyboard.down('Space')
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(1600)
  await page.keyboard.up('Space')
  await page.keyboard.up('KeyW')
  await page.waitForTimeout(350)

  const midairForwardSnap = await page.evaluate(() => ({
    stance: document.getElementById('stance')?.textContent?.trim() || '',
    speed: document.getElementById('speed')?.textContent?.trim() || '',
    alt: document.getElementById('alt')?.textContent?.trim() || ''
  }))
  await page.screenshot({ path: '.playwright-cli/r5-skyline-clouds.png', animations: 'allow' })

  // 7. Hold KeyS for 2.1s in open air to verify backward flight stability + no AIRBRAKE/loop
  await page.keyboard.down('KeyS')
  const backwardSamples = []
  for (let s = 0; s < 6; s++) {
    await page.waitForTimeout(320)
    backwardSamples.push(await page.evaluate(() => ({
      stance: document.getElementById('stance')?.textContent?.trim() || '',
      speed: document.getElementById('speed')?.textContent?.trim() || '',
      alt: document.getElementById('alt')?.textContent?.trim() || ''
    })))
  }
  await page.screenshot({ path: '.playwright-cli/r5-backward-flight.png', animations: 'allow' })
  await page.keyboard.up('KeyS')

  return {
    cloudSetting,
    pickedSuit,
    m51BalancedHud,
    m51WeaponsHudImmediate,
    midairForwardSnap,
    backwardSamples,
    errors
  }
}

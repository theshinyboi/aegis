async (page) => {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const t = msg.text()
      if (!/favicon|WebSocket|hmr/i.test(t)) errors.push('console: ' + t)
    }
  })

  await page.setViewportSize({ width: 960, height: 540 })
  await page.waitForFunction(() => {
    const s = document.querySelector('#start')
    return s && !s.disabled
  }, null, { timeout: 45000 })
  await page.waitForTimeout(400)

  // Enter gameplay via real Start button
  await page.evaluate(() => document.querySelector('#start')?.click())
  await page.waitForTimeout(1400)

  // Move mouse to center of canvas
  await page.mouse.move(480, 270)
  await page.waitForTimeout(250)

  // 1. Default normal third-person framing
  const normalStance = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
  await page.screenshot({ path: '.playwright-cli/avengers-normal.png', animations: 'allow' })

  // 2. Hold RMB -> Marvel's Avengers over-the-shoulder aim camera + arm aiming at crosshair
  await page.mouse.down({ button: 'right' })
  await page.waitForTimeout(750)
  const rmbAimStance = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
  await page.screenshot({ path: '.playwright-cli/avengers-rmb-aim.png', animations: 'allow' })

  // 3. While still holding RMB, press LMB -> Fire aimed repulsor blast
  await page.mouse.down({ button: 'left' })
  await page.waitForTimeout(180)
  const rmbLmbStance = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
  await page.screenshot({ path: '.playwright-cli/avengers-rmb-lmb-repulsor.png', animations: 'allow' })
  await page.mouse.up({ button: 'left' })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(650)

  // 4. Un-aimed LMB clicks -> Expanded melee combo (Jab -> Cross -> Jet Spin Kick -> Uppercut -> Repulsor Palm)
  const meleeStances = []
  for (let i = 0; i < 5; i++) {
    await page.mouse.down({ button: 'left' })
    await page.waitForTimeout(60)
    await page.mouse.up({ button: 'left' })
    await page.waitForTimeout(140)
    const st = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
    meleeStances.push(st)
    if (i === 2) {
      await page.screenshot({ path: '.playwright-cli/avengers-melee-spinkick.png', animations: 'allow' })
    }
    if (i === 4) {
      await page.screenshot({ path: '.playwright-cli/avengers-melee-palmblast.png', animations: 'allow' })
    }
    await page.waitForTimeout(420)
  }

  return {
    normalStance,
    rmbAimStance,
    rmbLmbStance,
    meleeStances,
    errors
  }
}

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
  await page.waitForTimeout(500)

  // Ensure Full Cloud Detail (clouds = '2') via settings UI if present, else localStorage check
  const cloudSetting = await page.evaluate(() => {
    const sel = document.querySelector('select[data-setting="clouds"], select#clouds')
    if (sel) {
      sel.value = '2'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
      return sel.value
    }
    return 'default-2'
  })

  // Start gameplay
  await page.evaluate(() => document.querySelector('#start')?.click())
  await page.waitForTimeout(1500)
  await page.mouse.move(640, 360)
  await page.waitForTimeout(250)

  // 1. Over-the-shoulder RMB aim + RMB+LMB repulsor fire
  await page.mouse.down({ button: 'right' })
  await page.waitForTimeout(650)
  const rmbAimStance = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
  await page.mouse.down({ button: 'left' })
  await page.waitForTimeout(220)
  const rmbLmbStance = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
  await page.screenshot({ path: '.playwright-cli/r2-aim-repulsor.png', animations: 'allow' })
  await page.mouse.up({ button: 'left' })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(600)

  // 2. Slower melee combo (LMB without RMB) + steady camera check
  const meleeSamples = []
  for (let i = 0; i < 3; i++) {
    await page.mouse.down({ button: 'left' })
    await page.waitForTimeout(60)
    await page.mouse.up({ button: 'left' })
    await page.waitForTimeout(220)
    const early = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
    await page.waitForTimeout(240)
    const mid = await page.evaluate(() => document.getElementById('stance')?.textContent?.trim() || '')
    meleeSamples.push({ step: i + 1, early, mid })
    if (i === 1) {
      await page.screenshot({ path: '.playwright-cli/r2-melee-steady.png', animations: 'allow' })
    }
    await page.waitForTimeout(340)
  }

  // 3. Switch to Model 51 via Hangar drawer / suit bay and verify Balanced REPULSOR vs Weapons TRI-PULSE
  await page.keyboard.press('Tab')
  await page.waitForTimeout(700)
  const m51Selected = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('[data-suit], .suit-card, button'))
    const card = cards.find(el => /model\s*51/i.test(el.textContent || '') || el.dataset?.suit === '35')
    if (card) { card.click(); return true }
    return false
  })
  await page.waitForTimeout(450)
  await page.evaluate(() => {
    const equip = Array.from(document.querySelectorAll('button')).find(b => /equip/i.test(b.textContent || ''))
    equip?.click()
  })
  await page.waitForTimeout(700)
  // Close hangar/menu back to play if still open
  await page.evaluate(() => {
    const resume = Array.from(document.querySelectorAll('button')).find(b => /resume|launch|play|start/i.test(b.textContent || '') && b.offsetParent !== null)
    if (resume) resume.click()
  })
  await page.waitForTimeout(700)

  const m51BalancedHud = await page.evaluate(() => ({
    hidden: document.getElementById('model51Bar')?.hidden ?? null,
    lmbName: document.getElementById('m51LmbName')?.textContent?.trim() || '',
    lmbState: document.getElementById('m51LmbState')?.textContent?.trim() || ''
  }))

  // Switch Arc Power Mode to Weapons (click button or press BracketRight until weapons)
  let m51WeaponsHud = null
  const clickedWeapons = await page.evaluate(() => {
    const btn = document.querySelector('[data-power-mode="weapons"]')
    if (btn) { btn.click(); return true }
    return false
  })
  if (!clickedWeapons) {
    for (let k = 0; k < 4; k++) {
      await page.keyboard.press('BracketRight')
      await page.waitForTimeout(180)
      const st = await page.evaluate(() => document.getElementById('m51LmbState')?.textContent?.trim() || '')
      if (/WEAPONS/i.test(st)) break
    }
  }
  await page.waitForTimeout(250)
  await page.mouse.down({ button: 'right' })
  await page.waitForTimeout(350)
  await page.mouse.down({ button: 'left' })
  await page.waitForTimeout(220)
  m51WeaponsHud = await page.evaluate(() => ({
    hidden: document.getElementById('model51Bar')?.hidden ?? null,
    lmbName: document.getElementById('m51LmbName')?.textContent?.trim() || '',
    lmbState: document.getElementById('m51LmbState')?.textContent?.trim() || ''
  }))
  await page.screenshot({ path: '.playwright-cli/r2-m51-weapons.png', animations: 'allow' })
  await page.mouse.up({ button: 'left' })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(450)

  // 4. Takeoff + Climb + Backward Flight loop check + Full Clouds skyline capture
  await page.keyboard.press('Space')
  await page.waitForTimeout(80)
  await page.keyboard.press('Space')
  await page.keyboard.down('Space')
  await page.waitForTimeout(1200)
  await page.keyboard.up('Space')

  // Fly backward continuously for 1.8s and sample stance + speed
  await page.keyboard.down('KeyS')
  const backwardSamples = []
  for (let s = 0; s < 6; s++) {
    await page.waitForTimeout(280)
    const snap = await page.evaluate(() => ({
      stance: document.getElementById('stance')?.textContent?.trim() || '',
      speed: document.getElementById('speed')?.textContent?.trim() || '',
      alt: document.getElementById('alt')?.textContent?.trim() || ''
    }))
    backwardSamples.push(snap)
  }
  await page.keyboard.up('KeyS')
  await page.screenshot({ path: '.playwright-cli/r2-clouds-full.png', animations: 'allow' })

  return {
    cloudSetting,
    rmbAimStance,
    rmbLmbStance,
    meleeSamples,
    m51Selected,
    m51BalancedHud,
    m51WeaponsHud,
    backwardSamples,
    errors
  }
}

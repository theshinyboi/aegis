async (page) => {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + (e?.message || String(e))))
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
  await page.waitForTimeout(700)

  // Screenshot 1: Main Menu (#home) + verify Model 51 switch in menu so #powerBar is visible in HUD
  await page.screenshot({ path: '.playwright-cli/r1_menu.png', timeout: 45000, animations: 'allow' })

  // Cycle suits to Model 51 Prime so #powerBar & #model51Bar appear on HUD (or check current suit name)
  const suitAfterNext = await page.evaluate(() => {
    // Find next button and click until Model 51 or up to 38 clicks
    const nextBtn = document.querySelector('#next')
    const titleEl = document.querySelector('#suitName') || document.querySelector('#suit')
    for (let i = 0; i < 40; i++) {
      const cur = (document.querySelector('#suitName')?.textContent || document.querySelector('#suitTitle')?.textContent || '').toLowerCase()
      if (cur.includes('51') || cur.includes('prime')) return cur
      nextBtn?.click()
    }
    return document.querySelector('#suitName')?.textContent || 'unknown'
  })

  // Trigger #start & detect #cityLoader appearing
  const loaderPromise = page.waitForFunction(() => {
    const el = document.getElementById('cityLoader')
    return !!(el && !el.hidden)
  }, null, { timeout: 10000 }).then(() => true).catch(() => false)

  await page.evaluate(() => document.querySelector('#start')?.click())
  const sawCityLoader = await loaderPromise
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, { timeout: 60000 })
  await page.waitForTimeout(900)

  // Open Tool Wheel [Z] & capture Launch Hangar + Holographic HUD (#bottom, #powerBar, #equippedSkillChip) + Tool Wheel
  await page.keyboard.press('KeyZ')
  await page.waitForFunction(() => {
    const el = document.getElementById('radialWheelOverlay')
    return !!(el && !el.hidden && el.style.display !== 'none')
  }, null, { timeout: 15000 })
  await page.waitForTimeout(300)
  await page.screenshot({ path: '.playwright-cli/r1_hud_wheel.png', timeout: 45000, animations: 'allow' })

  // Click B1 Garage from Tool Wheel to inspect Armor Pods facing (+Z toward player)
  const hudInfo = await page.evaluate(() => {
    const powerBar = document.getElementById('powerBar')
    const meters = document.querySelector('#bottom .meters.holo-hud')
    const chip = document.getElementById('equippedSkillChip')
    const btns = Array.from(document.querySelectorAll('#radialWheelOverlay [data-rw]'))
    const garageBtn = btns.find(b => b.textContent.includes('B1 Garage'))
    const res = {
      suit: document.getElementById('suitHud')?.textContent?.trim() || '',
      powerBarVisible: !!(powerBar && !powerBar.hidden && getComputedStyle(powerBar).display !== 'none'),
      metersClip: meters ? getComputedStyle(meters).clipPath : '',
      chipVisible: !!(chip && !chip.hidden && getComputedStyle(chip).display !== 'none'),
      wheelButtons: btns.length
    }
    garageBtn?.click()
    return res
  })
  await page.waitForTimeout(2400)
  await page.screenshot({ path: '.playwright-cli/r1_garage_armors.png', timeout: 45000, animations: 'allow' })

  // Return to Manhattan via Tool Wheel -> Manhattan (Stark Tower Launch Hangar), then W+Shift launch out South exit into Midtown Skyline!
  await page.keyboard.press('KeyZ')
  await page.waitForTimeout(250)
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('#radialWheelOverlay [data-rw]'))
    btns.find(b => b.textContent.includes('Manhattan'))?.click()
  })
  await page.waitForTimeout(1500)

  // Hold W + Shift on Hangar launch pad to launch out South portal toward Midtown & Times Square!
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(3200)
  await page.keyboard.up('KeyW')
  await page.keyboard.up('ShiftLeft')
  await page.waitForTimeout(600)

  const flightState = await page.evaluate(() => ({
    alt: document.getElementById('alt')?.textContent?.trim() || '',
    spd: document.getElementById('spd')?.textContent?.trim() || '',
    biome: document.getElementById('biomeTag')?.textContent?.trim() || '',
    stance: document.getElementById('stance')?.textContent?.trim() || ''
  }))
  await page.screenshot({ path: '.playwright-cli/r1_city_skyline.png', timeout: 45000, animations: 'allow' })

  return { sawCityLoader, suitAfterNext, hudInfo, flightState, errors }
}

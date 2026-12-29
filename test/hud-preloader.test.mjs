import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('City preloader HTML, CSS, and main entry triggers are wired for home launch', () => {
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')
  assert.match(html, /id="cityLoader"/)
  assert.match(html, /id="cityLoaderText"/)
  assert.match(html, /id="cityLoaderBar"/)

  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(mainSrc, /async function enterCityWithLoader\(statusText,enterFn\)/)
  assert.match(mainSrc, /by\('start'\)\.onclick=\(\)=>enterCityWithLoader\(/)
  assert.match(mainSrc, /timesSquare\?\.update\?\.\(0\.016\)/)
  assert.match(mainSrc, /view\.renderer\?\.compile\?\.\(scene,camera\)/)
  assert.match(mainSrc, /cityPreloaded=true/)
})

test('Live HUD bars avoid backdrop-filter while wheels and Skill Tab use SVG sectors and liquid glass', () => {
  const css = readFileSync(new URL('../src/update33.css', import.meta.url), 'utf8')
  const liveHudSection = css.slice(css.indexOf('HOLOGRAPHIC HELMET HUD'))
  assert.doesNotMatch(liveHudSection, /backdrop-filter\s*:/)
  assert.match(css, /#powerBar\{/)
  assert.match(css, /#equippedSkillChip\{/)

  const skillWheel = readFileSync(new URL('../src/skill-wheel.js', import.meta.url), 'utf8')
  assert.match(skillWheel, /svgAnnularWedge/)
  assert.match(skillWheel, /SKILL_ICON_IDS/)
  assert.doesNotMatch(skillWheel.slice(skillWheel.indexOf('backdropFilter'), skillWheel.indexOf('backdropFilter') + 120), /backdropFilter:\s*'blur\(/)

  const radialWheel = readFileSync(new URL('../src/radial-wheel.js', import.meta.url), 'utf8')
  assert.match(radialWheel, /toolWedgePath/)
  assert.match(radialWheel, /TOOL_GROUP_ICONS/)
  assert.match(radialWheel, /viewBox="0 0 24 24"/)

  const progression = readFileSync(new URL('../src/progression.js', import.meta.url), 'utf8')
  assert.match(progression, /backdrop-filter:blur\(10px\) saturate\(145%\)/)
  assert.match(progression, /STARK TECH SKILL TAB/)
})

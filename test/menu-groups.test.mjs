import test from 'node:test'
import assert from 'node:assert/strict'
import {MENU_GROUPS,getGroupForAction,resolveNextGroup,mountMenuGroups} from '../src/menu-groups.js'

test('Main menu groups contain exact requested mode groupings',()=>{
  assert.equal(MENU_GROUPS.length,3)
  assert.deepEqual(MENU_GROUPS[0].ids,['start','patrol','arena','invasion','course'])
  assert.deepEqual(MENU_GROUPS[1].ids,['pier','grandPrix'])
  assert.deepEqual(MENU_GROUPS[2].ids,['starkTowerBtn','arcticBtn'])
})

test('Hangar stays standalone and is not trapped inside any mode group tab',()=>{
  assert.equal(getGroupForAction('gallery'),null)
  assert.equal(getGroupForAction('start'),'missions')
  assert.equal(getGroupForAction('grandPrix'),'events')
  assert.equal(getGroupForAction('arcticBtn'),'locations')
})

test('Group tab cycling wraps cleanly forward and backward',()=>{
  assert.equal(resolveNextGroup('missions',1),'events')
  assert.equal(resolveNextGroup('events',1),'locations')
  assert.equal(resolveNextGroup('locations',1),'missions')
  assert.equal(resolveNextGroup('missions',-1),'locations')
})

test('mountMenuGroups tracks forward and back tab-swap animation direction',()=>{
  const ctrl=mountMenuGroups()
  assert.equal(ctrl.active,'missions')
  ctrl.select('events')
  assert.equal(ctrl.active,'events')
  assert.equal(ctrl.direction,'forward')
  ctrl.select('locations')
  assert.equal(ctrl.direction,'forward')
  ctrl.select('missions')
  assert.equal(ctrl.direction,'back')
})

import {readFileSync} from 'node:fs'

test('Header tools moved into Settings General tab, Forge/Hall shortcuts removed, and uniform Hangar glass + Holo HUD applied',()=>{
  const html=readFileSync(new URL('../src/index.html',import.meta.url),'utf8')
  const settingsJs=readFileSync(new URL('../src/settings32.js',import.meta.url),'utf8')
  const css=readFileSync(new URL('../src/update33.css',import.meta.url),'utf8')
  const headerBlock=html.slice(html.indexOf('<header>'),html.indexOf('</header>'))
  for(const removed of ['settingsOpen','pauseSettings','stats','lightMode','weatherMode','sound','full']){
    assert.equal(headerBlock.includes(`id="${removed}"`),false,`${removed} must not remain in header tools`)
  }
  assert.equal(html.includes('id="forgeBtn"'),false,'Suit Forge shortcut must be removed from main menu')
  assert.equal(html.includes('id="hallBtn"'),false,'Hall of Armor shortcut must be removed from main menu')
  assert.equal(html.includes('id="menuSettingsBtn"'),true,'Settings option must be inside menu actions')
  assert.equal(settingsJs.includes("general:'General'")&&settingsJs.includes('s-quick-grid'),true,'Settings must expose General tab hosting quick controls')
  for(const id of ['km','alt','hpText','health','charge']){
    assert.equal(html.includes(`id="${id}"`),true,`Holo HUD must preserve #${id}`)
  }
  assert.equal(html.includes('meters holo-hud'),true,'Bottom meters should use holo-hud class')
  assert.equal(css.includes('#menu .actions #start{')&&css.includes('rgba(10,50,94,.48)'),true,'Start and menu buttons should share Hangar glass surface')
})

test('Night time skybox/lighting and right-arm RMB firing are wired cleanly',()=>{
  const viewJs=readFileSync(new URL('../src/view.js',import.meta.url),'utf8')
  const motionJs=readFileSync(new URL('../src/motion.js',import.meta.url),'utf8')
  assert.equal(viewJs.includes('setLightPhase(phase)')&&viewJs.includes("phase==='night'"),true,'view.js must support night light phase')
  assert.equal(motionJs.includes('const aimingRightOnly=aim>.01'),true,'motion.js must enforce right-arm-only RMB aim')
})


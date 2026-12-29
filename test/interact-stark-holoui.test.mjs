import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {DEFAULT_KEYBINDS} from '../src/keybinds.js'

test('Interact keybind moved off KeyE to customizable KeyG before suit-specific branches',()=>{
  assert.equal(DEFAULT_KEYBINDS.interact.defaultCode,'KeyG')
  assert.equal(DEFAULT_KEYBINDS.interact.code,'KeyG')

  const mainSrc=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const interactIdx=mainSrc.indexOf("if(keybinds.matches('interact',e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){")
  const m51Idx=mainSrc.indexOf('if(k===\'KeyE\'){')
  assert.ok(interactIdx>0,'expected unified interact handler in main.js')
  assert.ok(m51Idx>interactIdx,'interact handler must run before Model 51/Rivals KeyE overdrive blocks')
  assert.doesNotMatch(mainSrc,/if\(k==='KeyE'&&workshopNpcs\?\.interact/)
  assert.doesNotMatch(mainSrc,/if\(k==='KeyE'&&!gantry\.occupied&&worldExp\?\.interact/)

  for(const file of ['../src/stark-garage.js','../src/gantry.js','../src/world-expansion.js','../src/hall.js']){
    const src=readFileSync(new URL(file,import.meta.url),'utf8')
    assert.doesNotMatch(src,/\[E\]/,`${file} should not contain stale [E] interact prompts`)
  }
  // Keep glass blur CSS out of gantry.js and stark-garage.js
  assert.doesNotMatch(readFileSync(new URL('../src/gantry.js',import.meta.url),'utf8'),/backdrop-filter/)
  assert.doesNotMatch(readFileSync(new URL('../src/stark-garage.js',import.meta.url),'utf8'),/backdrop-filter/)
})

test('Elevator opened from Penthouse stays open during garage.update outside B1 Garage',async()=>{
  const {createStarkGarage}=await import('../src/stark-garage.js')
  const scene=new T.Scene()
  const garage=createStarkGarage(scene)
  garage.openElevator('penthouse',()=>{})
  assert.equal(garage.isElevatorOpen,true)
  // Player standing at Stark Tower Penthouse (y=156) must NOT auto-close elevator
  garage.update(0.016,1.0,new T.Vector3(39.8,156,-9.5),true)
  assert.equal(garage.isElevatorOpen,true)
  // Elevator opened from B1 Garage still auto-closes if player leaves garage
  garage.closeElevator(false)
  await new Promise(r=>setTimeout(r,220))
  garage.openElevator('garage',()=>{})
  assert.equal(garage.isElevatorOpen,true)
  garage.update(0.016,1.1,new T.Vector3(0,20,0),true)
  assert.equal(garage.isElevatorOpen,false)
})

test('Supercar Bay & teleports exit garage isolation and #race sits cleanly below #powerBar',()=>{
  const mainSrc=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  for(const fn of ['function enterF1Car','function visitGrandPrix','function visitMeridian','function visitPier','function recallTower','function menu(']){
    const idx=mainSrc.indexOf(fn)
    assert.ok(idx>=0,`missing ${fn}`)
    const snippet=mainSrc.slice(idx,idx+450)
    assert.match(snippet,/syncGarageIsolation\(false\)/,`${fn} must restore city visibility when leaving B1 Garage`)
  }
  const styleCss=readFileSync(new URL('../src/style.css',import.meta.url),'utf8')
  assert.match(styleCss,/#race\{position:absolute;top:58px;right:18px/)
})

test('Free Flight spawns on Stark Tower Penthouse balcony facing south over Manhattan',()=>{
  const mainSrc=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  assert.match(mainSrc,/function startOnStarkTower\(\)/)
  assert.match(mainSrc,/function startFreeFlight\(\)\{\s*if\(practiceStart\)return streetStart\(\)\s*if\(startOnStarkTower\(\)\)return/)
  assert.match(mainSrc,/yaw=Math\.PI;pitch=-\.04/)
})

test('Menus use JetBrains Mono, Persona 5 holographic blue liquid glass, and Jericho branding',()=>{
  const html=readFileSync(new URL('../src/index.html',import.meta.url),'utf8')
  assert.match(html,/<title>Jericho<\/title>/)
  assert.match(html,/<span>JERICHO<\/span>/)
  assert.doesNotMatch(html,/fonts\.googleapis\.com/)
  const fontsMjs=readFileSync(new URL('../scripts/fonts.mjs',import.meta.url),'utf8')
  assert.match(fontsMjs,/jetbrains-mono/)

  const svg=readFileSync(new URL('../src/aegis.svg',import.meta.url),'utf8')
  assert.match(svg,/aria-label="JERICHO"/)
  assert.match(svg,/<title>JERICHO<\/title>/)

  const css=readFileSync(new URL('../src/update33.css',import.meta.url),'utf8')
  assert.match(css,/--holo-cyan:#38ecff/)
  assert.match(css,/--font-display:'JetBrains Mono'/)
  assert.match(css,/--font-ui:'JetBrains Mono'/)
  assert.match(css,/@keyframes holoStageIn/)
  assert.match(css,/@keyframes holoGlassSheen/)
  assert.match(css,/@keyframes holoPauseSlam/)
  assert.match(css,/@keyframes p5SlashSweep/)
  assert.match(css,/prefers-reduced-motion:reduce/)

  const settingsCss=readFileSync(new URL('../src/settings32.css',import.meta.url),'utf8')
  assert.match(settingsCss,/--accent:#38ecff/)
  assert.match(settingsCss,/JetBrains Mono/)
})

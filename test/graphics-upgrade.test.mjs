import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {buildSkillList} from '../src/skill-wheel.js'
import {generateArcticPlacements,generateCityIslandPlacements} from '../src/procedural-instancing.js'
import {arcticTerrainHeight,createWorldExpansion} from '../src/world-expansion.js'
import {readOptions} from '../src/settings32.js'

const REMOVED_SKILL_IDS=['veronica','visor','arc_power','legion','suit_swap']

test('Skill wheel excludes veronica, visor, arc_power, legion, and suit_swap across EVERY suit wheel',()=>{
  const configs=[
    {name:'Standard suit (Free Flight)',kit:{},opts:{hulkbuster:false,inPatrol:false}},
    {name:'Standard suit (City Patrol)',kit:{},opts:{hulkbuster:false,inPatrol:true}},
    {name:'Nano suit (Free Flight)',kit:{nano:true,blades:true,rotaryGun:true,modularPod:true,veronica:true,stealthCamo:true},opts:{hulkbuster:false,inPatrol:false}},
    {name:'Nano suit (City Patrol)',kit:{nano:true,blades:true,rotaryGun:true,modularPod:true,veronica:true,stealthCamo:true},opts:{hulkbuster:false,inPatrol:true}},
    {name:'Model 51 (Free Flight)',kit:{model51:true,blades:true},opts:{hulkbuster:false,inPatrol:false}},
    {name:'Model 51 (City Patrol)',kit:{model51:true,blades:true},opts:{hulkbuster:false,inPatrol:true}},
    {name:'Rivals suit (Free Flight)',kit:{rivals:true,veronica:true},opts:{hulkbuster:false,inPatrol:false}},
    {name:'Rivals suit (City Patrol)',kit:{rivals:true,veronica:true},opts:{hulkbuster:false,inPatrol:true}},
    {name:'Hulkbuster (Free Flight)',kit:{hulkbuster:true,veronica:true},opts:{hulkbuster:true,inPatrol:false}},
    {name:'Hulkbuster (City Patrol)',kit:{hulkbuster:true,veronica:true},opts:{hulkbuster:true,inPatrol:true}}
  ]
  for(const cfg of configs){
    const list=buildSkillList(cfg.kit,cfg.opts)
    const ids=list.map(s=>s.id)
    for(const banned of REMOVED_SKILL_IDS){
      assert.equal(ids.includes(banned),false,`${cfg.name} should NOT contain ${banned}`)
    }
    if(cfg.kit.model51){
      assert.equal(list.length,0,`${cfg.name} should exclude the Skill Wheel and use its on-screen skill tab only`)
      continue
    }
    for(const kept of ['forge']){
      assert.equal(ids.includes(kept),true,`${cfg.name} should keep ${kept}`)
    }
    if(cfg.opts.inPatrol){
      assert.equal(ids.includes('pt_event'),true,`${cfg.name} should include patrol events`)
    }else{
      assert.equal(ids.includes('pt_event'),false,`${cfg.name} should hide patrol events in Free Flight`)
    }
  }
})

test('Procedural instancing generators respect clear zones and ground placements',()=>{
  const arctic=generateArcticPlacements({heightFn:arcticTerrainHeight})
  assert.equal(arctic.trees.length,240)
  assert.equal(arctic.boulders.length,210)
  assert.equal(arctic.crystals.length,150)
  assert.equal(arctic.pylons.length,48)
  for(const t of arctic.trees){
    assert.equal(Math.hypot(t.x,t.z+28)>=66,true,'tree clears hangar apron')
    assert.equal(Math.hypot(t.x-82,t.z-72)>=76,true,'tree clears frozen lake')
    assert.ok(Math.abs(t.y-arcticTerrainHeight(t.x,t.z))<1e-6,'tree grounded on terrain')
  }

  const city=generateCityIslandPlacements({phX:52,phZ:0})
  assert.equal(city.buoys.length,22)
  assert.equal(city.solar.length,24)
  assert.equal(city.motes.length,180)
  const blockingSouth=city.stanchions.filter(s=>s.z>30&&Math.abs(s.x-52)<12)
  assert.equal(blockingSouth.length,0,'plaza south entrance stays open')
})

test('World expansion constructs cleanly without planar reflector or PBR texture overhead',()=>{
  const scene=new T.Scene()
  const exp=createWorldExpansion(scene,{})
  assert.equal(exp.updatePlanarReflectors,undefined)
  assert.equal(scene.userData.updatePlanarReflectors,undefined)
  const stats=exp.instancing.stats()
  assert.equal(stats.arcticTrees,240)
  assert.equal(stats.buoys,22)
  assert.equal(stats.solar,24)
  assert.equal(stats.motes,180)
})

test('Optics and settings revert heavy graphics updates (no wide bloom, volumetric rays, color grading, or supersampling)',()=>{
  const opticSrc=readFileSync(new URL('../src/optic.js',import.meta.url),'utf8')
  assert.doesNotMatch(opticSrc,/glowWide/)
  assert.doesNotMatch(opticSrc,/streakMat/)
  assert.doesNotMatch(opticSrc,/volumetricOn/)
  assert.doesNotMatch(opticSrc,/gradeLift/)
  assert.match(opticSrc,/isSoftwareGl/)

  const opts=readOptions()
  assert.equal(opts.video.preset,'high')
  assert.equal(opts.video.resolution,90)
  assert.equal(opts.video.volumetric,undefined)
  assert.equal(opts.video.grading,undefined)
  assert.equal(opts.video.hardwareAccel,undefined)
  assert.equal(opts.video.unlimitedRam,undefined)
})

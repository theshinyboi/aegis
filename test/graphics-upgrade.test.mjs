import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {buildSkillList} from '../src/skill-wheel.js'
import {COLOR_GRADE_PRESETS,computeColorGradeParams} from '../src/planar-reflector.js'
import {PBR_SURFACE_SPECS,sampleProceduralHeight,createPbrTextureSuite} from '../src/pbr-textures.js'
import {generateArcticPlacements,generateCityIslandPlacements} from '../src/procedural-instancing.js'
import {arcticTerrainHeight,createWorldExpansion} from '../src/world-expansion.js'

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
    for(const kept of ['forge']){
      assert.equal(ids.includes(kept),true,`${cfg.name} should keep ${kept}`)
    }
    if(cfg.kit.model51){
      for(const m51 of ['m51_missiles','m51_drones','m51_mode','m51_overdrive','m51_ult']){
        assert.equal(ids.includes(m51),true,`${cfg.name} should include ${m51}`)
      }
    }
    if(cfg.opts.inPatrol){
      assert.equal(ids.includes('pt_event'),true,`${cfg.name} should include patrol events`)
    }else{
      assert.equal(ids.includes('pt_event'),false,`${cfg.name} should hide patrol events in Free Flight`)
    }
  }
})

test('Color grading presets compute valid finite Lift/Gamma/Gain and adapt to Dusk/Arctic/Storm',()=>{
  for(const id of Object.keys(COLOR_GRADE_PRESETS)){
    const neutral=computeColorGradeParams(id,{dusk:0,arctic:false,storm:0,rain:0})
    assert.equal(neutral.id,id)
    for(const vec of [neutral.lift,neutral.gamma,neutral.gain]){
      assert.equal(vec.length,3)
      for(const v of vec)assert.equal(Number.isFinite(v)&&v>0,true)
    }
    assert.equal(Number.isFinite(neutral.contrast)&&neutral.contrast>0.5,true)
    assert.equal(Number.isFinite(neutral.saturation)&&neutral.saturation>=0.75,true)

    const dusk=computeColorGradeParams(id,{dusk:1})
    assert.equal(dusk.gain[0]>neutral.gain[0],true,`${id} dusk warms highlight red`)
    assert.equal(dusk.gain[2]<neutral.gain[2],true,`${id} dusk shifts highlight blue down`)

    const arctic=computeColorGradeParams(id,{arctic:true})
    assert.equal(arctic.lift[2]>neutral.lift[2],true,`${id} arctic cools shadows`)

    const storm=computeColorGradeParams(id,{storm:1,rain:1})
    assert.equal(storm.contrast<neutral.contrast,true,`${id} storm softens contrast`)
    assert.equal(storm.saturation<=neutral.saturation,true,`${id} storm desaturates slightly`)
  }
})

test('Procedural PBR texture suite specs are complete and sampleProceduralHeight tiles cleanly',()=>{
  const required=['darkMarble','lightMarble','brushedSteel','walnutWood','concrete','wovenFabric','snow','glacierIce']
  for(const k of required){
    assert.ok(PBR_SURFACE_SPECS[k],`Missing PBR spec ${k}`)
  }
  for(const kind of ['darkMarble','lightMarble','brushedSteel','walnutWood']){
    for(let i=0;i<=8;i++){
      const t=i/8
      const h=sampleProceduralHeight(kind,t,t)
      assert.equal(Number.isFinite(h)&&h>=0&&h<=1,true,`${kind} height out of [0,1]: ${h}`)
    }
    assert.ok(Math.abs(sampleProceduralHeight(kind,0,0.35)-sampleProceduralHeight(kind,1,0.35))<1e-6,`${kind} tiles seamlessly in U`)
    assert.ok(Math.abs(sampleProceduralHeight(kind,0.4,0)-sampleProceduralHeight(kind,0.4,1))<1e-6,`${kind} tiles seamlessly in V`)
  }
  const suite=createPbrTextureSuite({maxAnisotropy:4})
  assert.equal(typeof suite.applyToMaterial,'function')
  assert.equal(typeof suite.dispose,'function')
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
  // South plaza entrance opening stays unobstructed
  const blockingSouth=city.stanchions.filter(s=>s.z>30&&Math.abs(s.x-52)<12)
  assert.equal(blockingSouth.length,0,'plaza south entrance stays open')
})

test('World expansion constructs instancing, reflectors, and PBR materials safely in Node',()=>{
  const scene=new T.Scene()
  const exp=createWorldExpansion(scene,{})
  assert.equal(typeof exp.updatePlanarReflectors,'function')
  assert.equal(typeof scene.userData.updatePlanarReflectors,'function')
  const stats=exp.instancing.stats()
  assert.equal(stats.arcticTrees,240)
  assert.equal(stats.buoys,22)
  assert.equal(stats.solar,24)
  assert.equal(stats.motes,180)
  const refStats=exp.reflectors()
  assert.equal(refStats.count,4,'2 plaza pools + 1 penthouse floor + 1 arctic lake')
})

test('Optics shader source includes dual-tier bloom, volumetric god rays, and Lift/Gamma/Gain color grading',()=>{
  const src=readFileSync(new URL('../src/optic.js',import.meta.url),'utf8')
  assert.match(src,/glowWide/)
  assert.match(src,/streakMat/)
  assert.match(src,/volumetricOn/)
  assert.match(src,/sunUv/)
  assert.match(src,/gradeLift/)
  assert.match(src,/gradeGamma/)
  assert.match(src,/gradeGain/)
  assert.match(src,/gradeVignette/)
  assert.match(src,/isSoftwareGl/)
})

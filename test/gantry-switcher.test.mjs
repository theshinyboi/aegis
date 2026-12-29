import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createGantry,classifySuitCategory,filterGantrySuits,formatSuitStats,GANTRY_CATEGORIES} from '../src/gantry.js'
import {suits,finishes} from '../src/suits.js'

test('Gantry suit switcher categorizes, searches, and formats stats across all 37 suits',()=>{
  assert.ok(suits.length>=37,'expected full Stark armor roster')
  assert.deepEqual(GANTRY_CATEGORIES,['all','nano','speed','heavy','stealth'])

  const all=filterGantrySuits(suits,'','all')
  assert.equal(all.length,suits.length)

  const nano=filterGantrySuits(suits,'','nano')
  assert.ok(nano.length>=4,'nano category includes Mark 50/85/Model 51/Rescue/Rivals')
  assert.ok(nano.some(e=>e.suit.title==='Model 51'))
  assert.ok(nano.some(e=>e.suit.title==='Mark 50'))

  const stealth=filterGantrySuits(suits,'','stealth')
  assert.ok(stealth.some(e=>e.suit.title==='Stealth'))

  const search=filterGantrySuits(suits,'starboost','all')
  assert.equal(search.length,1)
  assert.equal(search[0].suit.title,'Starboost')

  for(const s of suits){
    const cat=classifySuitCategory(s)
    assert.ok(['nano','speed','heavy','stealth','standard'].includes(cat))
    const st=formatSuitStats(s)
    for(const k of ['speedPct','boostPct','powerPct','armorPct']){
      assert.ok(st[k]>=12&&st[k]<=100,`${s.title} ${k} out of range: ${st[k]}`)
    }
  }
})

test('createGantry handles pad occupation, swapTo wrap-around, toggleSwitcher, and liftoff auto-close',()=>{
  const scene=new T.Scene()
  let currentSuit=0
  const calls=[]
  const gantry=createGantry(scene,{
    suits,
    finishes,
    getSuit:()=>currentSuit,
    onSwap:idx=>{currentSuit=idx;calls.push(idx)},
    getHp:()=>85,
    getPower:()=>0.6,
    heal:n=>n,
    recharge:()=>{},
    notify:()=>{},
    sound:{click:()=>{},latch:()=>{}},
    fx:{flash:()=>{},wave:()=>{}}
  })

  // Away from gantry pad: cannot open switcher or swap
  assert.equal(gantry.occupied,false)
  assert.equal(gantry.openSwitcher(),false)
  assert.equal(gantry.swapTo(5),false)
  assert.equal(gantry.swap(1),false)

  // Land on Stark Tower gantry pad
  const padPos=gantry.position.clone()
  assert.equal(gantry.update(0.016,1.0,padPos,false,true),true)
  assert.equal(gantry.occupied,true)

  // Hot-swap directly via swapTo and wrap-around via swap(-1)
  assert.equal(gantry.swapTo(10),true)
  assert.equal(currentSuit,10)
  assert.equal(gantry.swapTo(-1),true)
  assert.equal(currentSuit,suits.length-1)
  assert.equal(gantry.swap(1),true)
  assert.equal(currentSuit,0)
  assert.deepEqual(calls,[10,suits.length-1,0])

  // Switcher toggles cleanly while occupied and auto-closes on liftoff
  assert.equal(gantry.toggleSwitcher(),true)
  assert.equal(gantry.isSwitcherOpen,true)
  assert.equal(gantry.update(0.016,1.1,padPos,true,false),false)
  assert.equal(gantry.occupied,false)
  assert.equal(gantry.isSwitcherOpen,false)
})

test('Optimization invariants hold in optic.js, view.js, stratus.js, and engine-opt.js',()=>{
  const opticSrc=readFileSync(new URL('../src/optic.js',import.meta.url),'utf8')
  assert.match(opticSrc,/maskMeshes/)
  assert.match(opticSrc,/savedObjs/)
  assert.match(opticSrc,/frameInfo/)
  assert.match(opticSrc,/reflectMask/)
  assert.match(opticSrc,/\.99997826/)

  const viewSrc=readFileSync(new URL('../src/view.js',import.meta.url),'utf8')
  assert.match(viewSrc,/waterSkyColor/)
  assert.match(viewSrc,/skybox\.matrixAutoUpdate=false/)
  assert.match(viewSrc,/water\.matrixAutoUpdate=false/)
  assert.match(viewSrc,/physicalSkyColor/)
  assert.match(viewSrc,/clip\.xyww/)
  assert.match(viewSrc,/LessEqualDepth/)
  assert.match(viewSrc,/CircleGeometry\(7800,96\)/)
  assert.doesNotMatch(viewSrc,/atan\(d\.x,-d\.z\)/)

  const stratusSrc=readFileSync(new URL('../src/stratus.js',import.meta.url),'utf8')
  assert.match(stratusSrc,/float\(STEPS\)|\/16\./)
  assert.match(stratusSrc,/width!==lastW/)

  const gantrySrc=readFileSync(new URL('../src/gantry.js',import.meta.url),'utf8')
  assert.doesNotMatch(gantrySrc,/backdrop-filter/)
})

test('Stark Tower B1 Garage & Hall of Armor builds cleanly with elevator floors and interactive stations',async()=>{
  const {createStarkGarage,STARK_GARAGE,STARK_GARAGE_GANTRY_POS,STARK_TOWER_FLOORS,findGarageStation}=await import('../src/stark-garage.js')
  const scene=new T.Scene()
  const garage=createStarkGarage(scene)
  assert.equal(STARK_TOWER_FLOORS.length,3)
  assert.deepEqual(STARK_TOWER_FLOORS.map(f=>f.id),['penthouse','garage','lobby'])

  // Ground collision works inside B1 Garage and returns null above ground
  assert.equal(garage.groundAt(STARK_GARAGE.x,STARK_GARAGE.z,STARK_GARAGE.y),STARK_GARAGE.y)
  assert.equal(garage.groundAt(STARK_GARAGE.x,STARK_GARAGE.z,10),null)

  // Visibility toggles cleanly based on player location
  const insidePos=garage.spawnPos
  assert.equal(garage.update(0.016,1.0,insidePos,true),true)
  assert.equal(garage.root.visible,true)
  assert.equal(garage.update(0.016,1.1,new T.Vector3(0,20,0),true),false)
  assert.equal(garage.root.visible,false)

  // All key interactive stations resolve accurately (including Flight Exit Bay)
  assert.equal(findGarageStation(STARK_GARAGE.elevatorLocalX,STARK_GARAGE.elevatorLocalZ)?.id,'elevator')
  assert.equal(findGarageStation(-7.8,-2.2)?.id,'forge')
  assert.equal(findGarageStation(0,-10.2)?.id,'hall')
  assert.equal(findGarageStation(7.4,-2.0)?.id,'bench')
  assert.equal(findGarageStation(-8.2,6.2)?.id,'tech')
  assert.equal(findGarageStation(12.0,2.5)?.id,'cars')
  assert.equal(findGarageStation(STARK_GARAGE.exitLocalX,STARK_GARAGE.exitLocalZ)?.id,'exit')

  // Real armor population replaces fallback mannequins in all 7 Hall of Armor pods and faces +Z toward player
  assert.equal(garage.realArmorsLoaded,false)
  const clones=[]
  const loaded=garage.populateArmors(()=>{
    const g=new T.Group()
    g.add(new T.Mesh(new T.BoxGeometry(0.6,2.0,0.4),new T.MeshStandardMaterial()))
    clones.push(g)
    return g
  })
  assert.equal(loaded,garage.armorPodCount)
  assert.equal(loaded,7)
  assert.equal(garage.realArmorsLoaded,true)
  assert.ok(clones.every(c=>Math.abs(c.rotation.y-Math.PI)<1e-4),'Hall of Armor suits must face +Z toward the player')

  // South Launch Pad Tunnel lets player traverse the 72m tunnel and triggers city launch only at the far end
  const mouthPos=new T.Vector3(STARK_GARAGE.x,STARK_GARAGE.y,STARK_GARAGE.z+STARK_GARAGE.halfD+1.0)
  const midTunnelPos=new T.Vector3(STARK_GARAGE.x,STARK_GARAGE.y,STARK_GARAGE.z+STARK_GARAGE.halfD+36)
  const farExitPos=new T.Vector3(STARK_GARAGE.x,STARK_GARAGE.y,STARK_GARAGE.z+STARK_GARAGE.exitEndZ-1.5)
  assert.equal(garage.isInside(midTunnelPos),true)
  assert.equal(garage.groundAt(midTunnelPos.x,midTunnelPos.z,midTunnelPos.y),STARK_GARAGE.y)
  assert.equal(garage.atExitBay(insidePos),false)
  assert.equal(garage.atExitBay(mouthPos),false)
  assert.equal(garage.atExitBay(midTunnelPos),false)
  assert.equal(garage.atExitBay(farExitPos),true)

  // Wall separation keeps player inside B1 Garage except through the South Launch Pad Tunnel
  const wallPos=new T.Vector3(STARK_GARAGE.x+50,STARK_GARAGE.y,STARK_GARAGE.z)
  assert.equal(garage.isInside(wallPos),false)
  wallPos.set(STARK_GARAGE.x+STARK_GARAGE.halfW-1,STARK_GARAGE.y,STARK_GARAGE.z)
  assert.equal(garage.separate(wallPos,new T.Vector3(5,0,0),0.45),true)
  assert.ok(wallPos.x<STARK_GARAGE.x+STARK_GARAGE.halfW-2.5)
  const southArch=new T.Vector3(STARK_GARAGE.x,STARK_GARAGE.y,STARK_GARAGE.z+STARK_GARAGE.halfD-1.0)
  assert.equal(garage.separate(southArch,new T.Vector3(0,0,5),0.45),false)
  assert.equal(garage.separate(midTunnelPos,new T.Vector3(0,0,15),0.45),false)

  // Elevator open/close invokes pointer-lock guard callbacks cleanly
  let released=0,closed=0
  garage.openElevator('garage',()=>{},{onReleaseLock:()=>{released++},onClose:()=>{closed++}})
  assert.equal(released,1)
  assert.equal(garage.isElevatorOpen,true)
  garage.closeElevator(true)
  assert.equal(closed,1)
  assert.equal(garage.isElevatorOpen,false)

  // Gantry sits right inside B1 Garage center
  assert.equal(STARK_GARAGE_GANTRY_POS.x,STARK_GARAGE.x)
  assert.equal(STARK_GARAGE_GANTRY_POS.y,STARK_GARAGE.y)

  // Elevator modal CSS uses zero glass blur CSS and prevents click-through
  const gSrc=readFileSync(new URL('../src/stark-garage.js',import.meta.url),'utf8')
  assert.doesNotMatch(gSrc,/backdrop-filter/)
  assert.match(gSrc,/stopPropagation/)

  // Veronica circular orbital satellite and Meridian Turbine ring are removed from the city
  const wSrc=readFileSync(new URL('../src/world-expansion.js',import.meta.url),'utf8')
  assert.doesNotMatch(wSrc,/veronicaSat/)
  assert.doesNotMatch(wSrc,/turbRing/)

  // Main overlay guard prevents KeyE from pausing when gantry/elevator/hall overlays are open
  const mainSrc=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  assert.match(mainSrc,/gantry\?\.isSwitcherOpen/)
  assert.match(mainSrc,/worldExp\?\.garage\?\.isElevatorOpen/)
  assert.match(mainSrc,/hall\?\.active/)
  assert.match(mainSrc,/syncGarageIsolation/)
  assert.match(mainSrc,/reclaimLockAfterOverlay/)

  // Electron builder config points to desktop/main.cjs
  const builderCfg=JSON.parse(readFileSync(new URL('../electron-builder.json',import.meta.url),'utf8'))
  assert.equal(builderCfg.extraMetadata?.main,'desktop/main.cjs')
  assert.ok(builderCfg.files.includes('public/**/*'))
})

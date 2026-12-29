import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {
  classifyFlightState,
  computeAeroFlapAngles,
  computeFlightCameraModifiers,
  computeFlightTurnAssist,
  computeWallGraze,
  stepFlightVelocity
} from '../src/flight-feel.js'
import {POWER_MODES,createPowerRouter} from '../src/power-routing.js'
import {
  DEFAULT_LOADOUT_SLOTS,
  FORGE_MODULES,
  computeForgeModifiers,
  findGridLinkPairs
} from '../src/suit-forge.js'
import {BOSS_ROSTER} from '../src/bosses.js'
import {CAST_LINES} from '../src/cast-comms.js'
import {WORLD_LANDMARKS,biomeAt,createWorldExpansion,worldExpansionGroundAt} from '../src/world-expansion.js'
import {REACTOR_COLORS,STARK_PERKS,addXpPure,computePerkModifiers,defaultProgressionState,xpForLevel} from '../src/progression.js'
import {SUIT_SIGNATURE_META,getSuitSignature} from '../src/suit-signatures.js'
import {DEFAULT_KEYBINDS,createKeybindManager} from '../src/keybinds.js'
import {PHOTO_FILTERS} from '../src/photo-mode.js'
import {EVENT_CATALOG,createDynamicEvents} from '../src/dynamic-events.js'
import {buildSkillList,createSkillWheel} from '../src/skill-wheel.js'

test('F1-F6 flight state classification, momentum glide, airbrake, wall graze, aero flaps & camera',()=>{
  assert.equal(classifyFlightState({flying:false}),'ground')
  assert.equal(classifyFlightState({flying:true,speed:4}),'hover')
  assert.equal(classifyFlightState({flying:true,speed:30}),'cruise')
  assert.equal(classifyFlightState({flying:true,speed:75,burning:true}),'mach')
  assert.equal(classifyFlightState({flying:true,speed:40,airbraking:true}),'airbrake')
  assert.equal(classifyFlightState({flying:true,speed:80,diving:true}),'dive')

  // Airbrake decelerates significantly faster than momentum glide
  const vBrake=new T.Vector3(0,0,-70)
  const vGlide=new T.Vector3(0,0,-70)
  const zero=new T.Vector3()
  for(let i=0;i<10;i++){
    stepFlightVelocity(vBrake,zero,{dt:1/60,airbraking:true})
    stepFlightVelocity(vGlide,zero,{dt:1/60,gliding:true})
  }
  assert.ok(vBrake.length()<vGlide.length()*.65,'Airbrake should arrest velocity sharply compared to momentum glide')

  // Smart Wall-Graze preserves ~88% speed at glancing angles and rejects head-on hits
  const vGlance=new T.Vector3(8,0,-60)
  const resGlance=computeWallGraze(vGlance,new T.Vector3(-1,0,0))
  assert.equal(resGlance.grazed,true)
  assert.ok(vGlance.length()>48,'Glancing wall graze should preserve majority of forward speed')

  const vHeadOn=new T.Vector3(-60,0,0)
  const resHeadOn=computeWallGraze(vHeadOn,new T.Vector3(1,0,0))
  assert.equal(resHeadOn.grazed,false)

  // Articulated dorsal aero-flaps respond asymmetrically to bank and flare on airbrake
  const leftTurn=computeAeroFlapAngles({speed:65,bank:-.7,airbraking:false})
  const rightTurn=computeAeroFlapAngles({speed:65,bank:.7,airbraking:false})
  const braked=computeAeroFlapAngles({speed:65,bank:0,airbraking:true})
  assert.ok(leftTurn.left>leftTurn.right,'Banking left flares left dorsal flap more than right')
  assert.ok(rightTurn.right>rightTurn.left,'Banking right flares right dorsal flap more than left')
  assert.ok(braked.flare===1&&braked.left>=1&&braked.right>=1,'Airbrake flares both dorsal flaps')

  // Camera modifiers never return NaN even with partial args and respond to ignitionKick + proximity
  const camBase=computeFlightCameraModifiers({flying:true,speed:70,boost:1})
  const camRush=computeFlightCameraModifiers({flying:true,speed:70,boost:1,ignitionKick:1,proximity:1})
  assert.ok(Number.isFinite(camBase.fovBoost)&&Number.isFinite(camRush.fovBoost))
  assert.ok(camRush.fovBoost>camBase.fovBoost+5,'Ignition kick + skyscraper proximity rush widens FOV')

  // Turn assist scales with speed
  const yawFast=computeFlightTurnAssist({flying:true,burning:true,speed:80,side:1,dt:.016})
  assert.ok(yawFast<0,'Banking right produces coordinated negative yaw turn')
})

test('Real-time Arc Reactor Power Diversion cycles all 4 modes with distinct multipliers',()=>{
  const router=createPowerRouter()
  assert.equal(router.mode,'balanced')
  assert.equal(router.spec.flightMult,1)
  router.cycle(1)
  assert.equal(router.mode,'thrusters')
  assert.ok(router.spec.flightMult>1.15&&router.spec.rechargeMult>1.25)
  router.cycle(1)
  assert.equal(router.mode,'weapons')
  assert.ok(router.spec.damageMult>1.25)
  router.cycle(1)
  assert.equal(router.mode,'shields')
  assert.ok(router.spec.shieldMult>1.4&&router.spec.hpRegen>0)
  router.cycle(1)
  assert.equal(router.mode,'balanced')
  assert.equal(Object.keys(POWER_MODES).length,4)
})

test('Modular Suit Forge 3x3 Circuit Matrix & 5 Loadout Slots compute synergies and module bonuses',()=>{
  assert.equal(FORGE_MODULES.length,11)
  assert.equal(DEFAULT_LOADOUT_SLOTS.length,5)

  const dogfighter=DEFAULT_LOADOUT_SLOTS[0]
  const baseMods=computeForgeModifiers(dogfighter.grid)
  assert.ok(baseMods.multiLockCap>=6)

  // Duplicate or unknown module IDs are ignored cleanly
  const dedup=computeForgeModifiers(['A1','A1','INVALID',null])
  const single=computeForgeModifiers(['A1'])
  assert.equal(dedup.flightMult,single.flightMult)

  // Orthogonal same-slot or overclock neighbors create circuit synergy links
  const linked=computeForgeModifiers(['A1','A2',null,'A3',null,null,null,null,null]) // (0-1) and (0-3) = 2 links
  const scattered=computeForgeModifiers(['A1',null,'A2',null,null,null,null,null,'A3']) // 0 links
  assert.equal(findGridLinkPairs(['A1','A2',null,'A3',null,null,null,null,null]).length,2)
  assert.equal(linked.synergyLinks,2)
  assert.equal(scattered.synergyLinks,0)
  assert.ok(linked.flightMult>scattered.flightMult&&linked.rechargeMult>scattered.rechargeMult)

  // Stratosphere loadout grants anti-ice cryo-shield
  const strato=DEFAULT_LOADOUT_SLOTS.find(p=>p.name==='Stratosphere')
  const stratoMods=computeForgeModifiers(strato.grid)
  assert.equal(stratoMods.iceShield,true)
  assert.ok(stratoMods.flightMult>1.25)
})

test('Rogues Gallery includes Ultron Prime, Blizzard, and Madame Masque alongside iconic cast comms',()=>{
  const ids=BOSS_ROSTER.map(b=>b.id)
  assert.ok(ids.includes('ultron'),'BOSS_ROSTER must include Ultron Prime')
  assert.ok(ids.includes('blizzard'),'BOSS_ROSTER must include Blizzard')
  assert.ok(ids.includes('madame_masque'),'BOSS_ROSTER must include Madame Masque')
  assert.equal(BOSS_ROSTER.length,7)
  assert.ok(CAST_LINES.balcony_launch&&CAST_LINES.veronica_drop&&CAST_LINES.ultron_hack&&CAST_LINES.roxxon_alert)
})

import {createVeronicaSystem} from '../src/veronica.js'
import fs from 'node:fs'

test('Global Strike Biomes: Arctic excluded from city, standalone Arctic map, and full Stark Tower skyscraper',()=>{
  const ph=WORLD_LANDMARKS.penthouse
  // Full Stark Tower anchored cleanly in East River bay between Ave 0 and Ave +1
  assert.equal(ph.x,52)
  assert.equal(ph.z,0)
  // Waterfront plaza island podium at street level
  assert.equal(worldExpansionGroundAt(ph.x,ph.z,2,'city'),1.2)
  // Penthouse interior floor & cantilevered south launch runway
  assert.equal(worldExpansionGroundAt(ph.x,ph.z,ph.y+1,'city'),ph.y)
  assert.equal(worldExpansionGroundAt(ph.x,ph.z+18,ph.y+1,'city'),ph.y)
  assert.equal(biomeAt(new T.Vector3(ph.x,ph.y+1,ph.z),'city').id,'penthouse')

  // Arctic is completely EXCLUDED from Manhattan city map!
  assert.equal(worldExpansionGroundAt(0,0,15,'city'),null)
  assert.equal(biomeAt(new T.Vector3(0,40,-1820),'city').id,'city')
  assert.equal(worldExpansionGroundAt(0,0,15,'arctic'),3.25) // hangar apron
  assert.equal(worldExpansionGroundAt(82,72,15,'arctic'),1.65) // frozen lake
  assert.ok(worldExpansionGroundAt(420,0,15,'arctic')>50,'Alpine mountain ring surrounds Arctic map perimeter')
  assert.equal(biomeAt(new T.Vector3(0,20,0),'arctic').id,'arctic')
  assert.equal(biomeAt(new T.Vector3(0,300,0),'arctic').id,'stratosphere')

  assert.equal(WORLD_LANDMARKS.roxxon,undefined,'Roxxon building landmark removed')
  assert.equal(biomeAt(new T.Vector3(780,15,580),'city').id,'city')
  assert.equal(biomeAt(new T.Vector3(0,300,0),'city').id,'stratosphere')
  assert.equal(biomeAt(new T.Vector3(0,40,0),'city').id,'city')
})

test('Hulkbuster Mk 44 hides normal armor pivot, has articulated multi-part rig, and animates joints',()=>{
  const scene=new T.Scene()
  const root=new T.Group(),pivot=new T.Group()
  root.add(pivot);scene.add(root)
  const hero={root,pivot}
  const v=createVeronicaSystem(scene,{hero})
  assert.equal(pivot.visible,true)
  assert.ok(v.rig.hips&&v.rig.chest&&v.rig.head)
  assert.equal(v.rig.arms.length,2)
  assert.equal(v.rig.legs.length,2)
  assert.equal(v.rig.backFlames.length,2)
  assert.equal(v.rig.bootFlames.length,2)

  // Deploy drop-pod & advance to active
  const p=new T.Vector3(0,10,0)
  v.deployOrEject(p)
  for(let i=0;i<20;i++)v.update(.1,i*.1,p,{vel:new T.Vector3(),flying:false})
  assert.equal(v.active,true)
  assert.equal(pivot.visible,false,'Normal armor pivot MUST be hidden while Hulkbuster is active')

  // Walk animation moves thighs
  v.update(.2,2.2,p,{vel:new T.Vector3(0,0,-6),flying:false,boost:0})
  const walkThigh=v.rig.legs[0].thigh.rotation.x
  v.update(.25,2.45,p,{vel:new T.Vector3(0,0,-6),flying:false,boost:0})
  assert.notEqual(v.rig.legs[0].thigh.rotation.x,walkThigh,'Walk cycle animates Hulkbuster legs')

  // Flight animation enables jetpack & boot thruster flames
  v.update(.1,2.6,p,{vel:new T.Vector3(0,0,-40),flying:true,boost:.8})
  assert.equal(v.rig.backFlames[0].visible,true)
  assert.equal(v.rig.bootFlames[0].visible,true)

  // Seismic slam animates overhead arm raise
  assert.equal(v.seismicSlam(p,new T.Vector3(0,0,-1)),true)
  v.update(.18,2.78,p,{vel:new T.Vector3(),flying:false})
  assert.ok(v.rig.arms[0].arm.rotation.x<-1.2,'Seismic slam raises arms overhead during wind-up')

  // Eject restores normal armor pivot visibility
  v.deployOrEject(p)
  assert.equal(v.active,false)
  assert.equal(pivot.visible,true,'Normal armor pivot MUST reappear after Hulkbuster eject')
})

test('All tactical Shift+Key combinations are rebound to Ctrl+Key',()=>{
  const mainSrc=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const manualSrc=fs.readFileSync(new URL('../src/manual.js',import.meta.url),'utf8')
  const htmlSrc=fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8')
  assert.equal(/Shift\s*\+\s*[A-Z]/.test(mainSrc),false,'No Shift+Key strings left in src/main.js')
  assert.equal(/Shift\s*\+\s*[A-Z]/.test(manualSrc),false,'No Shift+Key strings left in src/manual.js')
  assert.equal(/Shift\s*\+\s*[A-Z]/.test(htmlSrc),false,'No Shift+Key strings left in src/index.html')
  assert.ok(mainSrc.includes("if(k==='KeyF'&&e.ctrlKey"),'Suit Forge uses Ctrl+F')
  assert.ok(mainSrc.includes("if(k==='KeyA'){e.preventDefault();visitArctic()"),'Arctic Map uses Ctrl+A')
  assert.ok(mainSrc.includes("if(k==='KeyT'){e.preventDefault();visitPenthouse()"),'Penthouse uses Ctrl+T')
  assert.ok(mainSrc.includes("if(k==='KeyV'){e.preventDefault();veronica?.deployOrEject"),'Veronica uses Ctrl+V')
})

test('Stark Penthouse stations are interactive and Roxxon building is removed',()=>{
  const scene=new T.Scene()
  const forged={opened:0,healed:0,powered:0,launched:0}
  const wx=createWorldExpansion(scene,{statue:()=>new T.Group()})
  assert.equal(WORLD_LANDMARKS.roxxon,undefined)
  assert.equal(wx.roxxonPos,undefined)
  assert.deepEqual(wx.hostiles(),[])

  const holoPos=new T.Vector3(WORLD_LANDMARKS.penthouse.x,WORLD_LANDMARKS.penthouse.y,WORLD_LANDMARKS.penthouse.z-3.5)
  assert.match(wx.prompt(holoPos),/Holo-Table/)
  assert.equal(wx.interact(holoPos,{heal:n=>{forged.healed+=n},setPower:v=>{forged.powered=v},openForge:()=>{forged.opened++}}),true)
  assert.equal(forged.opened,1)
  assert.equal(forged.healed,100)
  assert.equal(forged.powered,1)

  const barPos=new T.Vector3(WORLD_LANDMARKS.penthouse.x+9.8,WORLD_LANDMARKS.penthouse.y,WORLD_LANDMARKS.penthouse.z-4.5)
  assert.match(wx.prompt(barPos),/Stark Bar/)
  assert.equal(wx.interact(barPos,{heal:n=>{forged.healed+=n}}),true)
  assert.equal(forged.healed,145)

  const deskPos=new T.Vector3(WORLD_LANDMARKS.penthouse.x-8.5,WORLD_LANDMARKS.penthouse.y,WORLD_LANDMARKS.penthouse.z+4.2)
  assert.match(wx.prompt(deskPos),/Command Desk/)
  assert.equal(wx.interact(deskPos,{launchBalcony:()=>{forged.launched++}}),true)
  assert.equal(forged.launched,1)
})

test('Hulkbuster sculpted rig has articulated fingers, thumb, and flaring wing-fins',()=>{
  const scene=new T.Scene()
  const heroRoot=new T.Group(),pivot=new T.Group()
  heroRoot.add(pivot)
  const v=createVeronicaSystem(scene,{hero:{root:heroRoot,pivot}})
  assert.equal(v.rig.wingFins.length,2)
  assert.equal(v.rig.arms[0].fingers.length,4)
  assert.ok(v.rig.arms[0].thumb)
  const p=new T.Vector3()
  v.deployOrEject(p)
  v.update(1.2,1.2,p,{vel:new T.Vector3(0,0,-40),flying:true,boost:1})
  v.update(.25,1.45,p,{vel:new T.Vector3(0,0,-40),flying:true,boost:1})
  assert.ok(Math.abs(v.rig.wingFins[0].pivot.rotation.y)>.05,'Wing fins flare open in boosted flight')
})

test('Boost lockout hysteresis, elevated Tony walk, and Arctic car-update guard are wired',()=>{
  const mainSrc=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const preSrc=fs.readFileSync(new URL('../src/prehensile.js',import.meta.url),'utf8')
  assert.ok(mainSrc.includes('ignitionCooldown'),'Boost ignition cooldown guards SFX spam')
  assert.ok(mainSrc.includes('stepBoostEnergy({'),'Boost uses stepBoostEnergy lockout state machine')
  assert.ok(mainSrc.includes('boostStep.boostCooldown'),'Boost tracks 3-second recharge cooldown')
  assert.ok(mainSrc.includes("if(activeMap==='city'){"),'City/traffic updates skipped outside city map')
  assert.ok(mainSrc.includes('gantry?.root)gantry.root.visible=inG')&&mainSrc.includes('gantry?.root)gantry.root.visible=false'),'Gantry hidden outside Stark Garage & city map')
  assert.ok(preSrc.includes('onGroundNow=onGround||(pos.y<=floorY+.11&&vel.y<=.15)'),'Tony walk uses elevated floorY')
})

test('F1 track walls are solid, Enter is sole suit-call key, Hulkbuster scales camera/FOV, Tony footsteps muted',()=>{
  const mainSrc=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const f1Src=fs.readFileSync(new URL('../src/f1-circuit.js',import.meta.url),'utf8')
  const soundSrc=fs.readFileSync(new URL('../src/sound.js',import.meta.url),'utf8')
  const kbSrc=fs.readFileSync(new URL('../src/keybinds.js',import.meta.url),'utf8')

  assert.ok(f1Src.includes('const wallSegs=[]')&&f1Src.includes('const solidBoxes=['),'F1 circuit builds barrier segments and solid AABBs')
  assert.ok(f1Src.includes('function separate(pos,vel,r=0.45)'),'F1 circuit exports positional separate() depenetration')
  assert.ok(mainSrc.includes('f1.ray(o,d,hit?.distance??max,r)'),'main.js trace() tests F1 solid walls')
  assert.ok(mainSrc.includes('f1.separate(pos,vel,'),'main.js enforces F1 positional depenetration')
  assert.ok(mainSrc.includes("keybinds.matches('stepOut',e)"),'main.js checks customizable stepOut keybind')
  assert.ok(kbSrc.includes("event.key==='<'||(event.code==='IntlBackslash'"),'keybinds.js defaults stepOut to < on US and ISO keyboards')
  assert.ok(mainSrc.includes("k==='Comma'&&!e.shiftKey&&e.key!=='<'"),'Options menu Comma bind does not swallow Shift+, (<)')
  assert.equal(mainSrc.includes("k==='KeyE'||k==='KeyY'||k==='Enter'"),false,'Suit call must not bind KeyE or KeyY')
  assert.ok(mainSrc.includes("else if(k==='Enter'){"),'Enter is the single suit-call key out of armor')
  assert.ok(mainSrc.includes('hulkbuster:hbActive'),'Hulkbuster passes active state to computeRivalsCamera for distance/FOV scaling')
  assert.ok(mainSrc.includes('tony:!!prehensile?.active'),'main.js flags Tony state to audio engine')
  assert.ok(soundSrc.includes('!tony&&ground&&speed>1.3'),'sound.js mutes suit footsteps while walking as Tony Stark')
})

test('New systems: progression, suit signatures, keybinds, photo mode, dynamic events, 3 new biomes & Hulkbuster combat',()=>{
  // Progression XP, leveling & perks
  let prog=defaultProgressionState()
  assert.equal(prog.level,1)
  assert.equal(REACTOR_COLORS.length,6)
  assert.equal(STARK_PERKS.length,5)
  const lvl=addXpPure(prog,xpForLevel(1)+40,'bosses')
  assert.ok(lvl.leveledUp&&lvl.level>=2&&prog.stats.bosses===1)
  const mods=computePerkModifiers({...prog,unlockedPerks:['high_ceiling']})
  assert.equal(mods.iceResist,true)
  assert.equal(mods.ceilingBonus,140)

  // Suit signatures
  assert.ok(Object.keys(SUIT_SIGNATURE_META).length>=7)
  assert.equal(getSuitSignature('Mark 85').id,'mk85_lightning')
  assert.equal(getSuitSignature('Rescue').id,'rescue_pulse')
  assert.equal(getSuitSignature('Unknown Armor').id,'arc_overburst')

  // Keybinds manager matches < and IntlBackslash and refuses forbidden zoom keys
  const kb=createKeybindManager({storage:null})
  assert.equal(Object.keys(DEFAULT_KEYBINDS).length,7)
  assert.equal(kb.matches('stepOut',{key:'<',code:'Comma',shiftKey:true}),true)
  assert.equal(kb.matches('stepOut',{key:'<',code:'IntlBackslash',shiftKey:false}),true)
  assert.equal(kb.matches('signature',{code:'KeyQ'}),true)
  assert.equal(PHOTO_FILTERS.length,5)

  // Dynamic events catalog & lifecycle
  const evScene=new T.Scene()
  const ev=createDynamicEvents({scene:evScene})
  assert.equal(EVENT_CATALOG.length,7)
  const spawned=ev.spawn('heist')
  assert.ok(spawned)
  assert.equal(ev.listBlips().length,1)
  ev.damage(spawned.pos,25,9999)
  assert.equal(ev.listBlips().length,0,'Damaging event core clears the event')

  // Removed biomes fall back cleanly to Manhattan city
  assert.equal(biomeAt(new T.Vector3(0,10,0),'malibu').id,'city')
  assert.equal(biomeAt(new T.Vector3(0,10,0),'desert').id,'city')
  assert.equal(biomeAt(new T.Vector3(0,10,0),'orbital').id,'city')
  assert.equal(biomeAt(new T.Vector3(0,10,0),'arctic').id,'arctic')

  // Dynamic events are strictly cleared/blocked outside City Patrol mode
  ev.spawn('heist')
  assert.equal(ev.listBlips().length,1)
  ev.update(0.1,1,new T.Vector3(),'city',false)
  assert.equal(ev.listBlips().length,0,'Dynamic events clear immediately outside City Patrol mode')

  // Hulkbuster attack animations, thunderclap, jetRam & repair drone
  const hbScene=new T.Scene(),hr=new T.Group(),hp=new T.Group()
  hr.add(hp);hbScene.add(hr)
  const hb=createVeronicaSystem(hbScene,{hero:{root:hr,pivot:hp}})
  const p=new T.Vector3(),v=new T.Vector3()
  hb.deployOrEject(p)
  for(let i=0;i<20;i++)hb.update(.1,i*.1,p,{vel:v,flying:false})
  assert.equal(hb.active,true)
  hb.update(.1,2.2,p,{vel:v,flying:false,action:'jab',phase:.45,hand:0})
  const jabArmX=hb.rig.arms[0].arm.rotation.x
  assert.ok(jabArmX<-0.5,'Hulkbuster jab drives striking arm forward')
  assert.equal(hb.thunderclap(p,new T.Vector3(0,0,-1)),true)
  hb.update(.2,2.4,p,{vel:v,flying:false})
  assert.ok(hb.rig.arms[0].arm.rotation.x<-0.5,'Thunderclap animates arms forward')
  assert.equal(hb.jetRam(p,v,new T.Vector3(0,0,-1)),true)
  assert.ok(v.length()>15,'Jet-ram launches Hulkbuster forward')
  assert.equal(hb.deployRepairDrone(p),true)
})

test('Plaza Lobby is a complete building; Skill Wheel adapts to all update keybinds, hides on menu, and gates patrol actions',()=>{
  const scene=new T.Scene()
  const wx=createWorldExpansion(scene,{statue:()=>new T.Group()})
  assert.ok(wx.tower.children.length>=60,'Stark Tower Plaza Lobby has rich walk-in architecture and furnishings')
  assert.equal(wx.malibuGroup,undefined,'Malibu Mansion removed')
  assert.equal(wx.desertGroup,undefined,'Desert Convoy removed')
  assert.equal(wx.orbitalGroup,undefined,'Orbital Ring removed')
  assert.equal(worldExpansionGroundAt(WORLD_LANDMARKS.penthouse.x,WORLD_LANDMARKS.penthouse.z+18,2,'city'),1.2,'Stark Plaza Lobby floor sits flush at y=1.2')

  // Skill Wheel dynamic lists for standard, nano, Model 51, Mark 86 Rivals, Hulkbuster, and Patrol vs Free Flight
  const std=buildSkillList({nano:false,rivals:false},{hulkbuster:false,inPatrol:false})
  const stdPatrol=buildSkillList({nano:false,rivals:false},{hulkbuster:false,inPatrol:true})
  const nano=buildSkillList({nano:true,blades:true,rotaryGun:true},{hulkbuster:false,inPatrol:false})
  const m51=buildSkillList({model51:true,blades:true},{hulkbuster:false,inPatrol:false})
  const rv=buildSkillList({rivals:true},{hulkbuster:false,inPatrol:false})
  const hbSkills=buildSkillList({},{hulkbuster:true,inPatrol:false})
  assert.ok(std.length>=8&&nano.length>std.length)
  assert.equal(m51.length,0,'Model 51 excludes Skill Wheel and uses on-screen skill tab only')
  assert.ok(rv.some(s=>s.id==='rv_missiles')&&rv.some(s=>s.id==='rv_ult'))
  assert.ok(hbSkills.some(s=>s.id==='hb_clap')&&hbSkills.some(s=>s.id==='hb_ram'))
  for(const id of ['forge']){
    assert.ok(std.some(s=>s.id===id),`Standard Skill Wheel includes tactical bind ${id}`)
    assert.ok(hbSkills.some(s=>s.id===id),`Hulkbuster Skill Wheel includes tactical bind ${id}`)
  }
  for(const id of ['veronica','visor','arc_power','legion','suit_swap']){
    assert.equal(std.some(s=>s.id===id),false,`Standard Skill Wheel excludes ${id}`)
    assert.equal(nano.some(s=>s.id===id),false,`Nano Skill Wheel excludes ${id}`)
    assert.equal(m51.some(s=>s.id===id),false,`Model 51 Skill Wheel excludes ${id}`)
    assert.equal(rv.some(s=>s.id===id),false,`Rivals Skill Wheel excludes ${id}`)
    assert.equal(hbSkills.some(s=>s.id===id),false,`Hulkbuster Skill Wheel excludes ${id}`)
  }
  for(const id of ['pt_event','pt_boss','pt_ultron','pt_turbine']){
    assert.equal(std.some(s=>s.id===id),false,`Free Flight Skill Wheel excludes patrol-only ${id}`)
    assert.ok(stdPatrol.some(s=>s.id===id),`City Patrol Skill Wheel includes ${id}`)
  }

  const fired=[]
  const sw=createSkillWheel({getSkills:()=>std,onTrigger:s=>{fired.push(s.id);return true}})
  assert.equal(sw.getActive().id,std[0].id)
  sw.cycle(1)
  assert.equal(sw.getActive().id,std[1].id)
  sw.cycle(-1)
  sw.cycle(-1)
  assert.equal(sw.getActive().id,std[std.length-1].id)
  assert.equal(sw.triggerActive(),true)
  assert.equal(fired[0],std[std.length-1].id)

  const css=fs.readFileSync(new URL('../src/style.css',import.meta.url),'utf8')
  const mainSrc=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  assert.ok(css.includes('.equip{display:none!important}'),'Old skill keybind strip hidden')
  assert.ok(css.includes('#hints{display:none!important}'),'Old hint keybind bar hidden')
  assert.ok(css.includes('body:not([data-mode="play"]) #equippedSkillChip'),'Skill Wheel chip hidden outside active play')
  assert.ok(mainSrc.includes("addEventListener('wheel',"),'Mouse scroll cycles skills')
  assert.ok(mainSrc.includes('e.button===1'),'Middle click toggles Skill Wheel')
  assert.ok(mainSrc.includes('skillWheel.triggerActive()'),'F button fires active skill')
  assert.ok(mainSrc.includes('skillWheel?.hide?.()'),'Skill Wheel explicitly hidden in menu/pause')
  assert.ok(mainSrc.includes('if(inPatrol)bosses.update(dt,time,pos)'),'Bosses only update in City Patrol mode')
  assert.ok(mainSrc.includes('worldExp?.update(dt,time,pos,flying,inPatrol)'),'World patrol events gated to City Patrol mode')
  assert.ok(mainSrc.includes('dynamicEvents?.update(dt,time,pos,activeMap,inPatrol)'),'Dynamic events gated to City Patrol mode')
  assert.ok(mainSrc.includes("activeMap==='city'&&actions.incidents.active"),'JARVIS random alerts restricted to City Patrol mode')
})




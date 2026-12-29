import assert from 'node:assert/strict'
import {readdir,readFile} from 'node:fs/promises'
import {BufferGeometry,Material,PerspectiveCamera,Scene,Vector3} from 'three'
import {prepare19} from '../src/assets19.js'
import {createHero} from '../src/hero.js'
import {finishes,suits} from '../src/suits.js'
import {hangar} from '../src/hangar.js'
import {createHall} from '../src/hall.js'
import {createGantry} from '../src/gantry.js'
import {compassHeading,createJarvisVisor,visorPersona} from '../src/jarvis-visor.js'
import {createRivalsSystem,RIVALS_BLOCKED_KEYS} from '../src/rivals.js'
import {createHouseParty} from '../src/legion.js'
import {createPrehensileSuit} from '../src/prehensile.js'
import {createAtmosphereAndUnibeam} from '../src/atmosphere.js'
import {BOSS_ROSTER,createBossSystem} from '../src/bosses.js'
import {createJarvisVoice} from '../src/jarvis-voice.js'

await prepare19()

// 1. 37-suit roster & hardware rigs (Model 51 at 35, Mark 86 at 36)
assert.equal(suits.length,37)
assert.equal(finishes.length,37)
assert.equal(suits[35].title,'Model 51')
assert.equal(suits[35].model51,true)
assert.equal(suits[36].title,'Mark 86')
assert.equal(suits[36].rivalsOnly,true)

const hero=createHero(new Scene())
// Rescue (32): dorsal wing pack + detaching 6-drone orbiting halo
hero.setSuit(32)
hero.update(1/60,{time:1,suit:32,action:'idle',fly:1,rescueDrones:0})
const dronePack=hero.root.getObjectByName('Rescue drone array')
assert(dronePack,'Rescue drone array missing')
const drone0=hero.root.getObjectByName('Rescue drone 0')
const dockedPos=drone0.position.clone()
hero.update(1/60,{time:1.5,suit:32,action:'idle',fly:1,rescueDrones:1})
assert(drone0&&drone0.position.distanceTo(dockedPos)>.3,'Rescue escort drones should detach into an orbiting halo when deployed')

// Stealth (33): dorsal radar chines + deployable stealth blades + zero-recompile uniform camo
hero.setSuit(33)
hero.update(1/60,{time:1,suit:33,action:'nanoblade',phase:.35,stealthCamo:1})
assert(hero.root.getObjectByName('Stealth dorsal chine 1'),'Stealth dorsal chine missing')
const stealthBlade=hero.root.getObjectByName('Stealth wrist blade 1')
assert(stealthBlade&&stealthBlade.visible,'Stealth wrist blade should deploy during nanoblade slash')
assert.equal(hero.material.transparent,false,'Stealth camo must stay opaque via precompiled uniform dither without flipping material.transparent')

// Silver Centurion (34): energizer blades + swiveling shoulder gatling
hero.setSuit(34)
hero.update(1/60,{time:1,suit:34,action:'nanoblade',phase:.35,autoTurret:1,turretYaw:.55})
const centBlade=hero.root.getObjectByName('Silver Centurion energizer blade 1')
assert(centBlade&&centBlade.visible,'Silver Centurion energizer blade should deploy during nanoblade slash')
const turret=hero.root.getObjectByName('Silver Centurion shoulder gatling')
assert(turret,'Silver Centurion shoulder gatling missing')

// Model 51 (35): diamond Arc Reactor, flaring Armor Overdrive dorsal wings, missile pods, forearm Nano emitters
hero.setSuit(35)
hero.update(1/60,{time:1,suit:35,action:'idle',fly:1,rivalsOverdrive:1,rivalsMissile:1})
assert(hero.root.getObjectByName('Model 51 diamond reactor'),'Model 51 diamond reactor missing')
assert(hero.root.getObjectByName('Model 51 overdrive wing 1'),'Model 51 overdrive wing missing')
assert(hero.root.getObjectByName('Model 51 missile pod 1'),'Model 51 missile pod missing')
assert(hero.root.getObjectByName('Model 51 nano emitter 1'),'Model 51 nano emitter missing')

// Cleanup when switching back to Titan (0)
hero.setSuit(0)
hero.update(1/60,{time:2,suit:0,action:'idle'})
assert.equal(hero.root.getObjectByName('Rescue drone array'),undefined)
assert.equal(hero.root.getObjectByName('Silver Centurion shoulder gatling'),undefined)
assert.equal(hero.root.getObjectByName('Model 51 diamond reactor'),undefined)

// 2. Hangar 37-suit portrait & landscape layout + baked statue export
const gradient=()=>({addColorStop(){}})
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,measureText:()=>({width:40})},{get:(target,key)=>target[key]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx}),getElementById:()=>null}
globalThis.innerWidth=600;globalThis.innerHeight=800
const bayScene=new Scene()
const bay=hangar(bayScene,hero,suits)
const portraitCam=new PerspectiveCamera(55,600/800,.1,200)
const landscapeCam=new PerspectiveCamera(55,1600/900,.1,200)
bay.overview(true)
bay.update(portraitCam,1,0,1/60)
globalThis.innerWidth=1600;globalThis.innerHeight=900
bay.update(landscapeCam,1.1,0,1/60)
bay.overview(false)
bay.update(portraitCam,1.2,0,1/60)
delete globalThis.document;delete globalThis.innerWidth;delete globalThis.innerHeight
for(let i=0;i<37;i++){
  const st=bay.statue(i)
  assert(st,'hangar.statue('+i+') should return a cloned 3D mannequin')
}

// 3. Hall of Armor: NPC Tony Stark, toggleable Wardrobe, 4 wings (12/12/12/1)
const listeners=new Map()
globalThis.window={
  addEventListener(type,fn){listeners.set(type,fn)},
  removeEventListener(type){listeners.delete(type)}
}
let equipped=-1
const hall=createHall({
  suits,finishes,hero,
  statue:i=>bay.statue(i),
  onEquip:i=>{equipped=i},
  onLaunch(){},
  onExit(){}
})
hall.enter(32)
assert.equal(hall.active,true)
assert.equal(hall.wardrobeOpen,false,'Hall Wardrobe should default collapsed for a clean viewport')
assert.equal(hall.toggleWardrobe(),true,'Hall Wardrobe should toggle open')
assert.equal(hall.toggleWardrobe(),false,'Hall Wardrobe should toggle closed')
assert.equal(hall.stats().tonyNpc,true,'Tony Stark should be built from the in-game people21 streetKit NPC sculpts')
assert.equal(hall.wing,2,'entering with suit 32 (Rescue) should open Wing III (suits 24-35)')
assert.equal(hall.stats().bays.length,12)
assert.equal(hall.stats().bays[8],32)
assert.equal(hall.stats().bays[11],35)

// Free mouse-move look without mousedown or pointerLockElement
const yawBefore=hall.stats().yaw,pitchBefore=hall.stats().pitch
listeners.get('mousemove')?.({movementX:45,movementY:-20,clientX:400,clientY:300})
assert(hall.stats().yaw!==yawBefore&&hall.stats().pitch!==pitchBefore,'moving the mouse alone should change where Tony Stark looks without clicking')

// Civilian Tony walking animation advances walkPhase and walkWeight when WASD is pressed
listeners.get('keydown')?.({code:'KeyW',preventDefault(){},stopImmediatePropagation(){}})
for(let f=0;f<15;f++)hall.update(1/60)
assert(hall.stats().walkPhase>0&&hall.stats().walkWeight>.5,'Tony Stark NPC should animate walking stride when moving in Hall of Armor')
listeners.get('keyup')?.({code:'KeyW'})

hall.setWing(0)
assert.equal(hall.wing,0)
assert.equal(hall.stats().bays.length,12)
assert.equal(hall.stats().bays[0],0)
hall.setWing(3)
assert.equal(hall.wing,3)
assert.equal(hall.stats().bays.length,1)
assert.equal(hall.stats().bays[0],36)

// Suited-up walking animation: hero.root world displacement drives makeMotion 26-channel armor stride!
hall.triggerSuitUp(35)
assert.equal(equipped,35)
assert.equal(hall.wearingSuit,true)
const strideBefore=hero.stridePhase
listeners.get('keydown')?.({code:'KeyW',preventDefault(){},stopImmediatePropagation(){}})
for(let f=0;f<25;f++)hall.update(1/60)
listeners.get('keyup')?.({code:'KeyW'})
assert(hero.stridePhase>strideBefore+.5&&hall.stats().armorStride>strideBefore+.5,'armored suits in Hall of Armor must animate full walking stride')
hall.stepOutOfArmor()
assert.equal(hall.wearingSuit,false)
hall.exit()
assert.equal(hall.active,false)
hall.dispose()
delete globalThis.window

// 4. Stark Tower Service Gantry: repair, recharge, live hot-swap, intactness
let hp=40,power=.3,activeSuit=27,intact=true
const cityScene=new Scene()
const gantry=createGantry(cityScene,{
  suits,
  checkIntact:()=>intact,
  heal:n=>{const b=hp;hp=Math.min(100,hp+n);return hp-b},
  recharge:inc=>{power=Math.min(1,power+inc)},
  getPower:()=>power,
  getHp:()=>hp,
  getSuit:()=>activeSuit,
  onSwap:i=>{activeSuit=i}
})
const padPos=gantry.position.clone()
assert.equal(gantry.update(.5,1,padPos,false,true),true,'landing on the Stark gantry pad should occupy it')
assert(hp>50,'Stark gantry should repair armor HP while occupied')
assert(power>.6,'Stark gantry should recharge boost power while occupied')
assert.equal(gantry.swap(1),true)
assert.equal(activeSuit,28)
assert.equal(gantry.swap(-2),true)
assert.equal(activeSuit,26)
intact=false
assert.equal(gantry.update(1,2,padPos,false,true),false,'damaged tower deck should take the gantry offline')
assert.equal(gantry.root.visible,false)

// 5. J.A.R.V.I.S. / F.R.I.D.A.Y. / CHRONOVIUM Visor & Third-Person HUD (F3)
assert.match(visorPersona(suits[0]),/^J\.A\.R\.V\.I\.S\./)
assert.match(visorPersona(suits[27]),/^F\.R\.I\.D\.A\.Y\./)
assert.match(visorPersona(suits[32],'third'),/^F\.R\.I\.D\.A\.Y\. \/\/ TACTICAL HUD/)
assert.match(visorPersona(suits[35],'third'),/^F\.R\.I\.D\.A\.Y\. \/\/ MODEL-PRIME HUD/)
assert.match(visorPersona(suits[36],'third'),/^F\.R\.I\.D\.A\.Y\. \/\/ CHRONOVIUM HUD/)
assert.equal(compassHeading(0).label,'000° N')
assert.equal(compassHeading(-Math.PI/2).label,'090° E')
assert.equal(compassHeading(Math.PI).label,'180° S')
const fpvCam=new PerspectiveCamera(61,16/9,.1,2000)
const visor=createJarvisVisor({camera:fpvCam})
visor.toggle(suits[30])
assert.equal(visor.active,true)
assert.equal(visor.fpv,true)
assert.equal(visor.thirdPerson,false)
const pilotPos=new Vector3(10,20,30)
assert.equal(visor.applyCamera(pilotPos,new Vector3(0,0,-1),new Vector3(1,0,0),new Vector3(0,1,0),0,0,0,0,0,0,0),true)
assert(Math.abs(fpvCam.position.y-21.56)<.05,'first-person visor camera should sit at helmet eye height')

visor.toggleThird(suits[30])
assert.equal(visor.active,true)
assert.equal(visor.thirdPerson,true)
assert.equal(visor.fpv,false)
assert.equal(visor.applyCamera(pilotPos,new Vector3(0,0,-1),new Vector3(1,0,0),new Vector3(0,1,0),0,0,0,0,0,0,0),false,'third-person HUD must preserve third-person camera')
visor.toggleThird(suits[30])
assert.equal(visor.active,false)

// 6. Marvel Rivals Iron Man Exclusive Combat & Flight System
const rivalsScene=new Scene()
let areaHits=0,launchedMissiles=0
const rivalsSys=createRivalsSystem({
  scene:rivalsScene,
  hero,
  trace:(o,d)=>({point:o.clone().addScaledVector(d,18),normal:new Vector3(0,1,0)}),
  missiles:{launch(){launchedMissiles++}},
  damageArea:()=>{areaHits++},
  getHostiles:()=>[{pos:[0,2,-18]}]
})
// Verify Marvel Rivals skill set while keeping melee (J), guard (K), and Nano Shield (9) unlocked
for(const blocked of ['Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit0','KeyX','KeyI']){
  assert.equal(rivalsSys.allowsKey(blocked),false,`${blocked} must be blocked on Marvel Rivals Iron Man`)
  assert(RIVALS_BLOCKED_KEYS.has(blocked))
}
assert.equal(rivalsSys.allowsKey('Digit1'),true)
assert.equal(rivalsSys.allowsKey('Digit2'),true)
assert.equal(rivalsSys.allowsKey('Digit9'),true)
assert.equal(rivalsSys.allowsKey('KeyJ'),true)
assert.equal(rivalsSys.allowsKey('KeyK'),true)
assert.equal(rivalsSys.allowsKey('KeyE'),true)
assert.equal(rivalsSys.allowsKey('KeyQ'),true)
// Micro-Missile Barrage is strictly gated to Hyper-Velocity or Armor Overdrive
assert.equal(rivalsSys.triggerMicroMissiles(false),false,'Micro-Missiles must NOT fire outside Hyper-Velocity / Armor Overdrive')
assert.equal(rivalsSys.triggerMicroMissiles(true),true,'Micro-Missiles must fire during Hyper-Velocity')
// 1-2-Twin Repulsor Blast consumes 4, 4, 8 ammo from shared 100 Nano Core pool
const rOrigin=new Vector3(0,2,0),rEye=new Vector3(0,3.4,0),rFwd=new Vector3(0,0,-1),rRight=new Vector3(1,0,0),rVel=new Vector3()
assert.equal(rivalsSys.fireRepulsor(rOrigin,rEye,rFwd),true)
assert.equal(rivalsSys.ammo,96)
for(let f=0;f<25;f++)rivalsSys.update({dt:1/30,active:true,pos:rOrigin,vel:rVel,eyePos:rEye,heading:rFwd,lateral:rRight,lmb:false,rmb:false,unibeamKey:false,hyperActive:true})
assert(launchedMissiles>0,'Micro-Missile Barrage should launch homing micro-missiles')
assert(areaHits>0,'Nano Pulse projectile impact should detonate a 5m Spell Field AoE')
// Armor Overdrive grants +50 bonus shield HP, infinite ammo, and KO participation extends duration by +2.4s
assert.equal(rivalsSys.triggerOverdrive(),true)
assert.equal(rivalsSys.bonusHp,50)
assert.equal(rivalsSys.infiniteAmmo,true)
rivalsSys.update({dt:4,active:true,pos:rOrigin,vel:rVel,eyePos:rEye,heading:rFwd,lateral:rRight,lmb:false,rmb:false,unibeamKey:true,hyperActive:false})
const beforeKill=rivalsSys.overdriveTime
rivalsSys.onKill(1)
assert(rivalsSys.overdriveTime>beforeKill+2,'KO participation must extend active Armor Overdrive duration')
assert.equal(rivalsSys.absorbDamage(30),0,'Armor Overdrive bonus shield should soak incoming damage')
assert.equal(rivalsSys.bonusHp,20)
// Invincible Pulse Cannon ("MAXIMUM PULSE!") Ultimate
assert.equal(rivalsSys.triggerUltimate(),true)
for(let f=0;f<30;f++)rivalsSys.update({dt:1/20,active:true,pos:rOrigin,vel:rVel,eyePos:rEye,heading:rFwd,lateral:rRight,lmb:false,rmb:false,unibeamKey:false,hyperActive:false})
rivalsSys.reset()

// 7. House Party Protocol (Shift + H): 3 AI Iron Legion wingmen
let legionDamage=0
const legion=createHouseParty(new Scene(),{
  suits,finishes,
  statue:i=>bay.statue(i),
  getHostiles:()=>[{pos:[5,2,-20],isBoss:true}],
  damageTarget:()=>{legionDamage++}
})
assert.equal(legion.toggle(0,new Vector3(0,10,0),0),true)
assert.equal(legion.active,true)
assert.equal(legion.count,3,'House Party Protocol should deploy 3 Iron Legion wingmen')
for(let f=0;f<60;f++)legion.update(1/20,f/20,new Vector3(0,10,0),new Vector3(0,0,-5),0)
assert(legionDamage>0,'Iron Legion wingmen should autonomously engage hostiles')
legion.dismiss()
assert.equal(legion.active,false)
assert.equal(legion.count,0)

// 8. Open-City Civilian Tony Stark & Mark 42 Prehensile Remote Suit-Up (Shift + X)
let prehensileCompleted=false
const prehensile=createPrehensileSuit(new Scene(),{
  suits,finishes,
  statue:i=>bay.statue(i),
  hero,
  land:{ground:()=>0},
  trace:()=>null,
  onComplete:()=>{prehensileCompleted=true}
})
const tonyPos=new Vector3(12,0,12),tonyVel=new Vector3()
assert.equal(prehensile.stepOut({suit:27,pos:tonyPos,vel:tonyVel,yaw:0}),true)
assert.equal(prehensile.active,true)
// Walk forward as civilian Tony in the open city, then summon Mark 42 prehensile pieces
const walkPressed=(...codes)=>codes.includes('KeyW')||codes.includes('ShiftLeft')
const idlePressed=()=>false
for(let f=0;f<10;f++)prehensile.update({dt:1/30,time:f/30,pos:tonyPos,vel:tonyVel,yaw:0,pitch:0,pressed:walkPressed})
assert(prehensile.stats().walkPhase>0,'open-city Tony Stark should animate walking in the city')
const geometryDispose=BufferGeometry.prototype.dispose,materialDispose=Material.prototype.dispose
let prehensileGeometryDisposals=0,prehensileMaterialDisposals=0
BufferGeometry.prototype.dispose=function(){prehensileGeometryDisposals++;return geometryDispose.call(this)}
Material.prototype.dispose=function(){prehensileMaterialDisposals++;return materialDispose.call(this)}
try{
  assert.equal(prehensile.callArmor(tonyPos,0),true)
  assert.equal(prehensile.calling,true)
  for(let f=0;f<50;f++)prehensile.update({dt:1/30,time:1+f/30,pos:tonyPos,vel:tonyVel,yaw:0,pitch:0,pressed:idlePressed})
}finally{
  BufferGeometry.prototype.dispose=geometryDispose
  Material.prototype.dispose=materialDispose
}
assert.equal(prehensileCompleted,true,'all 8 prehensile armor pieces should fly onto Tony and complete assembly')
assert.equal(prehensile.active,false)
assert(prehensileGeometryDisposals>0&&prehensileMaterialDisposals>0,'completed prehensile suit-up should release temporary GPU geometry and materials')

// Sprint collision sweeps must cover the entire movement step after a long frame.
let wallSweep=0
const wallScene=new Scene(),wallPos=new Vector3(0,0,0),wallVel=new Vector3()
const wallSuit=createPrehensileSuit(wallScene,{suits,finishes,hero,land:{ground:()=>0},trace:(o,d,distance)=>{
  if(d.y<-.9)return null
  wallSweep=distance
  return distance>1.3?{point:o.clone().addScaledVector(d,1.1),distance:1.1,normal:new Vector3(0,0,1)}:null
}})
wallSuit.stepOut({suit:0,pos:wallPos,vel:wallVel,yaw:0})
wallSuit.update({dt:.2,time:0,pos:wallPos,vel:wallVel,yaw:0,pitch:0,pressed:code=>code==='KeyW'||code==='ShiftLeft'})
assert(wallSweep>1.3,'civilian sprint collision sweep should cover long-frame displacement')
assert(wallPos.z>=-1.1&&wallPos.z<-1.0,'civilian Tony should stop right before the wall at z=-1.1 instead of tunneling through on a long frame')
wallSuit.reset()

// 9. High-Altitude Icing, Supersonic Mach Cone & Unibeam Overdrive (Hold 1)
let stalledFlight=false,unibeamHits=0
const atmo=createAtmosphereAndUnibeam(new Scene(),{
  hero,
  trace:(o,d)=>({point:o.clone().addScaledVector(d,30),normal:new Vector3(0,0,1)}),
  damageArea:()=>{unibeamHits++}
})
assert.equal(atmo.isIceResistant(suits[0],0),false,'standard alloy suit should suffer high-altitude icing above 250 m')
assert.equal(atmo.isIceResistant(suits[31],31),true,'Starboost space armor should resist high-altitude icing')
assert.equal(atmo.isIceResistant(suits[35],35),true,'Marvel Rivals Chronovium armor should resist high-altitude icing')
assert.equal(atmo.isIceResistant(suits[36],36),true,'Mark 86 Endgame armor should resist high-altitude icing')
for(let f=0;f<40;f++){
  atmo.update({
    dt:.25,time:f*.25,kit:suits[0],suit:0,
    pos:new Vector3(0,380,0),vel:new Vector3(0,0,-65),flying:true,heading:new Vector3(0,0,-1),
    holdingKey1:false,power:1,drainPower:()=>true,cutFlight:()=>{stalledFlight=true}
  })
}
assert.equal(stalledFlight,true,'sustained flight above 250 m in standard alloy armor should trigger an icing stall')
assert.equal(atmo.supersonic,true,'flying faster than 52 m/s should trigger the 3D supersonic Mach vapor cone')
// Holding [1] (>0.22s) channels Unibeam Overdrive laser and rapidly thaws icing
for(let f=0;f<15;f++){
  atmo.update({
    dt:.05,time:12+f*.05,kit:suits[0],suit:0,
    pos:new Vector3(0,120,0),vel:new Vector3(0,0,-10),flying:true,heading:new Vector3(0,0,-1),
    holdingKey1:true,power:1,drainPower:()=>true,cutFlight(){}
  })
}
assert.equal(atmo.unibeamOverdrive,true,'holding Digit1 should channel continuous Unibeam Overdrive')
assert(unibeamHits>0,'Unibeam Overdrive should sweep continuous thermal beam damage')
atmo.reset()

// 10. Multi-Phase Armored Boss Encounters (7-boss rogues gallery)
assert.equal(BOSS_ROSTER.length,7)
let defeatedBoss=''
const bosses=createBossSystem(new Scene(),{
  land:{ground:()=>0},
  onDefeat:title=>{defeatedBoss=title}
})
for(const b of BOSS_ROSTER){
  bosses.spawn(b.id,new Vector3(0,0,0),0)
  assert.equal(bosses.active,true)
  assert.equal(bosses.stats().id,b.id)
}
// Spawn Crimson Dynamo: verify raycast hit, Phase II overdrive + 220 EM barrier, and defeat
bosses.spawn('crimson_dynamo',new Vector3(0,0,0),0)
const bPos=new Vector3(...bosses.stats().pos)
const rayOrigin=new Vector3(bPos.x,bPos.y+2,bPos.z+12)
const rayDir=new Vector3(0,0,-1)
assert(bosses.ray(rayOrigin,rayDir,30,0),'boss raycast capsule should register weapon hits')
bosses.hurtBoss(520)
assert.equal(bosses.stats().phase,2,'dropping Crimson Dynamo below 50% HP should trigger Phase II Overdrive')
assert(bosses.stats().barrierHp>0,'Crimson Dynamo Phase II should deploy his electromagnetic barrier')
bosses.hurtBoss(900)
assert.equal(bosses.active,false)
assert.equal(defeatedBoss,'CRIMSON DYNAMO')
bosses.spawn('iron_monger',new Vector3(0,0,0),0)
let bossGeometryDisposals=0,bossMaterialDisposals=0
BufferGeometry.prototype.dispose=function(){bossGeometryDisposals++;return geometryDispose.call(this)}
Material.prototype.dispose=function(){bossMaterialDisposals++;return materialDispose.call(this)}
try{bosses.clear()}finally{
  BufferGeometry.prototype.dispose=geometryDispose
  Material.prototype.dispose=materialDispose
}
assert(bossGeometryDisposals>0&&bossMaterialDisposals>0,'clearing or replacing a boss should release its temporary GPU resources')

// 11. J.A.R.V.I.S. / F.R.I.D.A.Y. Voice Callouts & Dynamic City Emergency Mission Alerts
let triggeredAlert=null
const voiceSys=createJarvisVoice(new Scene(),{
  land:{ground:()=>0},
  onTriggerAlertEncounter:a=>{triggeredAlert=a}
})
const dispatched=voiceSys.dispatchAlert(new Vector3(0,20,0),suits[36])
assert(dispatched&&voiceSys.waypointTarget(),'dispatchAlert should spawn a 3D emergency beacon & HUD waypoint')
voiceSys.update({dt:.1,time:1,kit:suits[36],pos:dispatched.pos.clone(),hp:25,freeRoam:true})
assert(triggeredAlert&&triggeredAlert.bossId,'flying into the emergency alert beacon should trigger the encounter')
triggeredAlert=null
const staleAlert=voiceSys.dispatchAlert(new Vector3(0,20,0),suits[36])
voiceSys.update({dt:.1,time:2,kit:suits[36],pos:staleAlert.pos.clone(),hp:100,freeRoam:false})
assert.equal(voiceSys.activeAlert,null,'leaving free roam should cancel an outstanding emergency beacon')
assert.equal(triggeredAlert,null,'a cancelled beacon must not launch a boss into another mode')

// 12. Sound profiles (37 suits), F3 third-person HUD wiring, no setStealthVisual freeze, and ZERO = or - bindings
const mainSrc=await readFile(new URL('../src/main.js',import.meta.url),'utf8')
assert(!mainSrc.includes('setStealthVisual'),'main.js must not recompile materials at runtime via setStealthVisual')
assert.match(mainSrc,/k==='F3'[\s\S]*?visor\.toggleThird\(kit\)/,'F3 should toggle the third-person F.R.I.D.A.Y./J.A.R.V.I.S. tactical HUD')

const soundSrc=await readFile(new URL('../src/sound.js',import.meta.url),'utf8')
assert.match(soundSrc,/voice\(1\.24,\s*'arc',\s*20.*Model 51/,'sound.js should define the 37th Model 51 voice synthesizer profile')
const srcFiles=(await readdir(new URL('../src/',import.meta.url))).filter(f=>f.endsWith('.js'))
for(const f of srcFiles){
  const code=await readFile(new URL('../src/'+f,import.meta.url),'utf8')
  if(f==='keybinds.js'){
    assert.doesNotMatch(code,/defaultCode:\s*['"](?:Equal|Minus|NumpadSubtract|NumpadAdd)['"]/,'keybinds.js must not default to = or - keys')
    continue
  }
  assert.doesNotMatch(code,/['"](?:Equal|Minus|NumpadSubtract|NumpadAdd)['"]/,`${f} must not bind = or - keys (laptop-friendly constraint)`)
}

console.log('STARK EXPANSION + MARVEL RIVALS + BOSSES OK',{suits:suits.length,checkedFiles:srcFiles.length})

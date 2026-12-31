import {CEILING} from './altitude36.js'
import {touch33} from './touch33.js'
import {carrier33} from './carrier33.js'
import {deck33} from './deck33.js'
import {invasion33} from './invasion33.js'
import {gamepad32} from './gamepad32.js'
import {makeOptions,readOptions,computeBenchmarkStats} from './settings32.js'
import {createAdvancedCombatFlight} from './combat-advanced.js'
import {createHeavyUnitsSystem} from './heavy-units.js'
import {ensureCharacterPackLoaded} from './aegis-character-pack.js'
import {createWorldLandmarks2} from './world-landmarks2.js'
import {createDamageControlSystem} from './damage-control.js'
import {createWorkshopNpcs} from './workshop-npcs.js'
import {createAdaptiveMusic} from './adaptive-music.js'
import {mountMenuGroups} from './menu-groups.js'
import {arcs} from './arc31.js'
import {guidedMissiles} from './missiles.js'
import {ballisticRounds} from './ballistics.js'
import {flightShakeLoad,computeRivalsIronManCamera} from './flight-camera.js'
import {resolveMouseCombatIntent,resolveModel51PrimaryWeaponMode,SHORT_MELEE_DASH_MAX_RANGE} from './avengers-combat.js'
import {MAX_FLIGHT_SPEED,THRUSTER_MAX_FLIGHT_SPEED,BOOST_LOCKOUT_SECONDS,getEffectiveMaxFlightSpeed,classifyFlightState,computeAeroFlapAngles,computeBoostTurnDrag,computeFlightCameraModifiers,computeFlightPathYaw,computeFlightTurnAssist,computeWallGraze,detectCorkscrewCombo,shouldUseManualAirbrake,stepAutoAirbrake,stepBoostEnergy,stepFlightVelocity} from './flight-feel.js'
import {makeF1Circuit} from './f1-circuit.js'
import {createPowerRouter} from './power-routing.js'
import {mountSuitForge} from './suit-forge.js'
import {mountStarkArcade} from './penthouse-minigames.js'
import {mountStarkChess} from './chess-ui.js'
import {ARMOR_LIMB_ZONES,LIMB_TORN_THRESHOLD,isNanotechArmor,createLimbIntegrityState,isLimbTorn,applyLimbDamage,canFlyWithLimbs,canUseSkillWithLimbs,transferNanoMass,stepFieldRepair,restoreAllLimbs} from './combat-physics.js'
import {createCastAndWingman} from './cast-comms.js'
import {WORLD_LANDMARKS,biomeAt,createWorldExpansion,worldExpansionGroundAt} from './world-expansion.js'
import {createVeronicaSystem} from './veronica.js'
import {createGrappleWeapons} from './grapple-weapons.js'
import {makeArena} from './arena.js'
import {works} from './hydro30.js'
import {mountExpand,mountView} from './sl/controls.js'
import {makeManual} from './manual.js'
import * as T from 'three'
import {createHero} from './hero.js'
import {evaluateLaunchPadState,runway as deck,runwayIntact} from './runway.js'
import {createBuildings} from './buildings.js'
import {harbor} from './harbor.js'
import {createCity} from './city.js'
import {createTimesSquare} from './times-square.js'
import {makeView} from './view.js'
import {makeCourse} from './course.js'
import {effects} from './effects.js'
import {equipment} from './modules22.js'
import {audio} from './sound.js'
import {terrain} from './terrain.js'
import {makePier} from './pier25.js'
import {makeRain} from './street.js'
import {aftermath} from './aftermath.js'

import {createStats} from './stats.js'
import {flightMoves} from './stunts.js'
import {maneuvers} from './aero.js'
import {assemblyDuration,latches} from './assembly.js'
import {isNanotechSuitUp,NANOTECH_DURATION,NANOTECH_TICKS} from './nanotech-suitup.js'
import {prepare19} from './assets19.js'
import {hangar} from './hangar.js'
import {createCrowd} from './pedestrians.js'
const V=T.Vector3,clamp=T.MathUtils.clamp,by=id=>document.getElementById(id)
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-dt*k))
const up=new V(0,1,0),down=new V(0,-1,0)
const canvas=by('game')
import {suits,finishes} from './suits.js'
import {createLockGuard,shouldSuppressAuxClick} from './input-guard.js'
import {createRecordsTracker,formatLapDelta} from './records.js'
import {shouldBlockDirectEnterSkill,shouldBlockDirectSkillKey,shouldBlockRivalsOverdriveKey,shouldUseMissilePaintOnF} from './skill-bindings.js'
import {pickLockTarget,SKILL_TARGET_LOCK_RANGE} from './target-lock.js'
import {pilotActions} from './pilot-actions.js'
import {createHall} from './hall.js'
import {createGantry} from './gantry.js'
import {createGarageSuitUp} from './garage-suitup.js'
import {STARK_GARAGE_GANTRY_POS} from './stark-garage.js'
import {createJarvisVisor} from './jarvis-visor.js'
import {createRivalsSystem} from './rivals.js'
import {createModel51System,cycleModel51Skin,getModel51Mode,getModel51Skin,getModel51SkinForMode,readModel51Skin,saveModel51Skin} from './model51.js'
import {createPrehensileSuit} from './prehensile.js'
import {createAtmosphereAndUnibeam} from './atmosphere.js'
import {createChargedBeamState,resetChargedBeamState,stepChargedBeam,CHARGED_BEAM_CHARGE_DURATION,CHARGED_BEAM_HOLD_THRESHOLD,CHARGED_BEAM_SHOT_DURATION} from './charged-beam.js'
import {createChargedBeamFx} from './charged-beam-fx.js'
import {createWristLaserState,resetWristLaserState,triggerWristLaser,stepWristLaser,createWristLaserFx,WRIST_LASER_RANGE} from './wrist-laser.js'
import {createBossSystem} from './bosses.js'
import {createJarvisVoice} from './jarvis-voice.js'
import {createProgression} from './progression.js'
import {createDynamicEvents} from './dynamic-events.js'
import {createSuitSignatures} from './suit-signatures.js'
import {createKeybindManager} from './keybinds.js'
import {createRadialWheel} from './radial-wheel.js'
import {createPhotoMode} from './photo-mode.js'
import {buildSkillList,createSkillWheel} from './skill-wheel.js'
import {createSceneOptimizer} from './engine-opt.js'
import {createAtmosphereClouds} from './atmosphere-clouds.js'
import {createCameraFeelController} from './camera-feel.js'
import {createCityLandmarks} from './city-landmarks.js'
import {createWaterBoats,createWaterWakeSystem} from './living-city.js'
async function launch(){
 const model=readOptions()
 const [view]=await Promise.all([makeView(canvas,model.video),prepare19()])
 const {scene,camera}=view
 const beforeCity=new Set(scene.children)
 let activeMap='city'
 let garageHidden=false
 const cityObjects=[]
 const city=createCity(scene),blocks=createBuildings(scene,city.lots),timesSquare=createTimesSquare(scene,{lots:city.lots,towers:blocks.towers}),hero=createHero(scene)
 scene.userData.heroRoot=hero.root
 const atmosphereClouds=createAtmosphereClouds(scene)
 const cameraFeel=createCameraFeelController()
 const cityLandmarks=createCityLandmarks(scene,{lots:city.lots,towers:blocks.towers})
 const livingTraffic=null
 const waterBoats=createWaterBoats(scene)
 const waterWake=createWaterWakeSystem(scene)
 atmosphereClouds.setEnabled(model.video.cloudRibbons!==false)
 cameraFeel.setRadialEnabled(model.video.radialBlur!==false)
 scene.userData.onBuildingDamage=(tower,pt,r,collapsed)=>{
   if(activeMap!=='city')return
   if(collapsed){
     timesSquare?.breakForBuilding?.(tower.id,{fx,sound})
     cityLandmarks?.hideForTower?.(tower.id)
   }else{
     timesSquare?.syncWithBuildings?.([tower],{fx,sound})
   }
 }
 scene.userData.onBuildingsReset=()=>{
   timesSquare?.reset?.()
   cityLandmarks?.reset?.()
 }
 view.weather.city(city,blocks)
 const port=harbor(scene)
 const works30=works(scene)
 const land=terrain(scene,city)
 scene.userData.ground=land.ground
 scene.userData.walks=city.walks
 // Build the ride meshes while road textures decode. Crossing the northern
 // district boundary during boost should only switch visibility.
 const rain=makeRain(scene,city)
 const pier=makePier(scene)
 view.primePark(pier)
 scene.userData.rain=await rain
 pier.paint(city)
 const beforeFx=new Set(scene.children)
 const fx=effects(scene,hero)
 const fxObjects=new Set(scene.children.filter(o=>!beforeFx.has(o)))
 const sound=audio(),course=makeCourse(scene),f1=makeF1Circuit(scene)
 let worldExp=null
 const baseGround=land.ground,baseIsWater=baseGround.isWater
 const f1Ground=(x,z)=>{
   const w=worldExp
     ?worldExp.groundAt(x,z,typeof pos!=='undefined'?pos.y:0,activeMap)
     :worldExpansionGroundAt(x,z,typeof pos!=='undefined'?pos.y:0,activeMap)
   if(w!==null)return w
   if(activeMap!=='city')return 1.2
   const tsG=timesSquare.groundAt(x,z,typeof pos!=='undefined'?pos.y:0)
   if(tsG!==null)return tsG
   const h=f1.groundAt(x,z)
   return h!==null?h:baseGround(x,z)
 }
 f1Ground.isWater=(x,z)=>{
   if(activeMap!=='city')return false
   const w=worldExp
     ?worldExp.groundAt(x,z,typeof pos!=='undefined'?pos.y:0,activeMap)
     :worldExpansionGroundAt(x,z,typeof pos!=='undefined'?pos.y:0,activeMap)
   return w===null&&timesSquare.groundAt(x,z,0)===null&&f1.groundAt(x,z)===null&&baseIsWater(x,z)
 }
 Object.defineProperty(f1Ground,'revision',{get:()=>baseGround.revision,set:v=>{baseGround.revision=v}})
 land.ground=f1Ground
 scene.userData.ground=f1Ground
 sound.prepare()
 ensureCharacterPackLoaded()
 // Start the audio graph on a real gesture while the button is still down.
 // Direct keyboard/gamepad actions retain the normal init path.
 by('menu').addEventListener('pointerdown',()=>sound.init(),{once:true,passive:true})
 const debris=aftermath(scene,land,blocks,sound,city)
 const crowd=createCrowd(scene,city),aero=maneuvers(scene,sound),bay=hangar(scene,hero,suits)
 for(const o of scene.children){
   if(!beforeCity.has(o)&&!fxObjects.has(o)&&o!==hero.root)cityObjects.push(o)
 }
 function alarm(p,r){pier.alarm(p,r);return crowd.alarm(p,r)}
 scene.userData.alarm=alarm
 let lighting=null
 function setLighting(value){
   lighting=value===true?'sunset':value===false?'day':value
   const phase=lighting==='night'?'night':lighting==='sunset'?'sunset':lighting==='day'?'day':(launchAssist?'sunset':'day')
   view.setLightPhase(phase)
   const label=lighting==null?'Auto':phase==='night'?'Night':phase==='sunset'?'Sunset':'Day'
   const ui=by('lightMode')
   if(ui){
     ui.querySelector('span').textContent=label
     ui.setAttribute('aria-label','City light · '+label)
     ui.title='City light [N] · '+label+' · Auto selects sunset at the launch deck'
     ui.classList.toggle('evening',phase==='sunset'&&lighting!=null)
     ui.classList.toggle('night',phase==='night'&&lighting!=null)
   }
   if(mode==='play')notify(phase==='night'?'Nighttime':phase==='sunset'?'Sunset':'Daylight',1.14)
   if(mode==='pause')view.render(time,pos,0,0,vel)
 }
 function cycleLighting(){
   const next=lighting==null?'day':lighting==='day'?'sunset':lighting==='sunset'?'night':null
   setLighting(next)
 }
 function nextPlayLighting(){
   const cur=view.night?'night':view.dusk?'sunset':'day'
   setLighting(cur==='day'?'sunset':cur==='sunset'?'night':'day')
 }
 let suitTime=-1,latchIndex=0
 function suitUp(){
   if(mode!=='home'||bay.isOverview)return
   sound.init()
   suitTime=0;latchIndex=0
 }
 function lockSuit(){
   suitTime=-1;hero.assembly.close();hero.nanotechSuitUp?.close()
 }
 let zoom=0,zoomTarget=0,displayYaw=2.76,grab=null,poseFlash=0
 const stepping=DEBUG&&location.hash==='#capture'
 const keys=new Set(),pressed=(...k)=>k.some(c=>keys.has(c))
 const home=new V(0,78,324),pos=home.clone(),vel=new V()
 let mode='home',time=0,suit=0,yaw=0,pitch=-.066,turn=0,bank=0,flying=true,landed=false
 let lmb=false,rmb=false,boost=0,aim=0,fire=0,shotDelay=0,hand=0,shockCD=0,power=1,lockedOut=false,boostCooldown=0
 let shake=0,glare=0,notice=0,hints=0,kit=suits[0],ramDelay=0,hitCount=0
 let since=0,frameCount=0,scale=1,shakeTime=0,lastfps=60,slowStreak=0,scaleCooldown=0
 let flightShake=0,cameraSpeed=0,cameraAccel=0
 let wingCarry=false
 let deckLoad=0,launchAssist=false,tracking=0,opening=0,launchChase=0,launchAge=5
 const launchTip='Hold W + Shift   /   Lean and launch',jumpTip='Take off with Space, then tap U'
 const padLaunch='Left stick ↑ + RB   /   Lean and launch',psLaunch=padLaunch.replace('RB','R1')
 const padJump='Take off with A, then LB + LT',psJump='Take off with ✕, then L1 + L2'
 let touch,carrier,deckFight,invasion,bosses,prehensile,atmosphere,rivals,model51,model51Skin=readModel51Skin(),jarvisVoice,encounterVisible=false
 const hintFor=(keys,ps,xbox)=>touch?.enabled?(keys===launchTip?'Push the stick fully forward to launch':'Tap Lift, then Moves'): document.body.dataset.input==='gamepad'?document.body.dataset.pad==='ps'?ps:xbox:keys
 let practiceStart=false,padOpen=true,nextPadCheck=0
 let brace=0,braceTimer=0,preload=0,lastGust=-20
 let winding=false,queuedShot=false,orbit=0,orbitHold=0,ramTargetCD=0
 let hoverView=0,meleeView=0,backwardFlow=0,turnBrakeAnim=0,camDist=5.3,offset=.8,wasBoost=false,diving=false,ignitionCooldown=0,proxFrame=0
 let glideAge=2,glidePose=0,glideSide=1,glidePrep=0,rollPulse=false,scuff=0,rollView=0
 let landing=0,braking=0,lastSpeed=0,strafe=0,kneel=0,dropView=2,impactAge=2,flare=0,plantView=0
 let rupture=null,ruptureCD=0,stutter=0,sprint=0,gripTravel=0
  // Mark 50 / Bleeding Edge retractable weapon skills.
  let nanoGunTime=0,nanoGunCD=0,nanoGunShot=0,nanoGunPose=0,nanoGunRounds=0
  let nanoRocketTime=0,nanoRocketCD=0,nanoRocketShot=0,nanoRocketPose=0
  let crabTime=0,crabCD=0,crabShot=0,crabPose=0
  let dispTime=0,dispCD=0,dispPose=0,dispFired=false
  // Hulkbuster / Rescue / Stealth / Silver Centurion specialty systems.
  let rescueDroneTime=0,rescueDroneCD=0,rescueDronePose=0,rescueDroneShot=0
  let autoTurretTime=0,autoTurretCD=0,autoTurretPose=0,autoTurretShot=0,turretYaw=0
  let stealthCamoOn=false,stealthCamoPose=0,stealthCD=0,ambushReady=false
  let priorVeronicaSuit=-1,veronicaCD=0,juggernautCD=0,breakerCD=0,barrierCD=0,lastHp=100,digit1Tap=false,ctrlTap=false,ctrlTapAt=0,ctrlChordUsed=false
 const heading=new V(),lateral=new V(),_frameCamAim=new V(),_frameEye=new V(),_aimWorldPoint=new V(),_aimAxis=new V(),_emptyList=Object.freeze([])
 const gear=equipment({scene,hero,pos,vel,eye,camera,trace,heading,notify,fx,sound,
   recharge:inc=>{power=Math.min(1,power+inc)}})
 const externalFight=()=>!!(deckFight?.active||bosses?.active||invasion?.active&&!invasion.won)
 // Active optical camo, Model 51 Stealth Phase / Overdrive barrier, and Marvel Rivals Overdrive bonus shield intercept incoming fire.
 const stealthIntercept=(dir,amt=14)=>{
   if(stealthCamoOn&&Math.random()<.55){notify('Optical camo   /   Evaded',.6);return true}
   if(kit?.model51){
     const rem=model51.absorbDamage(amt)
     if(rem<=0){
       if(model51.bonusHp>0)notify(`Overdrive shield   /   ${Math.ceil(model51.bonusHp)} bonus HP`,.55)
       return true
     }
   }
   if(kit?.rivals&&rivals?.bonusHp>0){
     rivals.absorbDamage(amt)
     notify(`Overdrive shield   /   ${Math.ceil(rivals.bonusHp)} bonus HP`,.55)
     return true
   }
   return gear.intercept(dir)
 }
 // The first strike out of camo deals ambush damage and drops the cloak.
 function consumeAmbush(){
   if(!ambushReady)return 1
   ambushReady=false;stealthCamoOn=false;stealthCD=5.5
   notify('Stealth ambush   /   2.2× damage',1.1)
   return 2.2
 }
 let lockedTargetId=null
 const lockedTargetVec=new V()
 function buildLockCandidates(){
   const out=[]
   if(actions?.incidents?.active){
     const enemies=actions.incidents.stats().enemies||[]
     for(let i=0;i<enemies.length;i++){
       const e=enemies[i]
       out.push({id:`patrol:${e.type||'foe'}:${i}`,label:String(e.type||'HOSTILE').toUpperCase(),pos:{x:e.pos[0],y:e.pos[1]+1.15,z:e.pos[2]},priority:.06})
     }
   }
   if(bosses?.active&&bosses.current){
     const b=bosses.current
     out.push({id:`boss:${b.def.id}`,label:b.def.title.toUpperCase(),pos:{x:b.pos.x,y:b.pos.y+(b.height||2.2)*.56,z:b.pos.z},priority:.18})
   }
   if(dynamicEvents){
     for(const ev of dynamicEvents.listBlips()){
       out.push({id:`event:${ev.id}`,label:String(ev.title||'EVENT').toUpperCase(),pos:{x:ev.x,y:ev.y+3.5,z:ev.z},priority:.04})
     }
   }
   if(invasion?.active){
     for(let i=0;i<invasion.units.length;i++){
       const u=invasion.units[i]
       if(u.hp>0)out.push({id:`inv:${u.kind}:${i}`,label:String(u.kind||'INVADER').toUpperCase(),pos:{x:u.pos.x,y:u.pos.y+1.1,z:u.pos.z},priority:.08})
     }
     for(let i=0;i<invasion.towers.length;i++){
       const t=invasion.towers[i]
       if(t.hp>0)out.push({id:`tower:${i}`,label:t.core?'INVASION CORE':'INVASION SPIRE',pos:{x:t.pos.x,y:t.pos.y+t.height*.5,z:t.pos.z},priority:.05})
     }
   }
   return out
 }
 function getLockedTarget(from,dir,len=SKILL_TARGET_LOCK_RANGE,cone=.05){
   if(!lockedTargetId)return null
   const candidates=buildLockCandidates()
   const match=candidates.find(c=>c.id===lockedTargetId)
   if(!match){lockedTargetId=null;actions?.setFocused?.(false);return null}
   const res=pickLockTarget({origin:from,dir,candidates:[match],lockedId:lockedTargetId,maxRange:Math.min(len,SKILL_TARGET_LOCK_RANGE),minDot:Math.max(-.25,cone)})
   if(!res.target)return null
   return lockedTargetVec.set(res.target.pos.x,res.target.pos.y,res.target.pos.z)
 }
 // Automatic skill target lock up to 50 m for ALL armors (uses explicit Tab lock first,
 // then auto-acquires the best hostile within SKILL_TARGET_LOCK_RANGE).
 function resolveSkillAutoTarget(from,dir,maxRange=SKILL_TARGET_LOCK_RANGE,minDot=0.18){
   const range=Math.min(maxRange,SKILL_TARGET_LOCK_RANGE)
   const explicit=getLockedTarget(from,dir,range,-.25)
   if(explicit)return explicit
   const picked=pickLockTarget({origin:from,dir,candidates:buildLockCandidates(),lockedId:null,maxRange:range,minDot})
   if(!picked.target)return null
   return lockedTargetVec.set(picked.target.pos.x,picked.target.pos.y,picked.target.pos.z)
 }
 const limbState=createLimbIntegrityState()
 let limbHitSeed=0
 const towerLaunch={active:false,t:0,dur:1.38,startZ:0,startY:0}
 const LIMB_LABELS={torso:'TORSO',shoulders:'SHOULDERS',leftArm:'LEFT ARM',rightArm:'RIGHT ARM',legs:'LEGS'}
 const hasDamagedLimb=()=>ARMOR_LIMB_ZONES.some(z=>(limbState.zones[z]??1)<0.99)
 function applyIncomingLimbHit(loss,dir){
   if(!loss||loss<=0||prehensile?.active||veronica?.active)return
   const limbArmorMult=suitForge?.modifiers?.limbArmorMult||1
   const res=applyLimbDamage(limbState,loss,{limbArmorMult,hitSeed:++limbHitSeed})
   if(res.newlyTorn.length){
     if(res.newlyTorn.includes('legs')&&flying){
       if(isNanotechArmor(kit)){
         const xfer=transferNanoMass('legs',limbState)
         if(xfer.ok){
           hero.triggerNanoTransfer?.(xfer.donor,'legs',.7)
           fx.flash(eye(),kit?.color||0x68e8ff,0.72,.09)
           notify(`NANOTECH REDISTRIBUTION   /   ${LIMB_LABELS[xfer.donor]} → LEGS flight restored`,1.7)
         }else{
           flying=false;diving=false
           notify('NANITE MASS DEPLETED   /   Leg thrusters offline',1.9)
         }
       }else{
         flying=false;diving=false;vel.y=Math.min(vel.y,2)
         notify('LEG ARMOR TORN   /   Flight disabled · Hold [R] Repair, swap suit, or visit Tower',2.5)
       }
     }else{
       notify(`ARMOR TEAR   /   ${res.newlyTorn.map(z=>LIMB_LABELS[z]||z).join(' + ')} TORN!`,1.9)
     }
   }
 }
 function ensureFlightLimbAvailable(){
   if(canFlyWithLimbs(limbState))return true
   if(isNanotechArmor(kit)){
     const xfer=transferNanoMass('legs',limbState)
     if(xfer.ok){
       hero.triggerNanoTransfer?.(xfer.donor,'legs',.7)
       fx.flash(eye(),kit?.color||0x68e8ff,0.68,.09)
       notify(`NANOTECH TRANSFER   /   ${LIMB_LABELS[xfer.donor]} → LEGS thrusters rebuilt`,1.5)
       return true
     }
     notify('NANITE MASS LOW   /   Wait for nanotech self-repair',1.5)
     return false
   }
   notify('LEG ARMOR TORN   /   Flight disabled · Hold [R] Field Repair, swap suit, or visit Stark Tower',2.2)
   return false
 }
 function ensureSkillLimbAvailable(skillId){
   const chk=canUseSkillWithLimbs(skillId,limbState)
   if(chk.ok)return true
   const zone=chk.requiredLimb
   if(isNanotechArmor(kit)){
     const xfer=transferNanoMass(zone,limbState)
     if(xfer.ok){
       hero.triggerNanoTransfer?.(xfer.donor,zone,.7)
       fx.flash(eye(),kit?.color||0x68e8ff,0.65,.08)
       notify(`NANOTECH TRANSFER   /   ${LIMB_LABELS[xfer.donor]} → ${LIMB_LABELS[zone]} rebuilt`,1.45)
       return true
     }
     notify(`${LIMB_LABELS[zone]} TORN   /   Waiting for nanotech mass regen`,1.5)
     return false
   }
   notify(`${LIMB_LABELS[zone]} TORN   /   Weapon offline · Hold [R] Field Repair, swap suit, or visit Tower`,2.1)
   return false
 }
 const actions=pilotActions({externalFight,externalRay:(...args)=>bosses?.ray(...args)??deckFight?.ray(...args),consumeAmbush,
  externalTarget:(...args)=>bosses?.target(...args)??invasion?.target(...args),getLockedTarget,
  onJetDashTakeoff:()=>{if(!ensureFlightLimbAvailable())return;flying=true;landed=false;diving=false;boostLift=.16},
  onDamageTaken:(loss,dir)=>applyIncomingLimbHit(loss,dir),
  damageBoss:(pt,r,amt)=>bosses?.active?bosses.damage(pt,r,amt):0,
  scene,camera,fx,land,trace,sound,notify,alarm:scene.userData.alarm,interceptHit:stealthIntercept,
  city,hero,pos,vel,heading,lateral,eye,pressed,breakAt,debris,
  rebound:()=>flying&&!diving&&aero.spring(pos,vel,direction(yaw,0),true),
   kick:(amount,light,hold=0)=>{shake=Math.max(shake,amount);glare=Math.max(glare,light);stutter=Math.max(stutter,hold)},
  onArmorBreak:()=>{
    if(!prehensile||prehensile.active||pier.riding||f1.driving)return false
    resetSpecialty(false)
    if(veronica?.active||veronica?.dropping)veronica.reset()
    visorOff();lmb=rmb=winding=queuedShot=lmbTapPending=tapRepulsorPulse=false
    resetWristLaserState(wristLaserState,true);wristLaserFx?.reset()
    gear.clear();clearKeys()
    pitch=clamp(pitch,-.5,.45)
    heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
    prehensile.stepOut({
      suit,pos,vel,yaw,broken:true,
      onStepOut:()=>{flying=false;landed=pos.y<=land.ground(pos.x,pos.z)+.15;diving=false}
    })
    shake=Math.max(shake,.36);glare=Math.max(glare,.92)
    return true
  },
  knocked:()=>{
    by('retry').firstElementChild.textContent=invasion.active?'Retry invasion':bosses?.active?'Retry boss':arena.active?'Retry combat sim':actions.incidents.active?'Retry patrol':'Retry encounter'
    resetSpecialty(false);prehensile?.reset();veronica?.reset()
    document.body.classList.add('knocked');gear.clear();clearKeys()
    flying=false;landed=true;diving=false;vel.setScalar(0)
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }})
 const stats=createStats({pos,vel,city,actions,blocks,enabled:!stepping,click:()=>sound.click()})
 const acro=flightMoves(sound)
 let boostLift=0,flightAngle=0,roofTone=0,lastMouseX=null,lastMouseY=null,mouseEdgeX=0,mouseEdgeY=0
 let diveEnergy=0,ignitionKick=0,proximityRush=0,ultronGlitchTimer=0,multiSalvoCD=0,airLungeCD=0,lastAirbraking=false
 let autoAirbrake={wasSpeeding:false,autoAirbraking:false,reachedZero:false}
 const corkscrewTap={lastTapKey:'',lastTapTime:-1e6}
 let powerRouter,suitForge,castWingman,veronica,grapple
 let advancedCombat,heavyUnits,landmarks2,damageControl,workshopNpcs,adaptiveMusic,menuGroups
 let f1QualifyingStarted=false
 let chargedBeamFx=null,chargedBeamTick=0,chargedBeamWeaponsBurst=false
 let lmbTapPending=false,tapRepulsorPulse=false
 const chargedBeamState=createChargedBeamState()
 const chargedBeamOrigin=new V(),chargedBeamEnd=new V(),chargedBeamDir=new V()
 let wristLaserFx=null
 const wristLaserState=createWristLaserState()
 const wlOrigin=new V(),wlEnd=new V(),wlDir=new V(),wlCamAim=new V()
 let benchmarkActive=false,benchmarkTimer=0,benchmarkFrames=[],benchmarkCb=null
 function overview(on){
   if(mode!=='home')return
   if(on){
     lockSuit()
     displayYaw=2.92
   }
   if(on&&zoomTarget)inspect()
   document.body.classList.toggle('overview',on);bay.overview(on)
   gallery.setView(on?'list':'grid')
   by('gallery').title=on?'Back to menu [G]':'Hangar [G]'
   document.querySelector('.picker').setAttribute('aria-label',on?'Select armor':'Equipped armor')
   // G can follow a pause-menu click before the browser blurs its hidden
   // button. Keep Enter on the visible hangar controls in that same frame.
   if(on)by('gallery').focus({preventScroll:true})
   else if(document.activeElement?.matches('#next,#prev,#gallery'))document.activeElement.blur()
 }
 const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{driveLight:{value:new T.Color()},ports:{value:new T.Vector4()}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 v;

     uniform vec3 driveLight;
     uniform vec4 ports;
     float pool(vec2 p){
       float a=dot(p,p);
       return exp(-34.*a)+.62*exp(-154.*a);
     }
     void main(){
       vec2 p=v-.5;
       float rim=1.-smoothstep(.14,.5,length(p));
       float beam=pool(p-ports.xy)+pool(p-ports.zw);
       vec3 wash=driveLight*beam;
       float light=clamp(dot(wash,vec3(.3,.55,.15)),0.,1.);
       gl_FragColor=vec4(vec3(.005,.01,.025)+wash,rim*light*.72);
     }`
 }))
 scene.add(shade);shade.rotation.x=-Math.PI*.5
 function contact(){
   const hit=trace(pos.clone().addScaledVector(up,.17),down,7.1,0,true)
   shade.visible=!!hit
   if(!hit)return
   shade.position.copy(hit.point).addScaledVector(hit.normal,.032)
   const d=Math.max(0,hit.distance-.17)
   // Project both ports onto the already traced contact surface. This
   // reacts to the actual boot spacing under preload and near the street.
   const fade=1-T.MathUtils.smoothstep(d,.32,4.6)
   const start=opening>0?T.MathUtils.smoothstep(opening,.72,.95):0
   const power=fade*(flying?.56+1.24*start:Math.min(.95,preload*8+.082*tracking*sprint*T.MathUtils.smoothstep(deck.spawnZ-pos.z,12,23)))
   const glow=shade.material.uniforms.driveLight.value,ports=shade.material.uniforms.ports.value
   shade.scale.set(1.37+d*.51+power*.77,1.14+d*.49+power*.86,1)
   shade.quaternion.setFromUnitVectors(new V(0,0,1),hit.normal)
   glow.setRGB(0,0,0)
   if(power>.001){
     glow.setHex(suit===0&&flying&&boost<.4&&opening<.8?0xffab45:kit.color)
     if(!suit)glow.lerp(new T.Color(0x20edff),Math.max(start,Math.min(1,preload*9)))
     glow.multiplyScalar(power)
     shade.updateWorldMatrix(true,false)
     for(let i=0;i<2;i++){
       const point=shade.worldToLocal(hero.feet[i].getWorldPosition(new V()))
       ports.setComponent(i*2,point.x);ports.setComponent(i*2+1,point.y)
     }
   }
   shade.visible=power>.001
 }
 const direction=(a,b)=>new V(-Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))
 function eye(){return pos.clone().addScaledVector(up,1.03)}
 function notify(text,seconds=2){by('status').textContent=text;notice=seconds}
 function resetSpecialty(cooldowns=true){
   nanoGunTime=nanoGunShot=nanoGunPose=nanoGunRounds=0
   nanoRocketTime=nanoRocketShot=nanoRocketPose=0
   crabTime=crabShot=crabPose=0
   dispTime=dispPose=0;dispFired=false
   rescueDroneTime=rescueDronePose=rescueDroneShot=0
   autoTurretTime=autoTurretPose=autoTurretShot=turretYaw=0
   stealthCamoPose=0;stealthCamoOn=ambushReady=false
   resetWristLaserState(wristLaserState,cooldowns);wristLaserFx?.reset()
   if(cooldowns){
     nanoGunCD=nanoRocketCD=crabCD=dispCD=rescueDroneCD=autoTurretCD=stealthCD=0
     veronicaCD=juggernautCD=breakerCD=barrierCD=0
   }
   rivals?.reset();model51?.reset();atmosphere?.deIce(1)
 }
 function applyModel51Skin(skinId,announce=false){
   model51Skin=saveModel51Skin(skinId)
   hero.setModel51Skin?.(model51Skin)
   const bar=by('m51SkinBar')
   if(bar){
     for(const b of bar.querySelectorAll('[data-m51-skin]')){
       b.setAttribute('aria-pressed',String(b.dataset.m51Skin===model51Skin))
     }
   }
   if(suit===35){
     const chosen=suits[35]
     fx.tint(chosen.color,chosen)
     if(announce)notify(`MODEL 51 SKIN   /   ${getModel51Skin(model51Skin).name}`,1.25)
   }
   return model51Skin
 }
 by('m51SkinBar')?.addEventListener('click',e=>{
   const btn=e.target.closest('[data-m51-skin]')
   if(!btn)return
   e.stopPropagation()
   sound.init();sound.click();poseFlash=1
   applyModel51Skin(btn.dataset.m51Skin,false)
 })
 // live=true swaps armor in the field (Stark Gantry, Veronica drop, Hall
 // of Armor) without returning to the hangar or resetting the city.
 function setSuit(n,init=false,live=false){
   if(mode!=='home'&&!live)return
   if(mode==='home')lockSuit()
   if(!init){sound.init();sound.click();poseFlash=1}
   suit=(n+suits.length)%suits.length;kit=suits[suit]
   restoreAllLimbs(limbState)
   resetSpecialty(mode!=='play')
   missiles.clear();rounds.clear()
   hero.setModel51Skin?.(model51Skin)
   hero.setSuit(suit);bay.select(suit);fx.tint(suit?kit.color:null,kit);sound.suit(suit)
   const m51SkinBar=by('m51SkinBar')
   if(m51SkinBar){
     m51SkinBar.hidden=!kit?.model51
     for(const b of m51SkinBar.querySelectorAll('[data-m51-skin]')){
       b.setAttribute('aria-pressed',String(b.dataset.m51Skin===model51Skin))
     }
   }
   if(mode==='play'&&hero.root.parent!==scene)scene.add(hero.root)
   if(by('boostStat')){
     by('boostStat').textContent=Math.round(kit.boost*3.6)
     by('forceStat').textContent=kit.damage.toFixed(2)
     by('timeStat').textContent=(1/kit.charge).toFixed(1)
   }
   by('suitName').textContent=by('suitHud').textContent=kit.title.toUpperCase()
   by('suitLabel').textContent=String(suit+1).padStart(2,'0')+' / '+suits.length
   by('spec').textContent=kit.spec
   const detail=by('driveInfo')
   if(detail){
     detail.hidden=!kit.tip
     detail.querySelector('dt').textContent=kit.spec
     detail.querySelector('dd').textContent=kit.tip||''
   }
   if(kit?.model51&&mode==='play')applyModel51Skin(getModel51SkinForMode(model51?.mode||'assault'),false)
   if((kit?.rivalsEndgameModel||kit?.model51)&&!veronica?.active)skillWheel?.hide?.()
 }
 function trace(o,d,max,r=0,terrain=false,body=false,skipInvasion=false){
   let hit=null
   if(activeMap==='city'){
     hit=blocks.ray(o,d,max,r)
     hit=works30.ray(o,d,hit?.distance??max,r)??hit
     const road=city.ray?.(o,d,hit?.distance??max,r,body)
     if(road&&(!hit||road.distance<hit.distance))hit=road
     const vessel=port.ray(o,d,hit?.distance??max,r)
     if(vessel&&(!hit||vessel.distance<hit.distance))hit=vessel
     const ride=pier.ray(o,d,hit?.distance??max,r)
     if(ride&&(!hit||ride.distance<hit.distance))hit=ride
     if(f1?.ray){
       const fw=f1.ray(o,d,hit?.distance??max,r)
       if(fw&&(!hit||fw.distance<hit.distance))hit=fw
     }
     const span=hit?.distance??max
     if(carrier&&o.y+r+span*Math.max(0,d.y)>=carrier.root.position.y-165)
       hit=carrier.ray(o,d,span,r)??hit
     hit=carrier?.rubbleRay?.(o,d,hit?.distance??max,r)??hit
     if(!skipInvasion&&invasion?.active)hit=invasion.ray(o,d,hit?.distance??max,r,body)??hit
   }
   if(bosses?.active)hit=bosses.ray(o,d,hit?.distance??max,r)??hit
   if(activeMap==='city'){
     hit=timesSquare.ray(o,d,hit?.distance??max,r)??hit
     hit=cityLandmarks.ray(o,d,hit?.distance??max,r)??hit
   }
   if(worldExp)hit=worldExp.ray(o,d,hit?.distance??max,r)??hit
   if(terrain&&d.y<-.0001){
     const end=Math.min(hit?.distance??max,(-10.2+r-o.y)/d.y+.01)
     let start=Math.max(0,(4+r-o.y)/d.y)
     if(start<=end){
       const floorAt=t=>land.ground(o.x+d.x*t,o.z+d.z*t)
       let at=start
       while(at<end&&o.y+d.y*at>floorAt(at)+r+.0001)at=Math.min(end,at+.45)
       if(o.y+d.y*at<=floorAt(at)+r+.0001){
         let lo=Math.max(start,at-.45)
         for(let i=0;i<9;i++){const b=(lo+at)*.5;if(o.y+d.y*b>floorAt(b)+r)lo=b;else at=b}
         hit={distance:at,point:o.clone().addScaledVector(d,at),normal:up.clone(),ground:true}
       }
     }
   }
   return hit
 }
 const projectiles=arcs(scene,actions.aimTrace,(hit,axis,scale)=>{
   const target=hit.point,n=hit.normal??up
   fx.wave(target,7);fx.hit(target,n,1.3);fx.flash(target,0xffac41,1.6,.105)
   const dmgMult=(powerRouter?.spec?.damageMult||1)*(suitForge?.modifiers?.damageMult||1)
   actions.incidents.area(target,6,54*scale*dmgMult,axis,'pulse')
   const bossHit=bosses?.active?bosses.damage(target,6,54*scale*dmgMult):0
   const worldHit=worldExp?worldExp.damage(target,6,54*scale*dmgMult):0
   if(breakAt(target,8.75*scale,axis,false,'',null,bossHit>0||worldHit>0))debris.hit(target,n,1.1)
   sound.impact(false,'salvo')
   shake=Math.max(shake,.062*Math.min(1,45/Math.max(1,pos.distanceTo(target))))
 })
 const nanoAxis=new V(),nanoEnd=new V(),nanoOrigin=new V()
 const foePoint=new V()
 const _mDelta=new V(),_mDir=new V(),_mProbe=new V(),_mSlide=new V(),_mSide=new V()
 const _cBase=new V(),_cVert=new V(),_cDelta=new V(),_cDir=new V(),_cRight=new V(),_cLook=new V()
 const _cQuat=new T.Quaternion()
 // Nearest live patrol / combat sim / boss / Roxxon hostile
 function hostiles(){
   const list=actions.incidents.active?[...(actions.incidents.stats().enemies||[])]:[]
   if(bosses?.active)list.push(...bosses.hostiles())
   if(heavyUnits)list.push(...heavyUnits.getHostiles())
   if(workshopNpcs)list.push(...workshopNpcs.getTargets())
   if(worldExp)list.push(...worldExp.hostiles())
   return list
 }
 function nearestFoe(range){
   let best=null,bestD=range*range
   for(const e of hostiles()){
     const dx=e.pos[0]-pos.x,dy=e.pos[1]-pos.y,dz=e.pos[2]-pos.z,d=dx*dx+dy*dy+dz*dz
     if(d<bestD){bestD=d;best=e}
   }
   if(!best)return null
   foePoint.set(best.pos[0],best.pos[1]+1.1,best.pos[2])
   return foePoint
 }
 function updateSpecialty(dt){
   veronicaCD=Math.max(0,veronicaCD-dt);breakerCD=Math.max(0,breakerCD-dt);barrierCD=Math.max(0,barrierCD-dt)
   juggernautCD=Math.max(0,juggernautCD-dt);stealthCD=Math.max(0,stealthCD-dt)
   rescueDroneCD=Math.max(0,rescueDroneCD-dt);autoTurretCD=Math.max(0,autoTurretCD-dt)
   rescueDroneTime=Math.max(0,rescueDroneTime-dt);autoTurretTime=Math.max(0,autoTurretTime-dt)
   rescueDronePose=damp(rescueDronePose,rescueDroneTime>0?1:0,rescueDroneTime>0?6:4,dt)
   autoTurretPose=damp(autoTurretPose,autoTurretTime>0?1:0,autoTurretTime>0?12:6,dt)
   stealthCamoPose=damp(stealthCamoPose,stealthCamoOn?1:0,stealthCamoOn?5:9,dt)
   // Rescue: six drones orbit, zap the nearest hostile and trickle repairs.
   if(rescueDroneTime>0){
     actions.heal(3.2*dt)
     rescueDroneShot-=dt
     if(rescueDroneShot<=0){
       rescueDroneShot=.42
       const foe=nearestFoe(70)
       if(foe){
         const a=time*2.4
         nanoOrigin.copy(pos).add(new V(Math.cos(a)*1.4,1.9,Math.sin(a)*1.4))
         fx.shot(nanoOrigin,foe,false);fx.flash(foe,0x9fe8ff,.6,.05)
         actions.incidents.area(foe,1.6,11*kit.damage,nanoAxis.copy(foe).sub(nanoOrigin).normalize(),'pulse')
         if(bosses?.active)bosses.damage(foe,2.4,14*kit.damage)
         sound.combat('hit')
       }
     }
   }
   // Silver Centurion: the shoulder gatling swivels onto the nearest threat.
   if(autoTurretTime>0){
     const foe=nearestFoe(160)
     const want=foe?Math.atan2(-(foe.x-pos.x),-(foe.z-pos.z))-yaw:0
     turretYaw+=Math.atan2(Math.sin(want-turretYaw),Math.cos(want-turretYaw))*(1-Math.exp(-dt*10))
     autoTurretShot-=dt
     if(foe&&autoTurretShot<=0){
       autoTurretShot=.09
       hero.spine.getWorldPosition(nanoOrigin);nanoOrigin.y+=.55
       rounds.launch(nanoOrigin,foe,kit.damage*.9,.006)
       fx.flash(nanoOrigin,0xdfe8ff,.38,.03)
       if(Math.random()<.3)sound.combat('cascade')
     }
   }else turretYaw=damp(turretYaw,0,6,dt)
   // Hulkbuster Juggernaut charge: sprinting or boosting bulldozes anything close.
   if(kit?.hulkbuster&&!actions.dead&&juggernautCD<=0&&(sprint>.6||boost>.5)&&vel.length()>9){
     const front=eye().addScaledVector(heading,1.2)
     let hit=0
     if(actions.incidents.active)hit+=actions.incidents.area(front,3.1,48*kit.damage,heading,'ram')||0
     if(bosses?.active)hit+=bosses.damage(front,3.4,48*kit.damage)||0
     const flat=new V(heading.x,0,heading.z).normalize()
     const wall=trace(eye(),flat,2.4,.3)
     if(wall&&Math.abs(wall.normal.y)<.5)hit+=breakAt(wall.point,2.6,flat,false,'',null,true)||0
     if(hit){juggernautCD=.35;fx.wave(front,3.4);sound.impact(false,'scrape');shake=Math.max(shake,.12)}
   }
 }
 function updateNanoWeapons(dt){
   updateSpecialty(dt)
   nanoGunCD=Math.max(0,nanoGunCD-dt)
   nanoRocketCD=Math.max(0,nanoRocketCD-dt)
   crabCD=Math.max(0,crabCD-dt)
   dispCD=Math.max(0,dispCD-dt)
   const nanoSuit=!!(kit?.nano||kit?.modularPod||kit?.rotaryGun)
   if(!nanoSuit){
     nanoGunTime=nanoRocketTime=nanoGunPose=nanoRocketPose=crabTime=crabPose=dispTime=dispPose=0
     return
   }
   nanoGunTime=Math.max(0,nanoGunTime-dt)
   nanoRocketTime=Math.max(0,nanoRocketTime-dt)
   crabTime=Math.max(0,crabTime-dt)
   dispTime=Math.max(0,dispTime-dt)
   nanoGunPose=damp(nanoGunPose,nanoGunTime>0?1:0,nanoGunTime>0?18:10,dt)
   nanoRocketPose=damp(nanoRocketPose,nanoRocketTime>0?1:0,nanoRocketTime>0?15:9,dt)
   crabPose=damp(crabPose,crabTime>0?1:0,crabTime>0?16:9,dt)
   dispPose=damp(dispPose,dispTime>0?1:0,dispTime>0?18:8,dt)
   if(nanoGunTime>0){
     nanoGunShot-=dt
     while(nanoGunShot<=0&&nanoGunTime>0){
       nanoGunShot+=.105
       camera.getWorldDirection(nanoAxis)
       const sight=actions.sight(camera.position,nanoAxis,1500)
       if(sight?.point)nanoEnd.copy(sight.point)
       else nanoEnd.copy(camera.position).addScaledVector(nanoAxis,950)
       hero.palms[1].getWorldPosition(nanoOrigin)
       rounds.launch(nanoOrigin,nanoEnd,kit.damage,0.0018)
       fx.flash(nanoOrigin,0xffc56c,.42,.035)
       if(++nanoGunRounds%4===0)sound.combat('cascade')
     }
   }
   if(nanoRocketTime>0){
     nanoRocketShot-=dt
     if(nanoRocketShot<=0){
       nanoRocketShot=.19
       camera.getWorldDirection(nanoAxis)
       const sight=actions.sight(camera.position,nanoAxis,1650)
       if(sight?.point)nanoEnd.copy(sight.point)
       else nanoEnd.copy(camera.position).addScaledVector(nanoAxis,1050)
       const side=nanoRocketTime>.48?1:-1
       hero.limbs[side>0?0:1].arm.getWorldPosition(nanoOrigin)
       missiles.launch(nanoOrigin,nanoEnd,kit.damage*1.65)
       fx.flash(nanoOrigin,0xffa84d,1.05,.075)
       sound.combat('salvo')
     }
   }
   if(crabTime>0){
     crabShot-=dt
     if(crabShot<=0){
       crabShot=.14
       camera.getWorldDirection(nanoAxis)
       const sight=actions.sight(camera.position,nanoAxis,1400)
       if(sight?.point)nanoEnd.copy(sight.point)
       else nanoEnd.copy(camera.position).addScaledVector(nanoAxis,800)
       nanoOrigin.copy(eye()).addScaledVector(up,.45)
       rounds.launch(nanoOrigin,nanoEnd,kit.damage*2.4,.008)
       fx.flash(nanoOrigin,0x7be9ff,.9,.055)
       if(sight){
         actions.incidents.area(sight.point,3.2,14*kit.damage,nanoAxis,'pulse')
         const bossHit=bosses?.active?bosses.damage(sight.point,3.2,14*kit.damage):0
         if(breakAt(sight.point,2.6*kit.damage,nanoAxis,false,'',null,bossHit>0))debris.hit(sight.point,sight.normal??up,.55)
         fx.hit(sight.point,sight.normal??up,.45)
       }
       sound.combat('pulse')
     }
   }
   if(dispTime>0&&!dispFired&&dispTime<=.55){
     dispFired=true
     camera.getWorldDirection(nanoAxis)
     const sight=actions.sight(camera.position,nanoAxis,1400)
     hero.palms[1].getWorldPosition(nanoOrigin)
     if(sight?.point)nanoEnd.copy(sight.point)
     else nanoEnd.copy(nanoOrigin).addScaledVector(nanoAxis,260)
     const r=13.5*kit.damage
     fx.flash(nanoOrigin,0x8ceeff,2.8,.18)
     fx.wave(nanoEnd,r)
     fx.hit(nanoEnd,sight?.normal??up,2.2)
     actions.incidents.area(nanoEnd,r,115*kit.damage,nanoAxis,'salvo')
     const bossHit=bosses?.active?bosses.damage(nanoEnd,r,115*kit.damage):0
     if(breakAt(nanoEnd,r,nanoAxis,false,'',null,bossHit>0))debris.hit(nanoEnd,sight?.normal??up,1.8,true)
     vel.addScaledVector(nanoAxis,-7.5)
     shake=Math.max(shake,.24);glare=Math.max(glare,.65)
     sound.impact(true)
   }
 }
 carrier=carrier33(scene,{notify,ground:land.ground,lots:city.lots,roof:(o,d,l)=>blocks.ray(o,d,l),
   collapse:(p,r,d,lot)=>{
     const n=blocks.damage(p,r,d,{id:lot.id},true)
     if(n){hitCount+=n;view.shadow();debris.hit(p,up,1.3)}
     return n
   },
   surface:(p,r,d)=>{
     const n=land.damage(p,r)+city.damage(p,r,d)
     if(n){hitCount+=n;view.shadow()}
     return n
   },
   impact:(p,r,d)=>{debris.hit(p,up,2);if(p.distanceToSquared(pos)<640**2)sound.impact(true)},
   spark:(p,s)=>fx.flash(p,0xff9638,s,.15)})
 deckFight=deck33(scene,carrier,{notify,dead:()=>actions.dead,
   hurt:(n,from,d)=>actions.hurt(n,d??pos.clone().sub(from).normalize()),
   sound:name=>sound.combat(name),spark:(p,c)=>fx.flash(p,c,1,.1)})
 invasion=invasion33(scene,{camera,notify,ground:land.ground,quality:()=>model.video.preset,
   phone:()=>touch?.enabled??false,
   block:(o,d,l,r)=>blocks.ray(o,d,l,r),
   support:(o,d,l)=>blocks.ray(o,d,l,0)??city.ray(o,d,l,0,true),
   impact:p=>{if(p.distanceToSquared(pos)<430**2)sound.impact(true)},
   wall:(o,d,l,r)=>trace(o,d,l,r,true,true,true),
   hurt:(n,d)=>actions.hurt(n,d),crater:(p,r,d)=>breakAt(p,r,d,true,'invasion'),
   touchdown:(p,d)=>{city.roadCut(p,5.6);city.damage(p,5.4,d);alarm(p,36)},
   boom:(p,n,s)=>debris.hit(p,n,s),cue:name=>sound.combat(name)})
 const missiles=guidedMissiles(scene,(o,d,l,r)=>actions.aimTrace(o,d,l,r,true),(point,axis,damage,hit)=>{
   const radius=11.5*damage
   fx.wave(point,radius);fx.hit(point,hit?.normal??up,1.9);fx.flash(point,0xffa34d,2.1,.14)
   actions.incidents.area(point,radius,76*damage,axis,'salvo')
   const bossHit=bosses?.active?bosses.damage(point,radius,76*damage):0
   if(breakAt(point,radius,axis,false,'',null,bossHit>0))debris.hit(point,hit?.normal??up,1.55)
   sound.impact(false,'salvo');shake=Math.max(shake,.12)
 },{capacity:12})
 const rounds=ballisticRounds(scene,(o,d,l,r)=>actions.aimTrace(o,d,l,r,true),(hit,axis,damage)=>{
   actions.incidents.area(hit.point,1.7,5.8*damage,axis,'pulse')
   const bossHit=hit?.boss&&bosses?.active?bosses.hurtBoss(7.2*damage,hit.point):0
   if(breakAt(hit.point,1.8,axis,false,'',hit,bossHit>0))debris.hit(hit.point,hit.normal??up,.22)
   fx.hit(hit.point,hit.normal??up,.18)
 })
 function breakAt(p,r,d,continuous=false,source='',contact=null,skipBoss=false){
   alarm(p,27+r)
   const f1Hit=(activeMap==='city'&&f1?.damage)?f1.damage(p,r,Math.max(24,r*9),d):0
   const worldHit=(activeMap==='city'&&worldExp?.damage)?worldExp.damage(p,r,Math.max(24,r*9),d,{structOnly:skipBoss}):0
   const extra=(source==='carrier'?0:carrier.damage(p,r,d))+
     (source==='invasion'||!invasion.active?0:invasion.damage(p,r,d,contact))+
     (deckFight.active?deckFight.damage(p,r,d):0)+
     (bosses?.active&&!skipBoss?bosses.damage(p,r,Math.max(14,r*3.2)):0)+
     f1Hit+worldHit
   const objects=works30.damage(p,r)+city.damage(p,r,d)+port.damage(p,r,d)+pier.damage(p,r)
   const surface=(objects>0&&r<8&&p.y>.08)?0:land.damage(p,r)
   const billBroken=activeMap==='city'?timesSquare.breakAt(p,r,{fx,sound,dir:d}):0
   const n=blocks.damage(p,r,d,null,continuous)+objects+surface+billBroken
   if(n||f1Hit||worldHit){hitCount+=n;view.shadow()}
   return n+extra
 }
 function clearMotion(){
   acro.reset();boostLift=flightAngle=roofTone=0
   wingCarry=false;launchAssist=false;tracking=opening=0
   preload=brace=braceTimer=0;lastGust=-20;sprint=stutter=orbit=orbitHold=ramTargetCD=0;winding=queuedShot=false
   pos.copy(home);vel.set(0,0,0);yaw=0;pitch=-.066;turn=0;bank=0;boost=0
   flying=true;landed=false;diving=false
   deckLoad=0;launchChase=0;launchAge=5;scene.userData.sunAdapt=0
   aim=fire=glare=shake=ramDelay=0
   glideAge=2;glidePrep=glidePose=rollView=scuff=0;glideSide=1;rollPulse=false
   landing=braking=lastSpeed=strafe=kneel=flare=plantView=0;dropView=impactAge=2
   flightShake=cameraSpeed=cameraAccel=0
   lastAirbraking=false;autoAirbrake={wasSpeeding:false,autoAirbraking:false,reachedZero:false}
  aero.reset();hoverView=meleeView=backwardFlow=0;wasBoost=false;ignitionCooldown=0;fx.clear();notice=0;by('status').textContent=''
 }
 function reset(jump=true,patrol=actions.incidents.active,invade=invasion.active){
   if(invasion.active)invasion.reset()
   encounterVisible=false;document.body.classList.remove('encounter33')
   stats.flush()
   projectiles.clear();missiles.clear();rounds.clear();actions.reset();gear.clear(true);clearMotion();lockedTargetId=null
   power=1;lockedOut=false;boostCooldown=0;shotDelay=shockCD=ruptureCD=0;rupture=null
   resetChargedBeamState(chargedBeamState);chargedBeamTick=0;chargedBeamFx?.reset()
   lmbTapPending=false;tapRepulsorPulse=false
   resetWristLaserState(wristLaserState,true);wristLaserFx?.reset()
   restoreAllLimbs(limbState);towerLaunch.active=false;worldExp?.setLaunchWave?.(-1)
   cameraFeel?.reset?.();waterWake?.reset?.();cityLandmarks?.reset?.()
   scene.userData.radialBlurIntensity=0;scene.userData.waterThrusterIntensity=0
   resetSpecialty();lastHp=100
   if(jump){
     if(invade){
       arena.clear();actions.clear();course.clear();invasion.start()
       hints=0;pos.set(-35,153,262);yaw=.222;pitch=-.045;camDist=6;offset=.58
       heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     }else if(course.active){arena.clear();course.start(pos)}
     else if(patrol){streetStart();pitch=-.075;actions.start(yaw);if(arena.active)arena.start(pos,yaw,true)}
     else{arena.clear();startFreeFlight()}
   }
   if(lighting==null&&(view.dusk||view.night)&&!launchAssist)view.setLightPhase('day')
   stats.anchor();view.shadow()
 }
 function checkPad(){
   nextPadCheck=time+1
   padOpen=runwayIntact(blocks)
   return padOpen
 }
 function deckFloor(){
   if(!checkPad())return null
   const floor=blocks.ray(new V(deck.x,deck.top+2,deck.spawnZ),down,2.4)
   return floor&&!floor.moving&&floor.normal.y>=.85?floor.point:null
 }
 function startOnStarkTower(){
   const ph=worldExp?.penthousePos
   if(!ph)return null
   deckLoad=0;launchAssist=false;tracking=0;opening=0;hints=0;by('hints').style.opacity=0
   pos.set(ph.x,ph.y+.02,ph.z+12.3)
   vel.setScalar(0);yaw=Math.PI;pitch=-.04;turn=bank=0
   flying=false;landed=true;diving=false;camDist=4.2;offset=.35
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   camera.fov=58;view.shadow()
   if(lighting==null&&(!view.dusk||view.night))view.setLightPhase('sunset')
   const bioEl=by('biomeTag');if(bioEl)setText(bioEl,biomeAt(pos,activeMap).label)
   notify('STARK TOWER   /   Launch south off the balcony or take Glass Elevator [G] to Hangar & Garage',3.4)
   return true
 }
 function startFreeFlight(){
   if(practiceStart)return streetStart()
   if(startOnStarkTower())return
   const floor=deckFloor()
   if(floor)return startOnDeck(floor)
   // Keep the player's destruction when restarting without Restore city.
   streetStart()
   notify('Starting at street level',3.3)
 }
 // This shortcut moves the pilot, never the world. Keep the current suit,
 // patrol health, cooldowns, battery, gate progress and all damage intact.
 function recallTower(){
   if(actions.busy||rupture)return notify(actions.holding?'Release the vehicle first':'Finish your move first',1.2)
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(worldExp?.garage)worldExp.garage.root.visible=false
   if(prehensile?.active)prehensile.reset()
   stats.flush();clearKeys();gear.clear();clearMotion()
   if(!startOnStarkTower()){
     const floor=deckFloor()
     if(floor)startOnDeck(floor)
     else streetStart()
   }
   stats.anchor()
   // Discontinuous travel must not score a gate crossed by the teleport.
   if(course.active)course.update(0,eye(),camera)
 }
 function startOnDeck(floor){
   deckLoad=0;launchAssist=true;tracking=1;hints=0;by('hints').style.opacity=0
   pos.copy(floor);pos.y+=.018
   vel.setScalar(0);yaw=0;pitch=.025;turn=bank=0
   flying=false;landed=true;camDist=3.21;offset=0
   heading.copy(direction(yaw,pitch));lateral.set(1,0,0)
   camera.fov=55;view.shadow()
   if(lighting==null&&(!view.dusk||view.night))view.setLightPhase('sunset')
   notify(hintFor(launchTip,psLaunch,padLaunch),3.4)
 }
 function streetStart(){
   launchAssist=false;tracking=opening=0
   pos.set(0,.021,320);yaw=-.575;pitch=.166;flying=false;landed=true
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   camDist=4.26;offset=.82;view.shadow()
 }
 function clearKeys(){touch?.clear();deckLoad=0;gear.release(true);preload=0;keys.clear();lmb=rmb=winding=queuedShot=lmbTapPending=tapRepulsorPulse=digit1Tap=ctrlTap=ctrlChordUsed=false;resetChargedBeamState(chargedBeamState);chargedBeamTick=0;chargedBeamFx?.reset();resetWristLaserState(wristLaserState,false);wristLaserFx?.reset();lastMouseX=lastMouseY=null;mouseEdgeX=mouseEdgeY=0;corkscrewTap.lastTapKey='';corkscrewTap.lastTapTime=-1e6}
 function requestLock(){
   if(stepping||touch?.enabled||document.body.dataset.input==='gamepad')return
   if(document.pointerLockElement!==canvas){
     try{canvas.requestPointerLock?.()?.catch?.(()=>{})}catch{}
   }
 }
 function play(route=false,renew=false,patrol=false,practice=false,invade=invasion.active){
   if(mode==='boot')return
   manual.hide()
   sound.init();sound.click()
   clearKeys()
   if(mode==='home'){
     lockSuit();overview(false);scene.add(hero.root);camera.clearViewOffset();camera.fov=61
     hero.setSuit(suit)
     if(kit?.model51)applyModel51Skin(getModel51SkinForMode(model51?.mode||'assault'),false)
     document.body.classList.remove('inspecting')
     scene.userData.speedLines=0;by('flash').style.opacity=0
     hero.root.visible=true;grab=null
   }
   if(route||patrol||invade)practiceStart=false
   else if(mode==='home'||renew&&practice)practiceStart=practice
   if(mode==='home'||patrol)hints=12
   if(renew){bosses?.clear();prehensile?.reset();atmosphere?.reset();rivals?.reset();model51?.reset();jarvisVoice?.clearAlert();dynamicEvents?.clear();carrier.reset();deckFight.reset();works30.reset();blocks.reset();timesSquare?.reset?.();city.reset();port.reset();pier.reset();land.reset();debris.reset();crowd.reset();hitCount=0;padOpen=true;course.clear();f1.reset();worldExp?.reset?.();reset(true,patrol||actions.incidents.active,invade)}
   if(route){f1.clear();actions.clear();bosses?.clear();dynamicEvents?.clear();jarvisVoice?.clearAlert?.();reset(false);course.start(pos)}
   else if(patrol&&!actions.incidents.active){f1.clear();course.clear();streetStart();pitch=-.075;actions.start(yaw)}
   else if(mode==='home'&&!renew){bosses?.clear();dynamicEvents?.clear();jarvisVoice?.clearAlert?.();startFreeFlight()}
   if(!patrol&&!actions.incidents.active){bosses?.clear();dynamicEvents?.clear();jarvisVoice?.clearAlert?.()}
   if(mode==='home')setLighting(lighting)
   mode='play';document.body.dataset.mode=mode;stats.anchor()
   if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
   if(!actions.dead)requestLock()
 }
 function pause(){
   if(mode!=='play')return
   if(pier.riding)leaveRide()
   jarvisVoice?.stop()
   skillWheel?.hide?.()
   mode='pause';document.body.dataset.mode=mode;clearKeys();stats.flush()
   if(document.pointerLockElement===canvas)document.exitPointerLock()
   by('meridian').disabled=carrier.falling||carrier.wrecked||actions.dead
   by('meridian').querySelector('small').textContent=carrier.falling||carrier.wrecked?'Skyport down':'Visit the skyport'
   by('restart').querySelector('span').textContent=invasion.active?'Restart invasion':'Restore city'
   by('start').firstElementChild.textContent='Resume'
   by('start').querySelector('small').textContent='Continue playing'
   by('course').querySelector('small').textContent=course.active?'Leave the course':'Race the clock'
   by('course').querySelector('span').textContent=course.active?'Free flight':'Gate run'
   sound.update(false,0,0,false)
 }
 function menu(){
   if(pier.riding)leaveRide()
   if(f1.driving){camera.up.copy(up);camera.fov=61;camera.updateProjectionMatrix()}
   visorOff()
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(worldExp?.garage)worldExp.garage.root.visible=false
   jarvisVoice?.stop()
   skillWheel?.hide?.()
   bosses?.clear();prehensile?.reset();veronica?.reset();atmosphere?.reset();rivals?.reset();model51?.reset();jarvisVoice?.clearAlert();dynamicEvents?.clear()
   clearKeys();course.clear();f1.clear();arena.clear();actions.clear();records.resetSession();reset(false)
   mode='home';document.body.dataset.mode=mode
   manual.hide()
   by('start').firstElementChild.textContent='Free flight'
   by('start').querySelector('small').textContent='Explore the city'
   by('course').querySelector('small').textContent='Race the clock'
   by('course').querySelector('span').textContent='Gate run'
   scene.userData.speedLines=0;by('flash').style.opacity=0
   bay.scene.add(hero.root);hero.root.visible=true
   by('zoom').lastElementChild.textContent='Inspect suit'
   zoom=zoomTarget=0;displayYaw=2.76
   sound.update(false,0,0,false)
 }
 const manual=makeManual({mode:()=>mode,pause,play,click:()=>sound.click(),alive:()=>!actions.dead})
 const gallery=mountView(by('gallery').parentNode,{onChange:({view})=>{overview(view==='list');sound.click()}})
 const fullscreen=mountExpand(by('full').parentNode,{onChange:async({expanded})=>{
   try{
     if(expanded)await document.documentElement.requestFullscreen()
     else await document.exitFullscreen()
   }catch{syncFullscreen()}
 }})
 function syncFullscreen(){fullscreen.setExpanded(!!document.fullscreenElement)}
 document.addEventListener('fullscreenchange',syncFullscreen)
 syncFullscreen()
 function mute(){
   const enabled=sound.toggle()
   if(!enabled)jarvisVoice?.stop()
   syncMute(enabled);options.saveMute(!enabled)
 }
 function syncMute(enabled){
   const el=by('sound')
   if(!el)return
   el.setAttribute('aria-pressed',String(enabled))
   el.title=enabled?'Mute sound [M]':'Enable sound [M]'
   const label=el.querySelector('span')
   if(label)label.textContent=enabled?'On':'Muted'
   by('waves')?.setAttribute('d',enabled?'M15 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6')
 }
 by('start').onclick=()=>enterCityWithLoader('Streaming Midtown skyline & Times Square…',()=>play())
 by('pier').onclick=()=>{if(mode==='home'){enterCityWithLoader('Preparing Northstar Pier & skyline…',()=>{play();visitPier()})}}
 by('grandPrix').onclick=()=>enterCityWithLoader('Streaming Northstar Grand Prix circuit…',()=>{play();visitGrandPrix(true,true)})
 function freeRoam(){return !actions.dead&&!course.active&&!f1.active&&!f1.driving&&!actions.incidents.active&&!invasion.active}
 function suitF1Colors(){
   const pal=finishes[suit]
   return pal?{primary:pal[2],accent:pal[9]??pal[4],glow:pal[7]}:{primary:0xc91b22,accent:0xf2c249,glow:0x82ecff}
 }
 function enterF1Car({startRaceNow=false,snapToGrid=false}={}){
   if(actions.dead)return
   if(actions.busy||rupture)return notify('Finish your move first',1.2)
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(worldExp?.garage)worldExp.garage.root.visible=false
   if(prehensile?.active)prehensile.reset()
   if(pier.riding)leaveRide()
   visorOff()
   arena.clear();course.clear();actions.clear();bosses?.clear()
   stats.flush();clearKeys();gear.clear();clearMotion()
   launchAssist=false;tracking=opening=0;flying=false;landed=true;diving=false
   const seat=f1.enterCar({startRaceNow,snapToGrid,suitColors:suitF1Colors()})
   pos.copy(seat.position);vel.setScalar(0);yaw=seat.yaw;pitch=0
   heading.copy(direction(yaw,0));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   hero.root.visible=shade.visible=false
   by('flash').style.opacity=0;scene.userData.speedLines=0
   setText(by('suitHud'),'STARK GP #01');setText(by('stance'),'GEAR 1')
   hints=0;stats.anchor();rideInfo();sound.click();view.shadow()
   if(startRaceNow){
     notify('NORTHSTAR GRAND PRIX · STARK GP #01   /   W/S Drive · A/D Steer · Shift DRS · V Cam · F Exit',3.4)
   }else{
     notify('STARK GP #01 F1 CAR   /   W/S Drive · A/D Steer · Shift DRS · V Cam · F Exit',2.6)
   }
 }
 function exitF1Car(){
   if(!f1.driving)return
   const out=f1.exitCar()
   clearKeys();clearMotion()
   camera.up.copy(up);camera.fov=61;camera.updateProjectionMatrix()
   hero.root.visible=true
   if(out){pos.copy(out.position);yaw=out.yaw}
   vel.setScalar(0);pitch=-.04;flying=true;landed=false;camDist=4.5;offset=.45
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   setText(by('suitHud'),kit.title.toUpperCase());setText(by('stance'),'')
   rideInfo();stats.anchor();sound.click();view.shadow()
   notify(f1.active?'Iron Man Flight   /   F1 Race Active · Press Enter Near Car to Re-Enter':'Exited Stark GP #01 F1 Car',1.8)
 }
 function visitGrandPrix(startNow=true,inCar=true){
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(worldExp?.garage)worldExp.garage.root.visible=false
   if(prehensile?.active)prehensile.reset()
   if(inCar)return enterF1Car({startRaceNow:startNow,snapToGrid:true})
   if(actions.dead)return
   if(actions.busy||rupture)return notify('Finish your move first',1.2)
   arena.clear();course.clear();actions.clear();bosses?.clear()
   if(pier.riding)leaveRide()
   if(f1.driving)exitF1Car()
   stats.flush();clearKeys();gear.clear();clearMotion()
   const grid=f1.startGridPose()
   launchAssist=false;tracking=opening=0
   pos.copy(grid.position);pos.y=2.2
   yaw=grid.yaw;pitch=-.02;flying=true;landed=false;camDist=4.6;offset=.45
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   hints=0;stats.anchor();view.shadow()
   if(startNow){
     f1.startRace(pos)
     notify('NORTHSTAR GRAND PRIX   /   3 Laps · Follow the Apex Gates!',2.4)
   }else{
     notify('Northstar Grand Prix F1 Circuit   /   Press Enter at the Grid to Drive & Race',2.4)
   }
 }
 function visitMeridian(){
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(worldExp?.garage)worldExp.garage.root.visible=false
   if(prehensile?.active)prehensile.reset()
   if(carrier.falling||carrier.wrecked||actions.dead)return notify('Skyport down   /   Restore city',1.8)
   if(actions.busy||rupture)return notify('Finish your move first',1.2)
   if(f1.driving)exitF1Car()
   stats.flush();clearKeys();gear.clear();clearMotion();f1.clear()
   const safe=carrier.deckAt(0,12)
   pos.copy(carrier.world(new V(0,safe?.035:12,12)))
   flying=!safe;landed=safe;pitch=-.08;camDist=5;offset=.55
   heading.copy(direction(yaw,pitch));lateral.set(1,0,0)
   hints=0;stats.anchor();view.shadow()
   if(lighting==null)view.setLightPhase('day')
   if(course.active)course.update(0,eye(),camera)
 }
 by('meridian').onclick=()=>enterCityWithLoader('Aligning Skyport Meridian corridor…',()=>{play();visitMeridian()})
 by('invasion').onclick=async()=>{
   const loader=by('invasionLoader'),label=by('invasionLoaderText')
   if(loader){loader.hidden=false;if(label)label.textContent='Deploying alien fleet & sky breach…'}
   // Yield two animation frames so the loading spinner visibly paints before heavy fleet/world setup.
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,24)))
   try{
     if(globalThis.__ensureFleet33__){
       if(label)label.textContent='Streaming Invasion fleet models…'
       await globalThis.__ensureFleet33__()
     }
     if(label)label.textContent='Initializing rift & city defenses…'
     await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,16)))
     play(false,true,false,false,true)
     cityPreloaded=true
     await new Promise(r=>requestAnimationFrame(()=>r()))
   }finally{
     if(loader)loader.hidden=true
   }
 }
 function visitPier(){
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(worldExp?.garage)worldExp.garage.root.visible=false
   if(prehensile?.active)prehensile.reset()
   if(!freeRoam())return notify('Northstar Pier   /   Switch to Free flight',2.1)
   if(actions.busy||rupture)return notify('Finish your move first',1.2)
   stats.flush();clearKeys();gear.clear();clearMotion();f1.clear()
   pier.stop();pos.set(-208,4.15,-987);pitch=.034;camDist=5;offset=.41
   heading.copy(direction(yaw,pitch));lateral.set(1,0,0)
   hints=0;stats.anchor();view.shadow()
 }
 const prompt=by('ride'),rideChoice=by('rideChoice')
 function rideInfo(){
   const pick=!pier.riding&&!f1.driving&&freeRoam()&&pier.offer(pos)
   const nearF1Car=!pier.riding&&!f1.driving&&!pick&&!actions.dead&&!course.active&&!invasion.active&&f1.nearCar(pos)
   const nearF1=!pier.riding&&!f1.driving&&!pick&&!nearF1Car&&freeRoam()&&f1.nearGrid(pos)
   const penthouseTip=!gantry.occupied&&!prehensile?.broken&&worldExp?.prompt?.(pos)
   const label=pier.riding?pier.name+'   /   Exit ride'
     :f1.driving?'Stark GP #01 F1 Car   /   [F / Enter] Exit · [V] Cam · [R] Reset'
     :penthouseTip?penthouseTip
     :pick?'Ride '+pier.title(pick)
     :nearF1Car?'Stark GP #01 F1 Car   /   Drive & Race'
     :nearF1?'Northstar Grand Prix   /   Drive F1 Car & Race':''
   rideChoice.hidden=!pick||!pier.atGate(pos)
   prompt.hidden=!label
   if(label&&prompt.lastElementChild.textContent!==label)prompt.lastElementChild.textContent=label
 }
 function board(){
   if(!freeRoam()||actions.busy||rupture||!pier.start(pier.offer(pos)))return
   visorOff()
   stats.flush();clearKeys();gear.clear();clearMotion();stats.anchor()
   pier.seat(0,camera);pos.copy(camera.position);stats.anchor()
   hero.root.visible=shade.visible=false
   document.body.classList.add('riding')
   by('flash').style.opacity=0;scene.userData.speedLines=0
   rideInfo();sound.click();view.shadow()
 }
 function leaveRide(){
   const [x,z]=pier.gate(pier.riding)
   pier.stop();clearKeys();clearMotion()
   camera.up.copy(up);camera.fov=61
   hero.root.visible=true;document.body.classList.remove('riding')
   pos.set(x,2.4,z)
   heading.copy(direction(yaw,pitch));lateral.set(1,0,0)
   camDist=4;offset=.48;pitch=.1
   rideInfo();stats.anchor();sound.click();view.shadow()
 }
 function damageAll(point,radius,amount,dirVec,kind='pulse',destroyWorld=false){
   const masteryBonuses=progression?.getMasteryBonuses?.(suit)||{damageMult:1,speedMult:1,armorMult:1}
   const scaled=amount*(powerRouter?.spec?.damageMult||1)*(suitForge?.modifiers?.damageMult||1)*masteryBonuses.damageMult
   let hits=0
   if(actions.incidents.active){
     const before=(actions.incidents.stats().enemies||[]).length
     hits+=actions.incidents.area(point,radius,scaled,dirVec,kind)||0
     const after=(actions.incidents.stats().enemies||[]).length
     if(after<before){rivals?.onKill(before-after);model51?.onKill(before-after)}
   }
   if(bosses?.active)hits+=bosses.damage(point,radius,scaled)
   if(worldExp)hits+=worldExp.damage(point,radius,scaled)
   if(dynamicEvents)hits+=dynamicEvents.damage(point,radius,scaled)
   if(heavyUnits)hits+=heavyUnits.damage(point,radius,scaled)
   if(landmarks2)hits+=landmarks2.damage(point,radius,scaled)
   if(workshopNpcs){
     for(const dtg of workshopNpcs.getTargets()){
       if(Math.hypot(dtg.pos[0]-point.x,dtg.pos[1]-point.y,dtg.pos[2]-point.z)<=radius+dtg.radius){
         if(dtg.hit(scaled,point))hits++
       }
     }
   }
   if(kind==='flame'||kind==='beam'||kind==='core'){
     bosses?.meltIceAt?.(point,radius+2.5)
   }
   if(invasion.active)hits+=invasion.damage(point,radius,dirVec)
   if(deckFight.active)hits+=deckFight.damage(point,radius,dirVec)
   if(destroyWorld&&breakAt(point,Math.min(18,radius*1.15),dirVec,false,'',null,true))debris.hit(point,up,1.15)
   if(hits>0){
     records.registerHit(100*Math.min(4,hits))
     progression?.recordSuitUsage?.(suit,hits*12)
   }
   return hits
 }
 function absorbIncomingHit(amt,dir){
   if(mode!=='play'||pier.riding||actions.dead||aero.evading)return
   if(advancedCombat?.tryReflect?.(pos,dir,amt)){
     power=Math.min(1,power+.10)
     fx.flash(eye(),0x7cf8ff,2.4,.12)
     sound.combat?.('block')
     notify('MID-AIR PARRY & SHOCK-COUNTER!  +10% ARC POWER',1.4)
     return
   }
   if(stealthIntercept(dir,amt))return
   const pSpec=powerRouter?.spec||{shieldMult:1}
   const fMods=suitForge?.modifiers||{shieldMult:1}
   const masteryBonuses=progression?.getMasteryBonuses?.(suit)||{armorMult:1}
   let eff=amt/(pSpec.shieldMult*fMods.shieldMult*masteryBonuses.armorMult)
   if(veronica)eff=veronica.absorbDamage(eff,pos)
   if(eff>25)visor?.triggerGlitch?.(eff)
   if(eff>0){
     records.registerDamage(dir?Math.atan2(dir.x,dir.z)-yaw:0)
     actions.hurt(eff,dir)
     if(veronica?.active&&veronica.hp<veronica.maxHp*.45){
       veronica.requestRepairPartPod?.(pos)
     }
   }
 }
 jarvisVoice=createJarvisVoice(scene,{
   land,notify,
   isMuted:()=>model.audio.muted||model.audio.master<=0,
   isStepping:()=>stepping,
   onTriggerAlertEncounter:alert=>{
     if(actions.incidents.active&&alert?.bossId)bosses.spawn(alert.bossId,pos,yaw)
   }
 })
 const speakLine=(line,urgent=false)=>jarvisVoice.speak(line,urgent,kit)
 powerRouter=createPowerRouter({
   onChange:spec=>{
     if(kit?.model51&&mode==='play'&&!prehensile?.active){
       if(spec.id==='thrusters'){
         sound?.latch?.(2)
         fx?.flash?.(pos.clone().setY(pos.y+.45),getModel51Mode(model51?.mode||'assault').hex,1.6,.12)
         notify(`MODEL 51   /   THRUSTERS · Nanotech Leg Booster deployed`,1.8)
         hud(0)
         return
       }
       if(spec.id==='weapons'){
         sound?.latch?.(3)
         fx?.flash?.(pos.clone().setY(pos.y+1.25),getModel51Mode(model51?.mode||'assault').hex,1.6,.12)
         notify(`MODEL 51   /   WEAPONS · Twin Forearm Nano-Cannons deployed`,1.8)
         hud(0)
         return
       }
       sound?.latch?.(0)
     }
     notify(`ARC POWER   /   ${spec.label} · ${spec.desc}`,1.6)
     if(mode==='play')hud(0)
   }
 })
 by('powerBar')?.addEventListener('click',e=>{
   const btn=e.target.closest('[data-power-mode]')
   if(btn){powerRouter.setMode(btn.dataset.powerMode);sound.click()}
 })
 suitForge=mountSuitForge({
   sound,
   getCurrentSuit:()=>suit,
   onChange:mods=>{
     notify(`SUIT FORGE   /   Speed ${Math.round(mods.flightMult*100)}% · Firepower ${Math.round(mods.damageMult*100)}% · ${mods.multiLockCap}-Lock`,1.8)
   }
 })
 let penthouseActivity=null
 let jukeboxTrack=0
 let jukeboxTimer=0
 const JUKEBOX_TRACKS=[
   {label:'OFF',notes:null},
   {label:'STARK LOUNGE SYNTH',notes:[220,277.18,329.63,440]},
   {label:'MALIBU SUNSET CHILL',notes:[196,246.94,293.66,392]},
   {label:'MIDNIGHT MANHATTAN',notes:[174.61,220,261.63,349.23]}
 ]
 function playJukeboxPulse(notes){
   if(!notes||!notes.length)return
   try{
     const AC=globalThis.AudioContext||globalThis.webkitAudioContext
     if(!AC)return
     if(!playJukeboxPulse._ac)playJukeboxPulse._ac=new AC()
     const ac=playJukeboxPulse._ac
     if(ac.state==='suspended')ac.resume?.().catch(()=>{})
     const f=notes[Math.floor(Math.random()*notes.length)]
     const osc=ac.createOscillator(),g=ac.createGain()
     osc.type='sine';osc.frequency.value=f
     g.gain.setValueAtTime(0.0001,ac.currentTime)
     g.gain.linearRampToValueAtTime(0.025,ac.currentTime+0.12)
     g.gain.exponentialRampToValueAtTime(0.0004,ac.currentTime+1.4)
     osc.connect(g);g.connect(ac.destination)
     osc.start();osc.stop(ac.currentTime+1.45)
   }catch{}
 }
 const starkArcade=mountStarkArcade({
   sound,
   onClose:()=>reclaimLockAfterOverlay()
 })
 const starkChess=mountStarkChess({
   sound,
   notify:(title,sub)=>notify(`${title}   /   ${sub}`,2.2),
   onClose:()=>reclaimLockAfterOverlay()
 })
 bosses=createBossSystem(scene,{
   land,fx,sound,notify,voice:speakLine,
   hitPlayer:absorbIncomingHit,
   onDefeat:()=>{
     actions.heal(45);power=1;rivals?.onKill(2);model51?.onKill(2);ultronGlitchTimer=0
   },
   onBossEffect:(kind)=>{
     if(kind==='ultron_hack'){
       ultronGlitchTimer=4.5
       castWingman?.speak('ultron_hack',true)
       notify('ULTRON OVERRIDE   /   J.A.R.V.I.S. HUD COMPROMISED!',2.2)
     }else if(kind==='reactor_drain'){
       power=Math.min(power,.35)
       notify('OBADIAH REACTOR DRAIN  /  Break Chest Armor Weakpoint [Tab]!',2.2)
     }else if(kind==='frost_hit'){
       atmosphere?.addIce(.24,!!suitForge?.modifiers?.iceShield)
     }else if(kind==='frost_surge'){
       atmosphere?.addIce(.46,!!suitForge?.modifiers?.iceShield)
     }
   }
 })
 castWingman=createCastAndWingman(scene,{
   fx,sound,notify,voice:speakLine,getTargets:hostiles,damageArea:damageAll
 })
 veronica=createVeronicaSystem(scene,{
   hero,fx,sound,notify,voice:speakLine,damageArea:damageAll,
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)}
 })
 grapple=createGrappleWeapons(scene,{
   fx,sound,notify,damageArea:damageAll,biomeAt,
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)}
 })
 worldExp=createWorldExpansion(scene,{
   fx,sound,notify,voice:speakLine,hitPlayer:absorbIncomingHit,
   statue:i=>bay.statue?.(i)??null,
   onStratosphere:()=>{castWingman.speak('stratosphere',true)},
   onBalconyJump:()=>{
     if(prehensile?.active){
       if(!prehensile.calling){
         prehensile.callArmor(pos,yaw,{airborneLaunch:true,suitIndex:suit})
       }
     }else{
       flying=true;landed=false;diving=false
       vel.y=Math.max(vel.y,6);vel.addScaledVector(direction(yaw,0),30)
       veronica.triggerMidAirSuitUp(pos,'STARK TOWER BALCONY LAUNCH')
     }
     castWingman.speak('balcony_launch',true)
   }
 })
 // ---- Mega Expansion 2.0 Subsystems ----
 const progression=createProgression({notify,sound,suits})
 const dynamicEvents=createDynamicEvents({scene,notify,sound,fx,progression,voice:(t,f)=>jarvisVoice?.speak?.(t,f,kit)})
 const keybinds=createKeybindManager({notify,sound})
 const photoMode=createPhotoMode({
   camera,canvas,notify,sound,
   onSunAngle:deg=>{view?.setSunAngle?.(deg)},
   onPose:poseId=>{scene.userData.photoPose=poseId}
 })
 advancedCombat=createAdvancedCombatFlight(scene,{
   hero,camera,fx,sound,notify,trace,land,blocks,city,bosses,
   getHostiles:hostiles,
   damageAll,damageArea:damageAll,
   onPowerChange:delta=>{power=clamp(power+delta,0,2)},
   onHeal:n=>actions.heal(n),
   onStunt:(label,pts)=>{
     progression?.award?.(pts,'stunts')
   },
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)}
 })
 heavyUnits=createHeavyUnitsSystem(scene,{
   land,fx,sound,notify,hitPlayer:absorbIncomingHit,progression
 })
 landmarks2=createWorldLandmarks2(scene,{
   land,fx,sound,notify
 })
 // Unified Scene Optimizer: Hardware Frustum Culling, LOD, Shadow & PointLight Pooling
 const optimizer=createSceneOptimizer(scene,{
   maxActivePointLights:6,pointLightDistance:135,
   lod1Dist:380,lod2Dist:980,cullDist:4400,shadowDist:140
 })
 if(pier?.root){
   optimizer.registerCullTarget(pier.root,{center:{x:-175,y:16,z:-1060},radius:185,map:'city',allowOcclusion:false})
   optimizer.lod.register({target:pier.root,center:{x:-175,y:16,z:-1060},radius:185,map:'city',distances:{lod1:480,lod2:1250,cull:4800,shadow:150}})
 }
 if(landmarks2?.root){
   for(const child of landmarks2.root.children){
     optimizer.registerCullTarget(child,{map:'city',allowOcclusion:false})
     optimizer.lod.register({target:child,map:'city',distances:{lod1:400,lod2:1050,cull:4200,shadow:140}})
   }
 }
 if(worldExp?.tower){
   const ph=WORLD_LANDMARKS.penthouse
   optimizer.lod.register({target:worldExp.tower,center:{x:ph.x,y:168,z:ph.z},radius:185,map:'city',distances:{lod1:640,lod2:1800,cull:7200,shadow:190}})
 }
 if(worldExp?.batchStats){
   optimizer.recordQuantizedBytes(worldExp.batchStats.bytesSaved)
 }
 optimizer.pointLights.scan()
 scene.userData.optimizer=optimizer
 damageControl=createDamageControlSystem(scene,{landmarks:landmarks2,fx,notify})
 if(model.video.autoRepairCity===false)damageControl.setEnabled(false)
 workshopNpcs=createWorkshopNpcs(scene,{
   sound,notify,voice:speakLine,fx
 })
 adaptiveMusic=createAdaptiveMusic()
 adaptiveMusic.setEnabled(model.audio.adaptiveMusic!==false)
 menuGroups=mountMenuGroups({
   menuEl:by('menu'),
   tabListEl:by('menuGroupTabs'),
   onChange:()=>sound.click()
 })
 const suitSigs=createSuitSignatures({
   scene,fx,sound,notify,
   damageArea:(pt,r,amt,d,kind,h)=>damageAll(pt,r,amt,d,kind,h),
   heal:n=>actions.heal(n),
   setPower:v=>{power=v},
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)},
   veronica
 })
 let stormLightningTimer=14,stormFlashTimer=0,lastAltBand=0
 const radialWheel=createRadialWheel({sound,actions:[
   {group:'BIOME',label:'Manhattan',    color:'#5cecff',run:()=>{setActiveMap('city');recallTower()}},
   {group:'BIOME',label:'Penthouse',    color:'#5cecff',run:()=>visitPenthouse()},
   {group:'BIOME',label:'Hangar & Garage',color:'#ffc85a',run:()=>visitHangar()},
   {group:'BIOME',label:'F1 Grand Prix',color:'#ff5858',run:()=>visitGrandPrix(true)},
   {group:'SUIT', label:'Hulkbuster',   color:'#ff8833',run:()=>veronica?.deployOrEject(pos)},
   {group:'TOOL', label:'Stark Tech',   color:'#42ff9c',run:()=>progression.open()},
   {group:'TOOL', label:'Photo Mode',   color:'#c8a4ff',run:()=>photoMode.toggle()},
   {group:'TOOL', label:'Suit Forge',   color:'#5cecff',run:()=>suitForge.open()},
   {group:'TOOL', label:'Stark Chess',  color:'#81b64c',run:()=>starkChess.open()},
   {group:'TOOL', label:'Keybinds',     color:'#d8e8ff',run:()=>keybinds.open()}
 ]})
 function getSkillCooldown(id){
   if(id==='wrist_laser')return wristLaserState.cooldown
   if(id==='shock'||id==='hammer')return shockCD
   if(id==='fracture')return ruptureCD
   if(id==='signature')return suitSigs?.cooldown||0
   if(id==='rotary')return nanoGunCD
   if(id==='rockets')return nanoRocketCD
   if(id==='crab')return crabCD
   if(id==='drones')return rescueDroneCD
   if(id==='turret')return autoTurretCD
   if(id==='displacer')return dispCD
   if(id==='shield'||id==='rv_shield'||id==='m51_shield')return gear?.stats?.().fieldCD||0
   if(id==='m51_missiles')return model51?.missileCD||0
   if(id==='m51_drones')return model51?.dronesCD||0
   if(id==='m51_overdrive')return model51?.overdriveCD||0
   if(id==='hb_breaker')return breakerCD
   return 0
 }
 function triggerSkill(skill){
   if(!skill||mode!=='play'||actions.dead||pier.riding||f1.driving||prehensile?.active)return false
   const id=skill.id
   const aimDirNow=()=>camera.getWorldDirection(new V()).normalize()
   // Hulkbuster skills
   if(id==='hb_clap')return !!veronica?.thunderclap?.(pos,aimDirNow())
   if(id==='hb_slam')return !!veronica?.seismicSlam?.(pos,aimDirNow())
   if(id==='hb_ram')return !!veronica?.jetRam?.(pos,vel,aimDirNow())
   if(!ensureSkillLimbAvailable(id))return false
   if(id==='hb_lift'){
     if(!actions.holding){actions.input('KeyT',yaw,landed&&!flying,true);progression?.award?.(15,'carThrows');return true}
     actions.input('KeyE',yaw,landed&&!flying,true);return true
   }
   if(id==='hb_repair')return !!veronica?.deployRepairDrone?.(pos)
   if(id==='hb_breaker')return !!seismicBreaker()
   if(id==='hb_eject')return !!ejectHulkbuster()
   // Model 51 Chronovium skills
   if(id==='m51_missiles'){const ok=!!model51?.triggerMissiles?.();if(ok)hero.triggerHardpoint?.('salvo',1.45);return ok}
   if(id==='m51_drones'){const ok=!!model51?.triggerDrones?.();if(ok)hero.triggerHardpoint?.('turret',1.6);return ok}
   if(id==='m51_mode')return !!model51?.cycleMode?.(1)
   if(id==='m51_katana'){
     if(actions.input('KeyY',yaw,landed&&!flying,true)){hero.triggerHardpoint?.('blades',1.2);model51?.onKatanaSlash?.(pos,vel,aimDirNow());return true}
     return false
   }
   if(id==='m51_beam'){const ok=!!model51?.triggerBeamPulse?.();if(ok)hero.triggerHardpoint?.('unibeam',1.5);return ok}
   if(id==='m51_overdrive')return !!model51?.triggerOverdrive?.()
   if(id==='m51_shield'){
     if(gear.shield()){hero.triggerHardpoint?.('shield',1.4);notify('Model 51   /   Chronovium barrier deployed',1.05);return true}
     notify('Shield   /   recharging',.8);return false
   }
   if(id==='m51_skin'){
     const next=cycleModel51Skin(model51Skin,1)
     applyModel51Skin(next.id,true)
     sound.click()
     return true
   }
   if(id==='m51_ult'){const ok=!!model51?.triggerUltimate?.();if(ok)hero.triggerHardpoint?.('unibeam',2.0);return ok}
   // Mark 86 Rivals skills
   if(id==='rv_missiles'){
     const launched=!!rivals.triggerMicroMissiles(flying&&(boost>.2||pressed('ShiftLeft','ShiftRight')),flying)
     if(launched){hero.triggerHardpoint?.('rv_missiles',1.45);if(flying)boost=Math.max(boost,.6)}
     return launched
   }
   if(id==='rv_blade'){
     if(actions.input('KeyY',yaw,landed&&!flying,true)){hero.triggerHardpoint?.('blades',1.2);rivals.onChronoBlade?.(pos,vel,aimDirNow());return true}
     return false
   }
   if(id==='rv_unibeam'){const ok=!!rivals.triggerUnibeam?.();if(ok)hero.triggerHardpoint?.('rv_unibeam',1.65);return ok}
   if(id==='rv_shield'){
     if(gear.shield()){hero.triggerHardpoint?.('rv_shield',1.35);notify(kit.title+'   /   Chronovium nanoshield deployed',1.05);return true}
     notify('Shield   /   recharging',.8);return false
   }
   if(id==='rv_overdrive')return !!rivals.triggerOverdrive()
   if(id==='rv_lift')return !!actions.input(actions.holding?'KeyE':'KeyT',yaw,landed&&!flying,true)
   if(id==='rv_ult'){const ok=!!rivals.triggerUltimate();if(ok)hero.triggerHardpoint?.('rv_ult',2.0);return ok}
   // Standard / Nano / Special suit skills
   if(id==='unibeam'){const ok=!!actions.input('Digit1',yaw,landed&&!flying,true);if(ok)hero.triggerHardpoint?.('unibeam',1.65);return ok}
   if(id==='wrist_laser'){
     const res=triggerWristLaser(wristLaserState,{canFire:actions.canFire})
     if(res.triggered){
       hero.triggerHardpoint?.('wrist_laser',1.65)
       sound.combat('charge');sound.shot(true,1,40)
       notify(kit.title+'   /   High-Heat Wrist Laser!',1.2)
       return true
     }
     if(wristLaserState.cooldown>0)notify('Wrist laser   /   '+wristLaserState.cooldown.toFixed(1)+'s',.8)
     return false
   }
   if(id==='salvo'){
     if(flying){fireMultiTargetSalvo();return true}
     const ok=!!actions.input('Digit2',yaw,landed&&!flying,true)
     if(ok)hero.triggerHardpoint?.('salvo',1.5)
     return ok
   }
   if(id==='fire'){const ok=!!actions.input('Digit3',yaw,landed&&!flying,true);if(ok)hero.triggerHardpoint?.('fire',1.55);return ok}
   if(id==='sweep'){const ok=!!actions.input('Digit4',yaw,landed&&!flying,true);if(ok)hero.triggerHardpoint?.('sweep',1.35);return ok}
   if(id==='shield'){
     if(gear.shield()){
       hero.triggerHardpoint?.('shield',1.4)
       if(kit?.rescueDrones){
         const healed=actions.heal(30);fx.wave(eye(),9);fx.flash(eye(),0x9fe8ff,2.2,.14)
         notify(kit.title+'   /   Repair barrier   /   +'+Math.round(healed)+' armor',1.2)
       }else notify(kit.title+'   /   Nanoshield deployed',1.05)
       return true
     }
     notify('Shield   /   recharging',.8);return false
   }
   if(id==='tether'){
     if(grapple?.toggleOrThrow(pos,aimDirNow(),suitForge?.modifiers?.grappleMult||1)){hero.triggerHardpoint?.('tether',1.3);return true}
     return false
   }
   if(id==='shock'){
     if(shockCD>0){notify('Shock wave   /   '+shockCD.toFixed(1)+'s',.8);return false}
     if(!actions.startAction('shock'))return false
     hero.triggerHardpoint?.('shock',1.3)
     const center=eye(),r=17*kit.damage,dmg=55*kit.damage
     if(actions.incidents.active)actions.incidents.area(center,r,dmg,up,'shock')
     const bossHit=bosses?.active?bosses.damage(center,r,dmg):0
     if(breakAt(center,r,up.clone(),false,'',null,bossHit>0))debris.hit(center,up,1.3,true)
     fx.wave(center,r);sound.impact(true);shake=.25;glare=.8;shockCD=3.6
     return true
   }
   if(id==='signature'){
     const stormOn=!!(scene.userData.rain?.active||view.weather?.active==='rain')
     const ok=!!suitSigs.trigger({kit,pos,vel,heading,camPos:camera.position,camDir:aimDirNow(),stormActive:stormOn,trace})
     if(ok)hero.triggerHardpoint?.('signature',1.6)
     return ok
   }
   if(id==='fracture'){
     if(ruptureCD<=0&&actions.startAction('fracture')){hero.triggerHardpoint?.('fracture',1.4);rupture={age:0,stage:0};ruptureCD=6;sound.click();return true}
     return false
   }
   if(id==='rotary'){
     if(nanoGunCD<=0){hero.triggerHardpoint?.('rotary',2.5);nanoGunTime=2.45;nanoGunCD=5.1;nanoGunShot=0;notify(kit.title+'   /   Rotary gun deployed',1.0);return true}
     notify('Rotary gun   /   '+nanoGunCD.toFixed(1)+'s',.8);return false
   }
   if(id==='rockets'){
     if(nanoRocketCD<=0){hero.triggerHardpoint?.('rockets',1.55);nanoRocketTime=kit?.modularPod?.36:.82;nanoRocketCD=kit?.modularPod?3.8:6.2;nanoRocketShot=0;notify(kit.title+'   /   Rocket pods fired',1.0);return true}
     notify('Rocket pods   /   '+nanoRocketCD.toFixed(1)+'s',.8);return false
   }
   if(id==='blades'){const ok=!!actions.input('KeyY',yaw,landed&&!flying,true);if(ok)hero.triggerHardpoint?.('blades',1.25);return ok}
   if(id==='hammer'){
     if(shockCD>0){notify((kit?.heavySlam?'Seismic slam':'Nanohammer')+'   /   '+shockCD.toFixed(1)+'s',.8);return false}
     if(!actions.startAction('shock'))return false
     hero.triggerHardpoint?.('hammer',1.3)
     const center=eye(),heavy=!!kit?.heavySlam,r=(heavy?28:kit?.refocuser?25.5:21)*kit.damage,dmg=(heavy?110:kit?.refocuser?94:78)*kit.damage
     if(actions.incidents.active)actions.incidents.area(center,r,dmg,up,'shock')
     const bossHit=bosses?.active?bosses.damage(center,r,dmg):0
     if(breakAt(center,r,up.clone(),false,'',null,bossHit>0))debris.hit(center,up,heavy?2:1.55,true)
     if(kit?.refocuser||heavy)fx.flash(center,heavy?0xffb347:0x7be9ff,3.2,.18)
     if(heavy){fx.wave(center,r*.6);city.gust?.(center,r)}
     fx.wave(center,r);sound.impact(true);shake=heavy?.4:.29;glare=.92;shockCD=heavy?6:4.8
     notify(kit.title+'   /   '+(heavy?'Seismic slam':'Nanohammer impact'),1.1);return true
   }
   if(id==='drones'){
     if(rescueDroneCD<=0){hero.triggerHardpoint?.('drones',1.6);rescueDroneTime=9;rescueDroneCD=16;rescueDroneShot=0;notify(kit.title+'   /   Drone escort halo',1.1);return true}
     notify('Drone halo   /   '+rescueDroneCD.toFixed(1)+'s',.8);return false
   }
   if(id==='turret'){
     if(autoTurretCD<=0){hero.triggerHardpoint?.('turret',6.0);autoTurretTime=6;autoTurretCD=12;autoTurretShot=0;notify(kit.title+'   /   Auto-tracking shoulder gatling',1.1);return true}
     notify('Auto-gatling   /   '+autoTurretCD.toFixed(1)+'s',.8);return false
   }
   if(id==='crab'){
     if(crabCD<=0){hero.triggerHardpoint?.('crab',1.9);crabTime=1.6;crabCD=6.5;crabShot=0;notify(kit.title+'   /   Crab cannon array',1.05);return true}
     notify('Crab cannon   /   '+crabCD.toFixed(1)+'s',.8);return false
   }
   if(id==='displacer'){
     if(dispCD<=0){hero.triggerHardpoint?.('displacer',1.4);dispTime=.75;dispCD=7.2;dispFired=false;sound.combat('charge');notify(kit.title+'   /   Energy displacer cannon',1.05);return true}
     notify('Energy displacer   /   '+dispCD.toFixed(1)+'s',.8);return false
   }
   if(id==='camo'){toggleCamo();return true}
   if(id==='forge'){suitForge?.open();return true}
   // City Patrol-exclusive events & bosses
   if(id==='pt_event'){
     if(!actions.incidents.active){notify('Switch to City Patrol mode for crimes & events',1.6);return false}
     dynamicEvents.spawn();return true
   }
   if(id==='pt_boss'){
     if(!actions.incidents.active){notify('Switch to City Patrol mode for bosses & events',1.6);return false}
     bosses.spawn(null,pos,yaw);return true
   }
   if(id==='pt_ultron'){
     if(!actions.incidents.active){notify('Switch to City Patrol mode for bosses & events',1.6);return false}
     bosses.spawn('ultron',pos,yaw);return true
   }
   if(id==='pt_turbine'){
     if(!actions.incidents.active){notify('Switch to City Patrol mode for rescue alerts',1.6);return false}
     setActiveMap('city');jarvisVoice.dispatchAlert(pos,kit);return true
   }
   return false
 }
 const skillWheelAllowed=()=>!((kit?.rivalsEndgameModel||kit?.model51)&&!veronica?.active)
 const skillWheel=createSkillWheel({
   sound,
   getSkills:()=>skillWheelAllowed()?buildSkillList(kit,{hulkbuster:!!veronica?.active,inPatrol:!!actions.incidents.active}):[],
   getCooldown:getSkillCooldown,
   onTrigger:triggerSkill,
   onOpenChange:isOpen=>{
     if(isOpen){
       lmb=rmb=false
       if(lockGuard.markIntentionalExit(document.pointerLockElement===canvas))document.exitPointerLock?.()
     }
     else if(mode==='play'&&!actions.dead)requestLock()
   }
 })
 function syncGarageIsolation(nearGantry){
   if(activeMap!=='city')return
   garageHidden=false
   if(typeof gantry!=='undefined'&&gantry?.root)gantry.root.visible=!!nearGantry
   if(typeof garageSuitUp!=='undefined'&&garageSuitUp){
     garageSuitUp.setVisible(!!nearGantry)
     if(nearGantry)garageSuitUp.preload()
   }
 }
 function setActiveMap(){
   activeMap='city'
   garageHidden=false
   for(const o of cityObjects)o.visible=true
   if(carrier?.root)carrier.root.visible=true
   if(scene.userData.rain?.root)scene.userData.rain.root.visible=true
   if(worldExp?.cityGroup){
     for(const ch of worldExp.cityGroup.children)ch.visible=true
   }
   worldExp?.setActiveMap('city')
   const bioEl=by('biomeTag');if(bioEl)setText(bioEl,biomeAt(pos,'city').label)
   return activeMap
 }
 function visitPenthouse(){
   if(actions.dead)return
   if(pier.riding)leaveRide()
   if(f1.driving)exitF1Car()
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   syncGarageIsolation(false)
   if(veronica?.active||veronica?.dropping)veronica.reset()
   if(prehensile?.active)prehensile.reset()
   stats.flush();clearKeys();gear.clear();clearMotion();f1.clear()
   restoreAllLimbs(limbState);towerLaunch.active=false;worldExp?.setLaunchWave?.(-1)
   visorOff()
   pos.copy(worldExp.penthousePos);vel.setScalar(0)
   yaw=Math.PI;pitch=-.04;flying=false;landed=true;diving=false
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   prehensile.stepOut({suit,pos,vel,yaw,silent:true,onStepOut:()=>{flying=false;landed=true;diving=false}})
   hints=0;stats.anchor();view.shadow()
   const bioEl=by('biomeTag');if(bioEl)setText(bioEl,biomeAt(pos,activeMap).label)
   notify('STARK TOWER PENTHOUSE   /   Armor restored · Take Glass Elevator [G] to Hangar & Garage!',3.0)
 }
 function visitGarage(){
   visitHangar()
 }
 function visitHangar(){
   if(actions.dead)return
   if(pier.riding)leaveRide()
   if(f1.driving)exitF1Car()
   garageSuitUp?.cancel?.()
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   if(veronica?.active||veronica?.dropping)veronica.reset()
   if(prehensile?.active)prehensile.reset()
   stats.flush();clearKeys();gear.clear();clearMotion();f1.clear()
   restoreAllLimbs(limbState);towerLaunch.active=false;worldExp?.setLaunchWave?.(-1)
   visorOff()
   pos.copy(worldExp.hangarPos);vel.setScalar(0)
   yaw=Math.PI;pitch=.01;flying=false;landed=true;diving=false
   launchAssist=true;deckLoad=0;tracking=1;opening=0
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   worldExp?.populateHangarArmors?.(i=>bay.statue?.(i)??null)
   syncGarageIsolation(true)
   hints=0;stats.anchor();view.shadow()
   const bioEl=by('biomeTag');if(bioEl)setText(bioEl,biomeAt(pos,activeMap).label)
   notify('STARK LAUNCH HANGAR & GARAGE   /   Suit-Up Gantry [G] · Hall of Armor · Hold W+Shift on Launch Pad to catapult out!',3.4)
 }
 function launchFromHangarExit(){
   if(actions.dead)return
   const ph=WORLD_LANDMARKS.penthouse
   const hgY=worldExp?.hangarY||146
   const alreadyInHangar=activeMap==='city'&&Math.abs(pos.x-ph.x)<34&&Math.abs(pos.y-hgY)<14&&pos.z>=ph.z-32&&pos.z<=ph.z+34
   const savedX=pos.x,savedZ=pos.z
   gantry?.closeSwitcher?.(false)
   worldExp?.garage?.closeElevator?.(false)
   setActiveMap('city')
   if(prehensile?.active)prehensile.reset()
   stats.flush();clearKeys();gear.clear();clearMotion();f1.clear()
   visorOff()
   // Real physical catapult launch straight down the illuminated runway out through the open diamond bay doors (no teleport out!)
   const startZ=alreadyInHangar?clamp(savedZ,ph.z-22,ph.z+22):ph.z-12
   const startX=alreadyInHangar?clamp(savedX,ph.x-6,ph.x+6):ph.x
   pos.set(startX,hgY+.22,startZ)
   yaw=Math.PI;pitch=.02;flying=true;landed=false;diving=false;opening=1;launchAge=0;launchAssist=false;deckLoad=0
   vel.set(0,.4,22)
   towerLaunch.active=true;towerLaunch.t=0;towerLaunch.dur=1.38;towerLaunch.startZ=startZ;towerLaunch.startY=hgY+.22
   worldExp?.setLaunchWave?.(0)
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   aero.ignition(pos,heading,vel,suit?kit.color:null)
   fx.flash(pos.clone(),kit?.color??0x5cecff,3.2,.18)
   fx.wave(pos.clone(),14)
   sound.sonicBoom?.()
   hints=0;stats.anchor();view.shadow()
   const bioEl=by('biomeTag');if(bioEl)setText(bioEl,biomeAt(pos,activeMap).label)
   notify('STARK TOWER CATAPULT   /   Accelerating down launch rail through open bay doors!',2.2)
 }
 function launchFromGarageExit(){
   launchFromHangarExit()
 }
 function reclaimLockAfterOverlay(){
   requestAnimationFrame(()=>{
     if(mode==='play'&&!actions.dead&&!overlayOpen()&&!worldExp?.garage?.isElevatorOpen)requestLock()
   })
 }
 function handleStarkElevatorFloor(floorId){
   sound.click?.()
   if(floorId==='penthouse'){visitPenthouse();reclaimLockAfterOverlay();return}
   if(floorId==='hangar'||floorId==='garage'){visitHangar();reclaimLockAfterOverlay();return}
   if(floorId==='lobby'){
     const ph=WORLD_LANDMARKS.penthouse
     gantry?.closeSwitcher?.(false)
     worldExp?.garage?.closeElevator?.(false)
     setActiveMap('city')
     syncGarageIsolation(false)
     if(veronica?.active||veronica?.dropping)veronica.reset()
     if(prehensile?.active)prehensile.reset()
     stats.flush();clearKeys();gear.clear();clearMotion();f1.clear()
     visorOff()
     pos.set(ph.x,1.4,ph.z+18);vel.setScalar(0)
     yaw=Math.PI;pitch=-.02;flying=false;landed=true;diving=false
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     hints=0;stats.anchor();view.shadow()
     const bioEl=by('biomeTag');if(bioEl)setText(bioEl,biomeAt(pos,activeMap).label)
     notify('GLASS ELEVATOR   /   Arrived at Stark Tower Plaza Lobby',2.0)
     reclaimLockAfterOverlay()
   }
 }
 function makeWorldInteractHandlers(){
   return {
     heal:n=>{actions.heal(n);restoreAllLimbs(limbState)},
     restoreLimbs:()=>{restoreAllLimbs(limbState);notify('STARK TOWER REPAIR   /   All armor limbs restored to 100%',1.5)},
     setPower:v=>{power=v},
     openForge:()=>suitForge?.open(),
     openArcade:(gameId='tetris')=>{
       penthouseActivity=null
       starkArcade?.open(gameId)
     },
     openChess:()=>{
       penthouseActivity=null
       starkChess?.open()
     },
     toggleLoungeSofa:(seat)=>{
       if(penthouseActivity?.kind==='sofa'){
         penthouseActivity=null
         notify('PENTHOUSE LOUNGE   /   Stood up from sectional sofa',1.4)
         return
       }
       flying=false;landed=true;diving=false;vel.setScalar(0)
       if(seat){pos.set(seat.x+0.8,seat.y+.02,seat.z)}
       yaw=-Math.PI*.35;pitch=-.05
       penthouseActivity={kind:'sofa',pos:seat}
       power=1
       notify('PENTHOUSE LOUNGE   /   Relaxing on sofa · [G] or [WASD] to stand up',2.4)
     },
     toggleTelescope:(scope)=>{
       if(penthouseActivity?.kind==='telescope'){
         penthouseActivity=null
         notify('SKYLINE TELESCOPE   /   Exited harbor view',1.4)
         return
       }
       flying=false;landed=true;diving=false;vel.setScalar(0)
       yaw=Math.PI*.22;pitch=-.08
       penthouseActivity={kind:'telescope',pos:scope}
       notify('SKYLINE TELESCOPE   /   Panoramic Manhattan zoom · Move mouse or [G]/[Esc] to exit',2.4)
     },
     cycleJukebox:(mood)=>{
       jukeboxTrack=(jukeboxTrack+1)%JUKEBOX_TRACKS.length
       const tr=JUKEBOX_TRACKS[jukeboxTrack]
       if(tr.notes)playJukeboxPulse(tr.notes)
       notify(`VINYL JUKEBOX   /   ${tr.label} · Mood: ${mood?.label||'STARK CYAN'}`,2.2)
     },
     cyclePenthouseWeather:()=>{
       nextPlayLighting()
       changeWeather()
       notify('SKY & WEATHER CONSOLE   /   Updated Manhattan skyline lighting & weather',2.0)
     },
     openHall:()=>hall?.enter?.(suit),
     openTech:()=>progression?.open?.(),
     launchCars:()=>visitGrandPrix(true),
     launchExit:launchFromGarageExit,
     launchHangar:launchFromHangarExit,
     onFloorSelect:handleStarkElevatorFloor,
     onReleaseLock:()=>{
       lmb=rmb=false
       lockGuard.markIntentionalExit(document.pointerLockElement===canvas)
     },
     onCloseOverlay:reclaimLockAfterOverlay,
     notify,
     launchBalcony:()=>{
       if(!prehensile.calling)prehensile.callArmor(pos,yaw,{airborneLaunch:true,suitIndex:suit})
     }
   }
 }
 by('starkTowerBtn')?.addEventListener('click',()=>enterCityWithLoader('Initializing Stark Tower Penthouse & Hangar…',()=>{play();visitPenthouse()}))
 function fireMultiTargetSalvo(){
   if(!ensureSkillLimbAvailable('salvo'))return
   if(multiSalvoCD>0){notify(`MULTI-LOCK SALVO   /   ${multiSalvoCD.toFixed(1)}s`,.8);return}
   hero.triggerHardpoint?.('salvo',1.45)
   const cap=suitForge?.modifiers?.multiLockCap||4
   const camDir=camera.getWorldDirection(new V()).normalize()
   const list=hostiles()
   const locked=[]
   for(const h of list){
     const hp=Array.isArray(h.pos)?new V(h.pos[0],h.pos[1]+1.1,h.pos[2]):h.pos
     if(!hp)continue
     const dist=camera.position.distanceTo(hp)
     if(dist<2||dist>SKILL_TARGET_LOCK_RANGE)continue
     const dot=hp.clone().sub(camera.position).divideScalar(dist).dot(camDir)
     if(dot>0.72)locked.push({dot,hp})
   }
   locked.sort((a,b)=>b.dot-a.dot)
   const targets=locked.slice(0,cap).map(x=>x.hp)
   if(!targets.length){
     const sight=actions.sight(camera.position,camDir,680)
     const aimEnd=sight?sight.point:camera.position.clone().addScaledVector(camDir,220)
     const right=new V(1,0,0).applyQuaternion(camera.quaternion)
     const perpUp=new V().crossVectors(right,camDir).normalize()
     const n=Math.min(4,cap)
     for(let i=0;i<n;i++){
       targets.push(aimEnd.clone().addScaledVector(right,(i-(n-1)*.5)*.65).addScaledVector(perpUp,(i%2?1:-1)*.32))
     }
   }
   multiSalvoCD=3.4
   const salvoMult=suitForge?.modifiers?.salvoMult||1
   const launchFrom=eye()
   for(let i=0;i<targets.length;i++){
     const t=targets[i]
     projectiles.launch(launchFrom.clone().add(new V((i%2?-.4:.4),.35,0)),t,kit.damage*.85*salvoMult,kit.color)
   }
   castWingman?.update(0,time,pos,yaw,vel,true)
   sound.combat('orb')
   notify(`SHOULDER MICRO-MISSILES   /   ${targets.length} TARGETS LOCKED!`,1.3)
 }

 prehensile=createPrehensileSuit(scene,{
   suits,finishes,statue:i=>bay.statue?.(i)??null,hero,land,trace,fx,sound,notify,voice:speakLine,
   onSuitSync:idx=>{
     if(typeof idx==='number'&&idx>=0&&idx<suits.length&&idx!==suit)setSuit(idx,false,true)
   },
   onComplete:(airborne,completedSuit)=>{
     if(typeof completedSuit==='number'&&completedSuit!==suit)setSuit(completedSuit,false,true)
     flying=!!airborne;landed=!airborne;diving=false
     if(airborne){
       vel.y=Math.max(vel.y,8)
       vel.addScaledVector(direction(yaw,0),22)
     }
   }
 })
 atmosphere=createAtmosphereAndUnibeam(scene,{
   hero,trace,fx,sound,notify,voice:speakLine,
   damageArea:damageAll,
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)}
 })
 chargedBeamFx=createChargedBeamFx(scene,hero)
 wristLaserFx=createWristLaserFx(scene,hero)
 rivals=createRivalsSystem({
   scene,hero,trace:actions.aimTrace,fx,sound,notify,voice:speakLine,missiles,
   damageArea:damageAll,
   damageBuilding:(pt,r,dirVec,hit)=>{
     const n=breakAt(pt,r,dirVec,true,'',hit?.building?hit:null,true)
     if(n)debris.hit(pt,hit?.normal??up,.9)
     return n
   },
   getHostiles:hostiles,
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)}
 })
 model51=createModel51System({
   scene,hero,trace:actions.aimTrace,fx,sound,notify,voice:speakLine,missiles,
   damageArea:damageAll,
   damageBuilding:(pt,r,dirVec,hit)=>{
     const n=breakAt(pt,r,dirVec,true,'',hit?.building?hit:null,true)
     if(n)debris.hit(pt,hit?.normal??up,.9)
     return n
   },
   getHostiles:hostiles,
   onShake:(s,g)=>{shake=Math.max(shake,s);glare=Math.max(glare,g)},
   onHeal:n=>actions.heal(n),
   onModeChange:(_nextMode,skinId)=>{
     if(suit===35)applyModel51Skin(skinId,false)
   }
 })
 by('model51Bar')?.addEventListener('click',e=>{
   const btn=e.target.closest('[data-m51]')
   if(!btn||mode!=='play'||!kit?.model51||veronica?.active||actions.dead)return
   e.stopPropagation()
   btn.blur()
   sound.init()
   const slot=btn.dataset.m51
   if(slot==='mode')model51.cycleMode(1)
   else if(slot==='lmb')model51.firePrimary(pos,eye(),heading,1,camera.position,camera.getWorldDirection(new V()).normalize(),powerRouter?.mode||'balanced',false)
   else if(slot==='rmb')model51.triggerBeamPulse()
   else if(slot==='drones')model51.triggerDrones()
   else if(slot==='missiles')model51.triggerMissiles()
   else if(slot==='katana'){
     const acted=actions.input('KeyY',yaw,landed&&!flying,true)
     if(acted)model51.onKatanaSlash?.(pos,vel,camera.getWorldDirection(new V()).normalize())
   }
   else if(slot==='overdrive')model51.triggerOverdrive()
   else if(slot==='ult')model51.triggerUltimate()
 })
 function launchBossFight(){
   arena.clear();course.clear();f1.clear()
   play(false,false,true,false,false)
   streetStart();pitch=-.05;flying=true;landed=false;pos.y+=2.4
   bosses.spawn(null,pos,yaw)
 }
 const arena=makeArena({incidents:actions.incidents,notify,sound,
   onWaveClear:wave=>{
     actions.heal(45);power=1
     if(wave%3===0&&!bosses.active)bosses.spawn(null,pos,yaw)
   }})
 by('patrol').onclick=()=>enterCityWithLoader('Initializing Manhattan patrol grid…',()=>{arena.clear();bosses.clear();play(false,false,true)})
 by('arena').onclick=()=>enterCityWithLoader('Deploying Midtown combat arena…',()=>{
   if(mode==='pause'){
     if(pier.riding)leaveRide()
     if(invasion.active)invasion.reset()
     course.clear();actions.clear();bosses.clear()
   }
   play(false,false,true,false,false)
   if(!actions.incidents.active){course.clear();streetStart();pitch=-.075;actions.start(yaw)}
   if(lighting==null&&(view.dusk||view.night))view.setLightPhase('day')
   arena.start(pos,yaw,true)
 })
 const hall=createHall({suits,finishes,sound,hero,canvas,statue:i=>bay.statue?.(i)??null,environment:bay.scene.environment,
   onEquip:i=>{setSuit(i,false,true);notify(suits[i].title+'   /   Equipped',1.0)},
   onOutfitChange:o=>{prehensile?.setOutfit(o.id,{persist:false,silent:true})},
   onLaunch:m=>{document.body.dataset.mode='home';if(m==='boss')launchBossFight();else by(m)?.click()},
   onExit:()=>{document.body.dataset.mode=mode}})
 if(by('hallExit'))by('hallExit').onclick=()=>hall.exit()
 if(by('hallPoseBtn'))by('hallPoseBtn').onclick=()=>hall.cycleShowcasePose()
 if(by('hallLightBtn'))by('hallLightBtn').onclick=()=>hall.cycleLightingMood()
 for(const btn of document.querySelectorAll('[data-hall-wing]'))btn.onclick=()=>hall.setWing(Number(btn.dataset.hallWing))
 for(const btn of document.querySelectorAll('[data-tony-outfit]'))btn.onclick=()=>hall.setOutfit(btn.dataset.tonyOutfit)
 for(const btn of document.querySelectorAll('#hallConsole [data-launch]'))btn.onclick=()=>{
   const target=btn.dataset.launch
   hall.exit()
   if(target==='boss')launchBossFight();else by(target)?.click()
 }
 // Stark Tower B1 Garage & Hall of Armor centerpiece Suit Switcher gantry.
 let garageSuitUp=null
 const gantry=createGantry(scene,{suits,finishes,padPos:STARK_GARAGE_GANTRY_POS,isInterior:true,
   omitArms:true,
   isBusy:()=>!!garageSuitUp?.active,
   checkIntact:()=>true,
   heal:n=>actions.heal(n),recharge:inc=>{power=Math.min(1,power+inc)},getPower:()=>power,
   getHp:()=>actions.stats().hp,getSuit:()=>suit,
   onSwap:i=>{
     if(garageSuitUp){
       garageSuitUp.start(i)
       return true
     }
     setSuit(i,false,true)
     return false
   },
   onReleaseLock:()=>{
     lmb=rmb=false
     lockGuard.markIntentionalExit(document.pointerLockElement===canvas)
   },
   onClose:()=>{
     if(mode==='play'&&!actions.dead&&!overlayOpen())requestLock()
   },
   notify,sound,fx})
 if(gantry?.root)gantry.root.visible=false
 garageSuitUp=createGarageSuitUp(scene,{
   padPos:STARK_GARAGE_GANTRY_POS,
   deckOffsetY:0.16,
   suits,
   finishes,
   getMaxAnisotropy:()=>view.renderer.capabilities.getMaxAnisotropy(),
   getMuted:()=>!!(model.audio.muted||model.audio.master<=0),
   fx,
   onStart:()=>{
     gantry.closeSwitcher(false)
     worldExp?.garage?.closeElevator?.(false)
     if(veronica?.active||veronica?.dropping)veronica.reset()
     if(prehensile?.active)prehensile.reset()
     visorOff()
     clearKeys();lmb=rmb=winding=queuedShot=lmbTapPending=tapRepulsorPulse=false
     resetWristLaserState(wristLaserState,false);wristLaserFx?.reset()
     if(document.pointerLockElement===canvas){
       lockGuard.markIntentionalExit(true)
       document.exitPointerLock?.()
     }
     pos.set(STARK_GARAGE_GANTRY_POS.x,STARK_GARAGE_GANTRY_POS.y+0.16,STARK_GARAGE_GANTRY_POS.z)
     vel.setScalar(0)
     flying=false;landed=true;diving=false
     yaw=Math.PI;pitch=-0.05
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     hero.root.visible=false
     shade.visible=false
   },
   onComplete:(completedSuit)=>{
     setSuit(completedSuit,false,true)
     if(prehensile?.active)prehensile.reset()
     actions.setHp(100);power=1
     restoreAllLimbs(limbState)
     pos.set(STARK_GARAGE_GANTRY_POS.x,STARK_GARAGE_GANTRY_POS.y+0.16,STARK_GARAGE_GANTRY_POS.z)
     vel.setScalar(0)
     flying=false;landed=true;diving=false
     yaw=Math.PI;pitch=-0.05
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     hero.root.visible=true
     camera.fov=56;camera.updateProjectionMatrix()
     notify(`Stark Gantry   /   Equipped ${suits[completedSuit]?.title||'Armor'} · Systems 100%`,1.9)
     reclaimLockAfterOverlay()
   }
 })
 const visor=createJarvisVisor({camera,sound,notify})
 function visorOff(){if(visor.active){visor.set(false,true);if(!prehensile?.active)hero.root.visible=true}}
 by('retry').onclick=()=>{
   const retryBossId=!invasion.active&&!arena.active&&bosses?.active?bosses.lastId:null
   play(false,true,!!retryBossId||actions.incidents.active)
   if(retryBossId){
     streetStart();pitch=-.05;flying=true;landed=false;pos.y+=2.4
     bosses.spawn(retryBossId,pos,yaw)
   }
 }
 by('course').onclick=()=>enterCityWithLoader('Aligning flight course gates…',()=>{arena.clear();if(course.active){course.clear();play()}else play(true)})
 by('restart').onclick=()=>play(false,true)
 by('next').onclick=()=>setSuit(suit+1);by('prev').onclick=()=>setSuit(suit-1)
 by('hangar').onclick=menu
 function inspect(){
   if(mode!=='home')return
   if(bay.isOverview)overview(false)
   zoomTarget=1-zoomTarget;by('zoom').lastElementChild.textContent=zoomTarget?'Full suit':'Inspect suit'
   document.body.classList.toggle('inspecting',!!zoomTarget)
 }
 by('zoom').onclick=inspect
 by('assemble').onclick=suitUp
 by('inspect').ondblclick=e=>{if(!bay.isOverview||bay.pick(e.clientX,e.clientY,camera)<0)inspect()}
 by('inspect').onpointerdown=e=>{grab=e.clientX;gripTravel=0;e.currentTarget.setPointerCapture(e.pointerId)}
 by('inspect').onpointermove=e=>{if(grab!==null){gripTravel+=Math.abs(e.clientX-grab);displayYaw+=(e.clientX-grab)*.012;grab=e.clientX}}
 by('inspect').onpointerup=e=>{
   if(grab===null||gripTravel>5||mode!=='home')return
   if(!bay.isOverview)return
   const n=bay.pick(e.clientX,e.clientY,camera)
   if(n>=0&&suit!==n)setSuit(n)
 }
 by('inspect').onlostpointercapture=()=>grab=null
 by('lightMode').onclick=()=>{cycleLighting();sound.click()}
 function confirmSuit(){
   if(mode!=='home'||!bay.isOverview)return
   overview(false);sound.click();by('start').focus({preventScroll:true})
 }
 by('equipArmor').onclick=confirmSuit
 function changeWeather(){
   const w=view.weather
   const name=w.next(mode!=='play')
   const caption=w.label
   const ui=by('weatherMode')
   ui.dataset.weather=name
   ui.querySelector('span').textContent=caption
   ui.title='Weather [O] · '+w.label
   ui.setAttribute('aria-label','Weather · '+w.label)
   if(mode==='play')notify('Weather · '+w.label,1.4)
   if(mode==='pause')view.render(time,pos,0,0,vel)
   sound.click()
 }
 by('weatherMode').onclick=changeWeather
 by('sound').onclick=mute
 const records=createRecordsTracker()
 const recordF1RaceLap=sec=>{
   const prev=records.records.f1BestLapSec
   const res=records.recordF1Lap(sec)
   if(res.isRecord&&prev==null)return ' · NEW PB'
   const delta=formatLapDelta(sec,prev)
   return delta?' · '+delta:''
 }
 const f1LapHooks={
   onLap:ev=>recordF1RaceLap(ev?.lapTime),
   onFinish:ev=>recordF1RaceLap(ev?.bestLap)
 }
 let lastLockObj=null
 function overlayOpen(){
   return !!(skillWheel?.isOpen||radialWheel?.isOpen||progression?.isOpen||keybinds?.isOpen||suitForge?.isOpen||starkArcade?.isOpen||starkChess?.isOpen||photoMode?.active||gantry?.isSwitcherOpen||garageSuitUp?.active||worldExp?.garage?.isElevatorOpen||hall?.active)
 }
 const lockGuard=createLockGuard({onPause:pause})
 document.addEventListener('pointerlockchange',()=>{
   lockGuard.handlePointerLockChange({
     locked:!!document.pointerLockElement,
     overlayOpen:overlayOpen(),
     mode,
     dead:actions.dead
   })
 })
 addEventListener('blur',()=>{clearKeys();pause()})
 addEventListener('contextmenu',e=>e.preventDefault())
 addEventListener('auxclick',e=>{if(shouldSuppressAuxClick({button:e.button,mode}))e.preventDefault()})
 const hulkbusterIndex=suits.findIndex(s=>s.hulkbuster)
 function veronicaDrop(){
   if(veronicaCD>0||hulkbusterIndex<0)return notify('Veronica orbital pod   /   '+veronicaCD.toFixed(1)+'s',.8)
   priorVeronicaSuit=suit
   const dropFrom=pos.clone().addScaledVector(up,48),hitAt=eye()
   fx.shot(dropFrom,hitAt,false);fx.flash(hitAt,0xffb347,3.4,.22);fx.wave(hitAt,18)
   if(actions.incidents.active)actions.incidents.area(hitAt,14,95*kit.damage,down,'slam')
   if(bosses?.active)bosses.damage(hitAt,14,95*kit.damage)
   if(!flying&&landed&&!launchAssist)city.gust?.(pos,18)
   setSuit(hulkbusterIndex,false,true)
   actions.heal(55);power=1;veronicaCD=14;shake=.34;glare=.88;sound.impact(true)
   notify('VERONICA   /   Mark 44 Hulkbuster deployed · Ctrl+Enter Eject',1.6)
 }
 function ejectHulkbuster(){
   const back=priorVeronicaSuit>=0?priorVeronicaSuit:0
   priorVeronicaSuit=-1
   fx.wave(eye(),10);fx.flash(eye(),0x7be9ff,2.2,.14)
   setSuit(back,false,true)
   flying=true;landed=false;vel.y=Math.max(vel.y,13);pos.y+=.16
   notify('Hulkbuster ejected   /   '+kit.title+' active',1.3)
   return true
 }
 function seismicBreaker(){
   if(breakerCD>0){notify('Seismic overdrive   /   '+breakerCD.toFixed(1)+'s',.8);return false}
   if(!actions.startAction('slam'))return false
   breakerCD=8.5
   const fwd=direction(yaw,0),impact=eye().addScaledVector(fwd,2.4),r=24*kit.damage
   const bossHit=bosses?.active?bosses.damage(impact,r,140*kit.damage):0
   if(breakAt(impact,r,direction(yaw,-.2),false,'',null,bossHit>0))debris.hit(impact,up,2.2,true)
   if(actions.incidents.active)actions.incidents.area(impact,r,140*kit.damage,fwd,'slam')
   fx.wave(impact,r);fx.hit(impact,up,2.4);fx.flash(impact,0xffa63a,3.4,.2)
   city.gust?.(impact,26);sound.impact(true);shake=.42;glare=.95
   notify('Hulkbuster   /   Seismic overdrive breaker',1.2)
   return true
 }
 function toggleCamo(){
   if(!stealthCamoOn&&stealthCD>0){notify('Optical camo   /   '+stealthCD.toFixed(1)+'s',.8);return false}
   stealthCamoOn=!stealthCamoOn
   ambushReady=stealthCamoOn
   if(!stealthCamoOn)stealthCD=3.2
   sound.click()
   notify(stealthCamoOn?'Stealth camo   /   Cloaked · Next hit deals 2.2×':'Stealth camo   /   Deactivated',1.2)
   return true
 }
 addEventListener('keydown',e=>{
   let k=e.code
   if(hall.active)return
   if(garageSuitUp?.active){
     if(k==='Space'||k==='Escape'){e.preventDefault();garageSuitUp.skip();return}
     if(k==='KeyM'){e.preventDefault();mute();return}
     return
   }
   if(options.visible){if(k==='Escape'){e.preventDefault();options.close()}return}
   if(worldExp?.garage?.isElevatorOpen){
     if(k==='Escape'||keybinds.matches('interact',e)){e.preventDefault();worldExp.garage.closeElevator(true);return}
     if(k==='Digit1'){e.preventDefault();worldExp.garage.closeElevator(false);handleStarkElevatorFloor('penthouse');return}
     if(k==='Digit2'){e.preventDefault();worldExp.garage.closeElevator(false);handleStarkElevatorFloor('hangar');return}
     if(k==='Digit3'){e.preventDefault();worldExp.garage.closeElevator(false);handleStarkElevatorFloor('lobby');return}
     return
   }
   if(gantry.isSwitcherOpen){
     const typing=document.activeElement&&(document.activeElement.tagName==='INPUT'||document.activeElement.tagName==='TEXTAREA')
     if(k==='Escape'){e.preventDefault();gantry.closeSwitcher(true);return}
     if(typing)return
     if(keybinds.matches('interact',e)){e.preventDefault();gantry.closeSwitcher(true);return}
     return
   }
   if(k==='Comma'&&!e.shiftKey&&e.key!=='<'&&!stats.open&&!by('guide').open&&!e.repeat&&!e.ctrlKey&&!e.metaKey){
     e.preventDefault();options.open();return
   }
   if((k==='F4'||k==='F3'&&e.ctrlKey)&&!e.altKey&&!e.metaKey){
     e.preventDefault()
     if(!e.repeat){meter.hidden=!meter.hidden;options.saveMeter(!meter.hidden);meter.textContent='FPS';frames=msTotal=0}
     return
   }
   if(stats.open)return
   if(['AltLeft','AltRight','Space','ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Tab'].includes(k)&&mode==='play')e.preventDefault()
   if(e.repeat)return
   if(k==='ControlLeft'||k==='ControlRight'){
     if(mode==='play'&&!actions.dead&&!pier.riding&&!f1.driving&&!prehensile?.active){
       ctrlTap=true;ctrlTapAt=performance.now();ctrlChordUsed=false
       keys.add(k)
     }
     return
   }
   if(e.ctrlKey&&!['KeyW','KeyS','KeyD','Space','ShiftLeft','ShiftRight'].includes(k))ctrlChordUsed=true
   if(suitForge?.isOpen){
     if(k==='Escape'||(k==='KeyF'&&e.ctrlKey)){e.preventDefault();suitForge.close()}
     return
   }
   if(k==='KeyF'&&e.ctrlKey&&!e.metaKey&&!e.altKey&&mode!=='boot'){
     e.preventDefault();suitForge?.open();return
   }
   if(by('guide').open){
     if(k==='KeyH'||k==='Escape'){e.preventDefault();manual.dismiss(k==='KeyH')}
     return
   }
   if(pier.riding&&k!=='KeyM'&&k!=='KeyN'&&k!=='KeyO'){
     if(k==='Enter'||k==='Escape'){e.preventDefault();leaveRide()}
     else if(k==='KeyP')pause()
     return
   }
   if(mode==='play'&&f1.driving&&k!=='KeyM'&&k!=='KeyN'&&k!=='KeyO'&&k!=='KeyH'&&k!=='F4'){
     keys.add(k)
     if(k==='Escape'||k==='KeyP'){e.preventDefault();pause()}
     else if(k==='KeyF'||k==='Enter'){e.preventDefault();exitF1Car()}
     else if(k==='KeyX'||(k==='KeyE'&&e.ctrlKey)){
       e.preventDefault()
       const spd=Math.max(22,Math.hypot(vel.x,vel.z))
       exitF1Car()
       vel.set(-Math.sin(yaw)*spd,20,-Math.cos(yaw)*spd)
       flying=true;landed=false
       veronica?.triggerMidAirSuitUp(pos,'F1 COCKPIT EJECT LAUNCH')
       sound.sonicBoom?.()
       notify('F1 SUIT-EJECT LAUNCH!',1.4)
     }
     else if(k==='KeyV'&&!e.repeat){
       const cam=f1.toggleCameraMode()
       notify('F1 Camera   /   '+(cam==='tcam'?'Onboard Broadcast T-Cam':'Dynamic Chase Cam'),1.1)
     }
     else if(k==='KeyR'&&!e.repeat){
       f1.resetCarToTrack()
       notify('Stark GP #01   /   Recovered to Track Center',1.0)
     }
     else if(k==='KeyG'&&e.ctrlKey&&!e.altKey&&!e.metaKey){
       e.preventDefault();enterF1Car({startRaceNow:true,snapToGrid:true})
     }
     return
   }
   if(k==='KeyH'&&!(mode==='play'&&e.ctrlKey)){manual.open();return}
   if(k==='KeyM'&&!(mode==='play'&&e.ctrlKey)){mute();return}
   if(k==='KeyO'){if(!e.repeat)changeWeather();return}
   if(k==='KeyN'){if(mode==='play'){nextPlayLighting();sound.click()}else by('lightMode').click();return}
   if(mode==='home'&&k==='KeyY'){suitUp();return}
   if(mode==='home'&&(k==='KeyG'||k==='Escape'&&bay.isOverview)){overview(!bay.isOverview);return}
   if(mode==='home'&&bay.isOverview){
     if(/^Digit[1-9]$/.test(k)){setSuit(Number(k.slice(-1))-1);return}
     if(k==='ArrowLeft'||k==='ArrowRight'){
       e.preventDefault();setSuit(suit+(k==='ArrowRight'?1:-1));return
     }
     if(k==='Enter'&&(!document.activeElement?.matches('button')||document.activeElement.matches('#next,#prev,#gallery'))){
       e.preventDefault();confirmSuit();return
     }
   }
   if(mode!=='play'){
     if(k==='Enter'&&document.activeElement.tagName!=='BUTTON')play()
     if(mode==='pause'&&k==='KeyP')play()
     return
   }
   if(actions.dead){
     if(k==='KeyR'||k==='Enter')by('retry').click()
     else if(k==='Escape'||k==='KeyP')pause()
     return
   }
   // Stark tactical shortcuts (Ctrl + Key) & HUD toggles
   if(k==='F3'&&!e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
     e.preventDefault()
     visor.toggleThird(kit)
     if(!prehensile.active)hero.root.visible=true
     return
   }
   if(k==='CapsLock'||k==='F2'){
     e.preventDefault()
     visor.toggle(kit)
     if(!visor.fpv&&!prehensile.active)hero.root.visible=true
     return
   }
   // Real-Time Arc Reactor Power Diversion (` or [ / ])
   if(k==='Backquote'||k==='BracketLeft'||k==='BracketRight'){
     e.preventDefault()
     powerRouter?.cycle(k==='BracketLeft'?-1:1)
     sound.click()
     return
   }
   if(e.ctrlKey&&!e.metaKey&&!e.altKey){
     if(k==='KeyU'){e.preventDefault();if(!actions.incidents.active){notify('Switch to City Patrol mode for bosses & events',1.6);return}bosses.spawn('ultron',pos,yaw);return}
     if(k==='KeyV'){e.preventDefault();veronica?.deployOrEject(pos);castWingman?.speak('veronica_drop');return}
     if(k==='KeyT'){e.preventDefault();visitPenthouse();return}
     if(k==='KeyM'){e.preventDefault();if(!actions.incidents.active){notify('Switch to City Patrol mode for rescue alerts',1.6);return}setActiveMap('city');jarvisVoice.dispatchAlert(pos,kit);return}
     if(k==='KeyB'){e.preventDefault();if(!actions.incidents.active){notify('Switch to City Patrol mode for bosses & events',1.6);return}bosses.spawn(null,pos,yaw);return}
     if(k==='KeyP'){e.preventDefault();photoMode.toggle();return}
     if(k==='KeyL'){e.preventDefault();progression.toggle();return}
     if(k==='KeyJ'){e.preventDefault();if(!actions.incidents.active){notify('Switch to City Patrol mode for crimes & events',1.6);return}dynamicEvents.spawn();return}
     if(k==='KeyO'){e.preventDefault();changeWeather();nextPlayLighting();notify('SKY / WEATHER CYCLED',1.1);return}
     if(k==='Digit0'){e.preventDefault();setActiveMap('city');recallTower();return}
     if(k==='KeyX'){
       e.preventDefault()
       if(pier.riding||invasion.active)return
       if(prehensile.active){
         if(gantry.occupied&&garageSuitUp)garageSuitUp.start(suit)
         else prehensile.callArmor(pos,yaw)
       }
       else{
         if(veronica?.active||veronica?.dropping)veronica.reset()
         visorOff()
         lmb=rmb=winding=queuedShot=lmbTapPending=tapRepulsorPulse=false
         resetWristLaserState(wristLaserState,false);wristLaserFx?.reset()
         pitch=clamp(pitch,-.55,.45)
         heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
         prehensile.stepOut({suit,pos,vel,yaw,onStepOut:()=>{flying=false;landed=true;diving=false}})
       }
       return
     }
   }
   if(starkArcade?.isOpen){
     if(k==='Escape'){e.preventDefault();starkArcade.close()}
     return
   }
   if(starkChess?.isOpen){
     if(k==='Escape'){e.preventDefault();starkChess.close()}
     return
   }
   if(penthouseActivity&&(k==='Escape'||k==='Space'||k==='KeyW'||k==='KeyA'||k==='KeyS'||k==='KeyD')){
     const exited=penthouseActivity.kind
     penthouseActivity=null
     if(k==='Escape'){e.preventDefault();notify(exited==='sofa'?'PENTHOUSE LOUNGE   /   Stood up':'SKYLINE TELESCOPE   /   Exited',1.2);return}
   }
   if(skillWheel.isOpen&&k==='Escape'){e.preventDefault();skillWheel.close(false);return}
   if(radialWheel.isOpen&&(k==='Escape'||keybinds.matches('radialWheel',e))){
     e.preventDefault();radialWheel.close();return
   }
   if(progression.isOpen&&k==='Escape'){e.preventDefault();progression.close();return}
   if(keybinds.isOpen&&k==='Escape'){e.preventDefault();keybinds.close();return}
   if(photoMode.active){
     if(k==='Escape'||(k==='KeyP'&&e.ctrlKey)){e.preventDefault();photoMode.close()}
     return
   }
   if(keybinds.matches('radialWheel',e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
     e.preventDefault();radialWheel.toggle();return
   }
   // Dedicated step-out keybind (default `<`, supports US Shift+, and ISO IntlBackslash <, customizable)
   if(keybinds.matches('stepOut',e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
     e.preventDefault()
     if(!prehensile.active&&!pier.riding&&!invasion.active){
       if(veronica?.active||veronica?.dropping)veronica.reset()
       visorOff()
       lmb=rmb=winding=queuedShot=lmbTapPending=tapRepulsorPulse=false
       resetWristLaserState(wristLaserState,false);wristLaserFx?.reset()
       pitch=clamp(pitch,-.55,.45)
       heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
       prehensile.stepOut({suit,pos,vel,yaw,onStepOut:()=>{flying=false;landed=true;diving=false}})
     }
     return
   }
   if(prehensile.active){
     keys.add(k)
     if(k==='Escape'||k==='KeyP')pause()
     else if(k==='KeyC'&&!e.repeat){
       const chosen=prehensile.cycleOutfit(e.ctrlKey?-1:1)
       hall.setOutfit(chosen.id,{silent:true,preview:false,persist:false})
     }
     else if(keybinds.matches('interact',e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
       e.preventDefault()
       if(gantry.occupied){
         gantry.toggleSwitcher()
       }else if(!prehensile.broken&&worldExp?.interact?.(pos,makeWorldInteractHandlers())){
         sound.click?.()
       }
     }
     else if(k==='Enter'){
       if(prehensile.broken){
         let nextSuit=Math.floor(Math.random()*suits.length)
         if(suits.length>1&&nextSuit===suit)nextSuit=(nextSuit+1)%suits.length
         actions.setHp(100);power=1
         if(gantry.occupied&&garageSuitUp)garageSuitUp.start(nextSuit)
         else prehensile.callArmor(pos,yaw,{suitIndex:nextSuit})
       }else{
         if(gantry.occupied&&garageSuitUp)garageSuitUp.start(suit)
         else prehensile.callArmor(pos,yaw)
       }
     }
     else if(k==='KeyR'){prehensile.reset();reset()}
     return
   }
   const inStarkInterior=activeMap==='city'&&['penthouse','hangar','garage'].includes(biomeAt(pos,activeMap).id)
   const wantStarkInteract=keybinds.matches('interact',e)||(inStarkInterior&&k==='KeyE'&&!flying&&!actions.holding&&!kit?.rivals&&!kit?.model51)
   if(wantStarkInteract&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
     if(gantry.occupied){e.preventDefault();gantry.toggleSwitcher();return}
     if(workshopNpcs?.interact(pos)){e.preventDefault();return}
     if(worldExp?.interact?.(pos,makeWorldInteractHandlers())){e.preventDefault();sound.click?.();return}
     if(inStarkInterior){
       e.preventDefault()
       if(k==='KeyG')notify('STARK TOWER   /   Walk closer to Suit-Up Gantry, Forge, Tech Terminal, Launch Pad, or Glass Elevator',1.6)
       return
     }
   }
   if(k==='Backspace'||k==='Home'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
     e.preventDefault();recallTower();return
   }
   if(k==='Tab'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
     const picked=pickLockTarget({origin:eye(),dir:heading,candidates:buildLockCandidates(),lockedId:lockedTargetId,cycle:true,maxRange:SKILL_TARGET_LOCK_RANGE,minDot:.05})
     lockedTargetId=picked.lockedId
     actions.setFocused(!!lockedTargetId)
     if(picked.target){
       sound.lockChime?.()
       notify(`TARGET LOCK   /   ${picked.target.label} · ${Math.round(picked.target.dist)} m`,.95)
     }else{
       notify(picked.count>0?'Target focus   /   Off':'Target focus   /   No hostiles in cone',.85)
     }
     return
   }
   if(k!=='KeyT'&&!((kit?.rivalsEndgameModel||kit?.model51)&&!veronica?.active)&&shouldBlockDirectSkillKey({
     code:k,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey,
     isTrusted:e.isTrusted,mode,dead:actions.dead,riding:pier.riding,
     driving:f1.driving,tonyActive:!!prehensile?.active,
     pierCycleReady:freeRoam()&&!!pier.offer(pos)
   }))return
   if(kit?.model51){
     if(k==='Digit7'&&e.altKey){visitMeridian();return}
     if(k==='KeyG'&&e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();visitGrandPrix(true);return}
     if(k==='KeyG'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){visitPier();return}
     if(k==='Escape'||k==='KeyP'){pause();return}
     if(k==='KeyR'){
       if(!e.ctrlKey){model51.cycleMode(e.shiftKey?-1:1);return}
       e.preventDefault()
       if(invasion.active)play(false,true);else reset()
       return
     }
     if(k==='KeyE'){
       if(actions.holding){actions.input(k,yaw,landed&&!flying);return}
       model51.triggerOverdrive();return
     }
     if(k==='Digit2'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
       e.preventDefault();model51.triggerDrones();return
     }
     if(k==='KeyF'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
       e.preventDefault();keys.add(k)
       model51.triggerMissiles()
       return
     }
     if(k==='KeyF'&&e.altKey){
       diving=false;flying=!flying
       if(flying){if(landed)depart(0);landed=false;vel.y=Math.max(vel.y,11);pos.y+=.12}
       return
     }
     if(k==='KeyQ'||k==='Enter'){
       if(k==='Enter'&&freeRoam()&&(f1.nearCar(pos)||f1.nearGrid(pos))){enterF1Car({startRaceNow:true,snapToGrid:true});return}
       if(k==='Enter'&&!actions.dead&&!course.active&&!invasion.active&&f1.nearCar(pos)){enterF1Car({startRaceNow:false,snapToGrid:false});return}
       if(k==='Enter'&&freeRoam()&&pier.offer(pos)){board();return}
       if(k==='Enter')return
       model51.triggerUltimate();return
     }
     if(k==='Digit9'){
       if(gear.shield())notify('Model 51   /   Chronovium barrier deployed',1.05)
       else notify('Shield   /   recharging',.8)
       return
     }
     if(k==='KeyY'&&freeRoam()&&pier.cycle(pos)){rideInfo();sound.click();return}
     if(!model51.allowsKey(k))return
     keys.add(k)
     if(k==='Digit1')return
     if(k==='Space'&&!flying&&landed)preload=.001
     if(['KeyJ','KeyK','KeyL','KeyT','KeyB','KeyY','Tab'].includes(k)){
       const acted=actions.input(k,yaw,landed&&!flying)
       if(k==='KeyY'&&acted)model51.onKatanaSlash?.(pos,vel,camera.getWorldDirection(new V()).normalize())
     }
     if(flying&&!diving){
       if(handleAirStuntKey(k,e))return
     }
     return
   }
   // Marvel Rivals Iron Man: strictly enforces ONLY his authentic Marvel Rivals skill set!
   if(kit?.rivals){
     const directRivals=!!kit.rivalsEndgameModel
     if(k==='Digit7'&&e.altKey){visitMeridian();return}
     if(k==='KeyG'&&e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();visitGrandPrix(true);return}
     if(k==='KeyG'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){visitPier();return}
     if(k==='Escape'||k==='KeyP'){pause();return}
     if(k==='KeyR'){
       if(!e.ctrlKey){if(!rivals.manualReload())notify(rivals.infiniteAmmo?'Armor Overdrive   /   Infinite Nano Core':'Nano Core   /   '+(rivals.reloading?'Reload already in progress':'Already full'),.85);return}
       e.preventDefault()
       if(invasion.active)play(false,true);else reset()
       return
     }
     if(k==='KeyE'){
       if(actions.holding){actions.input(k,yaw,landed&&!flying);return}
       if(!directRivals&&shouldBlockRivalsOverdriveKey({code:k,isTrusted:e.isTrusted,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey,holding:actions.holding})){
         if(flying&&shockCD<=0&&actions.state.action!=='airdrop'){
           diving=true;diveEnergy=Math.max(diveEnergy,.25);vel.y=Math.min(vel.y,-54)
         }
         return
       }
       rivals.triggerOverdrive();return
     }
     if((k==='KeyF'||(directRivals&&k==='Digit2'))&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
       e.preventDefault();keys.add(k)
       if(directRivals){
         rivals.triggerMicroMissiles(flying&&(boost>.2||pressed('ShiftLeft','ShiftRight')),flying)
       }else{
         skillWheel.triggerActive()
       }
       return
     }
     if(k==='KeyF'&&e.altKey){
       diving=false;flying=!flying
       if(flying){if(landed)depart(0);landed=false;vel.y=Math.max(vel.y,11);pos.y+=.12}
       return
     }
     if(k==='KeyQ'||k==='Enter'){
       if(k==='Enter'&&freeRoam()&&(f1.nearCar(pos)||f1.nearGrid(pos))){enterF1Car({startRaceNow:true,snapToGrid:true});return}
       if(k==='Enter'&&!actions.dead&&!course.active&&!invasion.active&&f1.nearCar(pos)){enterF1Car({startRaceNow:false,snapToGrid:false});return}
       if(k==='Enter'&&freeRoam()&&pier.offer(pos)){board();return}
       if(!directRivals&&shouldBlockDirectEnterSkill({code:k,isTrusted:e.isTrusted,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey}))return
       if(directRivals&&k==='Enter')return
       rivals.triggerUltimate();return
     }
     if(k==='Digit9'&&!directRivals){
       if(gear.shield())notify(kit.title+'   /   Chronovium nanoshield deployed',1.05)
       else notify('Shield   /   recharging',.8)
       return
     }
     if(k==='KeyY'&&freeRoam()&&pier.cycle(pos)){rideInfo();sound.click();return}
     if(directRivals&&(k==='KeyY'||k==='Digit9'))return
     if(!rivals.allowsKey(k))return
     keys.add(k)
     if(k==='Digit1')return
     if(k==='Space'&&!flying&&landed)preload=.001
     if(['KeyJ','KeyK','KeyL','KeyT','KeyB','KeyY','Tab'].includes(k)){
       const acted=actions.input(k,yaw,landed&&!flying)
       if(k==='KeyY'&&acted)rivals.onChronoBlade?.(pos,vel,camera.getWorldDirection(new V()).normalize())
     }
     if(flying&&!diving){
       if(handleAirStuntKey(k,e))return
     }
     return
   }
   if(k==='Digit7'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&(kit?.nano||kit?.rotaryGun)){
     if(nanoGunCD<=0){
       nanoGunTime=2.45;nanoGunCD=5.1;nanoGunShot=0
       notify(kit.title+'   /   Rotary gun deployed',1.0)
     }else notify('Rotary gun   /   '+nanoGunCD.toFixed(1)+'s',.8)
     return
   }
   if(k==='Digit7'&&!e.ctrlKey&&!e.metaKey){visitMeridian();return}
   if(k==='KeyI'&&!e.ctrlKey&&!e.metaKey){
     if((kit?.nano||kit?.modularPod)&&!e.altKey&&document.body.dataset.input!=='gamepad'){
       if(nanoRocketCD<=0){
         nanoRocketTime=kit?.modularPod?.36:.82;nanoRocketCD=kit?.modularPod?3.8:6.2;nanoRocketShot=0
         notify(kit.title+'   /   '+(kit?.modularPod?'Twin micro-rockets':'Rocket pods   /   salvo'),1.0)
       }else notify('Rocket pods   /   '+nanoRocketCD.toFixed(1)+'s',.8)
     }else recallTower()
     return
   }
   if(k==='Digit8'&&(kit?.nano||kit?.heavySlam)){
     if(shockCD>0){notify((kit?.heavySlam?'Seismic slam':'Nanohammer')+'   /   '+shockCD.toFixed(1)+'s',.8);return}
     if(!actions.startAction('shock'))return
     const center=eye(),heavy=!!kit?.heavySlam,r=(heavy?28:kit?.refocuser?25.5:21)*kit.damage,dmg=(heavy?110:kit?.refocuser?94:78)*kit.damage
     if(actions.incidents.active)actions.incidents.area(center,r,dmg,up,'shock')
     const bossHit=bosses?.active?bosses.damage(center,r,dmg):0
     if(breakAt(center,r,up.clone(),false,'',null,bossHit>0))debris.hit(center,up,heavy?2:1.55,true)
     if(kit?.refocuser||heavy)fx.flash(center,heavy?0xffb347:0x7be9ff,3.2,.18)
     if(heavy){fx.wave(center,r*.6);city.gust?.(center,r)}
     fx.wave(center,r);sound.impact(true);shake=heavy?.4:.29;glare=.92;shockCD=heavy?6:4.8
     notify(kit.title+'   /   '+(heavy?'Seismic slam':kit?.refocuser?'Refocused nanohammer':'Nanohammer impact'),1.1);return
   }
   if(k==='Digit9'){
     if(gear.shield()){
       if(kit?.rescueDrones){
         const healed=actions.heal(30)
         fx.wave(eye(),9);fx.flash(eye(),0x9fe8ff,2.2,.14)
         notify(kit.title+'   /   Repair barrier   /   +'+Math.round(healed)+' armor',1.2)
       }else notify(kit.title+'   /   Nanoshield deployed',1.05)
     }else notify('Shield   /   recharging',.8)
     return
   }
   if(k==='Digit0'&&(kit?.nano||kit?.rescueDrones||kit?.autoTurret)){
     if(kit?.rescueDrones){
       if(rescueDroneCD<=0){
         rescueDroneTime=9;rescueDroneCD=16;rescueDroneShot=0
         notify(kit.title+'   /   Drone escort halo',1.1)
       }else notify('Drone halo   /   '+rescueDroneCD.toFixed(1)+'s',.8)
     }else if(kit?.autoTurret){
       if(autoTurretCD<=0){
         autoTurretTime=6;autoTurretCD=12;autoTurretShot=0
         notify(kit.title+'   /   Auto-tracking shoulder gatling',1.1)
       }else notify('Auto-gatling   /   '+autoTurretCD.toFixed(1)+'s',.8)
     }else if(crabCD<=0){
       crabTime=1.6;crabCD=6.5;crabShot=0
       notify(kit.title+'   /   Crab cannon array',1.05)
     }else notify('Crab cannon   /   '+crabCD.toFixed(1)+'s',.8)
     return
   }
   if(k==='KeyG'&&e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();visitGrandPrix(true);return}
   if(k==='KeyG'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){visitPier();return}
   if(k==='KeyY'&&freeRoam()&&pier.cycle(pos)){rideInfo();sound.click();return}
   if(k==='KeyY'&&(kit?.nano||kit?.blades)){actions.input('KeyY',yaw,landed&&!flying);return}
   if(k==='Enter'){
     if(freeRoam()&&pier.offer(pos)){board();return}
     if(freeRoam()&&(f1.nearCar(pos)||f1.nearGrid(pos))){enterF1Car({startRaceNow:true,snapToGrid:true});return}
     if(!actions.dead&&!course.active&&!invasion.active&&f1.nearCar(pos)){enterF1Car({startRaceNow:false,snapToGrid:false});return}
     if(e.ctrlKey&&kit?.veronica){e.preventDefault();veronicaDrop();return}
     if(e.ctrlKey&&kit?.hulkbuster&&priorVeronicaSuit>=0){e.preventDefault();ejectHulkbuster();return}
     if(shouldBlockDirectEnterSkill({code:k,isTrusted:e.isTrusted,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey}))return
     if(kit?.veronica&&(e.ctrlKey||!kit?.nano)){e.preventDefault();veronicaDrop()}
     else if(kit?.nano){
       if(dispCD<=0){
         dispTime=.75;dispCD=7.2;dispFired=false;sound.combat('charge')
         notify(kit.title+'   /   Energy displacer cannon',1.05)
       }else notify('Energy displacer   /   '+dispCD.toFixed(1)+'s',.8)
     }else if(kit?.hulkbuster){
       if(e.ctrlKey&&priorVeronicaSuit>=0){e.preventDefault();ejectHulkbuster()}
       else seismicBreaker()
     }else if(kit?.stealthCamo)toggleCamo()
     else board()
     return
   }
   keys.add(k)
   if(k==='Digit1'){digit1Tap=true;return}
   if(k==='Digit5'){gear.shield();return}
   if(k==='Digit6'){
     if(grapple?.toggleOrThrow(pos,camera.getWorldDirection(new V()).normalize(),suitForge?.modifiers?.grappleMult||1))return
     if(!actions.holding&&!actions.busy&&!diving&&!acro.name&&gear.attach()&&!atmosphere?.iceStalled){
        if(!flying&&landed){fx.wash(pos,kit.color,.55,false);pos.y+=.045;vel.y=Math.max(vel.y,5)}
        flying=true;landed=launchAssist=false;preload=0
     }
     return
   }
   if(k==='KeyE'&&actions.holding){
     actions.input('KeyE',yaw,landed&&!flying)
     return
   }
   if(k==='KeyT'){
     const acted=actions.input('KeyT',yaw,landed&&!flying)
     if(acted){
       if(veronica?.active)progression?.award?.(15,'carThrows')
       return
     }
     if(flying&&!actions.holding&&!veronica?.active&&!actions.incidents.active){
       fireMultiTargetSalvo()
     }
     return
   }
   if(k==='KeyL'&&flying&&!diving){
     const rollSide=(+pressed('KeyD')-pressed('KeyA'))||1
     if(aero.evadeRoll(rollSide,pos,heading,lateral)){
       fx.flash(eye(),kit.color,1.4,.08)
       return
     }
   }
   if(keybinds.matches('signature',e)&&!kit?.rivals&&!kit?.model51&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.isTrusted===false){
     const stormOn=!!(scene.userData.rain?.active||view.weather?.active==='rain')
     suitSigs.trigger({kit,pos,vel,heading,camPos:camera.position,camDir:camera.getWorldDirection(new V()).normalize(),stormActive:stormOn,trace})
     return
   }
   if(k==='KeyJ'&&veronica?.active&&e.isTrusted===false){
     veronica.seismicSlam(pos,camera.getWorldDirection(new V()).normalize())
     return
   }
   if(k==='KeyB'&&veronica?.active&&e.isTrusted===false){
     veronica.jetRam(pos,vel,camera.getWorldDirection(new V()).normalize())
     return
   }
   if(k==='Tab'&&bosses?.active){
     const wp=bosses.cycleWeakpoint?.()
     if(wp)notify(`WEAKPOINT LOCKED  ·  ${wp.label} (2× CRIT)`,1.5)
   }
   if(k==='KeyK'){advancedCombat?.armParry?.(time)}
   if(k==='KeyJ'&&bosses?.clashActive){
     bosses.mashClash?.()
     return
   }
   if(k==='KeyJ'&&bosses?.active&&bosses.current&&bosses.current.hp/bosses.current.maxHp<=.12){
     if(advancedCombat?.tryBossFinisher?.(bosses.current,pos,vel)){
       bosses.hurtBoss(bosses.current.hp+50)
       return
     }
   }
   if(k==='KeyJ'&&flying&&airLungeCD<=0){
     airLungeCD=1.05
     const meleeMult=suitForge?.modifiers?.meleeMult||1
     const lungeDir=camera.getWorldDirection(new V()).normalize()
     const locked=getLockedTarget?.()
     if(locked&&advancedCombat?.triggerMeteorPunch?.(pos,vel,locked,kit.damage*meleeMult))return
     vel.addScaledVector(lungeDir,42)
     const strikePt=eye().addScaledVector(lungeDir,3.2)
     fx.wave(strikePt,6.8);fx.flash(strikePt,kit.color,1.8,.1);sound.impact(false)
     damageAll(strikePt,7.2,52*kit.damage*meleeMult,lungeDir,'shock',true)
     notify('AERIAL MELEE LUNGE!',.9)
   }
   if(k==='Space'&&!flying&&landed&&!atmosphere?.iceStalled)preload=.001
   if(['KeyJ','KeyK','KeyL','KeyB','Digit2','Digit3','Digit4','Tab'].includes(k)){
     const directSkill=k==='Digit2'?'salvo':k==='Digit3'?'fire':k==='Digit4'?'sweep':null
     if(directSkill&&!ensureSkillLimbAvailable(directSkill))return
     const acted=actions.input(k,yaw,landed&&!flying)
     if(acted&&directSkill)hero.triggerHardpoint?.(directSkill,1.5)
   }
   if((actions.state.action==='sweep'||actions.state.action==='nanoblade')&&k!=='KeyR'&&k!=='KeyP'&&k!=='Escape'&&k!=='KeyH'&&k!=='KeyM')return
   if(actions.state.action==='backroll'&&(k==='KeyV'||k==='KeyF'))return
   if(k==='KeyV'&&landed&&!flying&&!atmosphere?.iceStalled){
     if(!ensureFlightLimbAvailable())return
     const vault=pressed('KeyS')&&!actions.busy&&aero.spring(pos,vel,direction(yaw,0))
     flying=true;landed=false
     if(vault){pos.y+=.008;preload=0}
     else{vel.y=6;vel.addScaledVector(direction(yaw,0),12);pos.y+=.09}
   }
   if(flying&&!diving){
     if(handleAirStuntKey(k,e))return
   }
   if(k==='KeyU'&&!flying&&!manual.pinned)notify(hintFor(jumpTip,psJump,padJump),1.25)
   if(k==='KeyR'){
     if(!e.ctrlKey&&hasDamagedLimb()){
       if(!e.repeat)notify(landed&&!flying?(isNanotechArmor(kit)?'NANO FIELD REPAIR   /   Hold [R] to reconstruct torn armor plates…':'FIELD REPAIR   /   Hold [R] to repair torn armor plates…'):'LAND FIRST   /   Hold [R] on ground to repair armor pieces',1.3)
       return
     }
     if(invasion.active)play(false,true);else reset();return
   }
   if(k==='KeyX'&&ruptureCD<=0&&actions.startAction('fracture')){
     if(!ensureSkillLimbAvailable('fracture'))return
     hero.triggerHardpoint?.('fracture',1.4)
     rupture={age:0,stage:0}
     ruptureCD=6
     sound.click()
   }
   if(k==='KeyE'&&flying){
      if(actions.holding)actions.input(k,yaw)
      else if(shockCD<=0&&actions.state.action!=='airdrop'){diving=true;diveEnergy=Math.max(diveEnergy,.25);vel.y=Math.min(vel.y,-54)}
    }
   if(k==='Escape'||k==='KeyP')pause()
   if(k==='KeyF'&&!e.ctrlKey&&!e.metaKey){
     if(e.altKey){
       if(atmosphere?.iceStalled){notify('Thrusters frozen   /   Drop altitude or hold [F] Unibeam to thaw!',1.2);return}
       if(!flying&&!ensureFlightLimbAvailable())return
       diving=false;flying=!flying
       if(flying){if(landed)depart(0);landed=false;vel.y=Math.max(vel.y,11);pos.y+=.12}
       return
     }
     e.preventDefault()
     if(shouldUseMissilePaintOnF({quadControls:model.controls?.quadControls,activeSkillId:skillWheel?.getActive?.()?.id||'',skillWheelOpen:skillWheel?.isOpen})){
       advancedCombat?.startMissilePaint?.(suitForge?.modifiers?.multiLockCap||6)
     }else{
       skillWheel.triggerActive()
     }
     return
   }
   if(k==='KeyQ'&&shockCD<=0&&actions.startAction('shock')){
     const center=eye(),r=17*kit.damage,dmg=55*kit.damage
     if(actions.incidents.active)actions.incidents.area(center,r,dmg,up,'shock')
     const bossHit=bosses?.active?bosses.damage(center,r,dmg):0
     if(breakAt(center,r,up.clone(),false,'',null,bossHit>0))debris.hit(center,up,1.3,true)
     fx.wave(center,r);sound.impact(true)
     shake=.25;glare=.8;shockCD=3.6
   }
 })
 addEventListener('keyup',e=>{
   if(pad.down(e.code)||touch?.down(e.code))return
   keys.delete(e.code)
   if(e.code==='KeyF'&&advancedCombat?.paintingMissiles){
     const painted=advancedCombat.releaseMissilePaint()
     const canFirePainted=shouldUseMissilePaintOnF({quadControls:model.controls?.quadControls,activeSkillId:skillWheel?.getActive?.()?.id||'',skillWheelOpen:skillWheel?.isOpen})
     if(canFirePainted&&painted.length>0){
       if(!ensureSkillLimbAvailable('salvo'))return
       hero.triggerHardpoint?.('salvo',1.55)
       const launchFrom=eye()
       const salvoMult=suitForge?.modifiers?.salvoMult||1
       for(let i=0;i<painted.length;i++){
         projectiles.launch(launchFrom.clone().add(new V((i%2?-.4:.4),.35,0)),painted[i],kit.damage*.92*salvoMult,kit.color)
       }
       sound.combat('orb')
       notify(`PAINTED MICRO-MISSILES  /  ${painted.length} TARGETS ENGAGED`,1.4)
     }else if(canFirePainted){
       skillWheel.triggerActive()
     }
   }
   if(e.code==='Digit6')gear.release()
   if(e.code==='Digit1'&&digit1Tap){
     digit1Tap=false
     if(mode==='play'&&!actions.dead&&!kit?.rivals&&!kit?.model51&&!prehensile?.active&&!atmosphere?.unibeamOverdrive)
       actions.input('Digit1',yaw,landed&&!flying)
   }
   if((e.code==='ControlLeft'||e.code==='ControlRight')&&ctrlTap){
     const heldMs=performance.now()-ctrlTapAt
     const shouldDodge=!ctrlChordUsed&&heldMs<=340
     ctrlTap=false;ctrlChordUsed=false
     if(shouldDodge&&mode==='play'&&!actions.dead&&!pier.riding&&!f1.driving&&!prehensile?.active){
       if(flying&&!diving){
         const rollSide=(+pressed('KeyD')-pressed('KeyA'))||1
         if(aero.evadeRoll(rollSide,pos,heading,lateral)){
           fx.flash(eye(),kit.color,1.4,.08)
           return
         }
       }
       actions.input(e.code,yaw,landed&&!flying)
     }
   }
 })
 addEventListener('mousemove',e=>{
   let mx=e.movementX,my=e.movementY
   if(!document.pointerLockElement&&typeof e.clientX==='number'){
     if(lastMouseX!==null){
       const dx=e.clientX-lastMouseX,dy=e.clientY-lastMouseY
       if(!mx&&!my){mx=dx;my=dy}
     }
     lastMouseX=e.clientX;lastMouseY=e.clientY
     if(e.isTrusted&&mode==='play'&&innerWidth>0&&innerHeight>0){
       const ux=e.clientX/innerWidth,uy=e.clientY/innerHeight
       mouseEdgeX=ux<.045?-(1-ux/.045):ux>.955?(ux-.955)/.045:0
       mouseEdgeY=uy<.05?-(1-uy/.05):uy>.95?(uy-.95)/.05:0
     }else mouseEdgeX=mouseEdgeY=0
   }else{lastMouseX=lastMouseY=null;mouseEdgeX=mouseEdgeY=0}
   const ctrl=model.controls,sens=ctrl.sensitivity||1,inv=ctrl.invertY?-1:1
   lookMove(mx*sens,my*sens*inv)
 })
 function lookMove(mx,my){
   if(mode!=='play'||actions.dead||hall?.active||options?.visible||stats?.open||by('guide')?.open||f1.driving)return
   if(pier.riding){pier.look(clamp(mx,-160,160),clamp(my,-160,160));return}
   const civilian=!!prehensile?.active
   const k=(rmb&&!civilian)?.00132:(civilian?.0024:.00206)
   const pitchLimit=civilian?1.08:1.43
   const dx=clamp(mx,-160,160),dy=clamp(my,-160,160)
   yaw-=dx*k;turn=clamp(turn-dx*.009,-.7,.7)
   pitch=clamp(pitch-dy*k,-pitchLimit,pitchLimit)
   if(civilian){
     heading.copy(direction(yaw,pitch))
     lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   }
 }
 function shootButton(button,down){
   if(down&&(mode!=='play'||actions.dead||pier.riding||f1.driving||prehensile?.active))return
   if(button===0&&down&&grapple?.holding){
     grapple.hurl(camera.getWorldDirection(new V()).normalize(),suitForge?.modifiers?.grappleMult||1)
     return
   }
   if(button===2){
     rmb=down
     if(down)hand=1
     else{queuedShot=false;lmbTapPending=false;tapRepulsorPulse=false}
     return
   }
   if(button===0){
     lmb=down
     if(!down){
       if(lmbTapPending&&rmb&&mode==='play'&&!actions.dead&&actions.canFire&&!chargedBeamState.charging&&!chargedBeamState.ready&&!chargedBeamState.continuousActive){
         queuedShot=true;tapRepulsorPulse=true
       }
       lmbTapPending=false
       return
     }
     const intent=resolveMouseCombatIntent({
       lmb:down,
       rmb,
       lmbJustPressed:down,
       canFire:actions.canFire,
       canMelee:!actions.dead&&!actions.holding
     })
     if(intent.fireRepulsor){
       queuedShot=false;lmbTapPending=true
     }else if(intent.triggerMelee){
       queuedShot=false;lmbTapPending=false
       actions.meleeAttack({
         sprinting:pressed('ShiftLeft','ShiftRight'),
         holdingBack:pressed('KeyS'),
         lockedTarget:getLockedTarget(eye(),heading,SHORT_MELEE_DASH_MAX_RANGE,-1)
       })
     }
   }
 }
 canvas.addEventListener('mousedown',e=>{
   if(mode!=='play'||actions.dead||pier.riding||f1.driving)return
   if(e.button===1){e.preventDefault();if(!prehensile?.active&&skillWheelAllowed())skillWheel.toggle();return}
   if(skillWheel.isOpen)return
   requestLock();shootButton(e.button,true)
 })
 addEventListener('mousedown',e=>{
   if(e.button===1&&mode==='play'&&!actions.dead&&!pier.riding&&!f1.driving&&!prehensile?.active&&skillWheelAllowed()){
     e.preventDefault()
     if(e.target!==canvas&&!e.target.closest?.('#skillWheelOverlay'))skillWheel.toggle()
   }
 })
 addEventListener('wheel',e=>{
   if(mode!=='play'||actions.dead||pier.riding||f1.driving||prehensile?.active||!skillWheelAllowed()||photoMode.active||progression.isOpen||keybinds.isOpen||suitForge?.isOpen)return
   if(Math.abs(e.deltaY)<2)return
   e.preventDefault()
   skillWheel.cycle(e.deltaY>0?1:-1)
 },{passive:false})
 addEventListener('mouseup',e=>{if(e.button===0||e.button===2)shootButton(e.button,false)})
 function depart(forward){
   boostLift=.22;vel.y=20
   if(forward)vel.addScaledVector(direction(yaw,0),forward*6.2)
   fx.wash(pos,kit.color,1,false);shake=Math.max(shake,.081)
   glare=Math.max(glare,.094)
 }
 function handleAirStuntKey(k,e){
   if(k==='Space')acro.arm()
   const combo=detectCorkscrewCombo({
     key:k,repeat:!!e?.repeat,
     pressedA:!!pressed('KeyA'),pressedD:!!pressed('KeyD'),
     lastTapKey:corkscrewTap.lastTapKey,lastTapTime:corkscrewTap.lastTapTime,
     now:performance.now()
   })
   corkscrewTap.lastTapKey=combo.lastTapKey
   corkscrewTap.lastTapTime=combo.lastTapTime
   if(!actions.busy&&!aero.busy&&combo.trigger){
     if(!acro.begin('Corkscrew',combo.side,vel,yaw,pos.y)&&acro.ceiling)notify('Too close to the flight ceiling',1.25)
     return true
   }
   const sign=+pressed('KeyD')-pressed('KeyA')
   if(!actions.busy&&!aero.busy&&(k==='KeyU'||k==='KeyV'&&sign)){
     if(!acro.begin(k,sign,vel,yaw,pos.y)&&acro.ceiling)notify('Too close to the flight ceiling',1.25)
     return true
   }
   if(!acro.name)aero.key(k,pos,vel,heading,lateral)
   return false
 }
 function wallKick(side){
   if(!acro.rebound(vel,side))return
   aero.collide();braceTimer=.095
   fx.flash(eye(),kit.color,2.1,.12)
   shake=Math.max(shake,.083)
 }
 function motion(dt){
   if(prehensile?.active){
     const look=+pressed('ArrowLeft')-pressed('ArrowRight')
     yaw+=look*dt*1.96
     pitch=clamp(pitch+(+pressed('ArrowUp')-pressed('ArrowDown'))*dt*1.46,-1.08,1.08)
     if(!document.pointerLockElement&&(mouseEdgeX||mouseEdgeY)){
       const ctrl=model.controls,sens=ctrl.sensitivity||1,inv=ctrl.invertY?-1:1
       lookMove(mouseEdgeX*dt*820*sens,mouseEdgeY*dt*520*sens*inv)
     }
     pitch=clamp(pitch,-1.08,1.08)
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     boost=damp(boost,0,8,dt);turn=damp(turn,0,8,dt);bank=damp(bank,0,8,dt)
     aim=damp(aim,0,10,dt);fire=damp(fire,0,10,dt);kneel=damp(kneel,0,12,dt);flare=damp(flare,0,12,dt)
     glidePose=damp(glidePose,0,12,dt);plantView=damp(plantView,0,12,dt);orbit=damp(orbit,0,12,dt);hoverView=damp(hoverView,0,10,dt)
     return
   }
   if(atmosphere?.iceStalled&&flying){flying=false;diving=false}
   if(actions.dead){
     const y=land.ground(pos.x,pos.z)+.021
     if(pos.y>y+.01){
       vel.y=Math.max(-48,vel.y-31*dt)
       const h=trace(eye(),down,1.05-vel.y*dt,.1,true)
       if(h){pos.y=Math.max(h.point.y+.024,y);vel.y=0}
       else pos.y=Math.max(y,pos.y+vel.y*dt)
     }
     return
   }
   if(towerLaunch.active){
     const ph=WORLD_LANDMARKS.penthouse
     towerLaunch.t+=dt
     const u=clamp(towerLaunch.t/towerLaunch.dur,0,1)
     const smooth=u*u*(3-2*u)
     const spd=18+46*smooth
     pos.x=damp(pos.x,ph.x,10,dt)
     pos.z+=spd*dt
     const clearPortal=pos.z>ph.z+26
     if(clearPortal)pos.y+=(4.5+5.5*u)*dt
     else pos.y=damp(pos.y,towerLaunch.startY+.42,8,dt)
     vel.set(0,clearPortal?6.8:.4,spd)
     yaw=Math.PI;pitch=clearPortal?.09:.02
     flying=true;landed=false;diving=false
     boost=Math.max(boost,.92)
     shake=Math.max(shake,.04*(1-u*.45))
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     worldExp?.setLaunchWave?.(u)
     if(u>=1||pos.z>=ph.z+62){
       towerLaunch.active=false
       worldExp?.setLaunchWave?.(-1)
       vel.set(0,7.2,Math.min(kit.boost,52))
       notify('MANHATTAN AIRSPACE   /   Clear of Stark Tower launch bay!',1.8)
     }
     return
   }
   const priorAir=flying||!landed,fall=vel.y,approachSpeed=Math.hypot(vel.x,vel.z)
   let side=touch.side||pad.side||(+pressed('KeyD')-pressed('KeyA')),forward=touch.forward||pad.forward||(+pressed('KeyW')-pressed('KeyS'))
   acro.update(dt,flying&&!diving)
   if(acro.name&&actions.busy)acro.cancel()
   if(acro.near)wallKick(side)
   const climb=+pressed('Space')-pressed('KeyC','ControlLeft')
   const look=+pressed('ArrowLeft')-pressed('ArrowRight')
   yaw+=look*dt*1.96+aero.reversal(dt)
   pitch=clamp(pitch+(+pressed('ArrowUp')-pressed('ArrowDown'))*dt*1.46,-1.43,1.43)
   if(!document.pointerLockElement&&(mouseEdgeX||mouseEdgeY)){
     const ctrl=model.controls,sens=ctrl.sensitivity||1,inv=ctrl.invertY?-1:1
     lookMove(mouseEdgeX*dt*820*sens,mouseEdgeY*dt*520*sens*inv)
   }
   // Sole Stark Tower launch pad: fused Launch Hangar & Garage runway (legacy deck preserved as fallback).
   const ph=WORLD_LANDMARKS.penthouse
   const hgY=worldExp?.hangarY||146
   const onHangarPad=activeMap==='city'&&!flying&&Math.abs(pos.x-ph.x)<6.5&&pos.z>=ph.z-16&&pos.z<=ph.z+28&&Math.abs(pos.y-(hgY+.17))<.55
   const onLegacyDeck=!flying&&Math.abs(pos.x-deck.x)<4.4&&pos.z<=deck.apron&&pos.z>deck.exit&&Math.abs(pos.y-deck.top-.17)<.22
   if(onLegacyDeck&&hitCount&&time>=nextPadCheck)checkPad()
   const activePad=onHangarPad
     ?{id:'hangar',x:ph.x,dirX:0,dirZ:1,inEntryZone:true,padOpen:true}
     :{id:'legacy',x:deck.x,dirX:0,dirZ:-1,inEntryZone:pos.z>deck.lift,padOpen:padOpen&&checkPad()}
   const padEval=evaluateLaunchPadState({
     pad:activePad,
     pos,
     yaw,
     pitch,
     dt,
     onDeck:onHangarPad||onLegacyDeck,
     padOpen:activePad.padOpen,
     launchAssist,
     deckLoad,
     landed,
     forward,
     side,
     climb,
     accelerating:pressed('ShiftLeft','ShiftRight'),
     busy:actions.busy,
     aiming:rmb,
     firing:lmb,
     turning:look!==0,
     inEntryZone:activePad.inEntryZone
   })
   launchAssist=padEval.launchAssist
   if(padEval.justArmed){
     hints=0
     notify(hintFor(launchTip,psLaunch,padLaunch),3.4)
   }
   const runIn=padEval.runIn
   deckLoad=padEval.deckLoad
   if(runIn&&climb===0){
     forward=0
     yaw=padEval.nextYaw
     pitch=padEval.nextPitch
     if(padEval.launchTriggered){
       if(activePad.id==='garage'||activePad.id==='hangar'){
         launchFromHangarExit()
         return
       }else{
         flying=true;landed=launchAssist=false;preload=deckLoad=0
         forward=1;opening=1;launchAge=0
         vel.copy(direction(yaw,.125)).multiplyScalar(Math.min(kit.boost,54))
         pos.y+=.045
         aero.ignition(pos,heading,vel,suit?kit.color:null)
         fx.flash(pos.clone(),kit?.color??0x5cecff,2.4,.14)
         sound.sonicBoom?.()
         notify('Airborne',.78)
       }
     }
   }
   heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   if(flying)preload=0
   const rolling=actions.state.action==='backroll'
   if(rolling&&!rollPulse&&actions.state.phase>.079){
     rollPulse=true
     fx.flash(eye(),kit.color,3.8,.12);shake=Math.max(shake,.047)
   }
   if(!rolling)rollPulse=false
   if((climb>0||preload>0)&&!flying&&!rolling){
     if(!ensureFlightLimbAvailable()){preload=0}
     else{
       preload+=dt
       if(preload>=.115||!landed&&preload<.02){
         const pushed=landed&&!launchAssist
         actions.startAction('launch');flying=true;landed=false;vel.y=10;preload=0
         if(pushed)depart(forward)
         if(vel.y>0)pos.y+=.035
       }
     }
   }
   // Ranged attacks own the arms. Keep steering and the flight motor live.
   const fast=pressed('ShiftLeft','ShiftRight')&&(!actions.busy||actions.rangedFire)
   sprint=damp(sprint,+(!flying&&fast),10,dt)
   const pSpec=powerRouter?.spec||{flightMult:1,rechargeMult:1,damageMult:1,shieldMult:1,hpRegen:0}
   const fMods=suitForge?.modifiers||{flightMult:1,carveMult:1,rechargeMult:1,damageMult:1,shieldMult:1,hpRegen:0,iceShield:false}
   const flightPowerMult=pSpec.flightMult*fMods.flightMult
   const rechargeMult=pSpec.rechargeMult*fMods.rechargeMult
   if(climb>0&&diving){
     // F4: Slingshot Pull-Out converts accumulated diveEnergy into climb burst!
     diving=false
     if(diveEnergy>.2){
       vel.y=Math.max(vel.y,26*diveEnergy)
       vel.addScaledVector(heading,32*diveEnergy)
       fx.wave(eye(),7.5);sound.trick('dash')
       notify('SLINGSHOT PULL-OUT!',1.0)
     }
   }
   const skid=pressed('AltLeft','AltRight')
   const velDotHeading=vel.dot(heading)
   const manualAirbrake=shouldUseManualAirbrake({skid,forward,velDotHeading,speed:vel.length()})
   const anyFlightInput=!!(fast||forward!==0||side!==0||climb!==0||skid||lmb||rmb||acro.name||aero.busy||(actions.busy&&!actions.rangedFire)||gear.latched)
   autoAirbrake=stepAutoAirbrake({
     wasSpeeding:autoAirbrake.wasSpeeding,
     autoAirbraking:autoAirbrake.autoAirbraking,
     flying,diving,speed:vel.length(),burning:wasBoost,anyInput:anyFlightInput
   })
   if(autoAirbrake.reachedZero)vel.setScalar(0)
   const airbraking=flying&&!diving&&(manualAirbrake||autoAirbrake.autoAirbraking)
   lastAirbraking=airbraking
   const gliding=flying&&!diving&&!airbraking&&!fast&&!forward&&!side&&!climb
   aero.update(dt,flying&&!diving,airbraking,vel)
   // F1: Cruise is unlimited; Mach Surge locks out for 3 seconds when depleted so thrusters renew themselves
   ignitionCooldown=Math.max(0,ignitionCooldown-dt)
   const boostStep=stepBoostEnergy({
     power,boostCooldown,lockedOut,fast,flying,airbraking,diving,
     dash:aero.dash,dt,chargeRate:kit.charge,rechargeMult
   })
   lockedOut=boostStep.lockedOut
   boostCooldown=boostStep.boostCooldown
   const burning=boostStep.burning
   if(boostStep.justLockedOut){
     notify(`BOOST DEPLETED   /   Recharging thrusters (${BOOST_LOCKOUT_SECONDS.toFixed(0)}s)`,1.6)
   }
   if(!flying||diving||acro.name||actions.busy&&!actions.rangedFire) aero.levelBank(dt)
   else aero.steer(dt,flying&&!lmb,side||-look,-turn,vel.length())
   if(burning&&!forward&&!side&&!climb)forward=1
   aero.trim(dt,!forward&&!climb&&!side&&!burning&&!lmb&&!rmb&&!actions.busy,manualAirbrake,vel,lateral,heading,flying&&!diving)
   if(!wasBoost&&burning&&!aero.dash&&opening<.6&&ignitionCooldown<=0){
     aero.ignition(pos,heading,vel,suit?kit.color:null)
     ignitionKick=1
     ignitionCooldown=.45
   }
   ignitionKick=Math.max(0,ignitionKick-dt*3.2)
   wasBoost=burning
   power=boostStep.power
   if(suit===1&&flying&&!burning&&vel.length()>32)power=Math.min(1,power+.44*dt)
   if(kit?.highAltitude&&flying&&pos.y>120)power=Math.min(1,power+.48*dt)
   if(burning&&lastSpeed<=42&&vel.length()>42&&ignitionCooldown<=0){
     fx.wave(eye(),5.2);sound.trick('dash')
     ignitionCooldown=.45
   }
   boost=damp(boost,+burning,burning?10.5:5.5,dt)
   turn=damp(turn,0,6.8,dt)
   const yawCarve=computeFlightTurnAssist({flying,burning,diving,speed:vel.length(),side,look,aim,dt,airbraking})*fMods.carveMult
   if(yawCarve){
     yaw+=yawCarve
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
   }
   bank=damp(bank,(turn*1.18-side*(burning?.58:.45)+look*.38)*(flying?1:.18),8.5,dt)
   let dest=direction(yaw,flying?pitch:0).multiplyScalar(forward).addScaledVector(lateral,side*.96)
   if(flying)dest.y+=climb*.93
   if(dest.lengthSq()>1)dest.normalize()
   const globalMaxSpeed=getEffectiveMaxFlightSpeed(pSpec.id)
   const boostCapNow=Math.min(globalMaxSpeed,kit.boost*flightPowerMult)
   const speed=flying?(burning?boostCapNow:Math.min(boostCapNow,kit.cruise*Math.max(1,flightPowerMult*.96))):(fast?kit.sprint:kit.run)*(forward<0?.72:1)
   dest.multiplyScalar(speed)
   wingCarry=false
   if(kit.carry&&flying&&!burning&&forward>0&&!climb&&!airbraking&&!diving&&!aero.busy&&!acro.name&&!gear.latched&&(!actions.busy||actions.rangedFire)){
     const extra=Math.min(boostCapNow,vel.dot(heading))-kit.cruise
     if(extra>0){
       dest.addScaledVector(heading,extra*kit.carry)
       wingCarry=extra>3
     }
   }
   actions.move(dest,dt)
   if(gear.latched&&(!flying||diving||acro.name||actions.holding||actions.busy&&!actions.rangedFire))gear.release()
   if(diving){
     // F4: Curved aerodynamic power-dive builds diveEnergy for slingshot pull-out
     diveEnergy=Math.min(1,diveEnergy+dt*.72)
     const fwdDive=direction(yaw,0).multiplyScalar(20)
     vel.x=damp(vel.x,fwdDive.x,3.5,dt);vel.z=damp(vel.z,fwdDive.z,3.5,dt)
     vel.y=Math.max(-92,vel.y-54*dt)
   }else{
     diveEnergy=Math.max(0,diveEnergy-dt*.45)
     if(flying){
       if(gear.latched){
         vel.lerp(dest,1-Math.exp(-dt*1.84))
         gear.pull(dt)
       }else if(!acro.move(dt,vel,dest)&&!(aero.busy?aero.move(dt,vel,dest,burning):(!airbraking&&aero.move(dt,vel,dest,burning)))){
         stepFlightVelocity(vel,dest,{
           dt,burning,throttle:kit.throttle,boostCap:boostCapNow,
           pitch,boostLift,climb,heading,airbraking,autoAirbraking:autoAirbrake.autoAirbraking,gliding,powerMult:flightPowerMult,diveEnergy,
           maxSpeed:globalMaxSpeed,bank,turn,turnInput:side
         })
       }
     }else{
       vel.x=damp(vel.x,dest.x,15,dt);vel.z=damp(vel.z,dest.z,15,dt)
       vel.y=Math.max(-68,vel.y-34*dt)
     }
   }
   if(flying&&vel.length()>globalMaxSpeed)vel.setLength(globalMaxSpeed)
   const velSpeedNow=vel.length()
   const turnBrakeRaw=flying&&!diving&&!landed?computeBoostTurnDrag({burning,speed:velSpeedNow,turnInput:side,bank,turn}):0
   turnBrakeAnim=damp(turnBrakeAnim,turnBrakeRaw,turnBrakeRaw>turnBrakeAnim?9.5:7.5,dt)
   boostLift=Math.max(0,boostLift-dt)
   landed=false
   const delta=_mDelta.copy(vel).multiplyScalar(dt)
   if(delta.lengthSq()>1e-10){
     const len=delta.length(),v=_mDir.copy(delta).divideScalar(len)
     let impact
     for(const y of [.39,.975,1.56]){
       const check=trace(_mProbe.copy(pos).addScaledVector(up,y),v,len+.004,.38,false,true)
       if(check&&(!impact||impact.distance>check.distance))impact=check
     }
     if(!impact)pos.add(delta)
     else{
       const moved=Math.max(0,impact.distance-.009)
       pos.addScaledVector(v,moved)
       if(impact.normal.y>.7&&vel.y<0){
         landed=true
         if(climb<0||!flying){flying=false;if(vel.y< -17){shake=.11;sound.impact()}}
       }
       const n=impact.normal,into=Math.min(0,vel.dot(n))
       // F5: Smart Wall-Graze preserves ~88% speed on glancing skyscraper contact
       const graze=(flying&&!diving&&Math.abs(n.y)<.64)?computeWallGraze(vel,n):null
       if(graze?.grazed){
         fx.scuff(impact.point,v)
         if(ramDelay<=0){sound.impact(false,'scrape');shake=Math.max(shake,.045);ramDelay=.22}
       }else{
         vel.addScaledVector(n,-into)
         if(impact.vessel&&landed&&!flying&&!side&&!forward&&vel.lengthSq()<.36)vel.setScalar(0)
         if(flying&&!diving&&into<0){
           acro.contact(n,vel,lateral,-into)
           if(acro.name&&Math.abs(n.y)>.39)acro.cancel()
           if(Math.abs(n.y)<.64){
             aero.collide()
             if(-into>8&&ramDelay<=0){
               fx.scuff(impact.point,v)
               sound.impact(false,'scrape')
               shake=Math.max(shake,Math.min(.11,-into*.0014))
               ramDelay=.37;braceTimer=.191
               vel.addScaledVector(n,Math.min(-into*.13,9))
             }
             wallKick(side)
           }
         }
       }
       const slide=_mSlide.copy(vel).multiplyScalar(dt*(1-Math.min(1,moved/len)))
       if(slide.lengthSq()>.000001){
         const travel=slide.length(),d=slide.divideScalar(travel)
         let edge=null
         for(const y of [.39,.975,1.56]){
           const hit=trace(_mProbe.copy(pos).addScaledVector(up,y),d,travel,.38,false,true)
           if(hit&&(!edge||hit.distance<edge.distance))edge=hit
         }
         pos.addScaledVector(d,edge?Math.max(0,edge.distance-.008):travel)
       }
     }
   }
   if(!landed&&!flying&&!priorAir&&vel.y<=0&&vel.y> -1.05){
     const under=trace(_mProbe.copy(pos).addScaledVector(up,.39),down,.042,.38,false,true)
     if(under&&under.normal.y>.7){
       pos.y+=.029-under.distance
       vel.y=0;landed=true
     }
   }
   if(carrier.hover(pos,vel)||invasion.reject(pos,vel)){
     flying=true;landed=diving=false;preload=deckLoad=0
     if(acro.name)acro.cancel()
   }
   let floor=land.ground(pos.x,pos.z)
   // F5: Skyscraper Proximity Rush & Water/Road Skimming Wake
   if(flying&&vel.length()>28){
     proxFrame=(proxFrame+1)&1
     if(proxFrame===0){
       const nearL=blocks.ray(eye(),lateral,11,.4)
       const nearR=blocks.ray(eye(),_mSide.copy(lateral).negate(),11,.4)
       const nearD=Math.min(nearL?.distance??12,nearR?.distance??12)
       const targetProx=clamp((11-nearD)/9,0,1)
       proximityRush=damp(proximityRush,targetProx,10,dt*2)
     }
     if(pos.y-floor<5.5&&time-lastGust>.16){
       fx.wash(new V(pos.x,floor+.12,pos.z),kit.color,.45,false)
       lastGust=time
     }
   }else{
     proximityRush=damp(proximityRush,0,8,dt)
   }
   if(diving&&(landed||pos.y<=floor+.03)){
     diving=false;diveEnergy=0;vel.setScalar(0);pos.y=Math.max(floor+.08,pos.y)
     const p=eye(),r=14*kit.damage*(fMods.meleeMult||1),bossHit=bosses?.active?bosses.damage(p,r,110*kit.damage*(fMods.meleeMult||1)):0
     const worldHit=worldExp?worldExp.damage(p,r,110*kit.damage):0
     if(breakAt(p,r,down.clone(),false,'',null,bossHit>0||worldHit>0))debris.hit(p,up,1.7,true)
     actions.startAction('slam')
     if(actions.incidents.active)actions.incidents.area(p,r,110*kit.damage,down,'slam')
     fx.wave(p,r);fx.hit(p,up,2);sound.impact(true)
     shake=.34;glare=1;shockCD=3.6;flying=false;landed=true
     notify('SUPERHERO LANDING!',1.1)
     floor=land.ground(pos.x,pos.z)
   }
   if(pos.y<=floor+.025){
     if(vel.y< -14&&city.ground(pos.x,pos.z)===0){shake=.09;sound.impact()}
     pos.y=floor+.021;vel.y=Math.max(0,vel.y)
     if(land.ground.isWater(pos.x,pos.z)){pos.y=Math.max(pos.y,floor+.2);flying=true}
     else if(climb<=0||rolling||preload>0){flying=false;landed=true}
   }
   const effCeiling=CEILING+(progression?.modifiers?.ceilingBonus||0)
   if(pos.y>effCeiling){pos.y=effCeiling;vel.y=Math.min(0,vel.y)}
   if(pos.x<-1060||pos.x>895||pos.z>895||pos.z<-1860){
     pos.x=clamp(pos.x,-1060,895);pos.z=clamp(pos.z,-1860,895)
     notify('Airspace limits   /   [Z] Radial Menu · R to return',1.4)
   }
   aim=damp(aim,+rmb,14,dt)
   const raised=((rmb&&(lmb||queuedShot))&&actions.canFire)||(rupture&&rupture.age<.5)
   fire=damp(fire,raised?1:0,raised?42:10,dt)
   landing=damp(landing,0,6,dt)
   if(landed&&priorAir&&fall<-3){
     if(fall< -8)alarm(pos,clamp(11-fall*.61,16,42))
     if((suit===2&&fall< -17)||(kit?.hulkbuster&&fall< -12)){
       const heavy=!!kit?.hulkbuster,rad=heavy?16:11
       fx.wave(pos,rad);sound.combat('absorb')
       if(actions.incidents.active)actions.incidents.area(pos,heavy?14:9,heavy?68*kit.damage:28,up)
       if(bosses?.active)bosses.damage(pos,heavy?14:9,heavy?68*kit.damage:28)
       city.gust(pos,heavy?18:10)
       if(heavy)shake=Math.max(shake,.22)
     }
     landing=clamp(-fall*.06,0,1)
     boostLift=0
     if(!diving)fx.wash(pos,kit.color,.25+.71*landing,true)
   }
   // A shallow, fast arrival transfers momentum into a two-foot skid.
   // Pick the leading leg from lateral travel and keep it through recovery.
   const glideAllowed=actions.state.action==='idle'&&!lmb&&!rmb&&!diving
   if(priorAir&&landed&&!flying&&fall< -3&&approachSpeed>11&&glideAllowed){
     glideAge=0;glideSide=vel.dot(lateral)<-.7?-1:1
     shake=Math.max(shake,.063);alarm(pos,16)
   }
   let setup=0
   if(flying&&fall< -4&&approachSpeed>11&&glideAllowed){
     const dist=-fall*.345
     const floor=trace(eye(),down,dist+1.04,0,true)
     if(floor&&floor.normal.y>.65)setup=1-T.MathUtils.smoothstep(floor.distance-1.03,0,dist)
   }
   glidePrep=damp(glidePrep,setup,setup>glidePrep?22:14,dt)
   if(!glideAllowed||!landed||flying||climb>0)glideAge=2
   glideAge+=dt
   const driving=forward||side
   const skidWeight=1-T.MathUtils.smoothstep(glideAge,driving?.12:.31,driving?.339:.652)
   glidePose=damp(glidePose,skidWeight,skidWeight>glidePose?33:glideAllowed?18:35,dt)
   // C or free fall can end in a planted landing. No action lock: the
   // first run, flight or attack input releases the pose immediately.
   if(landed&&!flying&&priorAir&&fall<-17&&Math.hypot(vel.x,vel.z)<7&&actions.state.action==='idle'&&climb<=0){
     impactAge=0;shake=Math.max(shake,.095)
     fx.shatter(pos.clone().addScaledVector(up,.17),up)
   }
   impactAge+=dt
   const interrupt=!landed||flying||side||forward||climb>0||preload||actions.state.action!=='idle'||lmb||rmb
   if(interrupt)impactAge=2
   const plant=T.MathUtils.smoothstep(impactAge,0,.117)*(1-T.MathUtils.smoothstep(impactAge,.41,.921))
   kneel=interrupt?damp(kneel,0,32,dt):plant
   let reach=0
   if(flying&&!diving&&vel.y< -11&&Math.hypot(vel.x,vel.z)<7&&actions.state.action==='idle'){
     const dist=-vel.y*.37
     const ground=trace(eye(),down,dist+1.04,0,true)
     if(ground&&ground.normal.y>.65)reach=1-T.MathUtils.smoothstep(ground.distance-1.03,0,dist)
   }
   flare=damp(flare,reach,reach>flare?25:14,dt)
   const current=vel.length()
   braceTimer=Math.max(0,braceTimer-dt)
   const braced=braceTimer>0
   // The wings bleed speed in level flight. Do not interpret that drag
   // as an air brake while W is still held or the pilot pitches up.
   const trim=braced||wingCarry
   braking=damp(braking,trim?0:clamp((lastSpeed-current)/dt/160,0,1),trim?24:7,dt)
   strafe=damp(strafe,side,9,dt);lastSpeed=current
   shotDelay-=dt;ramDelay-=dt;shockCD-=dt;ramTargetCD-=dt
   if(burning&&(actions.incidents.active||bosses?.active)&&ramTargetCD<=0&&current>33){
     const n=(actions.incidents.active?actions.incidents.area(eye(),2.15,78*kit.damage,heading,'ram'):0)+(bosses?.active?bosses.damage(eye(),2.4,78*kit.damage):0)
     if(n){ramTargetCD=.23;fx.wave(eye(),3.2);sound.combat('hit');shake=.13}
   }
 }
 function pose(dt){
   hero.root.position.copy(pos);hero.root.rotation.y=yaw
   if(mode==='home'){
     hero.root.position.set(0,.028,0)
     hero.root.rotation.y=displayYaw+.045*Math.sin(time*.47)+.18*poseFlash
     if(suitTime>=0){
       suitTime+=dt
       const isNano=isNanotechSuitUp(suits[suit])
       const activeTicks=isNano?NANOTECH_TICKS:latches
       const activeDur=isNano?NANOTECH_DURATION:assemblyDuration
       while(latchIndex<activeTicks.length&&suitTime>=activeTicks[latchIndex]){
         sound.latch(isNano?(latchIndex++%4):latchIndex++)
       }
       if(suitTime>=activeDur)lockSuit()
     }
     hero.update(dt,{time,suit,model51Skin,showcase:true,inspection:zoom,fly:1,assembly:suitTime})
     return
   }
   if(prehensile?.active&&prehensile.calling){
     hero.root.position.copy(pos)
     hero.root.rotation.set(0,yaw+(prehensile.bodyOffsetYaw||0),0)
     hero.root.visible=true
     const airCall=!!prehensile.airborne
     const activeSuitIdx=prehensile.suitIndex
     hero.update(dt,{
       time,
       suit:activeSuitIdx,
       model51Skin:suits[activeSuitIdx]?.model51?getModel51SkinForMode(model51?.mode||'assault'):model51Skin,
       model51Mode:model51?.mode||'assault',
       powerMode:powerRouter?.mode||'balanced',
       showcase:false,
       grounded:!airCall,
       fly:airCall?1:0,
       land:0,
       speed:0,
       run:0,
       sprint:0,
       turn:0,
       sightPitch:pitch,
       assembly:prehensile.assemblyTime,
       assemblyFromOpen:true
     })
     shade.visible=false
     return
   }
   // Marvel's Avengers Iron Man firing: hold RMB to aim over the right shoulder,
   // then press/hold LMB to fire aimed repulsors directly toward the crosshair.
   const m51WeaponMode=resolveModel51PrimaryWeaponMode({isModel51:!!kit?.model51,model51Mode:model51?.mode,powerMode:powerRouter?.mode})
   const cbSuppress=lmb||chargedBeamState.charging||chargedBeamState.ready||chargedBeamState.continuousActive
   if(!kit?.rivals&&m51WeaponMode.useStandardRepulsor&&!prehensile?.active&&rmb&&queuedShot&&!cbSuppress&&shotDelay<=0&&actions.canFire&&!winding&&mode==='play'){
     sound.prime(rmb?1:(hand%2));actions.startAction('pulse');winding=true;queuedShot=false;shotDelay=.051
   }
   tracking=damp(tracking,+launchAssist,launchAssist?6:3.7,dt)
   opening=Math.max(0,opening-dt*1.52)
   launchAge=Math.min(5,launchAge+dt)
   const clearRun=flying&&vel.z< -16&&Math.abs(pos.x-deck.x)<4.4&&pos.y>deck.top&&pos.y<deck.top+8.9&&launchAge<2.6
   const funnel=clearRun?T.MathUtils.smoothstep(pos.z,deck.exit-5,deck.exit+61)*T.MathUtils.smoothstep(launchAge,.12,.362):0
   launchChase=damp(launchChase,funnel,funnel>launchChase?14:7.8,dt)
   const gate=deck.exit-pos.z
   const aperture=clearRun&&Math.cos(yaw)>.86?T.MathUtils.smoothstep(gate,-18,6)*(1-T.MathUtils.smoothstep(gate,8,55)):0
   scene.userData.inTunnel=Math.abs(pos.x-deck.x)<4.4&&pos.y>=deck.top-1&&pos.y<deck.top+8.9&&pos.z>deck.exit+10&&pos.z<deck.end
   scene.userData.sunAdapt=damp(scene.userData.sunAdapt||0,aperture,aperture>.05?17:6,dt)
   let contactSoon=braceTimer>0&&flying
   if(!contactSoon&&wasBoost&&vel.lengthSq()>32*32){
     const dir=vel.clone().normalize(),obstacle=blocks.ray(eye(),dir,vel.length()*.15+.48,.24)
     contactSoon=!!obstacle&&obstacle.normal.dot(dir)<-.28
   }
   brace=damp(brace,+contactSoon,contactSoon?25:10,dt)
   const run=clamp(Math.hypot(vel.x,vel.z)/7,0,1)
   const actualPitch=vel.length()>4?Math.asin(clamp(vel.y/vel.length(),-1,1)):pitch
   const ready=tracking*(1-T.MathUtils.smoothstep(vel.length(),.2,6)*(1-sprint))*(1-T.MathUtils.smoothstep(deck.spawnZ-pos.z,2,9))
   const windup=0
   const runwayBound=0
   const cover=tracking*(1-T.MathUtils.smoothstep(deck.spawnZ-pos.z,32,49))
   roofTone=cover
   const flatSpeed=Math.hypot(vel.x,vel.z)
   const ranged=['idle','pulse','beam','flame'].includes(actions.state.action)
   const freeFlight=flying&&!acro.name&&!aero.busy&&aero.drift<.15&&(!actions.busy||ranged)
   const pathState=computeFlightPathYaw({velX:vel.x,velZ:vel.z,sinYaw:Math.sin(yaw),cosYaw:Math.cos(yaw),freeFlight})
   backwardFlow=damp(backwardFlow,flying?pathState.backwardFlow:0,10,dt)
   const desiredYaw=pathState.desiredYaw
   if(!flying||flatSpeed<1)flightAngle=0
   else flightAngle+=Math.atan2(Math.sin(desiredYaw-flightAngle),Math.cos(desiredYaw-flightAngle))*(1-Math.exp(-dt*12))
   flightAngle=Math.atan2(Math.sin(flightAngle),Math.cos(flightAngle))
   const circuit=acro.name==='Vertical loop',screw=acro.name==='Corkscrew'
   aero.front.move(dt,pos,heading)
   const flaps=computeAeroFlapAngles({speed:vel.length(),bank,airbraking:lastAirbraking,diving,pitch,burning:boost>.35,turnBrake:turnBrakeAnim})
   const wristLaserEquipped=mode==='play'&&!prehensile?.active&&!veronica?.active&&skillWheelAllowed()&&skillWheel?.getActive?.()?.id==='wrist_laser'
   const wristLaserFiring=wristLaserState.active
   const cbAimBoost=chargedBeamState.continuousActive||chargedBeamState.burstActive||wristLaserFiring?1:0
   const aimActive=aim>.01||fire>.01||cbAimBoost>0||actions.state.action==='pulse'||actions.state.action==='beam'
   let aimWorldPoint=null
   if(aimActive&&mode==='play'){
     _aimAxis.copy(direction(yaw,pitch))
     const aimSight=actions.sight(camera.position,_aimAxis,160)
     const aimDist=aimSight?Math.max(4.0,aimSight.distance):90
     _aimWorldPoint.copy(camera.position).addScaledVector(_aimAxis,aimDist)
     aimWorldPoint=_aimWorldPoint
   }
   hero.update(dt,{time,transport:port.carry,deckLoad,deckAge:launchAge,kneel,flare,skate:glidePose,skateSide:glideSide,skatePrep:glidePrep,ready,windup,runwayBound,launchChase,
     glideWing:clearRun?T.MathUtils.smoothstep(launchAge,.04,.22)*(1-T.MathUtils.smoothstep(gate,8,66))*
       (1-.764*T.MathUtils.smoothstep(launchAge,.27,.54)*(1-T.MathUtils.smoothstep(gate,-64,-16))):0,
     cover,ignition:Math.max(opening,ignitionKick*.78),chargeLift:Math.max(deckLoad*.62,Math.min(1,preload/.105)),arrest:aero.settle,brakeAge:aero.phase,carve:aero.carve,slip:aero.slip,surge:aero.front.gain,speed:vel.length(),
     flapLeft:flaps.left,flapRight:flaps.right,airbrake:flaps.flare,turnBrake:turnBrakeAnim,aimWorldPoint,backwardFlow,
     wristLaserEquipped,wristLaserFiring,
     shotDelay,winding,twinPulse:suit===11&&!rmb&&((winding?hand+1:hand)%3===0),shieldLife:gear.shieldLife,shockCD,nanoGun:nanoGunPose,nanoRockets:nanoRocketPose,crabCannon:crabPose,displacer:dispPose,rescueDrones:rescueDronePose,stealthCamo:kit?.model51?(model51?.stealthPose||0):stealthCamoPose,autoTurret:autoTurretPose,turretYaw,rivalsOverdrive:kit?.model51?(model51?.overdrivePose||0):(rivals?.overdrivePose||0),rivalsMissiles:kit?.model51?(model51?.missilePose||0):(rivals?.missilePose||0),rivalsUnibeam:kit?.model51?(model51?.beamActive?1:0):(rivals?.unibeamActive?1:0),rivalsPulse:kit?.model51?(model51?.pulsePose||0):(rivals?.pulsePose||0),rivalsUltWindup:kit?.model51?(model51?.ultWindup||0):(rivals?.ultWindup||0),tetherTarget:gear.target,pathPitch:freeFlight&&ranged?actualPitch:undefined,sightPitch:pitch,
      pathYaw:flightAngle,loop:acro.loop,cork:acro.cork,wallKick:acro.kick,liftBurst:boostLift/.22,
     run:landed?run:0,fly:+flying,boost:Math.max(boost,flying?(kit?.model51?(model51?.overdrivePose||0):(rivals?.overdrivePose||0)):0),bank,aim:aim||(kit?.rivals&&rivals?.unibeamActive?1:0)||(kit?.model51&&model51?.beamActive?1:0)||(atmosphere?.unibeamOverdrive?1:0)||cbAimBoost,fire:Math.max(fire,chargedBeamState.continuousActive||chargedBeamState.burstActive||wristLaserFiring?1:chargedBeamState.progress*.85)||(kit?.rivals&&((tapRepulsorPulse&&rmb&&!cbSuppress)||rivals?.unibeamActive)?1:0)||(kit?.model51&&((!m51WeaponMode.useStandardRepulsor&&tapRepulsorPulse&&rmb&&!cbSuppress)||model51?.beamActive)?1:0),pitch:circuit||screw?0:aim>.05||fire>.1||cbAimBoost>0||atmosphere?.unibeamOverdrive||['chest','salvo','beam','flame'].includes(actions.state.action)?pitch:actualPitch,suit,model51Skin:kit?.model51?getModel51SkinForMode(model51?.mode||'assault'):model51Skin,model51Mode:model51?.mode||'assault',powerMode:powerRouter?.mode||'balanced',
     ...actions.state,limbState,breach:brace,grounded:landed,sprint,turn,vy:vel.y,hand:(rmb||chargedBeamState.burstActive||chargedBeamState.continuousActive||wristLaserFiring)?1:(winding?hand%2:Math.max(0,hand-1)%2),
     strafe,brake:braking,land:Math.max(landing,preload*.36*8),drift:aero.drift,roll:aero.roll,flip:aero.flip,spring:aero.rebound,dive:+diving,vertical:clamp(vel.y/20,-1,1)})
   if(preload>0){
     for(const foot of hero.feet){
       const sole=foot.getWorldPosition(new V());sole.y+=.076
       fx.flash(sole,kit.color,.52+5.1*preload,.061)
     }
   }
   if(mode!=='home'){
     if(prehensile?.active)shade.visible=false
     else contact()
   }
   scuff-=dt
   if(glideAge<.32&&scuff<=0&&vel.lengthSq()>6){
     scuff=.042
     fx.scuff(hero.feet[glideSide>0?0:1].getWorldPosition(new V()),vel)
   }
 }
 function moveIsRanged(action){return ['pulse','beam','chest','salvo','flame','sweep','fracture','lift','carry','throw','airdrop'].includes(action)}
 function cameraFrame(dt){
   if(mode==='home'){
     zoom=damp(zoom,zoomTarget,8,dt);poseFlash=damp(poseFlash,0,5,dt)
     bay.update(camera,time,zoom,dt)
     return
   }else if(prehensile?.active){
     heading.copy(direction(yaw,pitch));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
     const vertical=_cVert.crossVectors(lateral,heading)
     const st=prehensile.stats()
     const bob=prehensile.calling?0:st.walkWeight*Math.abs(Math.sin(st.walkPhase*Math.PI*2))*.024
     if(prehensile.calling){
       // Heroic front-3/4 showcase sweep so the player clearly sees the menu suit-up
       // (nanotech Arc-Reactor wavefront or mechanical hinged plates + visor) lock onto Tony Stark.
       const u=clamp(prehensile.assemblyTime/Math.max(.1,prehensile.suitUpDuration),0,1)
       const frontMix=T.MathUtils.smoothstep(u,0,.16)*(1-T.MathUtils.smoothstep(u,.86,1))
       const swingAngle=frontMix*2.58
       const orbitYaw=yaw+swingAngle
       const camDir=_cDir.set(-Math.sin(orbitYaw),0,-Math.cos(orbitYaw))
       const camRight=_cRight.set(Math.cos(orbitYaw),0,-Math.sin(orbitYaw))
       camera.fov=damp(camera.fov,54,7.5,dt)
       camDist=damp(camDist,2.85,8,dt)
       const focusPt=_cBase.copy(pos).addScaledVector(up,1.18)
       const delta=_cDelta.copy(camDir).multiplyScalar(-camDist).addScaledVector(camRight,.28).addScaledVector(up,.26)
       const len=delta.length();delta.divideScalar(len)
       const wall=trace(focusPt,delta,len,.18,true)
       const d=wall?Math.max(.55,wall.distance-.12):len
       camera.position.copy(focusPt).addScaledVector(delta,d)
       camera.position.y=Math.max(camera.position.y,land.ground(camera.position.x,camera.position.z)+.24)
       hero.root.visible=true
       camera.up.copy(up)
       camera.lookAt(focusPt)
     }else{
       camera.fov=damp(camera.fov,60,7.5,dt)
       camDist=damp(camDist,3.25,8,dt)
       offset=damp(offset,.38,8,dt)
       const base=_cBase.copy(pos).addScaledVector(up,1.46+bob)
       const delta=_cDelta.copy(heading).multiplyScalar(-camDist).addScaledVector(lateral,offset).addScaledVector(vertical,.24)
       const len=delta.length();delta.divideScalar(len)
       const wall=trace(base,delta,len,.18,true)
       const d=wall?Math.max(.32,wall.distance-.08):len
       camera.position.copy(base).addScaledVector(delta,d)
       camera.position.y=Math.max(camera.position.y,land.ground(camera.position.x,camera.position.z)+.22)
       hero.root.visible=false
       camera.up.copy(up)
       camera.lookAt(_cLook.copy(base).addScaledVector(heading,7.5))
     }
     camera.updateProjectionMatrix();camera.updateMatrixWorld()
     return
   }else{
     const skill=actions.state,core=skill.action==='chest'?Math.sin(skill.phase*Math.PI):0
     const fight=skill.stance
     const sweepView=skill.action==='sweep'?T.MathUtils.smoothstep(skill.phase,.11,.38)*(1-T.MathUtils.smoothstep(skill.phase,.722,1)):0
     rollView=damp(rollView,skill.action==='backroll'?Math.sin(skill.phase*Math.PI):0,11,dt)
     if(skill.action==='airdrop')dropView=skill.phase*.94
     else dropView=Math.min(2,dropView+dt*(lmb||rmb||!flying||skill.action!=='idle'?3:1))
     const arch=T.MathUtils.smoothstep(dropView,.071,.572)*(1-T.MathUtils.smoothstep(dropView,1.035,1.54))
     const follow=T.MathUtils.smoothstep(dropView,.43,.814)
     const meleeActive=['punch','cross','kick','spinKick','uppercut','repulsorPalm','jetRam','helmSmash'].includes(skill.action)
     meleeView=damp(meleeView,+meleeActive,meleeActive?11:8,dt)
     if(['parry','block'].includes(skill.action)&&!meleeActive)orbitHold=.34
     else if(meleeActive)orbitHold=0
     orbitHold=Math.max(0,orbitHold-dt)
     const orbitWant=orbitHold>0&&!lmb&&!rmb&&!flying&&!meleeActive&&!moveIsRanged(skill.action)
     orbit=damp(orbit,+orbitWant,orbitWant?7:11,dt)
     const pushIn=tracking*sprint*T.MathUtils.smoothstep(deck.spawnZ-pos.z,8,31)
     const focusDrop=(1-fight)*(1-Math.max(aim,fire))*(1-orbit)*(1-meleeView)*Math.max(kneel,.52*flare)
     plantView=damp(plantView,Math.max(0,focusDrop),focusDrop>plantView?10:13,dt)
     // Move into the over-shoulder view only after coasting to a stop.
     // Keep the entire visor-to-boots silhouette between the HUD corners.
     const idleAir=+(flying&&!diving&&!lmb&&!rmb&&skill.action==='idle'&&!aero.label)
     const focus=idleAir*(1-T.MathUtils.smoothstep(vel.length(),2,19))*(1-fight)*(1-arch)
     hoverView=damp(hoverView,focus,focus>hoverView?3.7:8,dt)
     const slideView=aero.carve*(1-aim)*(1-orbit),glide=slideView*(1-boost)
     // Track the last strides through the aperture. Release the narrow
     // lens as the feet clear the deck or the player aims.
     const runwayLens=pushIn*(1-aim)*(1-orbit)
     const tunnel=launchChase*(1-aim)*(1-orbit)*(1-fire)
     const speedNow=vel.length()
     const altNow=pos.y-land.ground(pos.x,pos.z)
     const camFeel=computeFlightCameraModifiers({
       flying,speed:speedNow,boost,aim,orbit,tracking,diving,
       accel:cameraAccel,turn,bank,altitude:altNow,
       airbraking:lastAirbraking,ignitionKick,proximity:proximityRush
     })
     const boostedFlying=!!(flying&&wasBoost&&boost>.01)
     const feel=cameraFeel.update({
       dt,speedMs:speedNow,flying,boost,boosting:boostedFlying,aim,orbit,turn,bank,
       accelMs2:cameraAccel,pitchRad:pitch,diving,altitude:altNow,inGarage:garageHidden
     })
     scene.userData.radialBlurIntensity=feel.radialIntensity
     const hbActive=!!veronica?.active
     const ultFocus=kit?.rivals&&rivals?.ultWindup>0?1-rivals.ultWindup/.56:kit?.model51&&model51?.ultWindup>0?1-model51.ultWindup/.62:0
     const unibeamOn=Math.max(core,kit?.rivals&&rivals?.unibeamActive?1:0,kit?.model51&&model51?.beamActive?1:0,atmosphere?.unibeamOverdrive?1:0,chargedBeamState.continuousActive?1:0)
     const overdriveOn=kit?.rivals?Math.min(1,(rivals?.overdriveTime||0)/1.5):kit?.model51?Math.min(1,(model51?.overdriveTime||0)/1.5):0
     const rivalsCam=computeRivalsIronManCamera({
       flying,speed:speedNow,boost,aim,unibeam:unibeamOn,overdrive:overdriveOn,ultFocus,
       rivalsEndgame:!!kit?.rivalsEndgameModel,
       strafe,turn,bank,drift:aero.drift,slip:aero.slip,diving,
       hulkbuster:hbActive,holding:!!actions.holding,combatStance:fight,
       sweepView,rollView,tracking,opening,tunnel,runwayLens,glide,plantView,orbit,melee:meleeView,
       fovBoost:camFeel.fovBoost,distLag:camFeel.distLag,turnLead:camFeel.turnLead,rollBoost:camFeel.rollBoost
     })
     const rawDesiredFov=penthouseActivity?.kind==='telescope'?22:penthouseActivity?.kind==='sofa'?66:Math.min(cameraFeel.config.maxFov,Math.max(rivalsCam.fov,feel.targetFov)+4.2*aero.front.gain+Math.sin(aero.flip*.5)**2*6)
     const nextFov=damp(camera.fov,rawDesiredFov,7.6,dt)
     camDist=damp(camDist,penthouseActivity?.kind==='telescope'?0.2:penthouseActivity?.kind==='sofa'?3.6:(rivalsCam.dist+feel.pullback),7.2,dt)
     offset=damp(offset,penthouseActivity?.kind==='telescope'?0:rivalsCam.lateralOffset,7.6,dt)
     const base=_cBase.copy(pos).addScaledVector(up,rivalsCam.baseHeight)
     const vertical=_cVert.crossVectors(lateral,heading)
     base.y+=Math.min(.018,vel.length()*.0015)*-Math.cos(4*Math.PI*(hero.stridePhase-.094))*(landed&&!actions.busy?1:0)
     const rise=.113*tracking*(1-Math.max(aim,fire))*(1-T.MathUtils.smoothstep(deck.spawnZ-pos.z,1,14))
     const delta=_cDelta.copy(heading).multiplyScalar(-camDist-.46*tunnel+.45*opening*(1-tracking)).addScaledVector(lateral,offset).addScaledVector(vertical,rivalsCam.verticalOffset+rise*camDist)
     // Track a vertical landing over the leading shoulder. This uses
     // the same wall sweep as flight and returns to aim on any action.
     if(plantView>.001){
       const close=direction(yaw,-.035).multiplyScalar(-2.11).addScaledVector(lateral,1.98)
       delta.lerp(close,plantView)
     }
     // Track both silhouettes for melee, moving the camera to the flank.
     // Re-use the regular wall sweep and return to the reticle when aiming.
     if(orbit>.001){
       const angle=orbit*1.04
       const sideView=direction(yaw,-.084).multiplyScalar(-4.05*Math.cos(angle))
       sideView.addScaledVector(lateral,3.54*Math.sin(angle)+.44);sideView.y+=.39
       delta.lerp(sideView,Math.min(1,orbit*2.15))
     }
     if(arch>0){
       const high=direction(yaw,0).multiplyScalar(-3.04+follow*1.6).addScaledVector(lateral,4.14)
       high.y=6.05*arch+follow*1.41
       delta.lerp(high,arch)
     }
     // Side dolly follows a full loop without flipping the horizon.
     const pass=acro.name==='Vertical loop'?Math.sin(acro.phase*Math.PI)**2:0
     if(pass){
       const cut=direction(yaw,0).multiplyScalar(-3).addScaledVector(lateral,11.8)
       cut.y=1.48
       delta.lerp(cut,pass)
     }
     let len=delta.length();delta.normalize()
     const wall=trace(base,delta,len,.18,true)
     const d=wall?Math.max(.18,wall.distance-.08):len
     camera.position.copy(base).addScaledVector(delta,d)
     camera.position.y=Math.max(camera.position.y,land.ground(camera.position.x,camera.position.z)+.21)
     const speed=vel.length(),accel=dt>1e-4?(speed-cameraSpeed)/dt:0
     cameraSpeed=speed;cameraAccel=damp(cameraAccel,accel,5.5,dt)
     const shakeTarget=flightShakeLoad({flying,speed,maxSpeedMs:THRUSTER_MAX_FLIGHT_SPEED,boost,boosting:boostedFlying,drift:aero.drift,slip:aero.slip,roll:aero.roll,acceleration:cameraAccel,aim})
     flightShake=boostedFlying?damp(flightShake,shakeTarget,shakeTarget>flightShake?7.5:3.2,dt):0
     const activeShake=boostedFlying?shake:0
     const cameraDamp=1-aim*.68
     const vibX=boostedFlying?((Math.sin(shakeTime*4.2)+.28*Math.sin(shakeTime*7.1+1.7))*flightShake*.006*cameraDamp+feel.shakeX):0
     const vibY=boostedFlying?((Math.sin(shakeTime*5.1+2.1)+.22*Math.sin(shakeTime*8.2))*flightShake*.0045*cameraDamp+feel.shakeY):0
     const vibZ=boostedFlying?(Math.sin(shakeTime*3.4+1.1)*flightShake*.003*cameraDamp+feel.shakeZ):0
     const maxBankRad=cameraFeel.config.maxBankDeg*(Math.PI/180)
     const rawBank=Math.abs(aero.roll)>0.02
       ?(rivalsCam.rollAngle+(.062*Math.sin(aero.roll)+activeShake*Math.cos(shakeTime*95)*.045+Math.sin(shakeTime*4.8)*flightShake*.012*cameraDamp)*(1-meleeView*.9))
       :clamp(rivalsCam.rollAngle*0.45+feel.bankRad+activeShake*Math.cos(shakeTime*95)*.035+Math.sin(shakeTime*4.8)*flightShake*.01*cameraDamp,-maxBankRad,maxBankRad)*(1-meleeView*.9)
     const rollAngle=rawBank
     if(visor.fpv&&!pier.riding&&!actions.dead){
       hero.root.visible=false
       cameraFeel.applyFovIfChanged(camera,nextFov)
       visor.applyCamera(pos,heading,lateral,up,yaw,pitch,rollAngle,boost,aim,vibX,vibY)
       return
     }
     camera.position.addScaledVector(lateral,vibX).addScaledVector(up,vibY).addScaledVector(heading,vibZ)
     hero.root.visible=d>.78&&(!prehensile?.active||prehensile.calling)
     camera.rotation.set(pitch+feel.pitchComp-rise-0.0405*runwayLens+activeShake*Math.sin(shakeTime*83)*.047+vibY*.72+(boostedFlying?feel.shakePitch:0),yaw+vibX*.7+(boostedFlying?feel.shakeYaw:0),rollAngle,'YXZ')
     if(pass>.001){
       _cQuat.copy(camera.quaternion)
       camera.lookAt(eye())
       camera.quaternion.slerp(_cQuat,1-Math.min(1,pass*3.4))
     }
     if(plantView>.001){
       _cQuat.copy(camera.quaternion)
       camera.lookAt(_cLook.copy(pos).addScaledVector(up,.646).addScaledVector(heading,.286))
       camera.quaternion.slerp(_cQuat,1-plantView)
     }
     if(arch>0){
       _cQuat.copy(camera.quaternion)
       const center=eye().addScaledVector(direction(yaw,0),1.81+1.23*follow)
       center.y-=1.95*T.MathUtils.smoothstep(dropView,.336,.598)+2.26*follow
       camera.lookAt(center)
       camera.quaternion.slerp(_cQuat,1-arch)
     }
     if(orbit>.001){
       _cQuat.copy(camera.quaternion)
       camera.lookAt(eye().addScaledVector(direction(yaw,0),.91))
       camera.quaternion.slerp(_cQuat,1-orbit)
     }
     cameraFeel.applyFovIfChanged(camera,nextFov)
     camera.updateMatrixWorld()
     return
   }
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 function activateRift(dt){
   ruptureCD-=dt
   if(!rupture)return
   const r=rupture
   r.age+=dt
   if(r.age<.31){
     for(const palm of hero.palms)fx.flash(palm.getWorldPosition(new V()),0xffbd63,1.4+r.age*4,.075)
     return
   }
   if(!r.hit){
     const aimDir=camera.getWorldDirection(new V()).normalize()
     r.hit=actions.aimTrace(camera.position,aimDir,370,0,true)
     const target=r.hit?.point??camera.position.clone().addScaledVector(aimDir,370)
     for(const palm of hero.palms)fx.shot(palm.getWorldPosition(new V()),target,false)
     if(!r.hit){rupture=null;ruptureCD=.6;return}
     r.dir=aimDir
     fx.hit(target,r.hit.normal,2.7);fx.wave(target,17)
     debris.hit(target,r.hit.normal,1.65,true)
     alarm(target,56)
     if(r.hit.building)city.gust(target,25)
     shake=.185;glare=.53;sound.impact(true)
     const riftAmbush=consumeAmbush()
     if(actions.incidents.active)actions.incidents.area(target,14,135*kit.damage*riftAmbush,r.dir,'fracture')
     const bossHit=bosses?.active?bosses.damage(target,14,135*kit.damage*riftAmbush):0
     if(!r.hit.building){breakAt(target,13*kit.damage*riftAmbush,r.dir,false,'',null,bossHit>0);rupture=null;return}
   }
   if(r.age>=.31+r.stage*.095){
     const span=6+r.stage*11
     let removed=blocks.damage(r.hit.point,span,r.dir,r.hit,true)
     if(activeMap==='city'){
       if(f1?.damage)removed+=f1.damage(r.hit.point,span,90,r.dir)
       if(worldExp?.damage)removed+=worldExp.damage(r.hit.point,span,90,r.dir,{structOnly:true})
     }
     if(removed){view.shadow();hitCount+=removed;shake=Math.max(shake,.066)}
     if(++r.stage>=8)rupture=null
   }
 }
 function shoot(){
   fx.laserTo(null)
   const m51WeaponMode=resolveModel51PrimaryWeaponMode({isModel51:!!kit?.model51,model51Mode:model51?.mode,powerMode:powerRouter?.mode})
   if(kit?.rivals||!m51WeaponMode.useStandardRepulsor||prehensile?.active){winding=queuedShot=false;return}
   if(!actions.canFire||!rmb){winding=queuedShot=false;return}
   if(!winding||shotDelay>0)return
   const orb=suit===26
   const axis=camera.getWorldDirection(new V()).normalize()
   const sight=actions.sight(camera.position,axis,invasion.active?1560:680)
   const end=sight?sight.point:camera.position.clone().addScaledVector(axis,660)
   const armIdx=rmb?1:(hand%2)
   if(!ensureSkillLimbAvailable(armIdx===1?'repulsor_right':'repulsor_left')){winding=queuedShot=false;return}
   const emitter=orb?hero.limbs[armIdx].elbow.getObjectByName('bracer'):null
   const a=emitter?emitter.localToWorld(new V(0,0,0)):hero.palms[armIdx].getWorldPosition(new V())
   const d=end.clone().sub(a).normalize()
   if(orb){
     const orbAmbush=consumeAmbush()
     if(!projectiles.launch(a,end,kit.damage*orbAmbush,kit.color))return
     sound.combat('orb');fx.flash(a,kit.color,1.55,.069)
     hand++;winding=queuedShot=false;shotDelay=.42
     return
   }
   let hit=actions.aimTrace(a,d,a.distanceTo(end)+.5,sight?.enemy?.09:0,true)
   if(sight?.unit&&!hit)hit=sight
   const target=hit?.point??end
   fx.shot(a,target,false)
   fx.flash(a,kit.color,1.35,.065)
   if(shotDelay>0)return
   hand++
   winding=queuedShot=false
   const shotAmbush=consumeAmbush()
   const twin=suit===11&&!rmb&&hand%3===0
   if(twin)fx.shot(hero.palms[hand%2].getWorldPosition(new V()),target,false)
   sound.shot(false,rmb?1:((hand-1)%2),a.distanceTo(target))
   if(hit?.boss){
     bosses.hurtBoss((twin?56:32)*kit.damage*shotAmbush,target)
     fx.hit(target,hit.normal,.35);fx.flash(target,kit.color,1.2,.075);sound.combat('hit')
     shake=Math.max(shake,.036)
   }else if(hit?.enemy){
     actions.incidents.damage(hit.enemy,(twin?50:28)*kit.damage*shotAmbush,d,'pulse',target)
     fx.hit(target,hit.normal,.26);fx.flash(target,kit.color,1.1,.072);sound.combat('hit')
     shake=Math.max(shake,.032)
   }else if(hit){
     if(breakAt(target,(twin?6.7:4.1)*kit.damage*shotAmbush,d,false,'',hit))debris.hit(target,hit.normal,1.1)
     fx.hit(target,hit.normal,1,false)
     sound.impact()
     shake=Math.max(shake,.028)
   }
   shotDelay=.151
 }
 function setText(el,text){
   const next=String(text)
   if(el.textContent!==next)el.textContent=next
 }
 let _hudAcc=1,_hudHintsOp='',_hudChargeTr='',_hudChargeBg='',_hudEls=null
 function hudEls(){
   return _hudEls||(_hudEls={
     status:by('status'),hints:by('hints'),km:by('km'),alt:by('alt'),
     charge:by('charge'),stance:by('stance'),chargeHud:by('chargeHud'),
     chargeRing:by('chargeRingPath'),chargeLabel:by('chargeLabel'),
     bio:by('biomeTag'),rvBar:by('rivalsBar')
   })
 }
 function hud(dt){
   hints-=dt;notice-=dt
   const els=hudEls()
   const status=els.status
   if(notice<=0||(!launchAssist&&[launchTip,padLaunch,psLaunch].includes(status.textContent))||(flying&&[jumpTip,padJump,psJump].includes(status.textContent)))setText(status,'')
   manual.update(dt,acro.name||aero.label||(glidePose>.45?'Skid':''),flying&&!diving,landed&&!flying)
   const nextHintsOp=!manual.pinned&&hints>0&&!course.active&&!launchAssist?'1':'0'
   if(nextHintsOp!==_hudHintsOp){_hudHintsOp=nextHintsOp;els.hints.style.opacity=nextHintsOp}
   _hudAcc+=dt
   if(_hudAcc>=0.05){
     _hudAcc=0
     setText(els.km,Math.round(vel.length()*3.6))
     setText(els.alt,Math.round(Math.max(0,pos.y+5)))
   }
   const nextChargeTr='scaleX('+power.toFixed(3)+')'
   if(nextChargeTr!==_hudChargeTr){_hudChargeTr=nextChargeTr;els.charge.style.transform=nextChargeTr}
   const nextChargeBg=lockedOut?'#ff7626':''
   if(nextChargeBg!==_hudChargeBg){_hudChargeBg=nextChargeBg;els.charge.style.background=nextChargeBg}
   const fState=classifyFlightState({flying,speed:vel.length(),burning:boost>.35,airbraking:lastAirbraking,autoAirbraking:autoAirbrake.autoAirbraking,diving,moveLen:vel.length()>2?1:0})
   const flightLabel=fState==='mach'?'MACH SURGE':fState==='airbrake'?'AIRBRAKE':fState==='dive'?'POWER DIVE':fState==='cruise'?'CRUISE':fState==='hover'?'HOVER':(landed?'GROUND':'FREE FALL')
   const stanceText=veronica?.active?`HULKBUSTER (${veronica.armorHp} HP)`:grapple?.holding?`GRAPPLE: ${grapple.label}`:prehensile.active?(prehensile.calling?'SUIT-UP':prehensile.broken?'ARMOR DOWN · [ENTER]':'TONY STARK'):kit?.model51?(`M51 ${model51.mode.toUpperCase()}${model51.overdriveTime>0?' // OVERDRIVE':model51.cloaked?' // CLOAK':''}`):kit?.rivals&&rivals.overdriveTime>0?'OVERDRIVE':wristLaserState.active?'WRIST LASER':chargedBeamState.continuousActive?'ARM UNIBEAM':atmosphere.unibeamOverdrive?'UNIBEAM':acro.name||aero.label||actions.label||(gear.latched?'Tether':null)||(glidePose>.45?'Skid':null)||flightLabel
   setText(by('stance'),stanceText.toUpperCase())
   const chargeHudEl=by('chargeHud')
   if(chargeHudEl){
     const showCharge=mode==='play'&&!prehensile?.active&&(chargedBeamState.charging||chargedBeamState.ready||chargedBeamState.continuousActive)
     chargeHudEl.hidden=!showCharge
     if(showCharge){
       const weaponsOn=(powerRouter?.mode||'balanced')==='weapons'
       chargeHudEl.dataset.weapons=String(weaponsOn)
       chargeHudEl.dataset.ready=String(chargedBeamState.ready&&!chargedBeamState.continuousActive)
       chargeHudEl.dataset.continuous=String(chargedBeamState.continuousActive)
       const ringEl=by('chargeRingPath')
       if(ringEl){
         const circ=150.796
         ringEl.style.strokeDashoffset=(circ*(1-chargedBeamState.progress)).toFixed(2)
       }
       const labelEl=by('chargeLabel')
       if(labelEl){
         if(chargedBeamState.continuousActive)setText(labelEl,'ARC ARM BEAM')
         else if(chargedBeamState.ready)setText(labelEl,'READY · RELEASE')
         else setText(labelEl,`CHARGE ${(chargedBeamState.progress*CHARGED_BEAM_CHARGE_DURATION).toFixed(1)}s`)
       }
     }
   }
   const bio=biomeAt(pos,activeMap)
   const bioEl=by('biomeTag')
   if(bioEl)setText(bioEl,bio.label)
   const isRivals=!!kit?.rivals,isModel51=!!kit?.model51
   // Only Mark 86 (rivalsEndgameModel) uses #rivalsBar; Model 51 uses its own #model51Bar;
   // every other armor uses the Skill Wheel.
   const isRivalsBarSuit=!!kit?.rivalsEndgameModel
   const rvBar=by('rivalsBar')
   if(rvBar){
     rvBar.hidden=!isRivalsBarSuit
     if(isRivalsBarSuit){
       const odOn=rivals.overdriveTime>0
       const mslKey=rvBar.querySelector('[data-rv="missiles"] small')
       const ovdKey=rvBar.querySelector('[data-rv="overdrive"] small')
       const ultKey=rvBar.querySelector('[data-rv="ult"] small')
       if(mslKey)setText(mslKey,'F')
       if(ovdKey)setText(ovdKey,'E')
       if(ultKey)setText(ultKey,'Q')
       const rvAmmoEl=by('rvAmmo'),rvBeamEl=by('rvBeam'),rvHyperEl=by('rvHyper'),rvMslEl=by('rvMsl'),rvOvdEl=by('rvOvd'),rvUltEl=by('rvUlt')
       if(rvAmmoEl){
         setText(rvAmmoEl,rivals.infiniteAmmo?'INF':rivals.reloading?'RLD':String(rivals.ammo))
         rvAmmoEl.parentElement.classList.toggle('hot',lmb&&!rmb||rivals.pulsePose>.15)
         rvAmmoEl.parentElement.classList.toggle('cd',rivals.reloading)
       }
       if(rvBeamEl){
         setText(rvBeamEl,rivals.unibeamActive?(odOn?'192 DPS':'140 DPS'):'28.5M')
         rvBeamEl.parentElement.classList.toggle('hot',rivals.unibeamActive)
       }
       if(rvHyperEl){
         setText(rvHyperEl,odOn?'INF':(flying&&boost>.25?'BOOST':flying?'HOVER':'READY'))
         rvHyperEl.parentElement.classList.toggle('hot',flying&&(boost>.25||odOn))
       }
       if(rvMslEl){
         const mslReady=rivals.missileCD<=0&&(flying||odOn)
         setText(rvMslEl,rivals.missileCD>0?rivals.missileCD.toFixed(1)+'S':mslReady?'READY':'AIR/OVD')
         rvMslEl.parentElement.classList.toggle('hot',rivals.missilePose>.15)
         rvMslEl.parentElement.classList.toggle('cd',rivals.missileCD>0||!mslReady)
       }
       if(rvOvdEl){
         setText(rvOvdEl,odOn?rivals.overdriveTime.toFixed(1)+'S':rivals.overdriveCD>0?rivals.overdriveCD.toFixed(1)+'S':'READY')
         rvOvdEl.parentElement.classList.toggle('hot',odOn)
         rvOvdEl.parentElement.classList.toggle('cd',!odOn&&rivals.overdriveCD>0)
       }
       if(rvUltEl){
         setText(rvUltEl,rivals.ultReady?'MAX!':Math.floor(rivals.ultCharge)+'%')
         rvUltEl.parentElement.classList.toggle('hot',rivals.ultReady||rivals.ultWindup>0)
       }
     }
   }
   const isM51BarSuit=isModel51&&!veronica?.active&&!prehensile?.active&&!f1?.driving&&!pier?.riding
   const m51Bar=by('model51Bar')
   if(m51Bar){
     m51Bar.hidden=!isM51BarSuit
     if(isM51BarSuit){
       const mSpec=model51.modeSpec,odOn=model51.overdriveTime>0
       const m51WeaponModeHud=resolveModel51PrimaryWeaponMode({isModel51:true,model51Mode:model51.mode,powerMode:powerRouter?.mode})
       m51Bar.dataset.m51Mode=model51.mode
       setText(by('m51ModeName'),mSpec.short)
       setText(by('m51Energy'),odOn?'INF':model51.energy+'%')
       by('m51ModeName').parentElement.classList.toggle('hot',odOn)
       setText(by('m51LmbName'),m51WeaponModeHud.useStandardRepulsor?'REPULSOR':mSpec.lmb)
       setText(by('m51LmbState'),m51WeaponModeHud.useStandardRepulsor?(odOn?'OVERDRIVE':'STANDARD'):model51.cloaked?'CRIT ×2':odOn?'OVERDRIVE':(model51.mode==='assault'?'WEAPONS':'READY'))
       by('m51LmbName').parentElement.classList.toggle('hot',m51WeaponModeHud.useStandardRepulsor?(lmb&&rmb):((lmb&&rmb)||model51.pulsePose>.15||model51.cloaked))
       setText(by('m51RmbName'),mSpec.rmb)
       setText(by('m51RmbState'),model51.mode==='assault'?(model51.beamActive?(odOn?'215 DPS':'155 DPS'):'25.0M'):model51.mode==='samurai'?(model51.beamActive?'SPINNING':'360°'):(model51.cloaked?'CLOAKED':'PHASE'))
       by('m51RmbName').parentElement.classList.toggle('hot',model51.beamActive||model51.cloaked)
       const drEl=by('m51Drones')
       if(drEl){
         const drHot=model51.dronesTime>0
         setText(drEl,drHot?model51.dronesTime.toFixed(1)+'S':model51.dronesCD>0?model51.dronesCD.toFixed(1)+'S':'READY')
         drEl.parentElement.classList.toggle('hot',drHot)
         drEl.parentElement.classList.toggle('cd',!drHot&&model51.dronesCD>0)
       }
       const mslEl=by('m51Msl')
       if(mslEl){
         setText(mslEl,model51.missileCD>0?model51.missileCD.toFixed(1)+'S':'READY')
         mslEl.parentElement.classList.toggle('hot',model51.missilePose>.15)
         mslEl.parentElement.classList.toggle('cd',model51.missileCD>0)
       }
       const katEl=by('m51Katana')
       if(katEl){
         const slashing=actions.state.action==='blades'
         setText(katEl,slashing?'SLASH':'READY')
         katEl.parentElement.classList.toggle('hot',slashing||model51.mode==='samurai')
       }
       const ovdEl=by('m51Ovd')
       if(ovdEl){
         setText(ovdEl,odOn?model51.overdriveTime.toFixed(1)+'S':model51.overdriveCD>0?model51.overdriveCD.toFixed(1)+'S':'READY')
         ovdEl.parentElement.classList.toggle('hot',odOn)
         ovdEl.parentElement.classList.toggle('cd',!odOn&&model51.overdriveCD>0)
       }
       const ultEl=by('m51Ult')
       if(ultEl){
         setText(ultEl,model51.ultReady?'MAX!':Math.floor(model51.ultCharge)+'%')
         ultEl.parentElement.classList.toggle('hot',model51.ultReady||model51.ultWindup>0)
       }
     }
   }
   for(const id of ['burnSkill','sweepSkill','fieldSkill','tetherSkill','rift']){
     const el=by(id);if(el)el.hidden=isRivals||isModel51
   }
   by('pulse').classList.toggle('hot',lmb&&!rmb)
   setText(by('pulse').lastElementChild,isRivals?(rivals.infiniteAmmo?'INF':rivals.reloading?'RLD':String(rivals.ammo)):'LMB')
   by('laser').classList.toggle('hot',isRivals?rivals.unibeamActive:rmb)
   if(by('swarmSkill')){
     by('swarmSkill').classList.toggle('hot',isRivals&&rivals.missilePose>.2)
     setText(by('swarmSkill').lastElementChild,isRivals?(rivals.missileCD>0?rivals.missileCD.toFixed(1):'F'):'2')
   }
   by('burst').classList.toggle('hot',isRivals?rivals.ultReady:shockCD>3.12)
   setText(by('burst').lastElementChild,isRivals?(rivals.ultReady?'MAX':Math.floor(rivals.ultCharge)+'%'):shockCD>0?shockCD.toFixed(1):'Q')
   by('rift').classList.toggle('hot',!!rupture)
   setText(by('rift').lastElementChild,ruptureCD>0?ruptureCD.toFixed(1):'X')
   const combatStats=actions.stats()
   if(combatStats.hp<lastHp-.05)arena.onHurt()
   lastHp=combatStats.hp
   const nanoOn=!!kit?.nano,gunOn=!!(nanoOn||kit?.rotaryGun),podOn=!!(nanoOn||kit?.modularPod)
   const bladeOn=!!(nanoOn||kit?.blades||kit?.rivals),hammerOn=!!(nanoOn||kit?.heavySlam),shieldOn=true
   const crabOn=!!(nanoOn||kit?.rescueDrones||kit?.autoTurret),dispOn=!!(nanoOn||kit?.veronica||kit?.hulkbuster||kit?.stealthCamo||isRivals)
   const actionState=actions.state.action,gearStats=shieldOn?gear.stats():null
   const gunEl=by('nanoGunSkill'),rocketEl=by('nanoRocketSkill'),bladeEl=by('nanoBladeSkill'),hammerEl=by('nanoHammerSkill'),shieldEl=by('nanoShieldSkill'),crabEl=by('crabSkill'),dispEl=by('dispSkill')
   if(gunEl){
     gunEl.hidden=!gunOn;rocketEl.hidden=!podOn;bladeEl.hidden=!bladeOn;hammerEl.hidden=!hammerOn;shieldEl.hidden=!shieldOn
     if(crabEl){crabEl.hidden=!crabOn;dispEl.hidden=!dispOn}
     if(gunOn){
       gunEl.classList.toggle('hot',nanoGunTime>0)
       setText(gunEl.lastElementChild,nanoGunCD>0?nanoGunCD.toFixed(1):'7')
     }
     if(podOn){
       rocketEl.classList.toggle('hot',nanoRocketTime>0)
       setText(rocketEl.lastElementChild,nanoRocketCD>0?nanoRocketCD.toFixed(1):'I')
     }
     if(bladeOn){
       const bladeCD=combatStats.cd.nanoblade||0
       bladeEl.classList.toggle('hot',actionState==='nanoblade')
       setText(bladeEl.lastElementChild,bladeCD>0?bladeCD.toFixed(1):'Y')
     }
     if(hammerOn){
       hammerEl.classList.toggle('hot',shockCD>3.12)
       setText(hammerEl.lastElementChild,shockCD>0?shockCD.toFixed(1):'8')
     }
     if(shieldOn){
       shieldEl.classList.toggle('hot',gear.shieldLife>0)
       setText(shieldEl.lastElementChild,gear.shieldLife>0?gear.shieldLife.toFixed(1):gearStats.fieldCD>0?gearStats.fieldCD.toFixed(1):'9')
     }
     if(crabEl&&crabOn){
       const hot=kit?.rescueDrones?rescueDroneTime>0:kit?.autoTurret?autoTurretTime>0:crabTime>0
       const cdVal=kit?.rescueDrones?(rescueDroneTime>0?rescueDroneTime:rescueDroneCD):kit?.autoTurret?(autoTurretTime>0?autoTurretTime:autoTurretCD):crabCD
       crabEl.classList.toggle('hot',hot)
       setText(crabEl.lastElementChild,cdVal>0?cdVal.toFixed(1):'0')
     }
     if(dispEl&&dispOn){
       if(isRivals){
         dispEl.classList.toggle('hot',rivals.overdriveTime>0)
         setText(dispEl.lastElementChild,rivals.overdriveTime>0?rivals.overdriveTime.toFixed(1):rivals.overdriveCD>0?rivals.overdriveCD.toFixed(1):'E')
       }else if(kit?.stealthCamo){
         dispEl.classList.toggle('hot',stealthCamoOn)
         setText(dispEl.lastElementChild,stealthCamoOn?'ON':stealthCD>0?stealthCD.toFixed(1):'Enter')
       }else if(kit?.hulkbuster){
         dispEl.classList.toggle('hot',breakerCD>7.8)
         setText(dispEl.lastElementChild,breakerCD>0?breakerCD.toFixed(1):'Enter')
       }else if(!nanoOn&&kit?.veronica){
         dispEl.classList.toggle('hot',false)
         setText(dispEl.lastElementChild,veronicaCD>0?veronicaCD.toFixed(1):'Enter')
       }else{
         dispEl.classList.toggle('hot',dispTime>0)
         setText(dispEl.lastElementChild,dispCD>0?dispCD.toFixed(1):'Enter')
       }
     }
   }
   if(visor.active){
     const targets=[]
     for(const e of hostiles())targets.push({x:e.pos[0],y:e.pos[1]+1.15,z:e.pos[2],label:(e.type||'HOSTILE').toUpperCase(),kind:e.kind||'hostile'})
     if(invasion.active){
       const inv=invasion.target(camera.position,heading,1400,.98)
       const p=inv?.point||inv
       if(p&&typeof p.x==='number')targets.push({x:p.x,y:p.y,z:p.z,label:'INVASION TARGET',kind:'hostile'})
     }
     const alertWp=jarvisVoice.waypointTarget()
     if(alertWp)targets.push(alertWp)
     if(gantry.intact&&!gantry.occupied&&(combatStats.hp<95||power<.7||pos.distanceToSquared(gantry.position)<320*320))
       targets.push({x:gantry.position.x,y:gantry.position.y+1.2,z:gantry.position.z,label:'STARK GANTRY · SUITS',kind:'friendly'})
     visor.update({kit,pos,yaw,pitch,roll:bank*.22,speed:vel.length(),accel:cameraAccel,hp:combatStats.hp+(isRivals?rivals.bonusHp:isModel51?model51.bonusHp:0),power,flying,camo:isModel51?model51.cloaked:stealthCamoOn,drones:isModel51?model51.dronesTime>0:rescueDroneTime>0,turret:autoTurretTime>0,targets})
   }
   scene.userData.speedLines=boost*boost*.22;by('flash').style.opacity=glare
   records.update(dt)
   const lockTarget=getLockedTarget(eye(),heading,SKILL_TARGET_LOCK_RANGE,.05)||((actions.incidents.active||invasion.active||bosses?.active)&&actions.assist(eye(),heading,SKILL_TARGET_LOCK_RANGE,.82))
   if(lockTarget&&lockTarget!==lastLockObj)sound.lockChime?.()
   lastLockObj=lockTarget||null
   const ret=by('reticle')
   const hitFx=records.hitFlash
   ret.dataset.m51Mode=isModel51?model51.mode:''
   ret.style.borderColor=hitFx>.15?'#ff5f40':lockTarget?'#ffbd52':isModel51?model51.modeSpec.colorHex:'#ffffffd0'
   ret.classList.toggle('hit-confirm',hitFx>.12)
   ret.style.opacity=String((1-plantView)*(1-orbit)*(1-tracking*(1-Math.max(aim,fire))))
   ret.style.transform='translate(-50%,-50%)'+(isModel51&&model51.mode==='stealth'?' rotate(45deg)':'')+' scale('+(1-.34*aim+(lockTarget?.14:0)+hitFx*.22)+')'
   const dmgArc=by('dmgArc')
   if(dmgArc){
     const dtDmg=records.dmgTimer
     dmgArc.style.opacity=String(Math.min(1,dtDmg/.4))
     dmgArc.style.transform=`translate(-50%,-50%) rotate(${records.dmgAngle}rad)`
   }
   const comboEl=by('comboHud')
   if(comboEl){
     const showCombo=records.combo>0&&mode==='play'&&!actions.dead
     comboEl.hidden=!showCombo
     if(showCombo){
       setText(comboEl.firstElementChild,records.combo+' HIT · ×'+records.multiplier)
       setText(comboEl.lastElementChild,records.score.toLocaleString()+' PTS')
     }
   }
   const limbHudEl=by('limbHud')
   if(limbHudEl){
     const showLimbs=mode==='play'&&!prehensile?.active&&!f1?.driving&&!pier?.riding
     limbHudEl.hidden=!showLimbs
     if(showLimbs){
       const nanoMode=isNanotechArmor(kit)
       let anyTorn=false
       for(const pill of limbHudEl.querySelectorAll('.limb-pill')){
         const z=pill.dataset.limb
         const v=limbState.zones[z]??1
         const torn=v<=LIMB_TORN_THRESHOLD
         if(torn)anyTorn=true
         pill.dataset.state=torn?'torn':(nanoMode&&v<.99?'nano':v<.62?'warn':'ok')
       }
       const repHint=by('limbRepairHint')
       if(repHint){
         const dmgd=hasDamagedLimb()
         repHint.hidden=!dmgd
         if(dmgd){
           const txt=limbState.repairProgress>.01
             ?`REPAIRING ARMOR · ${Math.round(limbState.repairProgress*100)}%`
             :nanoMode
               ?(anyTorn?'HOLD [R] NANO-REPAIR · USE SKILL TO REDISTRIBUTE':'ARMOR PIECE DAMAGED · HOLD [R] ON GROUND')
               :(anyTorn?'HOLD [R] REPAIR · SWAP SUIT · STARK TOWER':'ARMOR PIECE DAMAGED · HOLD [R] ON GROUND')
           setText(repHint,txt)
         }
       }
     }
   }
 }
 const meter=by('meter19')
 let msTotal=0,frames=0
 meter.hidden=new URLSearchParams(location.search).get('fps')!=='1'&&!model.video.meter
 let recovery=0,lastVideo=''
 function graphics(v){
   const key=JSON.stringify({...v,meter:false})
   if(lastVideo===key)return
   lastVideo=key
   scale=1;since=frameCount=recovery=0
   view.configure(v)
   atmosphereClouds?.setEnabled?.(v.cloudRibbons!==false)
   cameraFeel?.setRadialEnabled?.(v.radialBlur!==false)
   fx.quality(v.preset);hero.quality?.(v.preset)
   if(mode==='pause')view.render(time,pos,0,0,vel)
 }
 const options=makeOptions({model,sound,graphics,muted:syncMute,
   meter:on=>{meter.hidden=!on;msTotal=frames=0},
   before:()=>{if(mode==='play')pause();clearKeys()},
   onSettingChange:(grp,id,val)=>{
     if(grp==='video'&&id==='autoRepairCity')damageControl?.setEnabled?.(!!val)
     if(grp==='video'&&id==='cloudRibbons')atmosphereClouds?.setEnabled?.(!!val)
     if(grp==='video'&&id==='radialBlur')cameraFeel?.setRadialEnabled?.(!!val)
     if(grp==='audio'&&id==='adaptiveMusic')adaptiveMusic?.setEnabled?.(!!val)
   },
   onExportProfile:()=>({
     forge:suitForge?.exportConfig?.()||{},
     progression:progression?.exportState?.()||{},
     model51Skin
   }),
   onImportProfile:extra=>{
     if(extra?.forge)suitForge?.importConfig?.(extra.forge)
     if(extra?.progression)progression?.importState?.(extra.progression)
     if(extra?.model51Skin)applyModel51Skin(extra.model51Skin,false)
   },
   onBenchmark:cb=>{
     if(mode!=='play')play(false,false,false)
     benchmarkActive=true;benchmarkTimer=30.0;benchmarkFrames=[];benchmarkCb=cb
     flying=true;landed=false
     notify('30s SKYLINE FLYOVER BENCHMARK STARTED  ·  MEASURING AVG & 1%-LOW FPS',2.8)
   },
   onResetGeneral:()=>{
     setLighting(null)
     if(view.weather?.label!=='Auto'){
       for(let i=0;i<6&&view.weather?.label!=='Auto';i++)view.weather.next(mode!=='play')
       const ui=by('weatherMode')
       if(ui){ui.dataset.weather=view.weather.mode||'auto';ui.querySelector('span').textContent=view.weather.label||'Auto'}
     }
     if(model.audio.muted){model.audio.muted=false;sound.setMuted(false);syncMute(true)}
     if(mode==='pause')view.render(time,pos,0,0,vel)
   }
 })
 const pad=gamepad32({mode:()=>mode,riding:()=>!!pier.riding,dead:()=>actions.dead,
   overview:()=>bay.isOverview,pause,rotate:angle=>{displayYaw+=angle},aim:lookMove,shoot:shootButton,
   options:()=>model.controls,changed:(label,family)=>options.connection(label,family)})
 touch=touch33({canvas,mode:()=>mode,aim:lookMove,shoot:shootButton,pause,
   riding:()=>!!pier.riding,dead:()=>actions.dead,options:()=>model.controls})
 graphics(model.video)
 setSuit(0,true);menu()
 pose(.8);cameraFrame(.01);view.showcase(bay.scene)
 function preflight(){
   const extraRoots=[
     bay.scene,suitSigs?.root,dynamicEvents?.root,
     fx?.root,advancedCombat?.root,chargedBeamFx?.root,wristLaserFx?.root,
     projectiles?.root,missiles?.root,rounds?.root,
     bosses?.root,heavyUnits?.root,atmosphereClouds?.root,
     cityLandmarks?.root,waterBoats?.root,waterWake?.root,
     garageSuitUp?.root,worldExp?.cityGroup
   ].filter(Boolean)
   const prevList=scene.userData.flightPrograms||[]
   scene.userData.flightPrograms=Array.from(new Set([...prevList,...extraRoots]))
   const coldBoot=!view.isSoftwareGl&&!(view.isShaderCacheWarm?.())
   const loader=coldBoot?by('cityLoader'):null
   const label=coldBoot?by('cityLoaderText'):null
   const bar=coldBoot?by('cityLoaderBar'):null
   if(loader)loader.hidden=false
   const p=view.warm?.(hero.root,()=>mode==='home',deck,
     ()=>touch.enabled?[]:[deckFight.preflight()],
     (pct,text)=>{
       if(!coldBoot||cityPreloading)return
       if(bar)bar.style.width=Math.max(8,Math.min(100,pct))+'%'
       if(label&&text)label.textContent=text
     })
   if(coldBoot&&p?.finally){
     p.finally(()=>{if(!cityPreloading&&loader)loader.hidden=true})
   }
   return p
 }
 let cityPreloaded=false
 let cityPreloading=false
 const preflightPromise=(!stepping&&preflight())||Promise.resolve()
 async function enterCityWithLoader(statusText,enterFn){
   if(mode!=='home'||cityPreloaded){
     enterFn()
     return
   }
   if(cityPreloading)return
   cityPreloading=true
   const loader=by('cityLoader'),label=by('cityLoaderText'),bar=by('cityLoaderBar')
   if(loader){
     loader.hidden=false
     if(label)label.textContent=statusText||'Preloading city sectors & Times Square…'
     if(bar)bar.style.width='22%'
   }
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,18)))
   try{
     await preflightPromise
     if(bar)bar.style.width='60%'
     if(label)label.textContent='Streaming Midtown skyscrapers & Times Square…'
     await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,16)))
     timesSquare?.update?.(0.016)
     city?.update?.(0.016,0,land.ground,pos,vel)
     worldExp?.update?.(0.016,0,pos,true,false)
     if(!view.isSoftwareGl&&!(scene.userData.warmStats?.compiled>0)){try{view.renderer?.compile?.(scene,camera)}catch{}}
     if(bar)bar.style.width='92%'
     if(label)label.textContent='Activating Stark Tower flight corridor…'
     await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,16)))
     enterFn()
     cityPreloaded=true
     if(bar)bar.style.width='100%'
     await new Promise(r=>requestAnimationFrame(()=>r()))
   }finally{
     cityPreloading=false
     if(loader)loader.hidden=true
   }
 }
 by('start').disabled=false;by('start').firstElementChild.textContent='Free flight'
 document.body.dataset.mode=mode
 if(!stepping&&new URLSearchParams(location.search).get('autostart')==='1')enterCityWithLoader('Preloading Manhattan skyline & Times Square…',()=>play())
 function drawMeter(dt){
   if(meter.hidden)return
   if(mode==='pause'||document.hidden){frames=msTotal=0;meter.textContent='PAUSED';return}
   msTotal+=dt*1000;frames++
   if(msTotal<500)return
   const ms=msTotal/frames
   meter.innerHTML='<strong>'+Math.round(1000/ms)+' FPS</strong><span>'+ms.toFixed(1)+' ms</span><span>'+canvas.width+' × '+canvas.height+'</span>'
   frames=msTotal=0
 }
 let prev=performance.now()
 const scheduleNext=()=>!stepping&&(view.isSoftwareGl?view.afterDraw(frame):requestAnimationFrame(frame))
 function frame(stamp){
   const raw=Math.max(.0001,(stamp-prev)*.001);prev=stamp
   pad.poll(raw)
   drawMeter(raw)
   if(scaleCooldown>0)scaleCooldown=Math.max(0,scaleCooldown-raw)
   if(!stepping&&mode==='play'&&model.video.adaptive&&!view.isSoftwareGl&&!document.hidden&&stutter<=0&&scaleCooldown<=0){
     // Ignore isolated stall frames (>120ms) so transient GC/OS hitches never trigger
     // costly mid-flight MSAA render-target reallocations.
     if(raw<=0.12){since+=raw;frameCount++}
     if(since>=3.0){
       lastfps=frameCount/since
       const floor=Math.min(1,Math.max(0.65,55/model.video.resolution))
       const prevScale=scale
       if(lastfps<42&&scale>floor){
         slowStreak++;recovery=0
         if(slowStreak>=2){
           scale=Math.max(floor,Math.round((scale-.1)*10)/10)
           slowStreak=0
         }
       }else if(lastfps>=58&&scale<1){
         recovery++;slowStreak=0
         if(recovery>=4){
           scale=Math.min(1,Math.round((scale+.1)*10)/10)
           recovery=0
         }
       }else{
         slowStreak=0;recovery=0
       }
       if(Math.abs(scale-prevScale)>=0.05){
         view.scale(scale)
         scaleCooldown=12.0
       }
       frameCount=since=0
     }
   }
   // Motion is substepped at 60 Hz. Cap dt to ~67ms (4 substeps max) so a
   // single slow frame never triggers a physics/raycast death-spiral freeze.
   const dt=Math.min(.067,raw)*(stutter>0?.11:1)*(photoMode.active?photoMode.timeScale:1)*(skillWheel?.isOpen?.25:1)
   if(mode==='play')stutter=Math.max(0,stutter-raw)
   if(mode!=='pause'){
     if(photoMode.active&&photoMode.timeScale===0){
       photoMode.update(raw)
       view.render(time,pos,0,0,vel)
       scheduleNext()
       return
     }
     time+=dt
     const inCity=activeMap==='city'
     if(mode==='play'&&inCity)works30.update(dt)
     const nearRides=mode==='play'&&inCity&&!pier.riding&&pier.near(pos)
     const nightLamps=+(view.dusk||view.night)
     if(mode==='play'&&inCity&&!nearRides)pier.update(dt,pos,nightLamps)
     if(pier.riding){
       carrier.update(dt,pos,false);deckFight.update(dt,pos)
       const end=pier.seat(dt,camera)
       const speed=Math.min(45,camera.position.distanceTo(pos)/Math.max(dt,.001))
       pos.copy(camera.position)
       city.update(dt,time,land.ground);timesSquare.update(dt);crowd.update(dt,pos,land.ground);pier.drawGuests(pos,camera)
       port.update(dt,pos,vel,false);debris.update(dt,camera)
       if(blocks.update(dt))view.shadow()
       sound.update(false,speed,0,true,{altitude:pos.y,suit,grounded:false,ride:pier.riding})
       view.render(time,pos,0,0,vel)
       if(end)leaveRide()
       scheduleNext()
       return
     }
       if(mode==='play'&&f1.driving){
       carrier.update(dt,pos,false);deckFight.update(dt,pos)
       const thr=(pressed('KeyW','ArrowUp')?1:0)+Math.max(0,touch.forward||pad.forward||0)
       const brk=(pressed('KeyS','ArrowDown')?1:0)+Math.max(0,-(touch.forward||pad.forward||0))
       const str=(pressed('KeyD','ArrowRight')?1:0)-(pressed('KeyA','ArrowLeft')?1:0)+(touch.side||pad.side||0)
       const drsReq=pressed('ShiftLeft','ShiftRight','Space')||pad.boost||touch.boost
       const wetTrack=!!(scene.userData.rain?.active||view.weather?.active==='rain'||f1.wetTrack)
       const car=f1.updateCar(dt,time,{throttle:clamp(thr,0,1),brake:clamp(brk,0,1),steer:clamp(str,-1,1),boost:drsReq},camera,{notify,ping:sound.click,prime:sound.prime,night:+(view.dusk||view.night),wet:wetTrack,...f1LapHooks})
       if(car){
         pos.set(car.x,car.y+.8,car.z);vel.set(car.vx,0,car.vz);yaw=car.yaw
         heading.copy(direction(yaw,0));lateral.set(Math.cos(yaw),0,-Math.sin(yaw))
         hero.root.visible=shade.visible=false
         setText(by('km'),String(Math.round(Math.abs(car.speed)*3.6)))
         setText(by('alt'),'0')
         by('charge').style.transform=`scaleX(${clamp(car.ers,0,1).toFixed(3)})`
         setText(by('suitHud'),'STARK GP #01')
         setText(by('stance'),`GEAR ${car.gearLabel}${car.drsOpen?' · DRS':''}`)
         by('hints').style.opacity=0
         if(notice>0){notice=Math.max(0,notice-dt);if(notice<=0)setText(status,'')}
         scene.userData.speedLines=car.drsOpen?.16:0
         if(car.barrierHit>.15)sound.hit?.(car.barrierHit*.8)
         adaptiveMusic?.setIntensity(f1.lap>=3?.82:.42,'f1')
         adaptiveMusic?.update(dt)
         sound.update(false,Math.abs(car.speed)*1.25,car.drsOpen?.95:car.rpm*.55,true,{altitude:.4,suit,grounded:true,runway:car.drsOpen})
       }
       rideInfo()
       city.update(dt,time,land.ground,pos,vel);timesSquare.update(dt);crowd.update(dt,pos,land.ground);pier.drawGuests(pos,camera)
       port.update(dt,pos,vel,false);debris.update(dt,camera)
       if(blocks.update(dt))view.shadow()
       view.render(time,pos,Math.min(1,Math.abs(car?.speed||0)/95),clamp(str,-1,1)*.35,vel)
       scheduleNext()
       return
     }
     if(mode==='play'&&garageSuitUp?.active){
       hero.root.visible=false;shade.visible=false
       worldExp?.garage?.update?.(dt,time,pos,true)
       gantry.update(dt,time,pos,false,true)
       garageSuitUp.update(dt,camera,{gantryOccupied:true})
       fx.update(dt,camera,0)
       adaptiveMusic?.update?.(dt)
       sound.update(false,0,0,false)
       view.render(time,pos,0,0,vel)
       scheduleNext()
       return
     }
     if(mode==='play'){
       const stepState={kit,flying,beam:false,yaw,pitch}
       gear.tick(dt);updateNanoWeapons(dt);projectiles.update(dt);missiles.update(dt);rounds.update(dt)
       actions.update(dt,stepState)
       if(!prehensile?.active){yaw=stepState.yaw;pitch=stepState.pitch}
       let left=dt,substeps=0
       while(left>1e-6&&substeps++<4){
         const step=Math.min(left,nearRides?1/100:1/60)
         if(nearRides){
           pier.update(step,pos,+(view.dusk||view.night))
           pier.separate(pos,vel)
         }
         carrier.update(step,pos,!flying&&landed)
         motion(step)
         if(activeMap==='city'&&!towerLaunch.active){
           const pr=veronica?.active?.75:prehensile?.active?.32:.45
           if(f1?.separate)f1.separate(pos,vel,pr)
           if(worldExp?.separate)worldExp.separate(pos,vel,pr)
         }
         if(nearRides&&pier.separate(pos,vel))pos.y=Math.max(pos.y,land.ground(pos.x,pos.z)+.021)
         left-=step
       }
       if(!actions.dead){
         multiSalvoCD=Math.max(0,multiSalvoCD-dt)
         airLungeCD=Math.max(0,airLungeCD-dt)
         const passiveRegen=(powerRouter?.spec?.hpRegen||0)+(suitForge?.modifiers?.hpRegen||0)
         if(passiveRegen>0)actions.heal(passiveRegen*dt)
         // Armor pieces NEVER auto-regenerate out of combat (for mechanical OR nanotech suits).
         // Players repair damaged/torn pieces via Hold [R] on ground, suit swap, Tower visit,
         // or nanotech on-demand limb mass redistribution when activating a torn limb.
         if(pressed('KeyR')&&!flying&&landed&&!prehensile?.active&&hasDamagedLimb()){
           const rep=stepFieldRepair(limbState,dt,(suitForge?.modifiers?.repairSpeedMult||1)*(isNanotechArmor(kit)?0.9:1))
           if(Math.random()<dt*2.4)fx.flash(eye(),isNanotechArmor(kit)?0x5cecff:0xffc857,0.55,.05)
           if(rep.completed){
             actions.heal(35);fx.wave(eye(),5.5);sound.click?.()
             notify(isNanotechArmor(kit)?'NANO RECONSTRUCTION COMPLETE   /   All armor pieces restored!':'FIELD REPAIR COMPLETE   /   All armor pieces restored!',1.8)
           }
         }else if(limbState.repairProgress>0){
           limbState.repairProgress=Math.max(0,limbState.repairProgress-dt*.65)
         }
         // Penthouse Lounge Jukebox ambient synth pulse when inside Stark Penthouse
         if(jukeboxTrack>0&&biomeAt(pos,activeMap).id==='penthouse'){
           jukeboxTimer-=dt
           if(jukeboxTimer<=0){
             jukeboxTimer=1.65
             playJukeboxPulse(JUKEBOX_TRACKS[jukeboxTrack]?.notes)
           }
         }
         if(penthouseActivity&&biomeAt(pos,activeMap).id!=='penthouse')penthouseActivity=null
         if(ultronGlitchTimer>0){
           ultronGlitchTimer=Math.max(0,ultronGlitchTimer-dt)
           const gEl=by('ultronGlitch');if(gEl)gEl.hidden=ultronGlitchTimer<=0
         }
         deckFight.update(dt,pos)
         if(invasion.active)invasion.update(dt,pos)
         const inPatrol=!!actions.incidents.active
         if(inPatrol)bosses.update(dt,time,pos)
         else if(bosses.active)bosses.clear()
         castWingman?.update(dt,time,pos,yaw,vel,false)
         worldExp?.update(dt,time,pos,flying,inPatrol)
         worldExp?.updateBiomeProps?.(dt,time,pos)
         dynamicEvents?.update(dt,time,pos,activeMap,inPatrol)
         worldExp?.syncCrimeBlips?.(inPatrol?dynamicEvents.listBlips():_emptyList)
         suitSigs?.update(dt,time,pos)
         // Cloud-layer altitude punch-through burst around y=110m
         const altBand=pos.y>118?2:pos.y>92?1:0
         if(flying&&altBand!==lastAltBand&&Math.abs(vel.y)>12){
           fx.wave(_frameEye.copy(pos).addScaledVector(up,1.03),10)
           glare=Math.max(glare,.28)
         }
         lastAltBand=altBand
         // Storm lightning strikes supercharge Mark 85 to 200% energy (Item 97) & Wet-Asphalt sheen (Item 98)
         const rainActive=!!(scene.userData.rain?.active||view.weather?.active==='rain')
         if(view.setWetPuddles)view.setWetPuddles(rainActive)
         if(activeMap==='city'&&rainActive){
           stormLightningTimer-=dt
           if(stormLightningTimer<=0){
             stormLightningTimer=12+Math.random()*14
             stormFlashTimer=.18
             glare=Math.max(glare,.75)
             sound.lightning?.()
             if(kit?.title?.includes('Mark 85')){
               power=2.0;actions.heal(25)
               notify('LIGHTNING SUPERCHARGE   /   Mark 85 OVERCHARGED TO 200% ENERGY!',2.0)
             }
           }
         }
         if(stormFlashTimer>0)stormFlashTimer=Math.max(0,stormFlashTimer-dt)
         if(benchmarkActive){
           benchmarkFrames.push(raw*1000)
           benchmarkTimer-=raw
           const ang=(30-benchmarkTimer)*.22
           pos.set(Math.cos(ang)*220,92+Math.sin(ang*1.5)*28,Math.sin(ang)*220)
           yaw=ang+Math.PI*.5;pitch=-.14;vel.set(0,0,0)
           if(benchmarkTimer<=0){
             benchmarkActive=false
             const res=computeBenchmarkStats(benchmarkFrames)
             benchmarkCb?.(res)
             notify(`BENCHMARK COMPLETE  ·  AVG ${res.avgFps} FPS  ·  1% LOW ${res.onePercentLowFps} FPS`,5.0)
           }
         }
         const combatHpNow=actions.stats().hp
         const hpNorm=clamp(combatHpNow/100,0,1)
         const battleWear=hpNorm<.5?clamp((.5-hpNorm)*2,0,1):0
         const battleFlicker=hpNorm<.2?(.5+.5*Math.sin(time*34)):0
         hero.setBattleDamage?.(battleWear,battleFlicker)
         const advRes=advancedCombat?.update?.({
           dt,time,pos,vel,yaw,pitch,flying,landed,boosting:boost>.25,
           aiming:rmb,holdingC:pressed('KeyC'),holdingShift:pressed('ShiftLeft','ShiftRight'),
           holdingW:pressed('KeyW'),holdingS:pressed('KeyS'),holdingAlt:pressed('AltLeft','AltRight'),
           lockedTarget:getLockedTarget?.(),camera,
           landingPads:landmarks2?.getMovingLandingPads?.()||_emptyList,
           waterY:0
         })
         if(advRes?.windRechargeBonus)power=Math.min(1,power+.15*dt)
         if(advRes?.satBoostSlingshot){
           actions.heal(100);power=1;vel.y=-68
           notify('VERONICA SAT-BOOST SLINGSHOT!  100% HP/POWER · MACH 2 DIVE',2.4)
         }
         if(advRes?.windowShatter&&activeMap==='city'){
           breakAt(pos,12,direction(yaw,0),false,'',null,false)
         }
         camera.getWorldDirection(_frameCamAim).normalize()
         _frameEye.copy(pos).addScaledVector(up,1.03)
         const cbPowerMode=powerRouter?.mode||'balanced'
         const cbWeaponsMode=cbPowerMode==='weapons'
         const cbCanCharge=mode==='play'&&!actions.dead&&!prehensile?.active&&!pier.riding&&!f1.driving&&actions.canFire
         const cbLoop=stepChargedBeam(chargedBeamState,{dt,aiming:rmb,lmb,canFire:cbCanCharge,powerMode:cbPowerMode,power})
         if(cbLoop.charging||cbLoop.ready||cbLoop.continuousActive){lmbTapPending=false;queuedShot=false;tapRepulsorPulse=false}
         if(cbLoop.fireTapRepulsor){queuedShot=true;tapRepulsorPulse=true}
         if(cbLoop.powerDrain>0)power=Math.max(0,power-cbLoop.powerDrain)
         if(hero?.palms?.[1])hero.palms[1].getWorldPosition(chargedBeamOrigin)
         else chargedBeamOrigin.copy(_frameEye)
         const cbColor=cbWeaponsMode?0xffaa38:(kit?.color||0x68e8ff)
         if(cbLoop.justStartedCharge){
           sound.combat('charge')
         }
         if(cbLoop.justReady){
           sound.prime(1)
           fx.flash(chargedBeamOrigin,cbColor,2.2,.14)
           notify('CHARGED BEAM READY   /   Release LMB to fire!',1.2)
         }
         if(cbLoop.justIgnitedContinuous){
           sound.combat('chest')
           fx.wave(chargedBeamOrigin,3.6)
           notify('ARC POWER WEAPONS   /   Continuous Arm Repulsor Beam!',1.4)
           chargedBeamTick=0
         }
         if(cbLoop.fireChargedShot){
           const cbSight=actions.sight(camera.position,_frameCamAim,420)
           const cbTarget=cbSight?.point??camera.position.clone().addScaledVector(_frameCamAim,380)
           chargedBeamDir.copy(cbTarget).sub(chargedBeamOrigin).normalize()
           const cbHit=actions.aimTrace(chargedBeamOrigin,chargedBeamDir,chargedBeamOrigin.distanceTo(cbTarget)+.6,.12,true)
           const cbHitPt=cbHit?.point??cbTarget
           const cbNormal=cbHit?.normal??chargedBeamDir.clone().negate()
           chargedBeamEnd.copy(cbHitPt)
           chargedBeamWeaponsBurst=cbWeaponsMode
           const cbAmbush=consumeAmbush()
           const cbDmg=165*(kit?.damage||1)*(powerRouter?.spec?.damageMult||1)*(suitForge?.modifiers?.damageMult||1)*cbAmbush
           if(cbHit?.boss)bosses.hurtBoss(cbDmg,cbHitPt)
           else if(cbHit?.enemy)actions.incidents.damage(cbHit.enemy,cbDmg,chargedBeamDir,'chest',cbHitPt)
           damageAll(cbHitPt,9.5,cbDmg*.72,chargedBeamDir,'chest',true)
           if(breakAt(cbHitPt,11.5*(kit?.damage||1),chargedBeamDir,false,'',cbHit,!!cbHit?.boss))debris.hit(cbHitPt,cbNormal,1.8)
           fx.wave(cbHitPt,14);fx.hit(cbHitPt,cbNormal,2.2);fx.flash(chargedBeamOrigin,cbColor,2.8,.22)
           sound.combat('chest');sound.impact(true)
           shake=Math.max(shake,.14);glare=Math.max(glare,.28)
           notify('CHARGED REPULSOR BEAM!',1.1)
         }
         if(cbLoop.continuousActive){
           const cbSight=actions.sight(camera.position,_frameCamAim,365)
           const cbTarget=cbSight?.point??camera.position.clone().addScaledVector(_frameCamAim,365)
           chargedBeamDir.copy(cbTarget).sub(chargedBeamOrigin).normalize()
           const cbHit=actions.aimTrace(chargedBeamOrigin,chargedBeamDir,chargedBeamOrigin.distanceTo(cbTarget)+.5,.14,true)
           const cbHitPt=cbHit?.point??cbTarget
           const cbNormal=cbHit?.normal??chargedBeamDir.clone().negate()
           chargedBeamEnd.copy(cbHitPt)
           chargedBeamFx?.updateContinuous({
             origin:chargedBeamOrigin,end:chargedBeamEnd,dir:chargedBeamDir,
             color:kit?.color||0x68e8ff,time,fx,detail:fx?.detail??1
           })
           chargedBeamTick-=dt
           if(chargedBeamTick<=0){
             chargedBeamTick=.075
             const tickDmg=28*(kit?.damage||1)*(powerRouter?.spec?.damageMult||1)*(suitForge?.modifiers?.damageMult||1)
             if(cbHit?.boss)bosses.hurtBoss(tickDmg,cbHitPt)
             else if(cbHit?.enemy)actions.incidents.damage(cbHit.enemy,tickDmg,chargedBeamDir,'beam',cbHitPt)
             damageAll(cbHitPt,4.8,tickDmg,chargedBeamDir,'beam',true)
             if(cbHit&&breakAt(cbHitPt,5.2*(kit?.damage||1),chargedBeamDir,true,'',cbHit,!!cbHit?.boss))debris.hit(cbHitPt,cbNormal,.65)
             if(cbHit){fx.hit(cbHitPt,cbNormal,.65,true);fx.flash(cbHitPt,cbColor,1.6,.08)}
             shake=Math.max(shake,.048)
           }
         }else if(chargedBeamState.burstActive){
           chargedBeamFx?.updateBurst({
             origin:chargedBeamOrigin,end:chargedBeamEnd,dir:chargedBeamDir,
             age:chargedBeamState.burstAge,duration:CHARGED_BEAM_SHOT_DURATION,
             weaponsMode:chargedBeamWeaponsBurst,color:kit?.color||0x68e8ff,
             time,fx,detail:fx?.detail??1
           })
         }else if(cbLoop.charging||cbLoop.ready){
           chargedBeamTick=0
           chargedBeamFx?.hideBeam()
           chargedBeamFx?.updateCharge({
             origin:chargedBeamOrigin,dir:_frameCamAim,camera,
             progress:cbLoop.progress,ready:cbLoop.ready,
             weaponsMode:cbWeaponsMode,color:kit?.color||0x68e8ff,
             time,dt,detail:fx?.detail??1
           })
         }else{
           chargedBeamTick=0
           chargedBeamFx?.reset()
         }
         heavyUnits?.update?.(dt,time,pos,inPatrol)
         landmarks2?.update?.(dt,time,pos,vel,+(view.dusk||view.night))
         damageControl?.update?.(dt,time)
         workshopNpcs?.update?.(dt,time,pos)
         const musicInt=bosses?.active?(bosses.current?.phase>=2?.95:.68):(invasion.active?.85:inPatrol&&heavyUnits?.threatLevel>=3?.65:boost>.6?.32:.04)
         adaptiveMusic?.setIntensity(musicInt,bosses?.active?'boss':'patrol')
         adaptiveMusic?.setMuted(!!model.audio.muted)
         adaptiveMusic?.update(dt)
         veronica?.update(dt,time,pos,{vel,yaw,pitch,flying,boost,aim,fire,bank,grounded:landed,stridePhase:hero.stridePhase,action:actions.state.action,phase:actions.state.phase,hand:actions.state.hand,holding:actions.holding})
         grapple?.update(dt,time,pos,_frameCamAim,trace,land)
         prehensile.update({dt,time,pos,vel,yaw,pitch,pressed,analogForward:touch.forward||pad.forward,analogSide:touch.side||pad.side})
         if(activeMap==='city'&&prehensile.active){
           if(f1?.separate)f1.separate(pos,vel,.32)
           if(worldExp?.separate)worldExp.separate(pos,vel,.32)
         }
         if(!prehensile.active){
           _frameEye.copy(pos).addScaledVector(up,1.03)
           atmosphere.update({
             dt,time,kit,suit,pos,vel,flying,heading,
             holdingKey1:pressed('Digit1')||(pressed('KeyF')&&skillWheel?.getActive?.()?.id==='unibeam'),power,
             drainPower:amt=>{power=Math.max(0,power-amt)},
             cutFlight:()=>{flying=false;diving=false},
             forgeIceShield:!!(suitForge?.modifiers?.iceShield||progression?.modifiers?.iceResist)
           })
           if(atmosphere.unibeamOverdrive)digit1Tap=false
           rivals.update({
             dt,active:!!kit?.rivals,pos,vel,eyePos:_frameEye,camPos:camera.position,camDir:_frameCamAim,heading,lateral,
             lmb:tapRepulsorPulse&&rmb&&!cbLoop.suppressAutoRepulsor,rmb:false,rightOnly:rmb,unibeamKey:pressed('Digit1')||(!kit?.rivalsEndgameModel&&pressed('KeyF')&&skillWheel?.getActive?.()?.id==='rv_unibeam'),
             hyperActive:flying&&(boost>.2||pressed('ShiftLeft','ShiftRight')),
             fireRateMult:(suitForge?.modifiers?.fireRateMult||1)*(powerRouter?.mode==='weapons'?1.1:1),
             setPower:v=>{power=v},getPower:()=>power
           })
           const m51WeaponModeLoop=resolveModel51PrimaryWeaponMode({isModel51:!!kit?.model51,model51Mode:model51?.mode,powerMode:powerRouter?.mode})
           model51.update({
             dt,active:!!kit?.model51,pos,vel,eyePos:_frameEye,camPos:camera.position,camDir:_frameCamAim,heading,lateral,
             lmb:tapRepulsorPulse&&rmb&&!m51WeaponModeLoop.useStandardRepulsor&&!cbLoop.suppressAutoRepulsor,rmb:false,rightOnly:rmb,secondaryKey:pressed('Digit1'),
             powerMode:powerRouter?.mode||'balanced',
             fireRateMult:(suitForge?.modifiers?.fireRateMult||1)*(powerRouter?.mode==='weapons'?1.1:1)
           })
           tapRepulsorPulse=false
         }
         const combatHp=actions.stats().hp
         jarvisVoice.update({
           dt,time,kit,pos,hp:combatHp,
           freeRoam:mode==='play'&&activeMap==='city'&&actions.incidents.active&&!invasion.active&&!course.active&&!arena.active&&!bosses.active&&!pier.riding&&!prehensile.active
         })
         gantry.update(dt,time,pos,flying,landed)
       }
       const ph=WORLD_LANDMARKS.penthouse,hgY=worldExp?.hangarY||146
       const nearHangarGantry=activeMap==='city'&&Math.hypot(pos.x-ph.x,pos.z-ph.z)<95&&Math.abs(pos.y-(hgY+6))<36
       syncGarageIsolation(nearHangarGantry)
       if(nearHangarGantry){
         worldExp?.populateHangarArmors?.(i=>bay.statue?.(i)??null,1)
         garageSuitUp?.update?.(dt,null,{gantryOccupied:gantry.occupied})
       }
       if(externalFight()!==encounterVisible){
         encounterVisible=!encounterVisible
         document.body.classList.toggle('encounter33',encounterVisible)
       }
       shakeTime+=dt;shake*=Math.exp(-dt*5.5);glare*=Math.exp(-dt*5)
     }
     if(activeMap==='city'&&!garageHidden){
       port.update(dt,pos,vel,flying,!flying&&landed)
       port.separate(pos,vel)
     }
     scene.userData.classicFlight=mode==='play'&&!invasion.active&&!course.active&&!actions.incidents.active
     if(hall.active){
       hall.update(dt,view.renderer)
       scheduleNext()
       return
     }
     pose(dt);cameraFrame(dt)
     if(mode==='play'){
       actions.render(dt,yaw);arena.update(dt,pos,yaw);if(!actions.dead)activateRift(dt);shoot();gear.draw();course.update(dt,eye(),camera,notify,sound.click,sec=>records.recordGateRun(sec));f1.update(dt,time,eye(),camera,{notify,ping:sound.click,prime:sound.prime,night:+(view.dusk||view.night),...f1LapHooks});hud(dt);rideInfo()
       const wlStep=stepWristLaser(wristLaserState,{dt,canFire:!actions.dead&&!prehensile?.active&&!veronica?.active&&!pier.riding&&!f1.driving&&actions.canFire})
       if(wlStep.active){
         hero.root.updateMatrixWorld(true)
         if(hero?.wristLaserMuzzle?.getWorldPosition)hero.wristLaserMuzzle.getWorldPosition(wlOrigin)
         else if(hero?.palms?.[1]?.getWorldPosition)hero.palms[1].getWorldPosition(wlOrigin)
         else wlOrigin.copy(eye())
         camera.getWorldDirection(wlCamAim).normalize()
         const wlSight=actions.sight(camera.position,wlCamAim,WRIST_LASER_RANGE)
         if(wlSight?.point)wlEnd.copy(wlSight.point)
         else wlEnd.copy(camera.position).addScaledVector(wlCamAim,WRIST_LASER_RANGE)
         wlDir.copy(wlEnd).sub(wlOrigin).normalize()
         const wlHit=actions.aimTrace(wlOrigin,wlDir,wlOrigin.distanceTo(wlEnd)+.5,.09,true)
         const wlHitPt=wlHit?.point??wlEnd
         const wlNormal=wlHit?.normal??wlDir.clone().negate()
         wristLaserFx?.update({origin:wlOrigin,end:wlHitPt,dir:wlDir,time,fx,detail:fx?.detail??1})
         if(wlStep.shouldDamageTick){
           const wlDmg=34*(kit?.damage||1)*(powerRouter?.spec?.damageMult||1)*(suitForge?.modifiers?.damageMult||1)
           if(wlHit?.boss)bosses.hurtBoss(wlDmg,wlHitPt)
           else if(wlHit?.enemy)actions.incidents.damage(wlHit.enemy,wlDmg,wlDir,'beam',wlHitPt)
           damageAll(wlHitPt,2.4,wlDmg*.85,wlDir,'beam',true)
           if(wlHit&&breakAt(wlHitPt,3.8*(kit?.damage||1),wlDir,true,'',wlHit,!!wlHit?.boss))debris.hit(wlHitPt,wlNormal,.55)
           if(wlHit){fx.hit(wlHitPt,wlNormal,.52,true);fx.flash(wlHitPt,0xff3b5c,1.5,.07)}
           shake=Math.max(shake,.028)
         }
       }else{
         wristLaserFx?.reset()
       }
     }else{
       wristLaserFx?.reset()
       view.showcase(bay.scene)
       scheduleNext()
       return
     }
     fx.update(dt,camera,boost)
     if(activeMap==='city'&&!garageHidden){
       if(flying&&pos.y<10&&vel.lengthSq()>34*34&&time-lastGust>.18){
         crowd.alarm(pos,14);pier.alarm(pos,14);lastGust=time
       }
       city.update(dt,time,land.ground,pos,vel)
       timesSquare.update(dt)
       crowd.update(dt,pos,land.ground);pier.drawGuests(pos,camera)
       if(blocks.update(dt))view.shadow()
       debris.update(dt,camera)
       atmosphereClouds.update(dt,scene.userData.climate,garageHidden,activeMap)
       cityLandmarks.update(dt,camera.position.y,activeMap)
       const riverLevel=scene.userData.flood?.level??-5.02
       waterBoats.update(dt,{waterY:riverLevel,activeMap})
       const wakeState=waterWake.update(dt,{
         pos,vel,camera,waterY:riverLevel,
         isOverWater:!!land.ground.isWater?.(pos.x,pos.z),
         boost,flying,activeMap
       })
       scene.userData.waterThrusterIntensity=wakeState.thrusterGlow
       if(kit?.color!=null)scene.userData.waterThrusterColor=kit.color
     }else{
       atmosphereClouds.update(dt,scene.userData.climate,true,activeMap)
       scene.userData.waterThrusterIntensity=0
     }
     stats.update(dt,flying,landed,port.carry)
     const soundM51Primary=resolveModel51PrimaryWeaponMode({isModel51:!!kit?.model51,model51Mode:model51?.mode,powerMode:powerRouter?.mode})
     const cbSoundSuppress=chargedBeamState.charging||chargedBeamState.ready||chargedBeamState.continuousActive
     sound.update(flying,vel.length(),boost,mode==='play',{tony:!!prehensile?.active,hulkbuster:!!veronica?.active,spill:works30.flood.open?Math.max(0,1-Math.hypot(pos.x-858,pos.z+1116)/260):0,laser:(kit?.rivals&&rivals.unibeamActive||kit?.model51&&model51.mode==='assault'&&model51.beamActive||atmosphere.unibeamOverdrive||chargedBeamState.continuousActive||wristLaserState.active)&&actions.canFire,pulse:winding&&rmb&&!cbSoundSuppress&&!kit?.rivals&&soundM51Primary.useStandardRepulsor&&actions.canFire,flame:actions.state.action==='flame',stride:hero.stridePhase,drift:aero.drift,dive:+diving,roll:aero.roll,turn,grounded:landed,suit,altitude:pos.y,action:actions.state.action,vertical:vel.y,charge:Math.max(deckLoad,Math.min(1,preload/.105)),cover:roofTone,glide:wingCarry,runway:launchAssist&&pressed('ShiftLeft','ShiftRight')&&pressed('KeyW')})
     if(photoMode.active)photoMode.update(raw)
     skillWheel.update(raw,mode==='play'&&skillWheelAllowed()&&!actions.dead&&!pier.riding&&!f1.driving&&!prehensile?.active&&!photoMode.active&&!hall.active)
     scene.userData.allowFrameGen=mode==='play'&&!photoMode.active&&!hall.active
     view.render(time,pos,Math.min(1,vel.length()/110),turn,vel)
   }
   scheduleNext()
 }
 addEventListener('resize',()=>{if(mode==='pause')view.render(time,pos)})
 if(DEBUG)window.pilot={preflight,touch,carrier,deckFight,invasion,arena,hall,gantry,garageSuitUp,visor,bosses,heavyUnits,landmarks2,damageControl,workshopNpcs,adaptiveMusic,menuGroups,advancedCombat,prehensile,atmosphere,atmosphereClouds,cameraFeel,cityLandmarks,livingTraffic,waterBoats,waterWake,chargedBeam:chargedBeamState,chargedBeamFx,wristLaser:wristLaserState,wristLaserFx,rivals,model51,jarvisVoice,progression,dynamicEvents,suitSigs,keybinds,photoMode,radialWheel,skillWheel,visitMeridian,visitGrandPrix,visitPenthouse,visitHangar,visitGarage,setActiveMap,get activeMap(){return activeMap},get model51Skin(){return model51Skin},worldExp,veronica,suitForge,starkArcade,starkChess,castWingman,grapple,powerRouter,f1,sound,options,pad,fx,projectiles,missiles,rounds,works30,pier,stats,acro,bay,port,actions,setSuit,applyModel51Skin,city,crowd,aero,menu,land,blocks,debris,hero,view,course,keys,pos,vel,reset,trace,breakAt,damageAll,play,pause,pose,motion,cameraFrame,shoot,shootButton,step(sec){frame(prev+sec*1000)},
  look(a,b){yaw=a;pitch=b}, setFly(v){flying=v},state:()=>({mode,suit,aim,fire,lmb,rmb,chargedBeam:{...chargedBeamState},cameraDist:camera.position.distanceTo(pos),cameraFov:camera.fov,dusk:view.dusk,night:view.night,wingCarry,launchAssist,kneel,flare,brace,glideAge,glidePose,glidePrep,glideSide,combat:actions.stats(),equipment:gear.stats(),hitCount,drift:aero.drift,roll:aero.roll,flip:aero.flip,spring:aero.rebound,arrest:aero.settle,brakeAge:aero.phase,carve:aero.carve,slip:aero.slip,surge:aero.front.gain,maneuver:acro.name||aero.label,position:pos.toArray(),speed:vel.length(),flying,landed,power,boost,shockCD,time,yaw,pitch,scale,lastfps,render:{...scene.userData.frameInfo},mem:{...view.renderer.info.memory}})}
 scheduleNext()
}
launch()

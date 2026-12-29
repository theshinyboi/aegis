import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from 'three'
import {computeFlightTurnAssist,stepFlightVelocity,computeFlightCameraModifiers} from '../src/flight-feel.js'
import {createAtmosphereAndUnibeam} from '../src/atmosphere.js'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'
import {
  F1_TOTAL_LAPS,
  F1_WAYPOINTS,
  createF1Spline,
  sampleF1Track,
  computeF1DeckBounds,
  isOnF1Ground,
  formatF1Time,
  createF1RaceState
} from '../src/f1-logic.js'
import {makeF1Circuit} from '../src/f1-circuit.js'

test('flight-feel: coordinated turn assist banks smoothly into fast turns and stays off when aiming or hovering',()=>{
  const yawFast=computeFlightTurnAssist({flying:true,burning:true,diving:false,speed:90,side:1,look:0,aim:0,dt:1/60})
  const yawCruise=computeFlightTurnAssist({flying:true,burning:false,diving:false,speed:45,side:1,look:0,aim:0,dt:1/60})
  const yawSlow=computeFlightTurnAssist({flying:true,burning:false,diving:false,speed:8,side:1,look:0,aim:0,dt:1/60})
  const yawAim=computeFlightTurnAssist({flying:true,burning:true,diving:false,speed:90,side:1,look:0,aim:.8,dt:1/60})
  const yawMouseLook=computeFlightTurnAssist({flying:true,burning:true,diving:false,speed:90,side:1,look:1,aim:0,dt:1/60})

  assert(yawFast<0,'right strafe (side=1) should yaw right (negative radians)')
  assert(Math.abs(yawFast)>Math.abs(yawCruise),'afterburner turn assist should feel stronger than slow cruise')
  assert.equal(yawSlow,0,'hover speed should not auto-yaw')
  assert.equal(yawAim,0,'precision aiming should disable auto-yaw')
  assert.equal(yawMouseLook,0,'manual mouse turn should take priority over auto-yaw')
})

test('flight-feel: high-speed turn carving preserves momentum and dive adds bonus airspeed',()=>{
  // Bank 90 degrees while boosting at 95 m/s: velocity direction should carve sharply without collapsing speed
  const vel=new Vector3(0,0,-95)
  const dest=new Vector3(135,0,0)
  for(let i=0;i<12;i++){
    stepFlightVelocity(vel,dest,{dt:1/60,burning:true,throttle:4.4,boostCap:140,pitch:0,heading:new Vector3(1,0,0)})
  }
  assert(vel.x>65,'carving turn while boosting should rapidly redirect velocity vector toward the new heading')
  assert(vel.length()>88,'banked turn while accelerating should preserve momentum instead of bogging down')

  // Diving while boosting should exceed level flight speed target within the 400 km/h ceiling
  const levelVel=new Vector3(0,0,-72)
  const diveVel=new Vector3(0,0,-72)
  const levelHeading=new Vector3(0,0,-1)
  const diveHeading=new Vector3(0,-.55,-.835).normalize()
  for(let i=0;i<30;i++){
    stepFlightVelocity(levelVel,levelHeading.clone().multiplyScalar(95),{dt:1/60,burning:true,throttle:4.2,boostCap:95,pitch:0,heading:levelHeading})
    stepFlightVelocity(diveVel,diveHeading.clone().multiplyScalar(95),{dt:1/60,burning:true,throttle:4.2,boostCap:95,pitch:-.6,heading:diveHeading})
  }
  assert(diveVel.length()>levelVel.length()+6,'diving under boost should convert gravity into extra airspeed')
})

test('flight-feel: immersive chase camera responds to speed, accel surge, turns, and low-altitude rush',()=>{
  const grounded=computeFlightCameraModifiers({flying:false,speed:100,boost:1,aim:0,orbit:0,tracking:0,diving:false})
  assert.equal(grounded.fovBoost,0)
  assert.equal(grounded.distLag,0)

  const highAlt=computeFlightCameraModifiers({
    flying:true,speed:120,boost:1,aim:0,orbit:0,tracking:0,diving:false,accel:60,turn:.8,bank:-.7,altitude:80
  })
  const lowAlt=computeFlightCameraModifiers({
    flying:true,speed:120,boost:1,aim:0,orbit:0,tracking:0,diving:false,accel:60,turn:.8,bank:-.7,altitude:6
  })
  assert(highAlt.fovBoost>18,'boosting at high speed should widen FOV cleanly')
  assert(highAlt.distLag>.8,'accelerating should induce physical spring-lag distance')
  assert(highAlt.turnLead!==0&&highAlt.rollBoost!==0,'turning should shift camera lead and roll')
  assert(lowAlt.lowAltRush>.5,'skimming low altitude at speed should trigger ground-rush modifier')
  assert(lowAlt.fovBoost>highAlt.fovBoost,'low-altitude skimming should add extra kinetic FOV rush')
})

test('atmosphere & wind FX: Mach vapor shimmer is lightened while keeping supersonic state above 52 m/s',async()=>{
  const scene=new Scene()
  const hero=createHero(scene)
  const atmo=createAtmosphereAndUnibeam(scene,{hero,trace:()=>null,damageArea:()=>{}})
  for(let i=0;i<10;i++){
    atmo.update({
      dt:.05,time:i*.05,kit:suits[0],suit:0,
      pos:new Vector3(0,40,0),vel:new Vector3(0,0,-80),flying:true,heading:new Vector3(0,0,-1),
      holdingKey1:false,power:1,drainPower:()=>true,cutFlight(){}
    })
  }
  assert.equal(atmo.supersonic,true,'supersonic state should remain true above 52 m/s')
  const aeroFx=scene.getObjectByName('Mach Cone & Re-Entry Plasma')
  assert(aeroFx,'Mach shimmer group should exist')
  const cone=aeroFx.children[0]
  assert(cone?.material?.uniforms?.strength,'Mach shimmer should expose strength uniform')
  assert.match(cone.material.fragmentShader,/clamp\(density\*\.16,0\.,\.14\)/,'Mach vapor fragment shader must cap opacity to a whisper-thin 0.14')

  const opticSrc=await readFile(new URL('../src/optic.js',import.meta.url),'utf8')
  assert.match(opticSrc,/\.018\*rays\*fade\*speedLines/,'screen-edge speed lines should be lightened to subtle peripheral streaks')
})

test('suit rename: suit 35 is Model 51 and suit 36 is Mark 86 across suits, gear, hall, and manual',async()=>{
  assert.equal(suits[35].title,'Model 51')
  assert.equal(suits[35].model51,true)
  assert.equal(suits[36].title,'Mark 86')
  assert.equal(suits[36].rivals,true)

  const hero=createHero(new Scene())
  hero.setSuit(35)
  hero.update(1/60,{time:1,suit:35,action:'idle',fly:1,rivalsOverdrive:1,rivalsMissiles:1})
  assert(hero.root.getObjectByName('Model 51 diamond reactor'),'Model 51 diamond reactor should be mounted')
  assert(hero.root.getObjectByName('Model 51 overdrive wing 1'),'Model 51 overdrive wing should be mounted')

  const hallSrc=await readFile(new URL('../src/hall.js',import.meta.url),'utf8')
  const manualSrc=await readFile(new URL('../src/manual.js',import.meta.url),'utf8')
  assert.match(hallSrc,/Model 51/)
  assert.match(manualSrc,/Model 51/)
  assert.doesNotMatch(hallSrc,/Marvel Rivals/)
})

test('f1-logic: coastal F1 track sits strictly at northern coastal border near Northstar Pier, outside downtown',()=>{
  const spline=createF1Spline()
  const sampled=sampleF1Track(spline,240)
  const bounds=computeF1DeckBounds(sampled.points,46)

  assert(F1_WAYPOINTS.length>=12,'circuit should have a full multi-corner F1 layout')
  assert(sampled.length>1500&&sampled.length<3500,`F1 lap length should be ~1.8-2.6 km, got ${sampled.length.toFixed(0)}m`)
  // City block grid ends at z = -1236; F1 peninsula deck must stay strictly north of z = -1248
  for(const p of sampled.points){
    assert(p.z<-1280,`track point z=${p.z.toFixed(1)} must remain outside the downtown city grid (z < -1280)`)
    assert(p.x<-160&&p.x>-960,`track point x=${p.x.toFixed(1)} should sit beside Northstar Pier on the northwest coast`)
  }
  assert(bounds.maxZ<=-1248,'F1 peninsula deck must remain north of the city seawall')

  // Connecting causeway from Northstar Pier shoreline and track surface should register as solid ground
  assert.equal(isOnF1Ground(-300,-1260,bounds,sampled.points),true,'connecting coastal causeway should be solid ground')
  assert.equal(isOnF1Ground(-300,-1325,bounds,sampled.points),true,'start/finish grid should be solid ground')
  assert.equal(isOnF1Ground(0,-1600,bounds,sampled.points),false,'open bay outside the peninsula should remain water')
  assert.equal(formatF1Time(73.45),'1:13.45')
})

test('f1-logic: race state runs 5-light countdown, 3 laps, sector splits, AI ranking, and best lap persistence',()=>{
  const store=new Map()
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))}
  const race=createF1RaceState({checkpointCount:6,totalLaps:F1_TOTAL_LAPS,storage})
  assert.equal(race.phase,'idle')

  race.start()
  assert.equal(race.phase,'countdown')
  let sawLight=false,sawGo=false
  for(let i=0;i<20;i++){
    const res=race.step(.2)
    for(const ev of res.events){
      if(ev.type==='light')sawLight=true
      if(ev.type==='go')sawGo=true
    }
  }
  assert(sawLight,'countdown should fire FIA start lights')
  assert(sawGo,'countdown should transition into GO!')
  assert.equal(race.phase,'racing')

  let sectors=0,lapsCompleted=0,finishedEvent=null
  for(let l=0;l<F1_TOTAL_LAPS;l++){
    for(let g=0;g<6;g++){
      const res=race.step(2.0,{hitGate:true})
      for(const ev of res.events){
        if(ev.type==='sector')sectors++
        if(ev.type==='lap')lapsCompleted++
        if(ev.type==='finish')finishedEvent=ev
      }
    }
  }
  assert.equal(sectors,F1_TOTAL_LAPS*2,'each lap should emit 2 sector split timings')
  assert.equal(lapsCompleted,F1_TOTAL_LAPS-1,'3-lap race should emit 2 lap rollover events before finish')
  assert(finishedEvent,'completing final gate on lap 3 should emit finish event')
  assert.equal(race.phase,'finished')
  assert(race.bestLap>10&&race.bestLap<14,'best lap time should be recorded accurately')
  assert(store.size===1,'best lap time should persist to storage')
  assert(finishedEvent.position>=1&&finishedEvent.position<=4,'finish rank should be 1..4 vs 3 AI F1 cars')
})

test('f1-car-physics: accelerates through 8 gears, opens DRS+ERS boost, steers cleanly, brakes, and contains car within TecPro barriers',async()=>{
  const {F1_CAR_SPECS,computeF1GearAndRpm,createF1CarState,projectPointToTrack,stepF1CarPhysics}=await import('../src/f1-car-physics.js')
  const spline=createF1Spline()
  const track=sampleF1Track(spline,260)
  const startTan=track.tangents[0]
  const startYaw=Math.atan2(-startTan.x,-startTan.z)
  const car=createF1CarState({x:track.points[0].x,z:track.points[0].z,yaw:startYaw})

  // Hold grid during countdown: revs engine without moving
  stepF1CarPhysics(car,{throttle:1,brake:0,steer:0,boost:false,holdGrid:true},.1,track)
  assert.equal(car.speed,0,'car must hold position on start grid during countdown')
  assert(car.rpm>.7,'holding throttle on grid should rev F1 engine')

  // Accelerate cleanly down the straight with DRS + ERS
  for(let i=0;i<70;i++){
    stepF1CarPhysics(car,{throttle:1,brake:0,steer:0,boost:true},.05,null)
  }
  assert(car.speed>60,`F1 car should accelerate strongly (>60 m/s), got ${car.speed.toFixed(1)}`)
  assert(car.gear>=5,`F1 gearbox should upshift cleanly, got G${car.gear}`)
  assert.equal(car.drsOpen,true,'DRS flap should open when boosting with ERS available')
  assert(car.ers<1,'ERS battery should drain while boosting')
  assert(car.wheelSpin>20,'wheels should rotate with forward motion')

  // Steering changes heading cleanly
  const yawBefore=car.yaw
  for(let i=0;i<15;i++){
    stepF1CarPhysics(car,{throttle:.8,brake:0,steer:1,boost:false},.05,null)
  }
  assert(car.yaw<yawBefore-.15,'steering right should decrease yaw smoothly')

  // Braking slows down quickly and triggers braking state + MGU-K ERS regen
  const speedBeforeBrake=car.speed
  const ersBeforeBrake=car.ers
  for(let i=0;i<6;i++){
    stepF1CarPhysics(car,{throttle:0,brake:1,steer:0,boost:false},.05,null)
  }
  assert(car.speed<speedBeforeBrake-12,'carbon-ceramic brakes should decelerate rapidly')
  assert.equal(car.braking,true,'braking flag should illuminate rain light & brake discs')
  assert(car.ers>ersBeforeBrake,'braking should regenerate ERS battery via MGU-K')

  // TecPro barrier containment keeps car from leaving the track corridor into the sea
  const edgeCar=createF1CarState({
    x:track.points[0].x+track.rights[0].x*(F1_CAR_SPECS.trackHalfBarrier+2),
    z:track.points[0].z+track.rights[0].z*(F1_CAR_SPECS.trackHalfBarrier+2),
    yaw:startYaw
  })
  edgeCar.vx=track.rights[0].x*25
  edgeCar.vz=track.rights[0].z*25
  stepF1CarPhysics(edgeCar,{throttle:0,brake:0,steer:0,boost:false},.05,track)
  const after=projectPointToTrack(edgeCar.x,edgeCar.z,track.points,track.tangents,track.rights)
  assert(Math.abs(after.lateral)<=F1_CAR_SPECS.trackHalfBarrier,'TecPro safety barrier should contain car within track corridor')
  assert.equal(computeF1GearAndRpm(-5).label,'R')
})

test('f1-car-mesh: builds detailed multi-part F1 single-seater with articulated steering, wheels, DRS flap & suit livery',async()=>{
  const {buildDetailedF1Car}=await import('../src/f1-car-mesh.js')
  const rig=buildDetailedF1Car({primary:0xc91b22,accent:0xf2c249,number:'01'})
  assert.equal(rig.frontPivots.length,2,'F1 car should have 2 articulated front steering knuckles')
  assert.equal(rig.wheels.length,4,'F1 car should have 4 independently spinning racing wheels')
  let meshes=0
  rig.group.traverse(n=>{if(n.isMesh)meshes++})
  assert(meshes>=25,`detailed F1 car should have >=25 composite sub-meshes, got ${meshes}`)

  rig.applyAnimation({steer:.8,wheelSpin:4.2,drsOpen:true,braking:true,pitch:.03,roll:-.02,time:1,boost:1})
  assert(Math.abs(rig.frontPivots[0].rotation.y)>.2,'front steering knuckles should turn with steer input')
  assert.equal(rig.wheels[0].rotation.x,4.2,'wheels should spin with wheelSpin')
  assert(rig.drsFlapPivot.rotation.x<.34,'DRS flap should tilt flatter when DRS is open')
})

test('f1-circuit: builds ultra-detailed coastal Grand Prix track, bridges, grandstands, yachts, timing tower, and drivable Stark GP #01',()=>{
  const scene=new Scene()
  const f1=makeF1Circuit(scene)
  const root=scene.getObjectByName('Northstar Grand Prix F1 Circuit')
  assert(root,'F1 circuit root group should be added to the scene')
  assert(root.getObjectByName('F1 Start Gantry'),'FIA 5-light start gantry should exist')
  assert(root.getObjectByName('F1 Main Grandstand'),'Main grandstand should exist')
  assert(root.getObjectByName('F1 Harbor Grandstand'),'Outer harbor grandstand should exist')
  assert(root.getObjectByName('F1 West Cape Grandstand'),'West cape grandstand should exist')
  assert(root.getObjectByName('F1 Pit Complex'),'Pit lane garages and race control tower should exist')
  assert(root.getObjectByName('F1 Timing Tower'),'Live FIA timing tower should exist')
  assert(root.getObjectByName('F1 Back Straight Bridge'),'Back straight sponsor bridge should exist')
  assert(root.getObjectByName('F1 Chicane Bridge'),'Chicane sponsor bridge should exist')
  assert(root.getObjectByName('F1 Harbor Yachts'),'Coastal marina luxury yachts should exist')
  assert(root.getObjectByName('STARK GP #01'),'Drivable player F1 car STARK GP #01 should exist')
  assert(root.getObjectByName('STARK GP #42'),'AI F1 car 1 should exist')
  assert(root.getObjectByName('APEX CARBON #07'),'AI F1 car 2 should exist')
  assert(root.getObjectByName('SOLARIS RACING #19'),'AI F1 car 3 should exist')
  assert.equal(f1.groundAt(-300,-1325),0,'track start grid should return ground height 0')
  assert.equal(f1.groundAt(120,-1650),null,'open bay outside circuit should return null')

  // Enter player F1 car, toggle camera, drive & exit cleanly
  const seat=f1.enterCar({startRaceNow:true,snapToGrid:true,suitColors:{primary:0xbe0712,accent:0xb59c6f,glow:0x7ae2ff}})
  assert.equal(f1.driving,true,'entering car should activate driving mode')
  assert.equal(f1.active,true,'starting race in car should start countdown')
  assert.equal(f1.phase,'countdown')
  assert(seat.position.z<-1300,'pole position should sit on the coastal F1 peninsula')
  assert.equal(f1.toggleCameraMode(),'tcam','V camera toggle should switch from chase to onboard T-Cam')
  assert.equal(f1.toggleCameraMode(),'chase','toggling again should return to chase cam')

  // Advance through countdown into racing and drive forward
  for(let i=0;i<40;i++){
    f1.updateCar(.1,i*.1,{throttle:1,brake:0,steer:0,boost:true},null,{})
  }
  assert.equal(f1.phase,'racing','countdown should transition to racing')
  assert(f1.carState.speed>15,'driving with throttle should accelerate Stark GP #01 down the straight')

  const exited=f1.exitCar()
  assert.equal(f1.driving,false,'exiting car should disable driving mode')
  assert(exited?.position,'exitCar should return safe disembark position')
  f1.clear()
  assert.equal(f1.active,false)
})

import * as T from 'three'

const clamp=T.MathUtils.clamp
const smoothstep=T.MathUtils.smoothstep

// Pure aerodynamic flight-feel, 3-state repulsor flight model (F1-F6),
// wall-graze deflection, dorsal aero-flaps, and cinematic chase-camera math.
// Decoupled from Three.js scene/DOM for deterministic unit testing.

/**
 * F1/F2/F4: Classify the current repulsor flight state into crisp, readable states:
 * - 'ground': on foot
 * - 'dive': high-speed aerodynamic power-dive
 * - 'airbrake': movie-style hard deceleration with flared dorsal flaps
 * - 'mach': Mach afterburner surge (Shift held at high speed)
 * - 'cruise': unlimited high-speed repulsor cruise (horizontal travel without boost lockout)
 * - 'hover': precision combat hover
 */
export function classifyFlightState({
  flying=false,speed=0,burning=false,airbraking=false,autoAirbraking=false,diving=false,moveLen=0
}={}){
  if(!flying)return 'ground'
  if(diving)return 'dive'
  if(airbraking&&(speed>14||(autoAirbraking&&speed>0)))return 'airbrake'
  if(burning&&speed>42)return 'mach'
  if(speed>18||moveLen>.25)return 'cruise'
  return 'hover'
}

/**
 * F3: Sustained G-Force Banking coordinated turn yaw-assist.
 * Replaces involuntary auto-360° rolls with fighter-jet bank-to-turn yaw carving.
 */
export function computeFlightTurnAssist({
  flying=false,burning=false,diving=false,speed=0,side=0,look=false,aim=0,dt=0,airbraking=false
}={}){
  if(!flying||diving||aim>.35||!side||look)return 0
  const speedWeight=smoothstep(speed,14,64)
  if(!speedWeight)return 0
  // Extra yaw authority when airbraking into a tight skyscraper hairpin turn
  const rate=(burning?1.08:airbraking?1.24:.62)*speedWeight
  return -side*rate*dt
}

/**
 * F1/F2/F4: Next-Gen Repulsor Flight Velocity Step
 * - High-authority centripetal carving so turns feel razor-sharp while accelerating
 * - Momentum Glide: releasing controls coasts smoothly with aerodynamic drag instead of abrupt snap-stop
 * - Movie-Style Airbrake: holding Alt / S or releasing controls after speeding flares dorsal flaps & retro-thrusters down to 0
 * - Aerodynamic Power-Dive & Slingshot energy buildup
 */
// Grounded global top airspeed ceiling: ~400 km/h (111.12 m/s) default,
// unlocked to ~500 km/h (138.89 m/s) with Arc Power Thrusters mode.
export const MAX_FLIGHT_SPEED=111.12
export const THRUSTER_MAX_FLIGHT_SPEED=138.89

export function getEffectiveMaxFlightSpeed(powerMode='balanced'){
  return powerMode==='thrusters'?THRUSTER_MAX_FLIGHT_SPEED:MAX_FLIGHT_SPEED
}

/**
 * Speed-dependent airbrake decay rate:
 * Auto-airbrake flares dorsal flaps and carries momentum longer at high speeds
 * (~5-6s stop from 400-500 km/h, ~3-4s from moderate cruise) while settling smoothly to 0.
 * Manual hold (Alt / S) brakes crisply on demand.
 */
export function computeAirbrakeRate(speed=0,autoAirbraking=false){
  if(!autoAirbraking)return speed>55?4.6:5.8
  const highFrac=smoothstep(speed,16,125)
  return 1.22-highFrac*.64
}

/**
 * Pure aerodynamic boosted turn drag (0..1).
 * Activates ONLY during sharp horizontal left/right turns while boosting so
 * straight flight, climbs, dives, and gentle steering curves keep full speed.
 */
export function computeBoostTurnDrag({
  burning=false,
  speed=0,
  turnInput=0,
  bank=0,
  turn=0,
  turnRate=0
}={}){
  if(!burning)return 0
  const speedWeight=smoothstep(speed,32,85)
  if(speedWeight<=0)return 0
  // Quick taps and gentle lane shifts stay at 0; only committed sharp left/right turns engage drag.
  const steerSharp=Math.abs(turnInput)>=.85?smoothstep(Math.abs(bank),.36,.58):0
  const yawSharp=smoothstep(Math.max(Math.abs(turn),Math.abs(turnRate)),.62,1.12)
  return clamp(Math.max(steerSharp,yawSharp)*speedWeight,0,1)
}

const _ffTarget=new T.Vector3()
const _ffCurDir=new T.Vector3()
const _ffTgtDir=new T.Vector3()
const _ffGrazeN=new T.Vector3()

export function stepFlightVelocity(vel,dest,{
  dt=1/60,burning=false,throttle=4.1,boostCap=108,pitch=0,boostLift=0,climb=0,heading,
  airbraking=false,autoAirbraking=false,gliding=false,powerMult=1,diveEnergy=0,maxSpeed=MAX_FLIGHT_SPEED,
  bank=0,turn=0,turnInput=0
}={}){
  const cap=clamp(maxSpeed,0,THRUSTER_MAX_FLIGHT_SPEED)
  const clampedBoost=Math.min(boostCap,cap)
  const target=_ffTarget.copy(dest)
  if(boostLift>0&&climb>=0)target.y=Math.max(target.y,8.5*boostLift/.22)

  // Diving while boosting converts gravity into bonus airspeed above level cruise
  if(burning&&pitch<-.14&&heading){
    const diveFactor=clamp((-pitch-.14)/.72,0,1)
    const bonus=clampedBoost*.14*diveFactor*powerMult
    target.addScaledVector(heading,bonus)
  }

  // Slingshot climb boost when pulling out of a power-dive
  if(diveEnergy>.05&&pitch>.12&&heading){
    const pullOut=clamp((pitch-.12)/.65,0,1)*clamp(diveEnergy,0,1)
    target.addScaledVector(heading,clampedBoost*.18*pullOut)
    target.y+=14*pullOut
  }

  if(target.length()>cap)target.setLength(cap)

  const curSpeed=vel.length()
  const tgtSpeed=target.length()

  // F2: Airbrake Stop — auto-flap bleed decelerates smoothly and takes progressively longer at higher speeds.
  if(airbraking&&curSpeed>0){
    const brakeRate=computeAirbrakeRate(curSpeed,autoAirbraking&&tgtSpeed<.05)
    const bleed=Math.exp(-dt*brakeRate)
    vel.multiplyScalar(bleed)
    if(tgtSpeed>1)vel.lerp(target,1-Math.exp(-dt*3.4))
    else if(vel.length()<=.45)vel.setScalar(0)
    if(vel.length()>cap)vel.setLength(cap)
    return vel
  }

  // F2: Momentum Glide when releasing movement keys at speed (smooth inertial coast)
  if(tgtSpeed<.05){
    const decelRate=gliding&&curSpeed>12?1.55:curSpeed>28?2.6:6.4
    vel.lerp(target,1-Math.exp(-dt*decelRate))
    return vel
  }

  // Decompose into directional carve (high authority) + punchy throttle ramp
  if(curSpeed>6&&tgtSpeed>6){
    const curDir=_ffCurDir.copy(vel).divideScalar(curSpeed)
    const tgtDir=_ffTgtDir.copy(target).divideScalar(tgtSpeed)

    const carveRate=(burning?(9.4+throttle*.78):7.8)*clamp(powerMult,.8,1.35)
    const dirBlend=1-Math.exp(-dt*carveRate)
    curDir.lerp(tgtDir,dirBlend)
    if(curDir.lengthSq()>1e-6)curDir.normalize()
    else curDir.copy(tgtDir)

    const turnBrake=computeBoostTurnDrag({burning,speed:curSpeed,turnInput,bank,turn})
    // Only sharp left/right boosted turns shed airspeed (~34% max into hairpins).
    // Gentle curves, climbs, and dives keep full momentum with zero unexpected drag.
    const cornerDrop=burning?.34:0
    const cornerSpeed=tgtSpeed*(1-cornerDrop*turnBrake)
    const slowing=cornerSpeed<curSpeed
    const accelRate=(burning?(slowing?throttle*1.8+2.4*turnBrake:throttle*1.36):6.4)*clamp(powerMult,.8,1.35)
    const nextSpeed=Math.min(cap,curSpeed+(cornerSpeed-curSpeed)*(1-Math.exp(-dt*accelRate)))

    vel.copy(curDir).multiplyScalar(nextSpeed)
    return vel
  }

  const rate=(burning?throttle*1.28:6.2)*clamp(powerMult,.8,1.35)
  vel.lerp(target,1-Math.exp(-dt*rate))
  if(vel.length()>cap)vel.setLength(cap)
  return vel
}

/**
 * F5: Smart Wall-Graze Deflection
 * At glancing impact angles against skyscrapers, slide smoothly along the facade
 * preserving ~88% speed and triggering facade sparks instead of stopping dead.
 */
export function computeWallGraze(vel,normal){
  const speed=vel.length()
  if(speed<14||!normal)return {grazed:false,severity:0}
  const n=_ffGrazeN.copy(normal)
  if(n.lengthSq()<1e-6)return {grazed:false,severity:0}
  n.normalize()
  const into=vel.dot(n)
  if(into>=0)return {grazed:false,severity:0}
  const cosAngle=-into/speed
  // Glancing impact: angle off tangent < ~44 deg (cosAngle < 0.70)
  if(cosAngle<.70){
    vel.addScaledVector(n,-into*1.04)
    vel.multiplyScalar(.88)
    return {grazed:true,severity:clamp(cosAngle/.70,0,1)}
  }
  return {grazed:false,severity:1}
}

/**
 * F6: Articulated Dorsal Aero-Flap Angles
 * Drives left & right dorsal shutters asymmetrically during turns, diving, and airbraking.
 */
export function computeAeroFlapAngles({
  speed=0,bank=0,airbraking=false,diving=false,pitch=0,burning=false,turnBrake=0
}={}){
  const speedWeight=smoothstep(speed,12,75)
  const tb=clamp(turnBrake,0,1)
  const flare=airbraking?1:Math.max(tb*.58,(diving?.72:burning?.16:.08)*speedWeight)
  const pitchTrim=clamp(-pitch*.28,-.15,.35)*speedWeight
  const left=clamp(flare+pitchTrim+Math.max(0,-bank)*(.68+.34*tb)*speedWeight,0,1.25)
  const right=clamp(flare+pitchTrim+Math.max(0,bank)*(.68+.34*tb)*speedWeight,0,1.25)
  return {left,right,flare}
}

/**
 * F5/F6: Cinematic Chase-Camera Dynamic Modifiers
 * - Dynamic FOV progression (wide kinetic punch on Mach surge, dive, ignition kick, skyscraper proximity)
 * - Acceleration spring lag + Hover-to-Jet Ignition Kick
 * - Turn-apex camera lead & smooth horizon bank
 * - Low-altitude ground-rush & Skyscraper Proximity Rush tightening
 */
export function computeFlightCameraModifiers({
  flying=false,speed=0,boost=0,aim=0,orbit=0,tracking=0,diving=false,
  accel=0,turn=0,bank=0,altitude=50,airbraking=false,ignitionKick=0,proximity=0
}={}){
  if(!flying){
    return {fovBoost:0,distLag:0,turnLead:0,rollBoost:0,lowAltRush:0,proximityRush:0}
  }
  const clean=(1-clamp(aim,0,1))*(1-clamp(orbit,0,1))
  const speedNorm=smoothstep(speed,16,110)
  const lowAlt=1-smoothstep(Math.max(0,altitude),4,30)
  const lowAltRush=lowAlt*smoothstep(speed,24,96)*clean
  const proximityRush=clamp(proximity,0,1)*smoothstep(speed,20,92)*clean
  const kick=clamp(ignitionKick,0,1)*clean

  const accelSurge=clamp(accel/70,-.38,1)*clean
  const fovBoost=
    boost*13.8*clean+
    speedNorm*7.2*clean+
    Math.max(0,accelSurge)*3.6+
    kick*6.4+
    lowAltRush*2.6+
    proximityRush*3.8+
    (diving?4.2:0)-
    (airbraking?3.5*clean:0)

  const distLag=
    (Math.min(1.18,speedNorm*1.05)+Math.max(0,accelSurge)*.52+kick*.78+boost*.28-lowAltRush*.26-proximityRush*.22-(airbraking?.45:0))*(1-clamp(tracking,0,1))*clean

  const turnLead=(turn*.56+bank*.32)*speedNorm*clean
  const rollBoost=bank*(.08+.16*speedNorm)*clean

  return {fovBoost,distLag,turnLead,rollBoost,lowAltRush,proximityRush}
}

export const BOOST_LOCKOUT_SECONDS=3.0

/**
 * Pure boost energy & depleted lockout step.
 * When boost energy runs out (<= 0.015), locks boost for 3.0 seconds so
 * thrusters renew themselves before allowing another Mach afterburner surge.
 */
export function stepBoostEnergy({
  power=1,
  boostCooldown=0,
  lockedOut=false,
  fast=false,
  flying=false,
  airbraking=false,
  diving=false,
  dash=false,
  dt=0,
  chargeRate=.165,
  rechargeMult=1
}={}){
  let nextCooldown=Math.max(0,boostCooldown-dt)
  let nextLocked=nextCooldown>0
  const attemptingBoost=fast&&flying&&!airbraking&&!diving
  if(!nextLocked&&attemptingBoost&&power<=.015){
    nextCooldown=BOOST_LOCKOUT_SECONDS
    nextLocked=true
  }
  const burning=flying&&((fast&&!nextLocked&&power>.015&&!airbraking)||dash)&&!diving
  const nextPower=clamp(power+(burning?-chargeRate*.92:.28*rechargeMult)*dt,0,1)
  if(!nextLocked&&burning&&nextPower<=.015){
    nextCooldown=BOOST_LOCKOUT_SECONDS
    nextLocked=true
  }
  return {
    power:nextPower,
    boostCooldown:nextCooldown,
    lockedOut:nextLocked,
    burning,
    justLockedOut:!lockedOut&&nextLocked
  }
}

export const AUTO_AIRBRAKE_SPEED_THRESHOLD=20
export const AUTO_AIRBRAKE_STOP_SPEED=.45

/**
 * Pure auto-airbrake state step:
 * After the player speeds up in flight and releases all movement/boost/action inputs,
 * latches Airbrake Stop active until speed reaches 0 (or the player provides a new input).
 */
export function stepAutoAirbrake({
  wasSpeeding=false,
  autoAirbraking=false,
  flying=false,
  diving=false,
  speed=0,
  burning=false,
  anyInput=false,
  speedThreshold=AUTO_AIRBRAKE_SPEED_THRESHOLD,
  stopThreshold=AUTO_AIRBRAKE_STOP_SPEED
}={}){
  if(!flying||diving){
    return {wasSpeeding:false,autoAirbraking:false,reachedZero:false}
  }
  if(anyInput){
    return {
      wasSpeeding:wasSpeeding||burning||speed>=speedThreshold,
      autoAirbraking:false,
      reachedZero:false
    }
  }
  if(autoAirbraking){
    if(speed<=stopThreshold){
      return {wasSpeeding:false,autoAirbraking:false,reachedZero:true}
    }
    return {wasSpeeding:false,autoAirbraking:true,reachedZero:false}
  }
  if(wasSpeeding&&speed>stopThreshold){
    return {wasSpeeding:false,autoAirbraking:true,reachedZero:false}
  }
  return {
    wasSpeeding:speed>stopThreshold?wasSpeeding:false,
    autoAirbraking:false,
    reachedZero:false
  }
}

export const CORKSCREW_COMBO_WINDOW_MS=325

/**
 * Detects an A+D or D+A combination (simultaneous hold OR rapid sequential A->D / D->A)
 * during normal or boosted flight to trigger the Corkscrew maneuver.
 */
export function detectCorkscrewCombo({
  key='',
  repeat=false,
  pressedA=false,
  pressedD=false,
  lastTapKey='',
  lastTapTime=-1e6,
  now=0,
  windowMs=CORKSCREW_COMBO_WINDOW_MS
}={}){
  if(repeat||(key!=='KeyA'&&key!=='KeyD')){
    return {trigger:false,side:0,lastTapKey,lastTapTime}
  }
  const opposite=key==='KeyD'?'KeyA':'KeyD'
  const oppositeHeld=key==='KeyD'?pressedA:pressedD
  const oppositeTapped=lastTapKey===opposite&&(now-lastTapTime)<=windowMs
  if(oppositeHeld||oppositeTapped){
    return {
      trigger:true,
      side:key==='KeyD'?1:-1,
      lastTapKey:'',
      lastTapTime:-1e6
    }
  }
  return {
    trigger:false,
    side:0,
    lastTapKey:key,
    lastTapTime:now
  }
}

/**
 * Manual S-key airbrake only assists while the pilot is still moving noticeably
 * forward (> 8 m/s along heading). Once momentum reverses into backward flight,
 * holding S flies backward cleanly without re-triggering airbrake oscillation.
 */
export function shouldUseManualAirbrake({
  skid=false,
  forward=0,
  velDotHeading=0,
  speed=0
}={}){
  if(skid)return true
  return forward<0&&speed>26&&velDotHeading>8
}

/**
 * Resolves smooth visual flight path yaw around the heading vector:
 * When flying backward (velDotHeading < -1.5), keeps the suit facing forward
 * with gentle lateral banking instead of flipping discontinuously across ±PI.
 */
export function computeFlightPathYaw({
  velX=0,
  velZ=0,
  sinYaw=0,
  cosYaw=1,
  freeFlight=true
}={}){
  if(!freeFlight)return {desiredYaw:0,backwardFlow:0}
  const flatSpeed=Math.hypot(velX,velZ)
  if(flatSpeed<=5)return {desiredYaw:0,backwardFlow:0}
  // heading = (-sinYaw, 0, -cosYaw), lateral = (cosYaw, 0, -sinYaw)
  const fwdVel=-velX*sinYaw-velZ*cosYaw
  const latVel=velX*cosYaw-velZ*sinYaw
  const backwardFlow=smoothstep(-fwdVel,1.5,10)
  const fwdYaw=Math.atan2(-latVel,Math.max(.001,fwdVel))
  if(backwardFlow>.001){
    const backAlignYaw=clamp(Math.atan2(latVel,Math.max(8,Math.abs(fwdVel)))*.45,-.65,.65)
    return {
      desiredYaw:fwdYaw+(backAlignYaw-fwdYaw)*backwardFlow,
      backwardFlow
    }
  }
  return {
    desiredYaw:fwdYaw,
    backwardFlow
  }
}

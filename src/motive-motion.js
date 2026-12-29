// Pure, unit-testable kinematic curves inspired by EA Motive's Marvel's Iron Man:
// weighted armored locomotion, agile palm/boot micro-stabilized hover, fluid
// hover-to-supersonic ignition transitions, high-G asymmetric canyon carving,
// flared retro-thrust airbraking, streamlined power-dives, and 3-point hero landings.

const {sin,cos,abs,min,max}=Math
const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v))
const smoothstep=(x,a,b)=>{
  const t=clamp((x-a)/max(1e-6,b-a),0,1)
  return t*t*(3-2*t)
}

/**
 * Compute EA Motive-style body, head, limb, and thruster kinematic offsets.
 * All returned values are additive/blended deltas in radians or meters,
 * guaranteed finite and bounded so they layer cleanly with authored clips and IK.
 */
export function computeMotiveKinematics({
  time=0,
  speed=0,
  boost=0,
  prone=0,
  hover=0,
  bank=0,
  strafe=0,
  vertical=0,
  airbrake=0,
  turnBrake=0,
  dive=0,
  ignition=0,
  turn=0,
  grounded=1,
  walk=0,
  sprint=0,
  stopRun=0,
  plant=0,
  show=0,
  deploying=0
}={}){
  const active=1-clamp(show,0,1)
  const freeAir=(1-clamp(grounded,0,1))*active*(1-clamp(deploying,0,1))
  const speedNorm=smoothstep(speed,6,72)
  const machNorm=smoothstep(speed,38,95)
  const hWeight=clamp(hover,0,1)*freeAir*(1-clamp(airbrake,0,1))
  const pWeight=clamp(prone,0,1)*freeAir*(1-clamp(dive,0,1))
  const bWeight=clamp(airbrake,0,1)*freeAir
  const tbWeight=clamp(turnBrake,0,1)*pWeight*(1-clamp(airbrake,0,1)*.65)
  const dWeight=clamp(dive,0,1)*freeAir
  const ignWeight=clamp(ignition,0,1)*freeAir
  const bankClamped=clamp(bank,-1.2,1.2)
  const strafeClamped=clamp(strafe,-1,1)
  const vertClamped=clamp(vertical,-1,1)
  const turnClamped=clamp(turn,-1.5,1.5)

  // Subtle living micro-stabilizer oscillation in hover (two incommensurate harmonics)
  const hoverMicro=sin(time*2.35)*.65+sin(time*4.1+.9)*.35
  const hoverTrimRoll=cos(time*1.85+.4)*.024*hWeight

  // 1. Torso & pelvis posture adjustments
  // - Hover: athletic upright presence with slight forward sternum tilt & strafe roll
  // - Supersonic cruise: sleek horizontal tuck with subtle G-load compression on boost
  // - Airbrake: decisive upright retro-thrust flare against momentum
  // - Grounded: heavy armored sprint forward drive & crisp stop-plant counter-lean
  const pivotPitchDelta=
    hWeight*(-.055+.048*vertClamped-.022*abs(strafeClamped))+
    pWeight*(-.045*boost-.03*machNorm)+
    bWeight*(.34+.12*speedNorm)+
    tbWeight*(.22+.08*speedNorm)+
    ignWeight*(-.11*pWeight+.08*hWeight)

  const pivotRollDelta=
    hoverTrimRoll+
    hWeight*(-.135*strafeClamped)+
    pWeight*(.21*bankClamped*(.45+.55*speedNorm))+
    tbWeight*(.36*bankClamped)

  const pivotLiftY=
    hWeight*(.024*hoverMicro+.018*vertClamped)+
    bWeight*(.035)+
    tbWeight*(.022)-
    clamp(grounded,0,1)*active*(.026*walk*sprint+.038*stopRun)

  // Spine counter-articulation (athletic twist into turns, chest proud in hover/brake)
  const spinePitchDelta=
    hWeight*(.048+.032*vertClamped)+
    pWeight*(.052*boost+.04*speedNorm)+
    bWeight*(-.18)+
    tbWeight*(-.14)+
    dWeight*(.09)+
    clamp(grounded,0,1)*active*(-.085*walk*sprint+.11*stopRun)

  const spineYawDelta=
    pWeight*(-.125*bankClamped)+
    tbWeight*(-.19*bankClamped)+
    hWeight*(-.095*strafeClamped-.055*turnClamped)

  const spineRollDelta=
    pWeight*(.095*bankClamped)+
    tbWeight*(.14*bankClamped)+
    hWeight*(-.065*strafeClamped)

  // 2. Responsive helmet / head tracking:
  // Always looks INTO the turn apex during flight carving, stays level on horizon
  // in hover/airbrake, and tilts smoothly upward in supersonic prone flight.
  const headPitchDelta=
    pWeight*(.11+.085*boost+.045*machNorm)+
    hWeight*(-.035*vertClamped)+
    bWeight*(-.19)+
    tbWeight*(-.11)+
    dWeight*(.14)+
    clamp(plant,0,1)*active*(.16)

  const headYawDelta=clamp(
    pWeight*(.26*bankClamped+.14*turnClamped)+
    tbWeight*(.24*bankClamped)+
    hWeight*(.18*turnClamped-.11*strafeClamped)+
    clamp(grounded,0,1)*active*(.12*turnClamped),
    -.52,.52
  )

  const headRollDelta=clamp(
    pWeight*(-.16*bankClamped)+
    tbWeight*(-.12*bankClamped)+
    hWeight*(.05*strafeClamped),
    -.34,.34
  )

  return {
    freeAir,
    hWeight,
    pWeight,
    bWeight,
    tbWeight,
    dWeight,
    ignWeight,
    speedNorm,
    machNorm,
    bankClamped,
    strafeClamped,
    vertClamped,
    pivotPitchDelta,
    pivotRollDelta,
    pivotLiftY,
    spinePitchDelta,
    spineYawDelta,
    spineRollDelta,
    headPitchDelta,
    headYawDelta,
    headRollDelta
  }
}

/**
 * Per-side (s = -1 left, +1 right) limb kinematic offsets for EA Motive flight & hero landing.
 */
export function computeMotiveLimbPose(k,s,{
  time=0,
  boost=0,
  plant=0,
  walk=0,
  sprint=0,
  show=0
}={}){
  const active=1-clamp(show,0,1)
  const {hWeight,pWeight,bWeight,tbWeight=0,dWeight,ignWeight,speedNorm,machNorm,bankClamped,strafeClamped,vertClamped}=k
  const insideBank=s*bankClamped // > 0 on the inside of a right/left turn
  const strafeSide=s*strafeClamped
  const micro=sin(time*2.65+s*1.25)
  const outerTurn=smoothstep(-insideBank,.05,.55)
  const innerTurn=smoothstep(insideBank,.05,.55)

  // Arms:
  // - Hard boosted turn (Chicago 0:49 stabilizer carve): outer arm sweeps wide out & slightly back
  //   with palm open firing a counter-thrust flare; inner arm flares out & forward toward the turn apex.
  const armX=
    hWeight*(-.08+.065*strafeSide+.05*vertClamped+.025*micro)+
    pWeight*(-.14*speedNorm-.09*boost-.12*max(0,insideBank)+.08*max(0,-insideBank))+
    tbWeight*(.32*innerTurn-.14*outerTurn+.08)+
    bWeight*(.48+.12*speedNorm)+
    dWeight*(-.22)+
    ignWeight*(-.16*pWeight)+
    clamp(plant,0,1)*active*(s===1?.14:-.24)

  const armZ=s*(
    hWeight*(.13+.07*abs(strafeClamped)+.02*micro)+
    pWeight*(1-clamp(tbWeight,0,1))*(-.11*machNorm-.14*max(0,insideBank)+.16*max(0,-insideBank))+
    tbWeight*(.62+.46*outerTurn+.22*innerTurn)+
    bWeight*(.38)+
    dWeight*(-.19)+
    clamp(plant,0,1)*active*(s===1?-.05:.22)
  )

  const elbowX=
    hWeight*(.11+.05*abs(strafeClamped)-.03*vertClamped)+
    pWeight*(-.08*machNorm+.14*max(0,insideBank)-.05*max(0,-insideBank))+
    tbWeight*(.18*innerTurn-.08*outerTurn)+
    bWeight*(.22)+
    dWeight*(-.12)+
    clamp(plant,0,1)*active*(s===1?-.08:.14)

  const wristX=
    hWeight*(-.12+.04*micro)+
    pWeight*(-.08*speedNorm)+
    tbWeight*(.42+.16*outerTurn)+
    bWeight*(.52)+
    dWeight*(-.14)

  // Legs:
  // - Hard boosted turn: knees tuck dynamically into the bank (inner knee tucked tighter)
  //   so glowing boot thrusters angle laterally against the drift vector.
  const leadBias=s===1?1:-.35
  const thighX=
    hWeight*(.14*leadBias+.085*strafeSide-.06*vertClamped+.028*micro)+
    pWeight*(-.04*machNorm+.045*s*(1-.4*machNorm)+.16*max(0,insideBank))+
    tbWeight*(.24+.22*innerTurn+.08*outerTurn)+
    bWeight*(.42+.08*s)+
    dWeight*(-.12)

  const kneeX=
    hWeight*(-.22*max(0,leadBias)-.06*abs(strafeClamped)-.035*micro)+
    pWeight*(-.06*s*(1-.5*machNorm)-.24*max(0,insideBank))+
    tbWeight*(-.42-.38*innerTurn-.14*outerTurn)+
    bWeight*(-.52-.09*s)+
    dWeight*(.08)

  const thighZ=s*(
    hWeight*(.045+.04*abs(strafeClamped))+
    pWeight*(-.035*machNorm+.055*abs(bankClamped))+
    tbWeight*(.085+.045*abs(bankClamped))+
    bWeight*(.11)+
    dWeight*(-.05)
  )

  const bootX=
    hWeight*(-.09-.05*leadBias)+
    pWeight*(-.12*speedNorm)+
    tbWeight*(.26+.12*innerTurn)+
    bWeight*(.32)+
    dWeight*(-.15)

  // Weighted armored sprint arm-drive accent (subtle, grounded only)
  const groundArmDrive=clamp(walk,0,1)*clamp(sprint,0,1)*active*.06

  return {armX,armZ,elbowX,wristX,thighX,kneeX,thighZ,bootX,groundArmDrive}
}

/**
 * Compute dorsal mechanical aero-flap deflection (0..1) per side (s = -1 left, +1 right).
 */
export function computeMotiveFlapTarget({
  speed=0,
  bank=0,
  airbrake=0,
  turnBrake=0,
  dive=0,
  boost=0,
  ignition=0,
  flapHint=0,
  s=1
}={}){
  const spd=smoothstep(speed,14,78)
  const tb=clamp(turnBrake,0,1)
  const bankDeflect=max(0,bank*s)*(.58+.28*tb)*spd
  const turnBrakeFlare=tb*.58
  const brakeFlare=clamp(airbrake,0,1)*.95
  const diveTrim=clamp(dive,0,1)*.36
  const surgeOpen=clamp(ignition,0,1)*.32+clamp(boost,0,1)*.18*spd
  return clamp(max(flapHint*.88,bankDeflect+diveTrim+surgeOpen,turnBrakeFlare,brakeFlare),0,1)
}

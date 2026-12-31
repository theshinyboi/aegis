import * as T from 'three'
import {computeOverShoulderAimFraming} from './avengers-combat.js'
import {computeFlightShakeFactor,FLIGHT_SHAKE_START_KMH,FLIGHT_SHAKE_MAX_KMH} from './camera-feel.js'

// Flight vibration occurs ONLY while boosted flying, scaling strictly in direct proportion
// to speed above 150 km/h and reaching full intensity at max flight speed (500 km/h).
export function flightShakeLoad({flying,speed,boost=0,boosting=null,drift=0,slip=0,roll=0,acceleration=0,aim=0,maxSpeedMs=FLIGHT_SHAKE_MAX_KMH/3.6}){
  const boostVal=T.MathUtils.clamp(Number(boost)||0,0,1)
  const isBoosted=boosting===null?boostVal>0.01:(!!boosting&&boostVal>0.01)
  if(!flying||!isBoosted)return 0
  const speedKmh=Math.max(0,speed)*3.6
  const maxKmh=Math.max(FLIGHT_SHAKE_START_KMH+1,maxSpeedMs*3.6)
  const ratio=computeFlightShakeFactor(speedKmh,{flying,boost:boostVal,boosting:isBoosted,startKmh:FLIGHT_SHAKE_START_KMH,maxKmh})
  if(ratio<=0)return 0
  const aimScale=1-T.MathUtils.clamp(aim,0,1)*.72
  const aeroBonus=1+boostVal*.12+T.MathUtils.clamp(Math.abs(drift)*.25+Math.abs(slip)*.25+Math.abs(roll)*.1,0,.12)+Math.min(.06,Math.abs(acceleration)*.001)
  return Math.min(.24,ratio*.24*Math.min(1,aeroBonus*.88)*aimScale)
}

/**
 * Pure Marvel Rivals Iron Man gameplay camera solver.
 *
 * When `rivalsEndgame: true` (Mark 86), engages the exact Marvel Rivals hero-shooter
 * Iron Man camera profile:
 * - Crisp, locked over-the-right-shoulder framing putting Iron Man cleanly in the
 *   left-lower third with the center reticle completely clear.
 * - Minimal horizon roll while hovering/aiming/firing Unibeam so shots track like a
 *   true third-person hero shooter.
 * - Smooth shoulder tighten on Unibeam (RMB), subtle heroic pullback during Armor
 *   Overdrive (E) so the dorsal Floating Guns & Chest Emitter stay framed, and
 *   snappy Hyper-Velocity (Shift) pullback + FOV kick.
 */
export function computeRivalsIronManCamera({
  flying=true,
  speed=0,
  boost=0,
  aim=0,
  unibeam=0,
  overdrive=0,
  ultFocus=0,
  rivalsEndgame=false,
  strafe=0,
  turn=0,
  bank=0,
  drift=0,
  slip=0,
  diving=false,
  hulkbuster=false,
  holding=false,
  combatStance=0,
  sweepView=0,
  rollView=0,
  tracking=0,
  opening=0,
  tunnel=0,
  runwayLens=0,
  glide=0,
  plantView=0,
  orbit=0,
  melee=0,
  fovBoost=0,
  distLag=0,
  turnLead=0,
  rollBoost=0
}={}){
  const clamp=T.MathUtils.clamp
  const b=clamp(boost,0,1)
  const a=clamp(aim,0,1)
  const m=clamp(melee,0,1)
  const beam=clamp(unibeam,0,1)
  const od=clamp(overdrive,0,1)
  const ult=clamp(ultFocus,0,1)
  const precision=clamp(Math.max(a,beam*.9,ult),0,1)
  const cruiseFactor=flying?T.MathUtils.smoothstep(Math.max(0,speed),6,56):0
  const hyper=flying?b*(1-precision*.78)*(1-tracking)*(1-orbit)*(1-m*.6):0
  const hb=hulkbuster?1:0

  if(rivalsEndgame&&!hb){
    // Exact Marvel Rivals Iron Man third-person hero-shooter camera framing:
    // Tighter right-shoulder framing, steady shooter horizon, snappy Hyper-Velocity & Unibeam transitions.
    let fov=(flying?60:58)
      +hyper*13.0
      +od*3.4
      +cruiseFactor*1.8
      -a*8.5
      -beam*7.2
      -ult*9.0
      +m*2.4
      +fovBoost*.42
      +drift*3.2
      +opening*4.5
      -tunnel*2.0
      -runwayLens*6.5
      -plantView*5.5
      -tracking*4.5
    fov=clamp(fov,47,80)

    let dist=(flying?3.48:3.16)
      +(holding?0.95:0)
      +hyper*1.38
      +od*0.34
      +cruiseFactor*.22
      +(diving?.42:0)
      -a*.68
      -beam*.58
      -ult*.62
      +m*.24
      +distLag*.44
      +rollView*.35
      +tunnel*.72
      -tracking*.82
      -glide*.55
    dist=clamp(dist,2.35,6.4)

    // Positive lateral offset shifts camera RIGHT so Mark 86 occupies the left-lower third
    const baseLateral=flying?1.18:1.06
    let lateralOffset=baseLateral*(1-tracking*.75)*(1-m*.08)
      -hyper*.34
      +od*.08
      +beam*.12
      -a*.08
      +clamp(strafe,-1,1)*.18*(1-precision*.6)
      +clamp(turn,-1,1)*.18*(1-precision*.7)
      +turnLead*.32
      -slip*.10*(1-a)
    lateralOffset=clamp(lateralOffset,.58,1.62)

    // Hero-shooter shoulder anchor: aligns head/upper-back slightly below center reticle
    const baseHeight=(flying?1.54:1.52)
      +(holding?.28:0)
      +m*.04
      +od*.06
      +tunnel*.18
      -rollView*.32
      -tracking*.26
      -plantView*.24

    const verticalOffset=(flying?.24:.22)
      +hyper*.08
      +od*.04
      +m*.03
      -precision*.07
      +(diving?-.10:0)

    // Steady hero-shooter horizon during hover/Unibeam/melee; dynamic jet banking during Hyper-Velocity
    let rollAngle=bank*(.045+hyper*.135+drift*.12)*(1-precision*.85)*(1-m*.92)
      +rollBoost*.42*(1-precision*.8)*(1-m*.92)
      -slip*.09*(1-precision)*(1-m*.92)

    const ots=computeOverShoulderAimFraming(a,{flying,boost:b})
    if(ots.blend>.001){
      fov=T.MathUtils.lerp(fov,ots.targetFov,ots.blend)
      dist=T.MathUtils.lerp(dist,ots.targetDist,ots.blend)
      lateralOffset=T.MathUtils.lerp(lateralOffset,ots.targetLateral,ots.blend)
      rollAngle*=ots.rollScale
    }

    return {
      fov,
      dist,
      lateralOffset,
      baseHeight:ots.blend>.001?T.MathUtils.lerp(baseHeight,ots.targetHeight,ots.blend):baseHeight,
      verticalOffset:ots.blend>.001?T.MathUtils.lerp(verticalOffset,.13,ots.blend):verticalOffset,
      rollAngle
    }
  }

  // Standard Iron Man camera (all other suits & Hulkbuster)
  let fov=(flying?62:59)
    +hb*8
    +hyper*14.5
    +cruiseFactor*2.4
    -a*10.5
    -beam*6.5
    -ult*8
    +m*2.6
    +fovBoost*.65
    +drift*4.5
    +opening*6
    -tunnel*2.4
    -runwayLens*7.5
    -glide*3
    -plantView*7
    -tracking*5
    +combatStance*2.2
  fov=clamp(fov,46,84)

  let dist=(flying?3.85:3.42)
    +hb*1.35
    +(holding?1.08:0)
    +hyper*1.45
    +cruiseFactor*.28
    +(diving?.45:0)
    -a*.92
    -beam*.48
    -ult*.68
    +m*.26
    +distLag*.62
    +sweepView*1.25
    +rollView*.42
    +tunnel*.85
    +opening*.32
    -tracking*.95
    -glide*.85
    +combatStance*.42
  dist=clamp(dist,2.45,7.4)

  const baseLateral=flying?1.14:.98
  let lateralOffset=baseLateral*(1-sweepView*.85)*(1-tracking*.8)*(1-m*.06)
    +hb*.32
    -hyper*.46
    -a*.16
    +beam*.14
    +clamp(strafe,-1,1)*.26*(1-precision*.5)
    +clamp(turn,-1,1)*.28*(1-precision*.65)
    +turnLead*.55
    -slip*.18*(1-a)
    -glide*.42
    -combatStance*.16
  lateralOffset=clamp(lateralOffset,.38,1.85)

  const baseHeight=(flying?1.44:1.48)
    +hb*.44
    +(holding?.34:0)
    +combatStance*.22
    +m*.04
    +sweepView*.26
    +tunnel*.24
    +opening*.14
    -rollView*.38
    -tracking*.32
    -plantView*.28

  const verticalOffset=(flying?.36:.30)
    +hb*.14
    +hyper*.10
    +m*.04
    -precision*.08
    +(diving?-.12:0)

  let rollAngle=bank*(.12+hyper*.12+drift*.18)*(1-m*.92)
    +rollBoost*.75*(1-m*.92)
    -slip*.18*(1-a)*(1-m*.92)

  const ots=!hb?computeOverShoulderAimFraming(a,{flying,boost:b}):null
  const finalBaseHeight=ots&&ots.blend>.001?T.MathUtils.lerp(baseHeight,ots.targetHeight,ots.blend):baseHeight
  const finalVerticalOffset=ots&&ots.blend>.001?T.MathUtils.lerp(verticalOffset,.13,ots.blend):verticalOffset
  if(ots&&ots.blend>.001){
    fov=T.MathUtils.lerp(fov,ots.targetFov,ots.blend)
    dist=T.MathUtils.lerp(dist,ots.targetDist,ots.blend)
    lateralOffset=T.MathUtils.lerp(lateralOffset,ots.targetLateral,ots.blend)
    rollAngle*=ots.rollScale
  }

  return {
    fov,
    dist,
    lateralOffset,
    baseHeight:finalBaseHeight,
    verticalOffset:finalVerticalOffset,
    rollAngle
  }
}

import * as T from 'three'

const {PI,sin,max}=Math

// Authoritative mapping from every combat skill/action to the articulated 3D hardpoint
// that opens & extends from the armor, plus which armor limb zone must be intact to fire it.
export const SKILL_HARDPOINT_MAP={
  wrist_laser:   {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.15},
  sweep:         {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.25},
  displacer:     {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.10},
  rotary:        {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.30},
  blades:        {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.10},
  rv_blade:      {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.10},
  hammer:        {hardpoint:'rightWristLaser', limb:'rightArm',  hold:1.05},

  fire:          {hardpoint:'leftWristFlame',  limb:'leftArm',   hold:1.35},
  flame:         {hardpoint:'leftWristFlame',  limb:'leftArm',   hold:1.35},
  shield:        {hardpoint:'leftWristFlame',  limb:'leftArm',   hold:1.20},
  rv_shield:     {hardpoint:'leftWristFlame',  limb:'leftArm',   hold:1.20},
  tether:        {hardpoint:'leftWristFlame',  limb:'leftArm',   hold:1.10},

  salvo:         {hardpoint:'shoulderMissiles',limb:'shoulders', hold:1.65},
  rockets:       {hardpoint:'shoulderMissiles',limb:'shoulders', hold:1.65},
  rv_missiles:   {hardpoint:'shoulderMissiles',limb:'shoulders', hold:1.65},

  turret:        {hardpoint:'shoulderGun',     limb:'shoulders', hold:1.75},
  crab:          {hardpoint:'shoulderGun',     limb:'shoulders', hold:1.55},
  shock:         {hardpoint:'shoulderGun',     limb:'shoulders', hold:1.30},
  signature:     {hardpoint:'shoulderGun',     limb:'shoulders', hold:1.65},
  fracture:      {hardpoint:'shoulderGun',     limb:'shoulders', hold:1.55},
  drones:        {hardpoint:'shoulderGun',     limb:'shoulders', hold:1.40},

  unibeam:       {hardpoint:'chestAperture',   limb:'torso',     hold:1.60},
  rv_unibeam:    {hardpoint:'chestAperture',   limb:'torso',     hold:1.60},
  rv_ult:        {hardpoint:'chestAperture',   limb:'torso',     hold:1.80}
}

export function resolveHardpointForSkill(skillId){
  return SKILL_HARDPOINT_MAP[skillId]||null
}

// Creates articulated mechanical weapon pods mounted directly onto the hero rig's
// right forearm (wrist laser rack), left forearm (wrist flamethrower), left shoulder
// (pop-up 4-missile rack), right shoulder (pop-up glowing coil energy turret), and
// chest (unibeam aperture petals).
export function createArmorHardpoints({limbs,shoulders,chest}={}){
  const gunmetal=new T.MeshStandardMaterial({color:0x232934,metalness:.86,roughness:.30})
  const darkSlate=new T.MeshStandardMaterial({color:0x171c24,metalness:.82,roughness:.38})
  const brushedSteel=new T.MeshStandardMaterial({color:0xadb8c4,metalness:.92,roughness:.22})
  const brassMat=new T.MeshStandardMaterial({color:0xb88f48,metalness:.86,roughness:.28})
  const crimsonMat=new T.MeshStandardMaterial({color:0x9e1c20,metalness:.78,roughness:.26})
  const goldMat=new T.MeshStandardMaterial({color:0xd8b25a,metalness:.90,roughness:.22})
  const cyanGlow=new T.MeshBasicMaterial({color:0x66f3ff,toneMapped:false})
  const coilGlow=new T.MeshBasicMaterial({color:0xd4f8ff,toneMapped:false})
  const flameGlow=new T.MeshBasicMaterial({color:0xff7b28,toneMapped:false})

  const leftElbow=limbs?.[0]?.elbow||null
  const rightElbow=limbs?.[1]?.elbow||null
  const leftShoulderMount=Array.isArray(shoulders)?shoulders[0]:(typeof shoulders?.add==='function'?shoulders:null)
  const rightShoulderMount=Array.isArray(shoulders)?shoulders[1]:(typeof shoulders?.add==='function'?shoulders:null)
  const shouldersIsArray=Array.isArray(shoulders)

  const coverGeo=new T.BoxGeometry(0.036,0.16,0.062)
  const railGeo=new T.CylinderGeometry(0.010,0.012,0.135,10)
  const doorGeo=new T.BoxGeometry(0.15,0.022,0.12)
  const msTubeGeo=new T.CylinderGeometry(0.013,0.013,0.12,10)
  const msTipGeo=new T.ConeGeometry(0.012,0.036,10)
  const petalGeo=new T.BoxGeometry(0.042,0.016,0.020)

  // -------------------------------------------------------------------------
  // 1. RIGHT FOREARM: WRIST LASER RACK (slides out & swings armor cover open)
  // -------------------------------------------------------------------------
  const rightLaserRoot=new T.Group()
  rightLaserRoot.name='Hardpoint: Wrist Laser Rack'
  rightLaserRoot.position.set(0.065,-0.17,0.015)
  rightLaserRoot.visible=false
  const rlCover=new T.Mesh(coverGeo,crimsonMat)
  rlCover.position.set(0.01,0,0)
  const rlPod=new T.Group()
  const rlBody=new T.Mesh(new T.BoxGeometry(0.056,0.145,0.072),darkSlate)
  const rlRailL=new T.Mesh(railGeo,gunmetal)
  rlRailL.position.set(0.018,-0.045,0.018)
  const rlRailR=new T.Mesh(railGeo,gunmetal)
  rlRailR.position.set(0.018,-0.045,-0.018)
  const rlEmitter=new T.Mesh(new T.CylinderGeometry(0.008,0.008,0.032,10),cyanGlow)
  rlEmitter.position.set(0.018,-0.115,0)
  const rlStrip=new T.Mesh(new T.BoxGeometry(0.012,0.11,0.010),cyanGlow)
  rlStrip.position.set(0.030,-0.01,0)
  rlPod.add(rlBody,rlRailL,rlRailR,rlEmitter,rlStrip)
  rightLaserRoot.add(rlCover,rlPod)
  if(rightElbow)rightElbow.add(rightLaserRoot)

  // -------------------------------------------------------------------------
  // 2. LEFT FOREARM: WRIST FLAMETHROWER (gunmetal nozzle + brass igniter tank)
  // -------------------------------------------------------------------------
  const leftFlameRoot=new T.Group()
  leftFlameRoot.name='Hardpoint: Wrist Flamethrower'
  leftFlameRoot.position.set(-0.065,-0.17,0.015)
  leftFlameRoot.visible=false
  const lfCover=new T.Mesh(coverGeo,crimsonMat)
  lfCover.position.set(-0.01,0,0)
  const lfPod=new T.Group()
  const lfTank=new T.Mesh(new T.CylinderGeometry(0.022,0.024,0.12,12),gunmetal)
  lfTank.position.set(-0.014,0.01,0.014)
  const lfBarrel=new T.Mesh(new T.CylinderGeometry(0.015,0.018,0.16,12),brushedSteel)
  lfBarrel.position.set(-0.018,-0.055,-0.010)
  const lfShroud=new T.Mesh(new T.CylinderGeometry(0.020,0.020,0.048,10),brassMat)
  lfShroud.position.set(-0.018,-0.115,-0.010)
  const lfPilotFlame=new T.Mesh(new T.ConeGeometry(0.014,0.048,8),flameGlow)
  lfPilotFlame.rotation.x=PI
  lfPilotFlame.position.set(-0.018,-0.155,-0.010)
  lfPod.add(lfTank,lfBarrel,lfShroud,lfPilotFlame)
  leftFlameRoot.add(lfCover,lfPod)
  if(leftElbow)leftElbow.add(leftFlameRoot)

  // -------------------------------------------------------------------------
  // 3. LEFT SHOULDER: POP-UP 4-MISSILE RACK (silver pod + 4 red warhead tips)
  // -------------------------------------------------------------------------
  const missileRoot=new T.Group()
  missileRoot.name='Hardpoint: Shoulder 4-Missile Rack'
  missileRoot.position.set(shouldersIsArray?0:-0.24,shouldersIsArray?0.06:0.11,shouldersIsArray?0.01:-0.01)
  missileRoot.visible=false
  const msDoor=new T.Mesh(doorGeo,crimsonMat)
  msDoor.position.set(-0.05,0.04,0)
  const msLift=new T.Group()
  const msHousing=new T.Mesh(new T.BoxGeometry(0.16,0.105,0.115),brushedSteel)
  const msTrim=new T.Mesh(new T.BoxGeometry(0.165,0.018,0.12),goldMat)
  msTrim.position.y=0.056
  msLift.add(msHousing,msTrim)
  const warheadOffsets=[[-0.045,0.024],[-0.015,0.024],[0.015,0.024],[0.045,0.024]]
  for(const [wx,wy] of warheadOffsets){
    const tube=new T.Mesh(msTubeGeo,darkSlate)
    tube.rotation.x=PI*.5
    tube.position.set(wx,wy,-0.01)
    const tip=new T.Mesh(msTipGeo,crimsonMat)
    tip.rotation.x=-PI*.5
    tip.position.set(wx,wy,-0.075)
    msLift.add(tube,tip)
  }
  const msRackLower=new T.Mesh(new T.BoxGeometry(0.14,0.03,0.09),gunmetal)
  msRackLower.position.y=-0.042
  msLift.add(msRackLower)
  missileRoot.add(msDoor,msLift)
  if(leftShoulderMount?.add)leftShoulderMount.add(missileRoot)

  // -------------------------------------------------------------------------
  // 4. RIGHT SHOULDER: POP-UP GLOWING COIL SHOULDER CANNON / TURRET
  // -------------------------------------------------------------------------
  const gunRoot=new T.Group()
  gunRoot.name='Hardpoint: Shoulder Energy Turret'
  gunRoot.position.set(shouldersIsArray?0:0.24,shouldersIsArray?0.06:0.11,shouldersIsArray?0.01:-0.01)
  gunRoot.visible=false
  const sgDoor=new T.Mesh(doorGeo,crimsonMat)
  sgDoor.position.set(0.05,0.04,0)
  const sgLift=new T.Group()
  const sgBase=new T.Mesh(new T.CylinderGeometry(0.044,0.054,0.08,12),gunmetal)
  const sgArm=new T.Mesh(new T.BoxGeometry(0.046,0.12,0.054),brushedSteel)
  sgArm.position.set(0,0.08,0)
  const sgBarrel=new T.Mesh(new T.CylinderGeometry(0.022,0.026,0.22,12),darkSlate)
  sgBarrel.rotation.x=PI*.5
  sgBarrel.position.set(0,0.14,-0.06)
  const sgCoil=new T.Mesh(new T.CylinderGeometry(0.028,0.028,0.12,12),coilGlow)
  sgCoil.rotation.x=PI*.5
  sgCoil.position.set(0,0.14,-0.08)
  const sgMuzzle=new T.Mesh(new T.TorusGeometry(0.024,0.006,8,16),cyanGlow)
  sgMuzzle.position.set(0,0.14,-0.175)
  sgLift.add(sgBase,sgArm,sgBarrel,sgCoil,sgMuzzle)
  gunRoot.add(sgDoor,sgLift)
  if(rightShoulderMount?.add)rightShoulderMount.add(gunRoot)

  // -------------------------------------------------------------------------
  // 5. CHEST: UNIBEAM APERTURE PETALS (bloom outward around Arc Reactor)
  // -------------------------------------------------------------------------
  const chestRoot=new T.Group()
  chestRoot.name='Hardpoint: Chest Unibeam Aperture'
  // Chest joint in hero.js already sits on the front sternum surface (z = -0.204)
  chestRoot.position.set(0,0,-0.015)
  chestRoot.visible=false
  const chestPetals=[]
  for(let i=0;i<6;i++){
    const ang=(i/6)*PI*2
    const petal=new T.Mesh(petalGeo,goldMat)
    petal.userData.ang=ang
    chestRoot.add(petal)
    chestPetals.push(petal)
  }
  const chestRing=new T.Mesh(new T.TorusGeometry(0.072,0.008,8,20),cyanGlow)
  chestRoot.add(chestRing)
  if(chest)chest.add(chestRoot)

  // Smooth spring-damped deployment state [0..1] + hold timers per hardpoint
  const keys=['rightWristLaser','leftWristFlame','shoulderMissiles','shoulderGun','chestAperture']
  const deploy={rightWristLaser:0,leftWristFlame:0,shoulderMissiles:0,shoulderGun:0,chestAperture:0}
  const hold={rightWristLaser:0,leftWristFlame:0,shoulderMissiles:0,shoulderGun:0,chestAperture:0}
  let time=0

  function reset(){
    for(const k of keys){deploy[k]=0;hold[k]=0}
    rightLaserRoot.visible=false
    leftFlameRoot.visible=false
    missileRoot.visible=false
    gunRoot.visible=false
    chestRoot.visible=false
  }

  function trigger(skillOrHardpoint,duration){
    const mapped=resolveHardpointForSkill(skillOrHardpoint)
    const hp=mapped?mapped.hardpoint:skillOrHardpoint
    if(!(hp in hold))return false
    const sec=duration??mapped?.hold??1.2
    hold[hp]=max(hold[hp],sec)
    return true
  }

  function update(dt=0.016,opts={}){
    const safeDt=Math.min(max(dt,0),0.05)
    time+=safeDt
    const action=opts.action||''

    // Automatically keep matching hardpoint extended while continuous skills run
    if(action==='lasers'||action==='sweep'||action==='displacer'||action==='rotary'||action==='blades'||action==='nanoblade')hold.rightWristLaser=max(hold.rightWristLaser,0.35)
    if(action==='flame'||action==='fire'||action==='shield'||action==='tether')hold.leftWristFlame=max(hold.leftWristFlame,0.35)
    if(action==='salvo'||action==='rockets')hold.shoulderMissiles=max(hold.shoulderMissiles,0.45)
    if(action==='turret'||action==='crab'||action==='shock'||action==='fracture')hold.shoulderGun=max(hold.shoulderGun,0.45)
    if(action==='beam'||action==='unibeam'||action==='core'||action==='chest')hold.chestAperture=max(hold.chestAperture,0.40)

    for(const k of keys){
      if(hold[k]>0)hold[k]=max(0,hold[k]-safeDt)
      const target=hold[k]>0?1:0
      const lambda=target>deploy[k]?16:7.5
      deploy[k]=T.MathUtils.damp(deploy[k],target,lambda,safeDt)
      if(deploy[k]<0.005&&target===0)deploy[k]=0
    }

    // 1. Right Wrist Laser Rack
    const dRL=deploy.rightWristLaser
    rightLaserRoot.visible=!opts.hideRightLaser&&dRL>0.015
    if(rightLaserRoot.visible){
      rlCover.rotation.y=-dRL*1.35
      rlPod.position.set(dRL*0.048,-dRL*0.022,dRL*0.010)
      rlEmitter.scale.setScalar(0.85+dRL*0.45+sin(time*38)*0.12)
    }

    // 2. Left Wrist Flamethrower
    const dLF=deploy.leftWristFlame
    leftFlameRoot.visible=dLF>0.015
    if(leftFlameRoot.visible){
      lfCover.rotation.y=dLF*1.35
      lfPod.position.set(-dLF*0.048,-dLF*0.028,dLF*0.010)
      lfPilotFlame.visible=dLF>0.55
      lfPilotFlame.scale.set(1,0.75+sin(time*46)*0.32,1)
    }

    // 3. Shoulder 4-Missile Rack
    const dMS=deploy.shoulderMissiles
    missileRoot.visible=dMS>0.015
    if(missileRoot.visible){
      msDoor.rotation.z=dMS*1.45
      msLift.position.y=-0.06+dMS*0.088
      msLift.rotation.x=-0.12+dMS*0.14
    }

    // 4. Shoulder Glowing Coil Energy Turret
    const dSG=deploy.shoulderGun
    gunRoot.visible=dSG>0.015
    if(gunRoot.visible){
      sgDoor.rotation.z=-dSG*1.45
      sgLift.position.y=-0.075+dSG*0.095
      sgLift.rotation.y=sin(time*4.5)*0.22*dSG
      const glowPulse=0.85+0.35*sin(time*28)
      coilGlow.color.setRGB(0.8*glowPulse,0.96*glowPulse,1.0*glowPulse)
    }

    // 5. Chest Aperture
    const dCH=deploy.chestAperture
    chestRoot.visible=dCH>0.015
    if(chestRoot.visible){
      const r=0.048+dCH*0.036
      for(const p of chestPetals){
        const a=p.userData.ang+dCH*0.35
        p.position.set(Math.cos(a)*r,Math.sin(a)*r,-dCH*0.018)
        p.rotation.z=a+PI*.5
      }
      chestRing.scale.setScalar(0.75+dCH*0.55)
    }
  }

  return {
    trigger,
    update,
    reset,
    get state(){return {...deploy}}
  }
}

import * as T from 'three'
import {beamFactory,coreFlux,wakes} from './fx32.js'
import {resolveCrosshairBarrageTarget,findSegmentHostileHit} from './rivals.js'
import {createObjectPool} from './engine-opt.js'
import {
  MODEL51_SKIN_STORAGE_KEY,
  MODEL51_SKINS,
  MODEL51_MODES,
  MODEL51_MODE_ORDER,
  MODEL51_BLOCKED_KEYS,
  MODEL51_MODE_SKIN,
  getModel51Skin,
  cycleModel51Skin,
  readModel51Skin,
  saveModel51Skin,
  getModel51SkinForMode,
  getModel51Mode,
  nextModel51Mode
} from './model51-data.js'

export {
  MODEL51_SKIN_STORAGE_KEY,
  MODEL51_SKINS,
  MODEL51_MODES,
  MODEL51_MODE_ORDER,
  MODEL51_BLOCKED_KEYS,
  MODEL51_MODE_SKIN,
  getModel51Skin,
  cycleModel51Skin,
  readModel51Skin,
  saveModel51Skin,
  getModel51SkinForMode,
  getModel51Mode,
  nextModel51Mode
}

const V=T.Vector3,clamp=T.MathUtils.clamp

function makeChronoviumMaterial(hex,coreMix=.58){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,
    uniforms:{ink:{value:new T.Color(hex)},clock:{value:0},coreMix:{value:coreMix}},
    vertexShader:`
      varying vec3 vNorm,vView,vLocal;
      void main(){
        vLocal=position;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNorm=normalize(normalMatrix*normal);
        vView=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vNorm,vView,vLocal;
      uniform vec3 ink;
      uniform float clock,coreMix;
      void main(){
        float ndv=abs(dot(normalize(vNorm),normalize(vView)));
        float core=pow(ndv,2.1);
        float corona=pow(ndv,.68);
        float shimmer=.84+.16*sin(vLocal.x*18.+vLocal.y*15.-clock*30.);
        vec3 col=mix(ink,vec3(1.),clamp(core*coreMix+.28,0.,1.))*shimmer;
        float alpha=clamp((core*.96+corona*.5)*shimmer,0.,1.);
        gl_FragColor=vec4(col,alpha);
      }`
  })
}

export function createModel51System({
  scene,hero,trace,fx,sound,notify,voice,missiles,
  damageArea,damageBuilding,getHostiles,pullHostiles,onShake,onHeal,onCloakChange,onModeChange
}){
  let mode='assault'
  let energy=100,idleTime=0
  let shotCD=0,pulsePose=0
  let overdriveTime=0,overdriveCD=0,overdrivePose=0,bonusHp=0
  let dronesTime=0,dronesCD=0,droneShot=0,dronesPose=0
  let missileTime=0,missileCD=0,missileShot=0,missileLeft=0,missilePose=0
  let ultCharge=100,ultWindup=0
  let beamTick=0,beamActive=false,beamPulse=0
  let vortexTick=0,empCD=0
  let cloakTime=0,cloakPose=0,ambushReady=false
  let clock=0,wakeSlot=0

  const radiance=beamFactory(scene)
  const hexBeamMesh=radiance.make('Model 51 Hex Beam')
  const chestFlux=coreFlux(scene)
  const pulseWakes=wakes(scene,10,false)

  // Mode-adaptive projectile & Katana wave meshes
  const bolts=[]
  const boltGeo=new T.OctahedronGeometry(.22,1)
  const railGeo=new T.CylinderGeometry(.065,.065,1.65,6)
  railGeo.rotateX(Math.PI/2)

  // Crescent blade projectile geometry for Samurai Katana Waves
  const waveShape=new T.Shape()
  waveShape.moveTo(-.68,-.08)
  waveShape.quadraticCurveTo(0,.34,.68,-.08)
  waveShape.quadraticCurveTo(0,.14,-.68,-.08)
  const waveGeo=new T.ExtrudeGeometry(waveShape,{depth:.045,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.012,bevelThickness:.01})
  waveGeo.rotateX(Math.PI/2)

  const matAssault=makeChronoviumMaterial(0x5cf2ff,.64)
  const matSamurai=makeChronoviumMaterial(0xffd166,.68)
  const matStealth=makeChronoviumMaterial(0xa68cff,.72)
  const matOverdrive=makeChronoviumMaterial(0x64ffea,.82)

  // Zero-GC Projectile Object Pool (avoids per-shot Mesh allocations & scene add/remove spikes)
  const boltPoolGroup=new T.Group()
  boltPoolGroup.name='Model 51 Pooled Projectiles'
  scene.add(boltPoolGroup)
  const boltPool=createObjectPool(()=>{
    const m=new T.Mesh(boltGeo,matAssault)
    m.visible=false
    boltPoolGroup.add(m)
    return {mesh:m,pos:new V(),vel:new V(),kind:'tri',lane:0,life:0,radius:2,dmg:0,colorHex:0x5cf2ff}
  },{
    initialSize:24,
    maxSize:96,
    reset:item=>{item.mesh.visible=false;item.mesh.rotation.set(0,0,0)}
  })

  // Zero-Point Vortex spinning ring around pilot
  const vortexGroup=new T.Group()
  vortexGroup.name='Model 51 Zero Vortex'
  vortexGroup.visible=false
  const vortexBladeGeo=new T.BoxGeometry(1.15,.05,.24)
  const vortexRing=new T.Mesh(new T.TorusGeometry(3.2,.05,8,36),matSamurai)
  vortexRing.rotation.x=Math.PI/2
  vortexGroup.add(vortexRing)
  for(let i=0;i<6;i++){
    const a=(i/6)*Math.PI*2
    const b=new T.Mesh(vortexBladeGeo,matSamurai)
    b.position.set(Math.cos(a)*2.75,0,Math.sin(a)*2.75)
    b.rotation.y=-a+.42
    vortexGroup.add(b)
  }
  scene.add(vortexGroup)

  // Orbiting Hex-Drones (4 sculpted octahedral Chronovium satellites)
  const droneGroup=new T.Group()
  droneGroup.name='Model 51 Hex Drones'
  droneGroup.visible=false
  const droneMeshes=[]
  const droneBodyGeo=new T.OctahedronGeometry(.19,0)
  const droneHaloGeo=new T.TorusGeometry(.27,.025,6,18)
  const droneBodyMat=new T.MeshStandardMaterial({color:0x1b222e,metalness:.85,roughness:.2,emissive:0x1780a8,emissiveIntensity:.75})
  for(let i=0;i<4;i++){
    const d=new T.Group()
    const body=new T.Mesh(droneBodyGeo,droneBodyMat)
    const halo=new T.Mesh(droneHaloGeo,matAssault)
    halo.rotation.x=Math.PI/2
    d.add(body,halo)
    droneGroup.add(d)
    droneMeshes.push(d)
  }
  scene.add(droneGroup)

  // Prime Singularity Ultimate orbs (pooled to avoid runtime Mesh/Group churn)
  const singularities=[]
  const singCoreGeo=new T.SphereGeometry(.76,22,16)
  const singShellGeo=new T.SphereGeometry(1.36,22,16)
  const singRingGeo=new T.TorusGeometry(1.65,.065,10,36)
  const singCoreMat=makeChronoviumMaterial(0xe6ffff,.9)
  const singShellMat=makeChronoviumMaterial(0x7c5cff,.48)
  const singPool=createObjectPool(()=>{
    const g=new T.Group()
    const core=new T.Mesh(singCoreGeo,singCoreMat)
    const shell=new T.Mesh(singShellGeo,singShellMat)
    const ringA=new T.Mesh(singRingGeo,singShellMat)
    const ringB=new T.Mesh(singRingGeo,singCoreMat)
    ringB.rotation.x=Math.PI/2
    g.add(core,shell,ringA,ringB)
    g.visible=false
    scene.add(g)
    return {mesh:g,ringA,ringB,lane:8,pos:new V(),origin:new V(),vel:new V(),life:0,pullTick:0}
  },{
    initialSize:2,
    maxSize:4,
    reset:item=>{item.mesh.visible=false;item.ringA.rotation.set(0,0,0);item.ringB.rotation.set(Math.PI/2,0,0)}
  })

  const chargeOrb=new T.Mesh(new T.SphereGeometry(.56,20,14),singCoreMat)
  chargeOrb.name='Model 51 Singularity Charge'
  chargeOrb.visible=false
  scene.add(chargeOrb)

  const warmRoot=new T.Group()
  warmRoot.name='Model 51 Shader Warmup'
  warmRoot.visible=false
  warmRoot.add(
    new T.Mesh(boltGeo,matAssault),
    new T.Mesh(waveGeo,matSamurai),
    new T.Mesh(railGeo,matStealth),
    new T.Mesh(boltGeo,matOverdrive),
    new T.Mesh(singCoreGeo,singCoreMat),
    new T.Mesh(singShellGeo,singShellMat)
  )
  scene.add(warmRoot)

  const chestPos=new V(),palmA=new V(),palmB=new V(),aimPoint=new V(),dir=new V(),rightVec=new V(),upVec=new V(),stepVec=new V(),wakeHalf=new V(),tmpV=new V(),tmpV2=new V(),tmpDir=new V(),worldUp=new V(0,1,0)

  function getChestOrigin(pos,heading){
    if(hero?.chest){
      hero.chest.getWorldPosition(chestPos)
      chestPos.addScaledVector(heading,.24)
      return chestPos
    }
    if(hero?.spine){
      hero.spine.getWorldPosition(chestPos)
      chestPos.y+=.34
      chestPos.addScaledVector(heading,.24)
      return chestPos
    }
    return chestPos.copy(pos).setY(pos.y+1.34).addScaledVector(heading,.24)
  }

  function clearProjectiles(){
    while(bolts.length)boltPool.release(bolts.pop())
    while(singularities.length)singPool.release(singularities.pop())
    hexBeamMesh.visible=false
    chestFlux.mesh.visible=false
    chargeOrb.visible=false
    vortexGroup.visible=false
    droneGroup.visible=false
    pulseWakes.clear()
  }

  function reset(){
    mode='assault'
    energy=100;idleTime=0
    shotCD=0;pulsePose=0
    overdriveTime=0;overdriveCD=0;overdrivePose=0;bonusHp=0
    dronesTime=0;dronesCD=0;droneShot=0;dronesPose=0
    missileTime=0;missileCD=0;missileShot=0;missileLeft=0;missilePose=0
    ultCharge=100;ultWindup=0
    beamTick=0;beamActive=false;beamPulse=0
    vortexTick=0;empCD=0
    cloakTime=0;cloakPose=0;ambushReady=false
    onCloakChange?.(false)
    onModeChange?.(mode,getModel51SkinForMode(mode))
    clearProjectiles()
  }

  function addUltCharge(amount){
    if(ultWindup>0)return
    ultCharge=clamp(ultCharge+amount,0,100)
  }

  function onKill(count=1){
    if(count<=0)return
    addUltCharge(14*count)
    if(overdriveTime>0){
      overdriveTime=Math.min(14,overdriveTime+2.5*count)
      notify?.(`Armor Overdrive   /   +${(2.5*count).toFixed(1)}s KO extension`,.9)
    }
  }

  function absorbDamage(amount){
    if(cloakTime>0&&Math.random()<.5){
      notify?.('Stealth Phase   /   Attack Evaded',.6)
      return 0
    }
    if(bonusHp<=0||amount<=0)return amount
    const soaked=Math.min(bonusHp,amount)
    bonusHp-=soaked
    return amount-soaked
  }

  function cycleMode(dir=1){
    mode=nextModel51Mode(mode,dir)
    const spec=getModel51Mode(mode)
    beamPulse=0
    hexBeamMesh.visible=false
    vortexGroup.visible=false
    if(mode==='stealth'){
      cloakTime=Math.max(cloakTime,2.0)
      ambushReady=true
      onCloakChange?.(true)
    }else if(cloakTime>0){
      cloakTime=0;ambushReady=false;onCloakChange?.(false)
    }
    if(hero?.spine){
      hero.spine.getWorldPosition(chestPos)
      fx?.flash?.(chestPos,spec.hex,1.6,.12)
      fx?.wave?.(chestPos,3.6)
    }
    sound?.model51?.('morph',mode)
    onModeChange?.(mode,getModel51SkinForMode(mode))
    notify?.(`MODEL 51   /   ${spec.label} MODE · ${spec.desc}`,1.45)
    return mode
  }

  function setMode(targetMode){
    if(!MODEL51_MODES[targetMode]||targetMode===mode)return mode
    mode=targetMode
    const spec=getModel51Mode(mode)
    beamPulse=0
    hexBeamMesh.visible=false
    vortexGroup.visible=false
    if(mode==='stealth'){cloakTime=Math.max(cloakTime,2.0);ambushReady=true;onCloakChange?.(true)}
    else{cloakTime=0;ambushReady=false;onCloakChange?.(false)}
    sound?.model51?.('morph',mode)
    onModeChange?.(mode,getModel51SkinForMode(mode))
    notify?.(`MODEL 51   /   ${spec.label} MODE`,1.2)
    return mode
  }

  function triggerOverdrive(){
    if(overdriveTime>0)return false
    if(overdriveCD>0){
      notify?.(`Armor Overdrive   /   ${overdriveCD.toFixed(1)}s`,.8)
      return false
    }
    overdriveTime=10
    overdriveCD=20
    bonusHp=60
    energy=100
    sound?.model51?.('overdrive',mode)
    onShake?.(.20,.46)
    voice?.('Armor Overdrive engaged. Model-Prime Chronovium cores supercharged.')
    notify?.('ARMOR OVERDRIVE   /   +60 Bonus Shield · Infinite Core · +35% Output',1.65)
    return true
  }

  function triggerDrones(){
    if(dronesTime>0)return false
    if(dronesCD>0){
      notify?.(`Hex-Drones   /   ${dronesCD.toFixed(1)}s`,.8)
      return false
    }
    dronesTime=10
    dronesCD=14
    droneShot=0
    sound?.model51?.('drones',mode)
    notify?.('HEX-DRONES DEPLOYED   /   Autonomous Orbital Escort & Nanorepair',1.35)
    return true
  }

  function triggerMissiles(){
    if(missileCD>0){
      notify?.(`Hex-Swarm   /   ${missileCD.toFixed(1)}s`,.8)
      return false
    }
    missileCD=6.5
    missileTime=.65
    missileLeft=8
    missileShot=0
    sound?.click?.()
    notify?.(overdriveTime>0?'Overdrive Hex-Swarm Barrage!':'Hex-Swarm Micro-Missiles!',1.0)
    return true
  }

  function triggerBeamPulse(duration=1.4){
    if(ultWindup>0)return false
    if(overdriveTime<=0&&energy<8){
      notify?.('Chronovium Core   /   Recharging...',.75)
      return false
    }
    beamPulse=Math.max(beamPulse,duration)
    beamTick=0
    sound?.prime?.(0)
    return true
  }

  function triggerUltimate(){
    if(ultWindup>0)return false
    if(ultCharge<100){
      notify?.(`Prime Singularity   /   ${Math.floor(ultCharge)}% charged`,.9)
      return false
    }
    ultCharge=0
    ultWindup=.62
    beamPulse=0
    sound?.model51?.('singularity_charge',mode)
    onShake?.(.24,.55)
    voice?.('Prime Singularity!',true)
    notify?.('PRIME SINGULARITY   /   GRAVITY IMPLOSION CHARGING!',1.65)
    return true
  }

  function spawnBolt({origin,directionVec,kind,speed,radius,dmg,colorHex,life=1.8,scale=1,mat=matAssault,geo=boltGeo}){
    const slot=boltPool.acquire()
    const mesh=slot.mesh
    if(mesh.geometry!==geo)mesh.geometry=geo
    if(mesh.material!==mat)mesh.material=mat
    mesh.scale.setScalar(scale)
    mesh.position.copy(origin)
    mesh.rotation.set(0,0,0)
    if(kind==='rail'||kind==='wave'){
      tmpV.copy(origin).add(directionVec)
      mesh.lookAt(tmpV)
    }
    mesh.visible=true
    slot.kind=kind
    slot.lane=wakeSlot++%8
    slot.pos.copy(origin)
    slot.vel.copy(directionVec).multiplyScalar(speed)
    slot.life=life
    slot.radius=radius
    slot.dmg=dmg
    slot.colorHex=colorHex
    bolts.push(slot)
  }

  function firePrimary(pos,eyePos,heading,fireRateMult=1,camPos=null,camDir=null,powerMode='balanced',rightOnly=false){
    if(shotCD>0||ultWindup>0)return false
    if(mode==='assault'&&powerMode!=='weapons')return false
    const od=overdriveTime>0
    const cost=mode==='samurai'?6:mode==='stealth'?5:5
    if(!od&&energy<cost){
      notify?.('Chronovium Core   /   Recharging...',.7)
      return false
    }
    const rate=Math.max(.55,Math.min(2,fireRateMult||1))
    idleTime=0
    if(!od)energy=Math.max(0,energy-cost)

    const aimOrig=camPos||eyePos
    const aimDir=tmpDir.copy(camDir||heading).normalize()
    const hit=trace(aimOrig,aimDir,360,0,true)
    if(hit)aimPoint.copy(hit.point)
    else aimPoint.copy(aimOrig).addScaledVector(aimDir,360)

    if(hero?.palms?.length>=2){
      hero.palms[0].getWorldPosition(palmA)
      hero.palms[1].getWorldPosition(palmB)
    }else{
      palmA.copy(eyePos);palmB.copy(eyePos)
    }
    rightVec.crossVectors(worldUp,aimDir)
    if(rightVec.lengthSq()<1e-6)rightVec.set(1,0,0)
    else rightVec.normalize()
    upVec.crossVectors(rightVec,aimDir).normalize()

    const cloakCrit=ambushReady?2.0:1
    if(ambushReady&&mode!=='stealth'){ambushReady=false}
    if(ambushReady&&mode==='stealth'){
      ambushReady=false;cloakTime=Math.min(cloakTime,.15)
      notify?.('STEALTH AMBUSH CRIT   /   2.0× RAIL STRIKE!',1.0)
    }

    if(mode==='assault'){
      shotCD=.34/rate
      pulsePose=.9
      const count=od?5:3
      const spread=.026
      const mat=od?matOverdrive:matAssault
      for(let i=0;i<count;i++){
        const off=(i-(count-1)*.5)*spread
        const p=rightOnly?palmB:(i%2===0?palmA:palmB)
        dir.subVectors(aimPoint,p).normalize().addScaledVector(rightVec,off).normalize()
        spawnBolt({
          origin:p,directionVec:dir,kind:'tri',speed:78,radius:3.2,
          dmg:38*(od?1.35:1)*cloakCrit,colorHex:od?0x64ffea:0x5cf2ff,life:1.7,scale:od?1.15:.95,mat,geo:boltGeo
        })
      }
      if(!rightOnly)fx?.flash?.(palmA,od?0x64ffea:0x5cf2ff,1.25,.075)
      fx?.flash?.(palmB,od?0x64ffea:0x5cf2ff,1.25,.075)
      sound?.model51?.('shot_assault',mode)
      onShake?.(.065,.12)
      return true
    }

    if(mode==='samurai'){
      shotCD=.38/rate
      pulsePose=1
      const mat=od?matOverdrive:matSamurai
      const emitters=rightOnly?[[1,palmB]]:[[0,palmA],[1,palmB]]
      for(const [idx,p] of emitters){
        dir.subVectors(aimPoint,p).normalize()
        const sideSign=idx===0?-1:1
        spawnBolt({
          origin:p,directionVec:dir,kind:'wave',speed:72,radius:4.4,
          dmg:(rightOnly?88:58)*(od?1.35:1)*cloakCrit,colorHex:od?0x64ffea:0xffd166,life:1.35,scale:od?1.45:1.18,mat,geo:waveGeo
        })
        fx?.flash?.(p,0xffd166,1.3,.08)
        bolts[bolts.length-1].mesh.rotateZ(sideSign*.38)
      }
      // Close slash shock in front
      tmpV.copy(eyePos).addScaledVector(aimDir,2.8)
      damageArea(tmpV,4.2,42*(od?1.35:1)*cloakCrit,aimDir,'sweep',false)
      sound?.model51?.('shot_samurai',mode)
      onShake?.(.085,.16)
      return true
    }

    // Stealth mode: Rail-Dart Precision
    shotCD=.26/rate
    pulsePose=.82
    const p=rightOnly?palmB:(wakeSlot%2===0?palmA:palmB)
    dir.subVectors(aimPoint,p).normalize()
    spawnBolt({
      origin:p,directionVec:dir,kind:'rail',speed:128,radius:2.8,
      dmg:96*(od?1.35:1)*cloakCrit,colorHex:0xa68cff,life:1.9,scale:od?1.25:1,mat:od?matOverdrive:matStealth,geo:railGeo
    })
    fx?.flash?.(p,0xa68cff,1.4,.07)
    sound?.model51?.('shot_stealth',mode)
    onShake?.(.07,.13)
    return true
  }

  function launchSingularity(pos,eyePos,heading,camPos=null,camDir=null){
    const slot=singPool.acquire()
    const g=slot.mesh
    const aimOrig=camPos||eyePos
    const aimDir=camDir||heading
    slot.pos.copy(getChestOrigin(pos,aimDir)).addScaledVector(aimDir,.75)
    slot.origin.copy(slot.pos)
    g.position.copy(slot.pos)
    g.visible=true
    const hit=trace(aimOrig,aimDir,420,0,true)
    if(hit)aimPoint.copy(hit.point)
    else aimPoint.copy(aimOrig).addScaledVector(aimDir,420)
    dir.subVectors(aimPoint,slot.pos).normalize()
    slot.lane=8+(wakeSlot++%2)
    slot.vel.copy(dir).multiplyScalar(58)
    slot.life=4.0
    slot.pullTick=0
    singularities.push(slot)
    fx?.wave?.(slot.pos,9.2)
    fx?.flash?.(slot.pos,0x9f7aff,3.6,.2)
    sound?.model51?.('singularity_blast',mode)
    onShake?.(.38,.88)
  }

  function update({
    dt,active,pos,vel,eyePos,camPos,camDir,heading,lateral,
    lmb,rmb,rightOnly=false,secondaryKey,fireRateMult=1,powerMode='balanced'
  }){
    if(!active){
      if(beamActive||beamPulse>0||ultWindup>0||missileLeft>0||dronesTime>0||overdriveTime>0||bonusHp>0||shotCD>0||cloakTime>0||ambushReady||
         hexBeamMesh.visible||chestFlux.mesh.visible||chargeOrb.visible||vortexGroup.visible||droneGroup.visible||bolts.length||singularities.length){
        beamActive=false;beamPulse=0;ultWindup=0;missileLeft=0;missileTime=0;dronesTime=0;overdriveTime=0;bonusHp=0;shotCD=0;pulsePose=0;overdrivePose=0;dronesPose=0;missilePose=0
        if(cloakTime>0||ambushReady){cloakTime=0;cloakPose=0;ambushReady=false;onCloakChange?.(false)}
        clearProjectiles()
      }
      return
    }

    const aimOrig=camPos||eyePos
    const aimDir=tmpDir.copy(camDir||heading).normalize()
    clock+=dt
    matAssault.uniforms.clock.value=clock
    matSamurai.uniforms.clock.value=clock
    matStealth.uniforms.clock.value=clock
    matOverdrive.uniforms.clock.value=clock
    singCoreMat.uniforms.clock.value=clock
    singShellMat.uniforms.clock.value=clock

    overdriveCD=Math.max(0,overdriveCD-dt)
    dronesCD=Math.max(0,dronesCD-dt)
    missileCD=Math.max(0,missileCD-dt)
    empCD=Math.max(0,empCD-dt)
    shotCD=Math.max(0,shotCD-dt)
    pulsePose=Math.max(0,pulsePose-dt*4.5)
    beamPulse=Math.max(0,beamPulse-dt)

    const wasCloak=cloakTime>0
    if(cloakTime>0){
      cloakTime=Math.max(0,cloakTime-dt)
      if(wasCloak&&cloakTime===0){ambushReady=false;onCloakChange?.(false)}
    }
    cloakPose+=(+(cloakTime>0?1:0)-cloakPose)*(1-Math.exp(-dt*(cloakTime>0?7:10)))

    if(overdriveTime>0){
      overdriveTime=Math.max(0,overdriveTime-dt)
      energy=100
      if(overdriveTime===0)bonusHp=0
    }else if(!lmb&&!rmb&&!secondaryKey&&beamPulse<=0){
      idleTime+=dt
      energy=Math.min(100,energy+(idleTime>.6?42:20)*dt)
    }

    const od=overdriveTime>0
    overdrivePose+=(+(od?1:0)-overdrivePose)*(1-Math.exp(-dt*(od?12:6)))
    missileTime=Math.max(0,missileTime-dt)
    missilePose+=(+(missileTime>0?1:0)-missilePose)*(1-Math.exp(-dt*14))
    dronesTime=Math.max(0,dronesTime-dt)
    dronesPose+=(+(dronesTime>0?1:0)-dronesPose)*(1-Math.exp(-dt*8))
    addUltCharge(dt*2.4)

    // Orbiting Hex-Drones
    const liveFoes=getHostiles?.()||[]
    if(dronesTime>0){
      droneGroup.visible=true
      droneGroup.position.copy(pos)
      for(let i=0;i<droneMeshes.length;i++){
        const a=clock*2.8+i*(Math.PI/2)
        const d=droneMeshes[i]
        d.position.set(Math.cos(a)*1.35,1.55+.22*Math.sin(clock*3.6+i),Math.sin(a)*1.35)
        d.rotation.y=-a
        d.rotation.x=Math.sin(clock*4+i)*.22
      }
      onHeal?.(3.2*dt)
      droneShot-=dt
      if(droneShot<=0&&liveFoes.length){
        droneShot=.34
        let bestFound=false,bestD=44*44
        for(const f of liveFoes){
          const raw=f?.pos;if(!raw)continue
          const tx=Array.isArray(raw)?raw[0]:raw.x,ty=(Array.isArray(raw)?raw[1]:raw.y)+1.1,tz=Array.isArray(raw)?raw[2]:raw.z
          const distSq=(tx-pos.x)**2+(ty-pos.y)**2+(tz-pos.z)**2
          if(distSq<bestD){bestD=distSq;bestFound=true;tmpV2.set(tx,ty,tz)}
        }
        if(bestFound){
          const src=droneMeshes[Math.floor(clock*3)%droneMeshes.length].getWorldPosition(tmpV)
          dir.subVectors(tmpV2,src).normalize()
          fx?.shot?.(src,tmpV2,false)
          fx?.flash?.(tmpV2,od?0x64ffea:0x5cf2ff,.8,.05)
          damageArea(tmpV2,2.2,16*(od?1.35:1),dir,'pulse',false)
          sound?.combat?.('hit')
        }
      }
    }else{
      droneGroup.visible=false
    }

    // Prime Singularity windup
    if(ultWindup>0){
      ultWindup=Math.max(0,ultWindup-dt)
      vel.multiplyScalar(Math.exp(-dt*7))
      const cOrigin=getChestOrigin(pos,aimDir)
      const progress=1-ultWindup/.62
      chargeOrb.visible=true
      chargeOrb.position.copy(cOrigin).addScaledVector(aimDir,.65)
      chargeOrb.scale.setScalar(.36+progress*1.05)
      chestFlux.show(cOrigin,aimDir,0x9e7bff,.8+progress*.65,clock,-1,10,fx?.detail??1)
      if(ultWindup===0){
        chargeOrb.visible=false
        chestFlux.mesh.visible=false
        launchSingularity(pos,eyePos,heading,aimOrig,aimDir)
      }
    }else{
      chargeOrb.visible=false
    }

    // Hex-Swarm Micro-Missiles (grounded OR airborne!)
    if(missileLeft>0){
      missileShot-=dt
      if(missileShot<=0){
        missileShot=.058
        missileLeft--
        const side=missileLeft%2===0?1:-1
        tmpV.copy(getChestOrigin(pos,aimDir)).addScaledVector(lateral,side*.32)
        tmpV.y+=.24
        const targetPt=resolveCrosshairBarrageTarget({
          origin:tmpV,camPos:aimOrig,camDir:aimDir,lateral,foes:liveFoes,trace,slot:missileLeft
        })
        missiles?.launch?.(tmpV,targetPt,od?.82:.62)
        fx?.flash?.(tmpV,od?0x64ffea:0x5cf2ff,.9,.06)
        sound?.combat?.('salvo',side)
      }
    }

    // Secondary combat action per morph mode (RMB / Digit1 / beamPulse)
    const wantSecondary=(rmb||secondaryKey||beamPulse>0)&&ultWindup<=0&&(od||energy>4)
    beamActive=false
    if(wantSecondary&&mode==='assault'){
      beamActive=true
      idleTime=0
      if(!od)energy=Math.max(0,energy-11*dt)
      if(energy<=0){beamPulse=0}
      vel.x*=Math.exp(-dt*1.6);vel.z*=Math.exp(-dt*1.6)
      const origin=getChestOrigin(pos,aimDir)
      const aimHit=trace(aimOrig,aimDir,120,0,true)
      if(aimHit?.point)aimPoint.copy(aimHit.point)
      else aimPoint.copy(aimOrig).addScaledVector(aimDir,120)
      dir.subVectors(aimPoint,origin).normalize()
      const maxRange=25
      const hit=trace(origin,dir,maxRange,.16,true)
      const len=hit&&Number.isFinite(hit.distance)?Math.max(.6,hit.distance):hit?.point?Math.max(.6,origin.distanceTo(hit.point)):maxRange
      if(hit?.point)tmpV.copy(hit.point)
      else tmpV.copy(origin).addScaledVector(dir,len)
      const beamHex=od?0x64ffea:0x5cf2ff
      const u=hexBeamMesh.material.uniforms
      u.ink.value.setHex(beamHex)
      u.drive.value.set(od?3.5:2.8,od?1.4:1.15,.08)
      u.detail.value=fx?.detail??1
      const radius=(od?.46:.34)*(1+.06*Math.sin(clock*34))
      radiance.draw(hexBeamMesh,origin,tmpV,radius,clock,1,-1)
      chestFlux.show(origin,dir,beamHex,od?1.1:.85,clock,.28,len,fx?.detail??1)
      fx?.pressure?.(origin,tmpV,beamHex,od?.36:.26,od?.95:.74,0,clock*1.2,2,od?1.5:1.1)

      beamTick-=dt
      if(beamTick<=0){
        beamTick=.075
        const dps=od?215:155
        const dealt=damageArea(tmpV,od?3.2:2.4,dps*.075,dir,'beam',false)
        tmpV2.copy(origin).addScaledVector(dir,len*.55)
        const dealtMid=damageArea(tmpV2,od?2.4:1.8,dps*.055,dir,'beam',false)
        if(dealt+dealtMid>0)addUltCharge(1.8)
        if(hit){
          if(!hit.enemy)damageBuilding?.(tmpV,od?6.4:4.8,dir,hit)
          fx?.hit?.(tmpV,hit.normal??worldUp,od?.48:.34,true)
          fx?.flash?.(tmpV,beamHex,od?1.5:1.1,.06)
        }
      }
      vortexGroup.visible=false
    }else if(wantSecondary&&mode==='samurai'){
      beamActive=true
      hexBeamMesh.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      idleTime=0
      if(!od)energy=Math.max(0,energy-12*dt)
      vortexGroup.visible=true
      vortexGroup.position.copy(pos).setY(pos.y+1.05)
      vortexGroup.rotation.y+=dt*14
      vortexTick-=dt
      if(vortexTick<=0){
        vortexTick=.13
        const dmg=(od?46:32)
        const dealt=damageArea(vortexGroup.position,6.8,dmg,aimDir,'sweep',false)
        if(dealt>0)addUltCharge(2.4)
        fx?.wave?.(vortexGroup.position,6.4)
        fx?.flash?.(vortexGroup.position,0xffd166,1.6,.07)
        sound?.model51?.('vortex',mode)
      }
    }else if(wantSecondary&&mode==='stealth'){
      hexBeamMesh.visible=false
      vortexGroup.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      if(empCD<=0){
        empCD=.85
        if(!od)energy=Math.max(0,energy-14)
        const origin=getChestOrigin(pos,aimDir)
        const hit=trace(aimOrig,aimDir,48,.22,true)
        if(hit?.point)tmpV.copy(hit.point)
        else tmpV.copy(aimOrig).addScaledVector(aimDir,48)
        fx?.shot?.(origin,tmpV,true)
        fx?.wave?.(tmpV,8.5)
        fx?.flash?.(tmpV,0xa68cff,2.4,.14)
        const dealt=damageArea(tmpV,8.5,115*(od?1.35:1),aimDir,'shock',!hit?.enemy)
        if(dealt>0)addUltCharge(6.5)
        if(hit&&!hit.enemy)damageBuilding?.(tmpV,7.2,aimDir,hit)
        cloakTime=2.2;ambushReady=true;onCloakChange?.(true)
        sound?.model51?.('emp_lance',mode)
        onShake?.(.16,.34)
        notify?.('EMP LANCE   /   2.2s Phase Cloak Active',1.0)
      }
    }else{
      hexBeamMesh.visible=false
      vortexGroup.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      if(lmb)firePrimary(pos,eyePos,heading,fireRateMult,aimOrig,aimDir,powerMode,rightOnly)
    }

    // Advance bolts & waves
    for(let i=bolts.length-1;i>=0;i--){
      const p=bolts[i]
      p.life-=dt
      const stepDist=p.vel.length()*dt
      stepVec.copy(p.vel).normalize()
      tmpV.copy(p.pos).addScaledVector(p.vel,dt)
      const worldHit=trace(p.pos,stepVec,stepDist+.25,.18,true)
      const foeHit=findSegmentHostileHit(p.pos,tmpV,liveFoes,p.kind==='wave'?.95:.55)
      const hit=(foeHit&&(!worldHit||foeHit.distance<=worldHit.distance))?foeHit:worldHit
      if(hit||p.life<=0){
        const impact=hit?hit.point:p.pos
        if(hit){
          const hits=damageArea(impact,p.radius,p.dmg,stepVec,p.kind==='wave'?'sweep':'pulse',!hit.enemy)
          if(hits>0)addUltCharge(p.kind==='rail'?4.2:2.6)
          fx?.wave?.(impact,p.radius)
          fx?.hit?.(impact,hit.normal??worldUp,p.kind==='rail'?.9:.62)
          fx?.flash?.(impact,p.colorHex,p.kind==='rail'?2.1:1.5,.1)
          sound?.combat?.('hit')
        }
        boltPool.release(p)
        bolts.splice(i,1)
      }else{
        p.pos.copy(tmpV)
        p.mesh.position.copy(p.pos)
        wakeHalf.set(0,p.kind==='wave'?.16:.08,0)
        pulseWakes.push(p.lane,p.pos,wakeHalf,clock)
      }
    }

    // Advance Prime Singularity orbs (pull & implode!)
    for(let i=singularities.length-1;i>=0;i--){
      const s=singularities[i]
      s.life-=dt
      s.ringA.rotation.x+=dt*11;s.ringA.rotation.y+=dt*8
      s.ringB.rotation.y-=dt*12;s.ringB.rotation.z+=dt*9
      const stepDist=s.vel.length()*dt
      stepVec.copy(s.vel).normalize()
      fx?.pressure?.(s.origin,s.pos,0x9e7bff,.48,.92,0,clock*1.5,2,1.9)
      s.pullTick-=dt
      if(s.pullTick<=0){
        s.pullTick=.10
        damageArea(s.pos,9.5,42,stepVec,'shock',false)
        // Gravity pull toward singularity core (delegated to host simulation if available)
        if(typeof pullHostiles==='function'){
          pullHostiles(s.pos,24,6.5,0.10)
        }else{
          for(const f of liveFoes){
            const fp=f?.pos;if(!fp)continue
            const isArr=Array.isArray(fp)
            const fx0=isArr?fp[0]:fp.x,fy0=isArr?fp[1]:fp.y,fz0=isArr?fp[2]:fp.z
            const dx=s.pos.x-fx0,dy=s.pos.y-fy0,dz=s.pos.z-fz0
            const d=Math.hypot(dx,dy,dz)
            if(d>1.2&&d<24){
              const pull=Math.min(2.2,6.5/Math.max(2,d))
              const px=dx/d*pull,py=dy/d*pull*.4,pz=dz/d*pull
              if(isArr){fp[0]+=px;fp[1]+=py;fp[2]+=pz}
              else{fp.x+=px;fp.y+=py;fp.z+=pz}
            }
          }
        }
      }
      const hit=trace(s.pos,stepVec,stepDist+.7,.6,true)
      if(hit||s.life<=0){
        const impact=hit?hit.point:s.pos
        damageArea(impact,26,480,stepVec,'slam',true)
        fx?.wave?.(impact,26)
        fx?.wave?.(impact,14)
        fx?.hit?.(impact,hit?.normal??worldUp,3.4)
        fx?.flash?.(impact,0xb799ff,5.4,.26)
        sound?.impact?.(true)
        onShake?.(.58,.96)
        singPool.release(s)
        singularities.splice(i,1)
      }else{
        s.pos.addScaledVector(s.vel,dt)
        s.mesh.position.copy(s.pos)
        wakeHalf.set(0,.36,0)
        pulseWakes.push(s.lane,s.pos,wakeHalf,clock)
      }
    }
    pulseWakes.commit(clock,fx?.detail??1)
  }

  function onKatanaSlash(pos,vel,heading){
    const od=overdriveTime>0
    if(vel&&heading)vel.addScaledVector(heading,od?16:11)
    const dirVec=tmpDir.copy(heading||tmpV2.set(0,0,-1)).normalize()
    tmpV.copy(pos).addScaledVector(dirVec,3.0)
    tmpV.y+=1.2
    const hits=damageArea(tmpV,od?7.2:5.6,od?134:96,dirVec,'sweep',false)
    spawnBolt({
      origin:tmpV,directionVec:dirVec,kind:'wave',speed:64,radius:4.5,
      dmg:72*(od?1.35:1),colorHex:od?0x64ffea:0xffd166,life:1.15,scale:1.55,mat:od?matOverdrive:matSamurai,geo:waveGeo
    })
    fx?.wave?.(tmpV,od?8.4:5.5)
    fx?.flash?.(tmpV,od?0x64ffea:0xffd166,od?2.8:2.1,.13)
    sound?.model51?.('shot_samurai',mode)
    addUltCharge(hits>0?7:3)
    return hits
  }

  return {
    reset,update,onKill,absorbDamage,onKatanaSlash,
    cycleMode,setMode,
    triggerOverdrive,triggerDrones,triggerMissiles,triggerBeamPulse,triggerUltimate,firePrimary,
    allowsKey:code=>!MODEL51_BLOCKED_KEYS.has(code),
    poolStats:()=>boltPool.stats(),
    get mode(){return mode},
    get skinId(){return getModel51SkinForMode(mode)},
    get modeSpec(){return getModel51Mode(mode)},
    get energy(){return Math.ceil(energy)},
    get infiniteEnergy(){return overdriveTime>0},
    get overdriveTime(){return overdriveTime},
    get overdriveCD(){return overdriveCD},
    get overdrivePose(){return overdrivePose},
    get dronesTime(){return dronesTime},
    get dronesCD(){return dronesCD},
    get dronesPose(){return dronesPose},
    get missileCD(){return missileCD},
    get missilePose(){return missilePose},
    get pulsePose(){return pulsePose},
    get beamActive(){return beamActive},
    get ultCharge(){return ultCharge},
    get ultWindup(){return ultWindup},
    get ultReady(){return ultCharge>=100},
    get bonusHp(){return bonusHp},
    get cloaked(){return cloakTime>0},
    get stealthPose(){return cloakPose},
    stats:()=>({
      mode,skinId:getModel51SkinForMode(mode),energy:Math.ceil(energy),infiniteEnergy:overdriveTime>0,
      overdriveTime,overdriveCD,bonusHp,dronesTime,dronesCD,missileCD,
      ultCharge:Math.floor(ultCharge),beamActive,cloaked:cloakTime>0
    })
  }
}

import * as T from 'three'
import {beamFactory,coreFlux,wakes} from './fx32.js'
import {SKILL_TARGET_LOCK_RANGE} from './target-lock.js'

const V=T.Vector3,clamp=T.MathUtils.clamp

// Dedicated Marvel Rivals Iron Man combat & flight system.
// Enforces ONLY Iron Man's authentic Marvel Rivals kit with custom Chronovium GLSL shaders:
//   - LMB: Repulsor Blast (Nano Pulse Cannons: 1-2-Twin 3-shot cadence + 5m Spell Field AoE, shared 100 ammo)
//   - RMB / 1: Unibeam (28.5m high-DPS fx32 Conduit chest beam sharing 100 ammo, supercharged to 192 DPS in Armor Overdrive)
//   - Shift: Hyper-Velocity (swift forward flight state using rechargeable energy; infinite in Armor Overdrive)
//   - E: Armor Overdrive (10s supercharged state, 20s CD: +50 Bonus Health, infinite ammo & Hyper-Velocity,
//        +36% damage, deploying sculpted Chronovium dorsal nanotech X-wings & wrist accelerators, +2.4s per KO)
//   - F / 2: Micro-Missile Barrage (8s CD: 10 homing micro-missiles ONLY usable during Hyper-Velocity or Armor Overdrive)
//   - Q / Enter: Invincible Pulse Cannon ("MAXIMUM PULSE!" Ultimate plasma singularity + dispersive wake + 26m detonation)
//   - J / K / 9: Melee combo (J), Guard & perfect parry (K), and Chronovium Nanoshield (9)
export const RIVALS_BLOCKED_KEYS=new Set([
  'Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit0',
  'KeyX','KeyI'
])

const _barrageDir=new V(),_barrageRight=new V(),_barrageUp=new V(),_barrageTo=new V(),_defFwd=new V(0,0,-1),_defUp=new V(0,1,0)
export function resolveCrosshairBarrageTarget({
  origin,camPos,camDir,lateral,foes=[],trace,slot=0
}){
  const aimOrig=camPos??origin
  _barrageDir.copy(camDir??_defFwd)
  if(_barrageDir.lengthSq()<1e-6)_barrageDir.set(0,0,-1)
  else _barrageDir.normalize()

  const locked=[]
  for(let i=0;i<foes.length;i++){
    const f=foes[i]
    const raw=f?.pos
    if(!raw)continue
    const tx=Array.isArray(raw)?raw[0]:raw.x
    const ty=(Array.isArray(raw)?raw[1]:raw.y)+1.05
    const tz=Array.isArray(raw)?raw[2]:raw.z
    _barrageTo.set(tx-aimOrig.x,ty-aimOrig.y,tz-aimOrig.z)
    const dist=_barrageTo.length()
    if(dist<2||dist>SKILL_TARGET_LOCK_RANGE)continue
    const dot=_barrageTo.divideScalar(dist).dot(_barrageDir)
    if(dot>0.80)locked.push({dot,pt:new V(tx,ty,tz)})
  }
  if(locked.length){
    locked.sort((a,b)=>b.dot-a.dot)
    return locked[Math.abs(slot)%locked.length].pt
  }

  const hit=trace?.(aimOrig,_barrageDir,360,0,true)
  const centerPt=hit?.point
    ?hit.point.clone()
    :aimOrig.clone().addScaledVector(_barrageDir,240)

  if(lateral){
    _barrageRight.copy(lateral).addScaledVector(_barrageDir,-lateral.dot(_barrageDir))
  }else{
    _barrageRight.crossVectors(_defUp,_barrageDir)
  }
  if(_barrageRight.lengthSq()<1e-6)_barrageRight.set(1,0,0)
  else _barrageRight.normalize()
  _barrageUp.crossVectors(_barrageRight,_barrageDir).normalize()

  const idx=Math.abs(slot)%10
  const latOff=((idx%5)-2)*0.42
  const vertOff=((Math.floor(idx/5)*2-1))*0.28
  return centerPt.addScaledVector(_barrageRight,latOff).addScaledVector(_barrageUp,vertOff)
}

function makeChronoviumBoltMaterial(hex,coreMix=.55){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,
    uniforms:{ink:{value:new T.Color(hex)},clock:{value:0},coreMix:{value:coreMix}},
    vertexShader:`
      varying vec3 vNorm;
      varying vec3 vView;
      varying vec3 vLocal;
      void main(){
        vLocal=position;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNorm=normalize(normalMatrix*normal);
        vView=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vNorm;
      varying vec3 vView;
      varying vec3 vLocal;
      uniform vec3 ink;
      uniform float clock,coreMix;
      void main(){
        float ndv=abs(dot(normalize(vNorm),normalize(vView)));
        float core=pow(ndv,2.2);
        float corona=pow(ndv,.65);
        float shimmer=.82+.18*sin(vLocal.x*16.+vLocal.y*14.-clock*28.);
        vec3 col=mix(ink,vec3(1.),clamp(core*coreMix+.25,0.,1.))*shimmer;
        float alpha=clamp((core*.95+corona*.48)*shimmer,0.,1.);
        gl_FragColor=vec4(col,alpha);
      }`
  })
}

const _segAP=new V(),_segAB=new V(),_segClosest=new V()
export function findSegmentHostileHit(start,end,foes=[],pad=.45){
  if(!foes?.length)return null
  _segAB.subVectors(end,start)
  const abLenSq=_segAB.lengthSq()
  let best=null,bestT=Infinity
  for(let i=0;i<foes.length;i++){
    const f=foes[i]
    const raw=f?.pos
    if(!raw)continue
    const fx=Array.isArray(raw)?raw[0]:raw.x
    const fy=(Array.isArray(raw)?raw[1]:raw.y)+(f.isBoss?2.2:1.05)
    const fz=Array.isArray(raw)?raw[2]:raw.z
    const r=Math.max(1.15,Number.isFinite(f.radius)?f.radius:1.25)+pad
    _segAP.set(fx-start.x,fy-start.y,fz-start.z)
    const t=abLenSq>1e-8?clamp(_segAP.dot(_segAB)/abLenSq,0,1):0
    _segClosest.copy(start).addScaledVector(_segAB,t)
    const dx=_segClosest.x-fx,dy=_segClosest.y-fy,dz=_segClosest.z-fz
    if(dx*dx+dy*dy+dz*dz<=r*r&&t<bestT){
      bestT=t
      best={
        point:_segClosest.clone(),
        normal:abLenSq>1e-8?_segAB.clone().normalize().negate():new V(0,1,0),
        distance:Math.sqrt(abLenSq)*t,
        enemy:true,
        target:f
      }
    }
  }
  return best
}

export function createRivalsSystem({
  scene,hero,trace,fx,sound,notify,voice,missiles,
  damageArea,damageBuilding,getHostiles,onShake
}){
  let ammo=100,reloadIdle=0,reloading=0
  let shotStep=0,shotCD=0,pulsePose=0
  let overdriveTime=0,overdriveCD=0,overdrivePose=0,bonusHp=0
  let missileTime=0,missileCD=0,missileShot=0,missileLeft=0,missilePose=0
  let ultCharge=100,ultWindup=0
  let unibeamTick=0,unibeamActive=false,unibeamPulse=0,clock=0

  // Procedural fx32 GLSL Conduit & CoreFlux induction for Unibeam and Ultimate charge
  const radiance=beamFactory(scene)
  const unibeamMesh=radiance.make('Rivals Unibeam Conduit')
  const chestFlux=coreFlux(scene)
  const pulseWakes=wakes(scene,8,false)

  // Active Nano Pulse projectiles + Invincible Pulse Cannon Ultimate warheads
  const pulses=[]
  const pulseGeo=new T.SphereGeometry(.22,16,12)
  const pulseMatBase=makeChronoviumBoltMaterial(0x46e6ff,.62)
  const pulseMatOverdrive=makeChronoviumBoltMaterial(0x64ffea,.78)

  const ultWarheads=[]
  const ultCoreGeo=new T.SphereGeometry(.72,22,16)
  const ultShellGeo=new T.SphereGeometry(1.26,22,16)
  const ultRingGeo=new T.TorusGeometry(1.42,.055,10,36)
  const ultCoreMat=makeChronoviumBoltMaterial(0xd8ffff,.88)
  const ultShellMat=makeChronoviumBoltMaterial(0x42f5d8,.42)

  const chargeOrb=new T.Mesh(new T.SphereGeometry(.56,20,14),ultCoreMat)
  chargeOrb.name='Rivals Maximum Pulse Charge'
  chargeOrb.visible=false
  scene.add(chargeOrb)

  const warmRoot=new T.Group()
  warmRoot.name='Rivals Shader Warmup'
  warmRoot.visible=false
  warmRoot.add(
    new T.Mesh(pulseGeo,pulseMatBase),
    new T.Mesh(pulseGeo,pulseMatOverdrive),
    new T.Mesh(ultCoreGeo,ultCoreMat),
    new T.Mesh(ultShellGeo,ultShellMat)
  )
  scene.add(warmRoot)

  const chestPos=new V(),palmA=new V(),palmB=new V(),aimPoint=new V(),dir=new V(),stepVec=new V(),wakeHalf=new V()
  const _aimDir=new V(),_crossPt=new V(),_beamDir=new V(),_endPt=new V(),_midPt=new V(),_upN=new V(0,1,0),_tmpPt=new V(),_tmpNext=new V()

  function getChestOrigin(pos,heading){
    if(hero?.spine){
      hero.spine.getWorldPosition(chestPos)
      chestPos.y+=.34
      chestPos.addScaledVector(heading,.24)
      return chestPos
    }
    return chestPos.copy(pos).setY(pos.y+1.34).addScaledVector(heading,.24)
  }

  function clearProjectiles(){
    while(pulses.length){
      const p=pulses.pop()
      scene.remove(p.mesh)
    }
    while(ultWarheads.length){
      const w=ultWarheads.pop()
      scene.remove(w.mesh)
    }
    unibeamMesh.visible=false
    chestFlux.mesh.visible=false
    chargeOrb.visible=false
    pulseWakes.clear()
  }

  function reset(){
    ammo=100;reloadIdle=0;reloading=0
    shotStep=0;shotCD=0;pulsePose=0
    overdriveTime=0;overdriveCD=0;overdrivePose=0;bonusHp=0
    missileTime=0;missileCD=0;missileShot=0;missileLeft=0;missilePose=0
    ultCharge=100;ultWindup=0;unibeamTick=0;unibeamActive=false;unibeamPulse=0
    clearProjectiles()
  }

  function addUltCharge(amount){
    if(ultWindup>0)return
    ultCharge=clamp(ultCharge+amount,0,100)
  }

  function onKill(count=1){
    if(count<=0)return
    addUltCharge(12*count)
    if(overdriveTime>0){
      overdriveTime=Math.min(13.5,overdriveTime+2.4*count)
      notify?.(`Armor Overdrive   /   +${(2.4*count).toFixed(1)}s KO extension`,.9)
    }
  }

  function absorbDamage(amount){
    if(bonusHp<=0||amount<=0)return amount
    const soaked=Math.min(bonusHp,amount)
    bonusHp-=soaked
    return amount-soaked
  }

  function triggerOverdrive(){
    if(overdriveTime>0)return false
    if(overdriveCD>0){
      notify?.(`Armor Overdrive   /   ${overdriveCD.toFixed(1)}s`,.8)
      return false
    }
    overdriveTime=10
    overdriveCD=20
    bonusHp=50
    ammo=100;reloading=0
    sound?.impact?.(false)
    onShake?.(.18,.42)
    voice?.('Armor Overdrive engaged. Weapons and Hyper-Velocity supercharged.')
    notify?.('ARMOR OVERDRIVE   /   +50 Bonus Shield · Infinite Ammo · 192 DPS Unibeam',1.6)
    return true
  }

  function triggerUnibeam(duration=1.65){
    if(ultWindup>0)return false
    const od=overdriveTime>0
    if(!od&&(reloading>0||ammo<=0)){
      if(reloading<=0)manualReload()
      else notify?.('Nano Core   /   Reloading...',.7)
      return false
    }
    unibeamPulse=Math.max(unibeamPulse,duration)
    unibeamTick=0
    sound?.prime?.(0)
    return true
  }

  function triggerMicroMissiles(hyperActive,inAir=false){
    if(!hyperActive&&!inAir&&overdriveTime<=0){
      notify?.('Micro-Missile Barrage   /   Requires Flight or Armor Overdrive',1.2)
      return false
    }
    if(missileCD>0){
      notify?.(`Micro-Missile Barrage   /   ${missileCD.toFixed(1)}s`,.8)
      return false
    }
    missileCD=8
    missileTime=.78
    missileLeft=10
    missileShot=0
    sound?.click?.()
    notify?.(overdriveTime>0?'Overdrive Micro-Missile Barrage!':'Micro-Missile Barrage!',1.0)
    return true
  }

  function triggerUltimate(){
    if(ultWindup>0)return false
    if(ultCharge<100){
      notify?.(`Invincible Pulse Cannon   /   ${Math.floor(ultCharge)}% charged`,.9)
      return false
    }
    ultCharge=0
    ultWindup=.56
    unibeamPulse=0
    sound?.prime?.(0)
    onShake?.(.22,.5)
    voice?.('Maximum Pulse!',true)
    notify?.('INVINCIBLE PULSE CANNON   /   MAXIMUM PULSE!',1.6)
    return true
  }

  let wakeSlot=0
  function spawnNanoPulse(origin,directionVec,twin,overdrive){
    const mesh=new T.Mesh(pulseGeo,overdrive?pulseMatOverdrive:pulseMatBase)
    const scale=twin?(overdrive?1.52:1.28):(overdrive?1.18:1)
    mesh.scale.setScalar(scale)
    mesh.position.copy(origin)
    scene.add(mesh)
    fx?.flash?.(origin,overdrive?0x68ffea:0x52e8ff,twin?1.45:1.05,.075)
    const lane=wakeSlot++%6
    pulses.push({
      mesh,lane,
      pos:origin.clone(),
      vel:directionVec.clone().multiplyScalar(twin?84:66),
      life:2.1,
      twin,
      overdrive
    })
  }

  function manualReload(){
    if(overdriveTime>0||ammo>=100||reloading>0)return false
    unibeamPulse=0
    reloading=1.1
    sound?.click?.()
    notify?.('Nano Core   /   Reloading...',.9)
    return true
  }

  function fireRepulsor(pos,eyePos,heading,fireRateMult=1,camPos=null,camDir=null,rightOnly=false){
    if(shotCD>0||ultWindup>0)return false
    const od=overdriveTime>0
    if(!od){
      if(reloading>0)return false
      if(ammo<=0){manualReload();return false}
    }
    const twin=shotStep===2
    shotStep=(shotStep+1)%3
    const rate=Math.max(.5,Math.min(2,fireRateMult||1))
    shotCD=(twin?.52:.34)/rate
    pulsePose=twin?1:.72
    reloadIdle=0
    if(!od)ammo=Math.max(0,ammo-(twin?8:4))

    const aimOrig=camPos||eyePos
    const aimDir=camDir||heading
    const hit=trace(aimOrig,aimDir,320,0,true)
    if(hit)aimPoint.copy(hit.point)
    else aimPoint.copy(aimOrig).addScaledVector(aimDir,320)

    if(hero?.palms?.length>=2){
      hero.palms[0].getWorldPosition(palmA)
      hero.palms[1].getWorldPosition(palmB)
    }else{
      palmA.copy(eyePos);palmB.copy(eyePos)
    }

    if(twin&&!rightOnly){
      for(const p of [palmA,palmB]){
        dir.subVectors(aimPoint,p).normalize()
        spawnNanoPulse(p,dir,true,od)
      }
      sound?.shot?.(false,0,24);sound?.shot?.(false,1,24)
      onShake?.(.11,.22)
    }else{
      const useLeft=!rightOnly&&shotStep===1
      const p=useLeft?palmA:palmB
      dir.subVectors(aimPoint,p).normalize()
      spawnNanoPulse(p,dir,twin,od)
      sound?.shot?.(false,useLeft?0:1,24)
      onShake?.(twin?.085:.055,twin?.16:.1)
    }
    return true
  }

  function launchInvinciblePulse(pos,eyePos,heading,camPos=null,camDir=null){
    const g=new T.Group()
    const core=new T.Mesh(ultCoreGeo,ultCoreMat)
    const shell=new T.Mesh(ultShellGeo,ultShellMat)
    const ringA=new T.Mesh(ultRingGeo,ultShellMat)
    const ringB=new T.Mesh(ultRingGeo,ultCoreMat)
    ringB.rotation.x=Math.PI/2
    g.add(core,shell,ringA,ringB)
    const aimOrig=camPos||eyePos
    const aimDir=camDir||heading
    const start=getChestOrigin(pos,aimDir).clone().addScaledVector(aimDir,.75)
    g.position.copy(start)
    scene.add(g)
    const hit=trace(aimOrig,aimDir,420,0,true)
    if(hit)aimPoint.copy(hit.point)
    else aimPoint.copy(aimOrig).addScaledVector(aimDir,420)
    dir.subVectors(aimPoint,start).normalize()
    ultWarheads.push({
      mesh:g,ringA,ringB,
      lane:6+(wakeSlot++%2),
      pos:start,
      origin:start.clone(),
      vel:dir.clone().multiplyScalar(78),
      life:4.5,
      wakeTick:0
    })
    fx?.wave?.(start,8.5)
    fx?.flash?.(start,0x8cfff0,3.4,.18)
    sound?.impact?.(true)
    onShake?.(.36,.85)
  }

  function update({
    dt,active,pos,vel,eyePos,camPos,camDir,heading,lateral,
    lmb,rmb,rightOnly=false,unibeamKey,hyperActive,fireRateMult=1,setPower
  }){
    if(!active){
      if(unibeamMesh.visible||chestFlux.mesh.visible||chargeOrb.visible||pulses.length||ultWarheads.length)clearProjectiles()
      return
    }
    const aimOrig=camPos||eyePos
    const aimDir=_aimDir.copy(camDir||heading).normalize()
    clock+=dt
    pulseMatBase.uniforms.clock.value=clock
    pulseMatOverdrive.uniforms.clock.value=clock
    ultCoreMat.uniforms.clock.value=clock
    ultShellMat.uniforms.clock.value=clock

    overdriveCD=Math.max(0,overdriveCD-dt)
    missileCD=Math.max(0,missileCD-dt)
    shotCD=Math.max(0,shotCD-dt)
    pulsePose=Math.max(0,pulsePose-dt*4.5)
    unibeamPulse=Math.max(0,unibeamPulse-dt)
    if(overdriveTime>0){
      overdriveTime=Math.max(0,overdriveTime-dt)
      setPower?.(1)
      if(overdriveTime===0)bonusHp=0
    }
    const od=overdriveTime>0
    overdrivePose+=(+(od?1:0)-overdrivePose)*(1-Math.exp(-dt*(od?12:6)))
    missileTime=Math.max(0,missileTime-dt)
    missilePose+=(+(missileTime>0?1:0)-missilePose)*(1-Math.exp(-dt*14))
    addUltCharge(dt*2.2)

    if(!od){
      if(reloading>0){
        reloading=Math.max(0,reloading-dt)
        if(reloading===0){ammo=100;notify?.('Nano Core   /   100 / 100',.7)}
      }else if(!lmb&&!rmb&&!unibeamKey&&unibeamPulse<=0&&ammo<100){
        reloadIdle+=dt
        if(reloadIdle>1.05)ammo=Math.min(100,ammo+48*dt)
      }
    }

    // Ultimate windup ("MAXIMUM PULSE!") with CoreFlux chest vortex
    if(ultWindup>0){
      ultWindup=Math.max(0,ultWindup-dt)
      vel.multiplyScalar(Math.exp(-dt*7))
      const cOrigin=getChestOrigin(pos,aimDir)
      const progress=1-ultWindup/.56
      chargeOrb.visible=true
      chargeOrb.position.copy(cOrigin).addScaledVector(aimDir,.62)
      chargeOrb.scale.setScalar(.38+progress*.92)
      chestFlux.show(cOrigin,aimDir,0x58ffe6,.75+progress*.55,clock,-1,10,fx?.detail??1)
      if(ultWindup===0){
        chargeOrb.visible=false
        chestFlux.mesh.visible=false
        launchInvinciblePulse(pos,eyePos,heading,aimOrig,aimDir)
      }
    }else{
      chargeOrb.visible=false
    }

    // Micro-Missile Barrage volley — locks onto crosshair foes or converges cleanly on exact screen reticle!
    if(missileLeft>0){
      missileShot-=dt
      if(missileShot<=0){
        missileShot=.056
        missileLeft--
        const side=missileLeft%2===0?1:-1
        const origin=_tmpPt.copy(getChestOrigin(pos,aimDir)).addScaledVector(lateral,side*.32)
        origin.y+=.22
        const foes=getHostiles?.()||[]
        const targetPt=resolveCrosshairBarrageTarget({
          origin,camPos:aimOrig,camDir:aimDir,lateral,foes,trace,slot:missileLeft
        })
        missiles?.launch?.(origin,targetPt,od?.74:.54)
        fx?.flash?.(origin,od?0x66ffea:0xffb85c,.85,.06)
        sound?.combat?.('salvo',side)
      }
    }

    // Unibeam (RMB, Digit1, or Skill Wheel triggerUnibeam) — 28.5m continuous high-DPS fx32 Conduit chest beam
    const wantUnibeam=(rmb||unibeamKey||unibeamPulse>0)&&ultWindup<=0&&(od||reloading<=0&&ammo>0)
    unibeamActive=wantUnibeam
    if(wantUnibeam){
      reloadIdle=0
      if(!od){
        ammo=Math.max(0,ammo-10*dt)
        if(ammo<=0){unibeamPulse=0;manualReload()}
      }
      vel.x*=Math.exp(-dt*1.8);vel.z*=Math.exp(-dt*1.8)
      const origin=getChestOrigin(pos,aimDir)
      const aimHit=trace(aimOrig,aimDir,120,0,true)
      const crossPt=aimHit?.point?aimHit.point:_crossPt.copy(aimOrig).addScaledVector(aimDir,120)
      const beamDir=_beamDir.copy(crossPt).sub(origin).normalize()
      const maxRange=28.5
      const hit=trace(origin,beamDir,maxRange,.14,true)
      const len=hit&&Number.isFinite(hit.distance)?Math.max(.6,hit.distance):hit?.point?Math.max(.6,origin.distanceTo(hit.point)):maxRange
      const endPt=hit?.point?hit.point:_endPt.copy(origin).addScaledVector(beamDir,len)

      const beamHex=od?0x58ffe4:0x3ee4ff
      const u=unibeamMesh.material.uniforms
      u.ink.value.setHex(beamHex)
      u.drive.value.set(od?3.4:2.7,od?1.35:1.1,.08)
      u.detail.value=fx?.detail??1
      const radius=(od?.44:.31)*(1+.06*Math.sin(clock*36))
      radiance.draw(unibeamMesh,origin,endPt,radius,clock,1,-1)
      chestFlux.show(origin,beamDir,beamHex,od?1.1:.82,clock,.28,len,fx?.detail??1)
      fx?.pressure?.(origin,endPt,beamHex,od?.36:.25,od?.95:.74,0,clock*1.2,2,od?1.6:1.1)

      unibeamTick-=dt
      if(unibeamTick<=0){
        unibeamTick=.075
        const dps=od?192:140
        const dealt=damageArea(endPt,od?3.1:2.2,dps*.075,beamDir,'beam',false)
        _midPt.copy(origin).addScaledVector(beamDir,len*.55)
        const dealtMid=damageArea(_midPt,od?2.4:1.7,dps*.055,beamDir,'beam',false)
        if(dealt+dealtMid>0)addUltCharge(1.6)
        if(hit){
          if(!hit.enemy){
            damageBuilding?.(endPt,od?6.2:4.6,beamDir,hit)
          }
          fx?.hit?.(endPt,hit.normal??_upN,od?.48:.34,true)
          fx?.flash?.(endPt,beamHex,od?1.5:1.1,.06)
        }
      }
    }else{
      unibeamMesh.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      if(lmb)fireRepulsor(pos,eyePos,heading,fireRateMult,aimOrig,aimDir,rightOnly)
    }

    // Advance Nano Pulse projectiles + curved plasma wakes
    const liveFoes=getHostiles?.()||[]
    for(let i=pulses.length-1;i>=0;i--){
      const p=pulses[i]
      p.life-=dt
      const stepDist=p.vel.length()*dt
      stepVec.copy(p.vel).normalize()
      _tmpNext.copy(p.pos).addScaledVector(p.vel,dt)
      const worldHit=trace(p.pos,stepVec,stepDist+.22,.18,true)
      const foeHit=findSegmentHostileHit(p.pos,_tmpNext,liveFoes,p.twin?.65:.5)
      const hit=(foeHit&&(!worldHit||foeHit.distance<=worldHit.distance))?foeHit:worldHit
      if(hit||p.life<=0){
        const impact=hit?hit.point:p.pos
        if(hit){
          const mult=p.overdrive?1.36:1
          const totalDmg=(p.twin?115:85)*mult
          const hits=damageArea(impact,5.0,totalDmg,stepVec,'pulse',!hit.enemy)
          if(hits>0)addUltCharge(p.twin?4.5:2.8)
          fx?.wave?.(impact,p.twin?5.4:4.2)
          fx?.hit?.(impact,hit.normal??_upN,p.twin?.95:.6)
          fx?.flash?.(impact,p.overdrive?0x66ffea:0x4ce8ff,p.twin?2.1:1.45,.11)
          sound?.combat?.('hit')
        }
        scene.remove(p.mesh)
        pulses.splice(i,1)
      }else{
        p.pos.copy(_tmpNext)
        p.mesh.position.copy(p.pos)
        wakeHalf.set(0,p.twin?.13:.09,0)
        pulseWakes.push(p.lane,p.pos,wakeHalf,clock)
      }
    }

    // Advance Invincible Pulse Cannon Ultimate warhead
    for(let i=ultWarheads.length-1;i>=0;i--){
      const w=ultWarheads[i]
      w.life-=dt
      w.ringA.rotation.x+=dt*9;w.ringA.rotation.y+=dt*7
      w.ringB.rotation.y-=dt*11;w.ringB.rotation.z+=dt*8
      const stepDist=w.vel.length()*dt
      stepVec.copy(w.vel).normalize()
      fx?.pressure?.(w.origin,w.pos,0x58ffe4,.45,.88,0,clock*1.4,2,1.8)
      w.wakeTick-=dt
      if(w.wakeTick<=0){
        w.wakeTick=.09
        damageArea(w.pos,7.5,38,stepVec,'shock',false)
      }
      const hit=trace(w.pos,stepVec,stepDist+.65,.55,true)
      if(hit||w.life<=0){
        const impact=hit?hit.point:w.pos
        damageArea(impact,26,460,stepVec,'slam',true)
        fx?.wave?.(impact,26)
        fx?.wave?.(impact,14)
        fx?.hit?.(impact,hit?.normal??_upN,3.2)
        fx?.flash?.(impact,0x8cfff0,5.2,.24)
        sound?.impact?.(true)
        onShake?.(.55,.95)
        scene.remove(w.mesh)
        ultWarheads.splice(i,1)
      }else{
        w.pos.addScaledVector(w.vel,dt)
        w.mesh.position.copy(w.pos)
        wakeHalf.set(0,.34,0)
        pulseWakes.push(w.lane,w.pos,wakeHalf,clock)
      }
    }
    pulseWakes.commit(clock,fx?.detail??1)
  }

  function onChronoBlade(pos,vel,heading){
    const od=overdriveTime>0
    if(vel&&heading){
      vel.addScaledVector(heading,od?16:10.5)
    }
    const slashCenter=pos.clone().addScaledVector(heading,3.0)
    slashCenter.y+=1.2
    const hits=damageArea(slashCenter,od?7.0:5.4,od?126:90,heading,'sweep',false)
    fx?.wave?.(slashCenter,od?8.2:5.2)
    fx?.flash?.(slashCenter,od?0x70fff0:0x5cecff,od?2.8:2.1,.13)
    sound?.combat?.('sweep','cross')
    ultCharge=clamp(ultCharge+(hits>0?6.5:2.5),0,100)
    return hits
  }

  return {
    reset,update,onKill,absorbDamage,onChronoBlade,
    triggerOverdrive,triggerUnibeam,triggerMicroMissiles,triggerUltimate,manualReload,fireRepulsor,
    allowsKey:code=>!RIVALS_BLOCKED_KEYS.has(code),
    get ammo(){return Math.ceil(ammo)},
    get infiniteAmmo(){return overdriveTime>0},
    get reloading(){return reloading>0},
    get overdriveTime(){return overdriveTime},
    get overdriveCD(){return overdriveCD},
    get overdrivePose(){return overdrivePose},
    get pulsePose(){return pulsePose},
    get missileCD(){return missileCD},
    get missilePose(){return missilePose},
    get ultCharge(){return ultCharge},
    get ultWindup(){return ultWindup},
    get ultReady(){return ultCharge>=100},
    get bonusHp(){return bonusHp},
    get unibeamActive(){return unibeamActive},
    stats:()=>({
      ammo:Math.ceil(ammo),infiniteAmmo:overdriveTime>0,overdriveTime,overdriveCD,
      bonusHp,missileCD,ultCharge:Math.floor(ultCharge),unibeamActive
    })
  }
}
